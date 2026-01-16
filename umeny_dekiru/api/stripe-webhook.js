import Stripe from 'stripe';
import { buffer } from 'micro';
import admin from 'firebase-admin';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2022-11-15' });

export const config = {
  api: {
    bodyParser: false,
  },
};

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
  });
}
const db = admin.firestore();

// Adiciona BASE_URL que prioriza variáveis de ambiente e volta para url de produção
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://unext-tremmineiro.vercel.app');

async function isEntregaUberEnabled() {
  const snap = await db.collection('config').doc('deliverySettings').get();
  return snap.exists && !!snap.data().entregaUber;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).end('Method Not Allowed');
  }

  const sig = req.headers['stripe-signature'];
  let event;
  let rawBody;
  try {
    rawBody = (await buffer(req)).toString();
    event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Só processa checkout.session.completed
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const sessionId = session.id;
    const accountId = event.account; // conta conectada, ou undefined se plataforma
    let orderDoc;
    try {
      // Buscar pedido no Firestore pelo session_id e accountId
      const ordersRef = db.collection('orders');
      let query = ordersRef.where('stripeSessionId', '==', sessionId);
      if (accountId) {
        query = query.where('connectedAccountId', '==', accountId);
      }
      const snapshot = await query.limit(1).get();
      if (snapshot.empty) {
        throw new Error('Pedido não encontrado para este session_id');
      }
      orderDoc = snapshot.docs[0];
      const orderData = orderDoc.data();

      // Marca pagamento confirmado antes de outras integrações
      await orderDoc.ref.update({ status: 'Pagamento Confirmado' });

      // Verifica se entregaUber está habilitado
      if (await isEntregaUberEnabled()) {
        // Responde imediatamente ao Stripe
        res.status(200).json({ received: true });

        // Delay configurável (default 10s)
        const DELAY_MS = parseInt(process.env.UBER_DELAY_MS || '10000', 10);

        setTimeout(async () => {
          try {
            // Recarrega dados atualizados (caso admin tenha alterado algo)
            const latest = (await orderDoc.ref.get()).data();
            if (!latest) return;

            // Montar payload completo para Uber se necessário
            let uberPayload = latest.uberPayload;
            if (!uberPayload || !uberPayload.pickup_address) {
              const PICKUP = {
                address: {
                  street_address: 'R. da Liberdade 241',
                  city: 'Adao Lobo',
                  state: 'Cadaval',
                  postal_code: '2550-101',
                  country: 'PT',
                },
                contact: {
                  first_name: 'Trem Mineiro',
                  last_name: 'Restaurante',
                  phone: '+351923052143',
                  email: 'contacto@ignus.pt',
                },
              };

              const pickupAddressStr = `${PICKUP.address.street_address}, ${PICKUP.address.city}, ${PICKUP.address.state}, ${PICKUP.address.postal_code}, ${PICKUP.address.country}`;
              const dropoffAddressStr = (latest.cliente?.endereco || '').trim();

              uberPayload = {
                pickup_address: pickupAddressStr,
                pickup_name: `${PICKUP.contact.first_name} ${PICKUP.contact.last_name}`.trim(),
                pickup_phone_number: PICKUP.contact.phone,
                dropoff_address: dropoffAddressStr,
                dropoff_name: latest.cliente?.nome || 'Cliente',
                dropoff_phone_number: latest.cliente?.telefone || '',
                manifest: Array.isArray(latest.pratos) && latest.pratos.length > 0
                  ? latest.pratos.map((i) => `${i.quantidade || i.quantity || 1}x ${i.nome || i.name}`).join(', ')
                  : 'Pedido Trem Mineiro',
                external_id: orderDoc.id,
              };

              await orderDoc.ref.update({ uberPayload });
            }

            // Chama endpoint após o delay
            const uberRes = await fetch(`${BASE_URL}/api/uber-create-delivery`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(uberPayload),
            });
            const uberData = await uberRes.json();
            if (!uberRes.ok) {
              throw new Error(uberData.error || 'Erro ao criar delivery na Uber');
            }
            await orderDoc.ref.update({
              status: 'DELIVERY_REQUESTED',
              uberDeliveryId: uberData.id,
              uberTrackingUrl: uberData.tracking_url,
              uberResponse: uberData,
            });
          } catch (err) {
            await orderDoc.ref.update({ status: 'DELIVERY_ERROR', deliveryError: err.message });
          }
        }, DELAY_MS);

        // Encerrar execução aqui (já respondido). Evita retornar abaixo.
        return;
      }

      // Se não usa entrega Uber
      await orderDoc.ref.update({ status: 'AGUARDANDO_ENTREGA_PROPRIA' });
      return res.status(200).json({ received: true });
    } catch (err) {
      // Salvar erro no pedido para análise
      if (orderDoc) {
        await orderDoc.ref.update({
          status: 'DELIVERY_ERROR',
          deliveryError: err.message,
        });
      }
    }
    return res.status(200).json({ received: true });
  }

  // Para todos os outros eventos, apenas responde OK
  return res.status(200).json({ received: true });
} 

