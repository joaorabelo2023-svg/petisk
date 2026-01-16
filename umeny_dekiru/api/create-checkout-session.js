import Stripe from 'stripe';
import admin from 'firebase-admin';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2022-11-15',
});

if (!admin.apps?.length) {
  let credential;
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      credential = admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
    } catch (err) {
      console.error('FIREBASE_SERVICE_ACCOUNT inválido ou não é JSON. Usando credenciais padrão.');
    }
  }
  admin.initializeApp({
    credential: credential || admin.credential.applicationDefault?.() || undefined,
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT,
  });
}
const db = admin.firestore();

async function isEntregaUberEnabled() {
  const snap = await db.collection('config').doc('deliverySettings').get();
  return snap.exists && !!snap.data().entregaUber;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
  }

  const {
    items,
    customerEmail,
    customerName,
    phone,
    address,
    paymentMethod,
    connectedAccountId,
    serviceType,
    tableIdentifier,
    valorFrete, // <-- novo campo esperado no body
  } = body || {};

  // Usa conta conectada enviada ou valor padrão do ambiente
  const stripeAccountId = connectedAccountId || process.env.CONNECTED_STRIPE_ACCOUNT_ID || undefined;

  // Validações básicas
  if (!serviceType) return res.status(400).json({ error: 'Missing required field: serviceType' });
  if (!items || !Array.isArray(items)) return res.status(400).json({ error: 'Missing or invalid field: items' });

  // Checa se entregaUber está habilitado
  const entregaUber = await isEntregaUberEnabled();

  // ==== NOVA LÓGICA DE PRECIFICAÇÃO (ver documentação) ====
  // === Leituras robustas de variáveis de ambiente ===
  // Stripe cobra uma percentagem + taxa fixa
  const rawStripePercent = parseFloat(process.env.STRIPE_PERCENT_FEE ?? '0.029');
  const STRIPE_PERCENT_FEE = rawStripePercent > 1 ? rawStripePercent / 100 : rawStripePercent; // aceita "2.9" ou "0.029"

  const STRIPE_FIXED_FEE_CENTS = (() => {
    const raw = parseInt(process.env.STRIPE_FIXED_FEE_CENTS ?? '25', 10);
    return Number.isFinite(raw) ? raw : 25;
  })();

  // Comissão da plataforma / split – procura primeiro PLATFORM_COMMISSION_PERCENT depois VITE_SPLIT_PERCENT
  const rawCommission = parseFloat(process.env.PLATFORM_COMMISSION_PERCENT ?? process.env.VITE_SPLIT_PERCENT ?? '0.10');
  const COMMISSION_PERCENT = rawCommission > 1 ? rawCommission / 100 : rawCommission;

  // Lê flag repasseTaxa em tempo-real
  let repasseTaxaAtivo = true;
  try {
    const repasseSnap = await db.collection('config').doc('repasseTaxa').get();
    repasseTaxaAtivo = repasseSnap.exists ? !!repasseSnap.data().ativo : true;
  } catch (err) {
    console.error('Falha ao ler repasseTaxa:', err);
  }

  // 1. Totais em euros
  const valorPedido = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const frete = typeof valorFrete === 'number' ? valorFrete : 0; // frete cobrado ao cliente (limpo para plataforma)

  // Se repasseTaxa estiver DESATIVADO (false) significa que a comissão ainda não está embutida nos preços
  // e deve aparecer como linha separada no checkout.
  const comissao = repasseTaxaAtivo ? 0 : valorPedido * COMMISSION_PERCENT;

  // 2. Valor Líquido desejado (L = produtos + frete + comissão)
  const valorLiquidoEuros = valorPedido + frete + comissao;

  // 3. Converter para centavos para cálculos precisos
  const valorLiquidoCents = Math.round(valorLiquidoEuros * 100);
  const freteCents = Math.round(frete * 100);
  const comissaoCents = Math.round(comissao * 100);

  // 4. Calcular Preço Final F usando fórmula: F = (L + Sf) / (1 - Sp)
  const F_cents = Math.round((valorLiquidoCents + STRIPE_FIXED_FEE_CENTS) / (1 - STRIPE_PERCENT_FEE));

  // 5. Taxa Stripe extra necessária (em centavos). Será adicionada como item separado.
  let stripeExtraCents = F_cents - valorLiquidoCents;

  // 6. Validação do mínimo Stripe (>= €0,50) – em cima do total que será cobrado
  if (F_cents < 50) {
    return res.status(400).json({ error: 'O valor mínimo para pagamento é €0,50.' });
  }

  // 7. application_fee_amount (limpo) é frete + comissão, sem markup
  const repassePlataformaCents = freteCents + comissaoCents;

  // Mapeamento de métodos de pagamento
  const paymentMethodMap = {
    'Cartão': 'card',
    'Multibancos': 'multibanco',
  };

  const stripePaymentType = paymentMethodMap[paymentMethod];

  if (!stripePaymentType) {
    return res.status(400).json({ error: 'Unsupported payment method' });
  }

  // 8. Construir line_items *sem* alterar preços originais (inteiros em centavos)
  const line_items = [];

  // Produtos (preço original)
  items.forEach(item => {
    line_items.push({
      price_data: {
        currency: 'eur',
        product_data: { name: item.name },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity,
    });
  });

  // Frete
  if (freteCents > 0) {
    line_items.push({
      price_data: {
        currency: 'eur',
        product_data: { name: 'Taxa de Entrega' },
        unit_amount: freteCents,
      },
      quantity: 1,
    });
  }

  // Comissão / Taxa de Serviço
  if (comissaoCents > 0) {
    line_items.push({
      price_data: {
        currency: 'eur',
        product_data: { name: 'Taxa de Serviço' },
        unit_amount: comissaoCents,
      },
      quantity: 1,
    });
  }

  // Taxas Stripe (linha extra) – será ajustada mais abaixo pra bater F_cents
  if (stripeExtraCents > 0) {
    line_items.push({
      price_data: {
        currency: 'eur',
        product_data: { name: 'Taxas Stripe' },
        unit_amount: stripeExtraCents,
      },
      quantity: 1,
    });
  }

  // Ajuste de arredondamento: garante que soma dos line items == F_cents
  let somaLineItems = line_items.reduce((sum, li) => sum + li.price_data.unit_amount * (li.quantity || 1), 0);
  let diff = F_cents - somaLineItems;
  if (diff !== 0) {
    // Ajusta (ou cria) a linha de Taxas Stripe
    const stripeItem = line_items.find(li => li.price_data.product_data.name === 'Taxas Stripe');
    if (stripeItem) {
      stripeItem.price_data.unit_amount += diff;
    } else {
      line_items.push({
        price_data: {
          currency: 'eur',
          product_data: { name: 'Taxas Stripe' },
          unit_amount: diff,
        },
        quantity: 1,
      });
    }
  }

  // Metadata opcional
  const metadata = {
    serviceType,
    ...(customerName && { name: customerName }),
    ...(phone && { phone }),
    ...(address && { address }),
    ...(items && { items: JSON.stringify(items) }),
    ...(paymentMethod && { paymentMethod }),
    ...(tableIdentifier && { tableIdentifier }),
  };

  try {
    const sessionParams = {
      payment_method_types: [stripePaymentType],
      mode: 'payment',
      line_items,
      ...(customerEmail?.trim() && { customer_email: customerEmail }),
      success_url: `https://umeny-paulinha.vercel.app/pedido-confirmado/{CHECKOUT_SESSION_ID}`,
      cancel_url: 'https://umeny-paulinha.vercel.app/checkout',
    };

    // Aos incluir as taxas (frete e comissão) diretamente nos line_items, não precisamos
    // mais repassar essas quantias via application_fee_amount. Apenas anexamos metadata.
    if (stripePaymentType === 'card' || stripePaymentType === 'multibanco') {
      sessionParams.payment_intent_data = { metadata };
    }

    const stripeOptions = stripeAccountId ? { stripeAccount: stripeAccountId } : undefined;

    const session = await stripe.checkout.sessions.create(sessionParams, stripeOptions);

    /* ===================== SALVAR PEDIDO NO FIRESTORE ===================== */
    try {
      // Cliente
      const cliente = {
        nome: customerName || '',
        telefone: phone || '',
        endereco: address || '',
      };

      // Valor total do pedido (produtos + frete já calculados acima)
      const totalPedido = valorLiquidoEuros; // Use valorLiquidoEuros para o total do pedido

      // Estrutura básica do pedido
      const orderData = {
        pratos: items.map(i => ({ nome: i.name, preco: i.price, quantidade: i.quantity, categoria: i.category || '' })),
        total: totalPedido,
        cliente,
        serviceType: serviceType || 'TAKEAWAY',
        tableIdentifier: tableIdentifier || null,
        orderStatus: 'PENDING_PAYMENT',
        formaPagamento: paymentMethod,
        status: 'Aguardando',
        stripeSessionId: session.id,
        ...(stripeAccountId && { connectedAccountId: stripeAccountId }),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      // Se for entrega Uber, prepara um payload simples que o webhook irá reutilizar
      if (entregaUber && serviceType === 'DELIVERY') {
        orderData.uberPayload = {
          name: cliente.nome,
          phone: cliente.telefone,
          address: cliente.endereco, // string; se preferir, envie partes separadas
          manifest: items.map(i => `${i.quantity}x ${i.name}`).join(', '),
          valorFrete: frete, // opcional, pode ajudar no webhook
        };
      }

      // Salva pedido usando id da sessão Stripe para facilitar rastreamento sem conta de usuário
      await db.collection('orders').doc(session.id).set(orderData);
    } catch (fireErr) {
      console.error('Firestore order save error:', fireErr);
      // Não impede a continuação – ainda retornamos a URL da sessão para o cliente
    }

    return res.status(200).json({ url: session.url });

  } catch (err) {
    console.error('Stripe error:', err);
    return res.status(500).json({ error: err.message });
  }
}
