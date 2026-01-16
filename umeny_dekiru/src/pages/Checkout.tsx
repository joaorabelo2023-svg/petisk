import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { useCart } from '../context/CartContext';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { getRestauranteStatus, type RestauranteStatus, getPromotions, type Promotion, createStripeCheckoutSession, glovoGetQuote } from '../lib/services';
import { useDineIn } from '../context/DineInContext';
import InputMask from 'react-input-mask'; // ainda usado para CP; telefone passa a usar Input simples
import { doc, getDoc } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';

// Lista básica de países (prefixos telefónicos). Pode ser estendida conforme necessidade.
const COUNTRY_OPTIONS = [
  { code: 'PT', label: 'Portugal (+351)', prefix: '+351' },
  { code: 'BR', label: 'Brasil (+55)', prefix: '+55' },
  { code: 'ES', label: 'Espanha (+34)', prefix: '+34' },
  { code: 'GB', label: 'Reino Unido (+44)', prefix: '+44' },
  { code: 'FR', label: 'França (+33)', prefix: '+33' },
];

// (Funções de geocodificação/distance removidas: não utilizadas após migração para Glovo)

// Função para auto-preencher cidade, estado e país a partir do CP
async function autoFillFromPostalCode(cp: string) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cp + ', PT')}&key=${apiKey}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.status === 'OK' && data.results.length > 0) {
    const result = data.results[0];
    let city = '', state = '', country = '';
    result.address_components.forEach((comp: { long_name: string; short_name: string; types: string[] }) => {
      if (comp.types.includes('locality')) city = comp.long_name;
      if (comp.types.includes('administrative_area_level_1')) state = comp.long_name;
      if (comp.types.includes('country')) country = comp.short_name;
    });
    return { city, state, country };
  }
  return null;
}

// Helpers genéricos para telefone
function buildFullPhone(prefix: string, number: string): string {
  const digits = number.replace(/\D/g, '');
  const sanitizedPrefix = prefix.startsWith('+') ? prefix : '+' + prefix.replace(/\D/g, '');
  return sanitizedPrefix + digits;
}

export const Checkout = () => {
  const { t } = useTranslation();
  const { items, total } = useCart();
  const { active: dineInActive, tableId: dineInTableId, customerName: dineInName, email: dineInEmail } = useDineIn();
  const [name, setName] = useState(dineInActive && dineInName ? dineInName : '');
  const [countryPrefix, setCountryPrefix] = useState('+351');
  const [phone, setPhone] = useState(''); // apenas dígitos, sem prefixo
  const [address, setAddress] = useState({
    street: '',
    neighborhood: '',
    city: '',
    state: '',
    number: '',
    complemento: ''
  });
  const [serviceType, setServiceType] = useState<'TAKEAWAY' | 'DELIVERY' | 'DINE_IN'>(dineInActive ? 'DINE_IN' : 'DELIVERY');
  const [paymentMethod, setPaymentMethod] = useState<'Cartão' | 'Multibancos'>('Cartão');
  const [observacoes, setObservacoes] = useState('');
  const [restauranteStatus, setRestauranteStatus] = useState<RestauranteStatus>('fechado');
  const [statusLoading, setStatusLoading] = useState(true);
  const [activePromos, setActivePromos] = useState<Promotion[]>([]);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [email, setEmail] = useState(dineInEmail || '');
  // Estado de ativação dos deliveries
  const [entregaProprios, setEntregaProprios] = useState<boolean | null>(null);
  // Variáveis de formulário necessárias
  const [lastName, setLastName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [postalCodeError, setPostalCodeError] = useState<string | null>(null);
  const [postalCodeLoading, setPostalCodeLoading] = useState(false);
  // Estado para taxa Glovo
  const [glovoFee, setGlovoFee] = useState<number | null>(null);
  const [glovoFeeLoading, setGlovoFeeLoading] = useState(false);
  const [glovoFeeError, setGlovoFeeError] = useState<string | null>(null);

  const isDelivery = serviceType === 'DELIVERY' && !dineInActive;
  const deliveryProvider = 'GLOVO' as const;
  const connectedAccountIdEnv = import.meta.env.VITE_CONNECTED_ACCOUNT_ID as string | undefined;


  // Sem necessidade de buscar deliverySettings; deixamos Glovo ativo fixo.

  useEffect(() => {
    getRestauranteStatus().then((status) => {
      setRestauranteStatus(status);
      setStatusLoading(false);
    });
  }, []);

  useEffect(() => {
    getPromotions().then(promos => {
      const now = new Date();
      const validPromos = promos.filter(p => p.active && (!p.validUntil || new Date(p.validUntil) >= now));
      setActivePromos(validPromos);
    });
  }, []);



  // Buscar status de ativação da Uber
  useEffect(() => {
    async function fetchDeliverySettings() {
      const ref = doc(db, 'config', 'deliverySettings');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setEntregaProprios(typeof data.entregaProprios === 'boolean' ? data.entregaProprios : false);
      } else {
        setEntregaProprios(false);
      }
    }
    fetchDeliverySettings();
  }, []);

  // Cotação Glovo
  useEffect(() => {
    if (!(serviceType === 'DELIVERY' && !dineInActive)) {
      setGlovoFee(null);
      setGlovoFeeError(null);
      return;
    }
    if (!address.street || !address.number || !address.city || !address.state || !postalCode) {
      setGlovoFee(null);
      setGlovoFeeError(null);
      return;
    }
    (async () => {
      try {
        setGlovoFeeLoading(true);
        const deliveryAddress = {
          rawAddress: `${address.street}, ${address.number}, ${address.neighborhood}, ${address.city}, ${address.state}, ${postalCode}, PT`,
        };
        const quote = await glovoGetQuote(deliveryAddress);
        if (quote && quote.total) {
          setGlovoFee(quote.total / 100);
        } else {
          setGlovoFee(null);
          setGlovoFeeError('Falha ao obter cotação');
        }
      } catch (err: any) {
        setGlovoFee(null);
        setGlovoFeeError(err?.message || 'Erro ao obter cotação');
      } finally {
        setGlovoFeeLoading(false);
      }
    })();
  }, [serviceType, address, postalCode]);

  /* ======================= CÁLCULOS DE TAXAS EM CENTAVOS ======================= */
  /**
   * Novas taxas (sempre aplicadas):
   * - Taxa variável (Stripe): 1.7%
   * - Taxa fixa (Stripe): €0,25
   * - Comissão da plataforma: 10%
   */
  const STRIPE_PERCENT = 0.017; // 1.7%
  const STRIPE_FIXED_CENTS = 25; // €0,25
  const COMMISSION_PERCENT = 0.10; // 10%

  // Converte todos os preços do carrinho para centavos (inteiros)
  const subtotalCents = items.reduce((sum, i) => sum + Math.round(i.price * 100) * i.quantity, 0);

  // Calcula taxa de entrega baseada na configuração
  let deliveryCents = 0;
  if (isDelivery) {
    if (glovoFee) {
      deliveryCents = Math.round(glovoFee * 100);
    }
  }

  // Comissão SEMPRE aplicada (10% sobre o subtotal dos itens)
  const commissionCents = Math.round(subtotalCents * COMMISSION_PERCENT);

  const baseCents = subtotalCents + deliveryCents + commissionCents;

  // Fórmula inversa para encontrar total que cubra taxas Stripe (arredondando para cima)
  const totalCents = Math.ceil((baseCents + STRIPE_FIXED_CENTS) / (1 - STRIPE_PERCENT));

  const stripeFeeCents = totalCents - baseCents;

  const stripeFee = stripeFeeCents / 100;
  const commissionFee = commissionCents / 100;
  const totalTax = stripeFee + commissionFee;
  const totalComTudo = totalCents / 100;

  const handleStripeCheckout = async () => {
    setStripeLoading(true);
    try {
      console.log('=== INICIANDO handleStripeCheckout ===');
      
      // Validação adicional para taxa de entrega
      if (isDelivery && glovoFee === null && !entregaProprios) {
        toast.error('Taxa de entrega não foi calculada. Complete o endereço e aguarde o cálculo.');
        setStripeLoading(false);
        return;
      }
      
      // Monta dados do cliente e tipo de serviço
      const fullPhone = buildFullPhone(countryPrefix, phone);
      let finalCliente = {
        nome: name,
        telefone: fullPhone,
        endereco: `${address.street}, ${address.number} - ${address.neighborhood}, ${address.city}`
      };
      let finalServiceType = serviceType;
      let tableIdentifier = undefined;

      // Se for DINE_IN, usa os dados do DineInContext
      if (dineInActive && dineInTableId && dineInName) {
        finalCliente = {
          nome: dineInName,
          telefone: '',
          endereco: ''
        };
        finalServiceType = 'DINE_IN';
        tableIdentifier = dineInTableId;
      }

      // PRIMEIRO: Gravar pedido no Firebase com status PENDING_PAYMENT
      console.log('Gravando pedido no Firebase...');
      const orderRef = collection(db, 'orders');
      
      const pratos = items.map(i => ({ nome: i.name, preco: i.price, categoria: i.category }));
      // Calcula total incluindo taxa de entrega apropriada
      let totalPedido = total;
      if (serviceType === 'DELIVERY') {
        if (glovoFee) {
          totalPedido += glovoFee;
        } else if (entregaProprios) {
          totalPedido += 6; // Taxa fixa de 6 euros
        }
      }
      
      // Dados do pedido para salvar no Firebase
      const orderData = {
        pratos,
        total: totalPedido,
        cliente: finalCliente,
        serviceType: finalServiceType,
        orderStatus: 'PENDING_PAYMENT', // Aguardando confirmação de pagamento
        formaPagamento: paymentMethod,
        status: 'PENDING_PAYMENT', // Status para compatibilidade
        createdAt: serverTimestamp(),
        glovoDeliveryId: null, // Será criado após confirmação do pagamento
        deliveryProvider: serviceType === 'DELIVERY' ? (glovoFee ? 'GLOVO' : 'ESTAFETAS_PROPRIAS') : null,
        items: items.map(i => ({
          id: i.id,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          category: i.category
        })),
        // Flag para identificar que é um pedido Stripe
        paymentProvider: 'STRIPE',
        stripeSessionId: null, // Será preenchido após criação da sessão
        // Campos opcionais
        ...(observacoes && observacoes.trim() && { observacoes: observacoes.trim() }),
        ...(tableIdentifier && { tableIdentifier }),
        // Informações de contato
        contato: {
          email: email || '',
          telefone: fullPhone || ''
        },
        // Informações de endereço para delivery (vazio se não for delivery)
        endereco: serviceType === 'DELIVERY' ? {
          rua: address.street || '',
          numero: address.number || '',
          bairro: address.neighborhood || '',
          cidade: address.city || '',
          distrito: address.state || '',
          codigoPostal: postalCode || '',
          complemento: address.complemento || ''
        } : null
      };

      console.log('Dados do pedido preparados:', orderData);
      
      // Salvar no Firebase
      const docRef = await addDoc(orderRef, orderData);
      console.log('Pedido salvo no Firebase com ID:', docRef.id);
      
      // SEGUNDO: Criar sessão Stripe com o ID do pedido
      console.log('Criando sessão Stripe...');
      const data = await createStripeCheckoutSession({
        items: items.map(i => ({
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          category: i.category,
        })),
        customerEmail: email,
        customerName: finalCliente.nome,
        phone: fullPhone,
        address: finalCliente.endereco || '',
        ...(connectedAccountIdEnv && { connectedAccountId: connectedAccountIdEnv }),
        paymentMethod,
        serviceType: finalServiceType,
        tableIdentifier,
        deliveryProvider,
        valorFrete: isDelivery ? (glovoFee ? glovoFee : (entregaProprios ? 6 : 0)) : 0,
        orderId: docRef.id // Enviar ID do pedido para o backend
      });

      // TERCEIRO: Redirecionar para Stripe
      if (data.url) {
        console.log('=== handleStripeCheckout CONCLUÍDO COM SUCESSO ===');
        console.log('Redirecionando para Stripe...');
        
        // Redireciona para o Stripe
        window.location.href = data.url;
      } else {
        toast.error(data.error || 'Falha na criação da sessão Stripe');
      }
    } catch (error) {
      console.error('=== ERRO NO handleStripeCheckout ===');
      console.error('Erro completo:', error);
      toast.error(`Erro ao processar pedido: ${error instanceof Error ? error.message : 'Tente novamente.'}`);
    } finally {
      setStripeLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-primary-50 py-8">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 md:p-10 flex flex-col gap-6 border border-gold">


        {/* PROMOÇÕES ATIVAS */}
        {activePromos.length > 0 && (
          <div className="mb-3 flex flex-row gap-2 overflow-x-auto pb-2">
            {activePromos.map(activePromo => (
              <div key={activePromo.id} className="bg-yellow-50 border border-gold rounded shadow p-1 flex flex-col gap-0.5 items-start min-w-[160px] max-w-[180px]">
                <span className="uppercase text-[9px] font-bold text-primary-900 tracking-widest bg-white/80 px-1.5 py-0.5 rounded mb-0.5">Promo</span>
                <div className="flex flex-wrap gap-0.5 mb-0.5">
                  <span className="font-bold text-primary-900 text-xs truncate max-w-[90px]">{activePromo.title}</span>
                  {activePromo.validUntil && (
                    <span className="text-[9px] text-primary-700 ml-1">{new Date(activePromo.validUntil).toLocaleDateString()}</span>
                  )}
                </div>
                <ul className="flex flex-wrap gap-0.5 mb-0.5">
                  {activePromo.items.map(item => (
                    <li key={item.id} className="bg-white/80 px-1.5 py-0.5 rounded text-primary-900 font-semibold text-[10px] border border-gold truncate max-w-[70px]">{item.name}</li>
                  ))}
                </ul>
                <div className="flex items-end gap-1 mt-0.5">
                  <span className="text-sm font-extrabold text-black">€ {activePromo.promoPrice.toFixed(2)}</span>
                  <span className="text-[10px] line-through text-primary-400">€ {activePromo.items.reduce((sum, i) => sum + (typeof i.price === 'number' ? i.price : 0), 0).toFixed(2)}</span>
                  {activePromo.discount > 0 && (
                    <span className="bg-red-500 text-white font-bold px-1.5 py-0.5 rounded text-[10px]">-{activePromo.discountType === 'percentual' ? activePromo.discount + '%' : '€' + activePromo.discount}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <h1 className="text-3xl font-extrabold text-black mb-2 text-center tracking-tight">{t('checkout.title')}</h1>
        {/* Status do restaurante */}
        {statusLoading ? (
          <div className="mb-4 flex items-center gap-2 text-primary-700"><Spinner size={5}/> Carregando status do restaurante...</div>
        ) : restauranteStatus === 'fechado' ? (
          <div className="mb-4 p-4 rounded-xl bg-red-100 text-red-800 font-bold text-center border border-red-300">Restaurante fechado no momento. O checkout está indisponível.</div>
        ) : restauranteStatus === 'retirada' ? (
          <div className="mb-4 p-4 rounded-xl bg-yellow-100 text-yellow-800 font-bold text-center border border-yellow-300">Aberto só para takeway no balcão. Entrega ao domicílio indisponível.</div>
        ) : (
          <div className="mb-4 p-4 rounded-xl bg-green-100 text-green-800 font-bold text-center border border-green-300">Restaurante aberto e a receber pedidos normalmente!</div>
        )}
        {/* Feedback da cotação Uber */}
        {isDelivery && glovoFeeError && (
          <div className="mb-2 text-red-600 font-bold">{glovoFeeError}</div>
        )}
        {isDelivery && glovoFee === null && !glovoFeeLoading && !glovoFeeError && (
          <div className="mb-2 p-3 rounded-xl bg-yellow-100 text-yellow-800 font-bold text-center border border-yellow-300">
            Complete o endereço para calcular a taxa de entrega
          </div>
        )}
        {/* Resumo do pedido */}
        <div className="bg-primary-50 rounded-xl p-4 mb-2 shadow-sm border border-white">
          <h2 className="text-lg font-bold text-black mb-2">Resumo do Pedido</h2>
          <ul className="mb-2 space-y-2">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between items-center text-sm">
                <span className="font-medium text-primary-900">
                  {i.quantity}x {i.name}
                </span>
                <span className="font-bold text-primary-900">€ {(i.price * i.quantity).toFixed(2)}</span>
              </li>
            ))}
          </ul>
          {isDelivery && (
            <div className="flex justify-between items-center border-t border-white pt-2 mt-2">
              <span className="font-semibold text-base">Entrega:</span>
              <span className="font-bold text-base text-black">
                {glovoFeeLoading ? 'Calculando...' : glovoFee !== null ? `€ ${glovoFee.toFixed(2)}` : glovoFeeError ? <span className="text-red-500">{glovoFeeError}</span> : '—'}
              </span>
            </div>
          )}
          {totalTax > 0 && (
            <div className="flex justify-between items-center border-t border-white pt-2 mt-2">
              <span className="font-semibold text-base">Taxas de serviço:</span>
              <span className="font-bold text-base text-black">€ {totalTax.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between items-center border-t border-white pt-2 mt-2">
            <span className="font-semibold text-lg">{t('checkout.total')}:</span>
            <span className="font-extrabold text-2xl text-black">€ {totalComTudo.toFixed(2)}</span>
          </div>
        </div>
        {dineInActive && (
          <div className="bg-primary-50 rounded-xl p-4 mb-2 border border-primary-200">
            <h2 className="text-lg font-bold text-primary mb-2">Atendimento na Mesa</h2>
            <p className="text-sm text-primary-900"><strong>Mesa:</strong> {dineInTableId}</p>
            <p className="text-sm text-primary-900"><strong>Cliente:</strong> {name}</p>
          </div>
        )}
        {/* Dados do cliente */}
        <div className="flex flex-col gap-3">
                  <label className="font-semibold text-primary-900">{t('checkout.name')}
          <Input placeholder={t('checkout.name')} value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
        </label>
        <label className="font-semibold text-primary-900">Sobrenome
          <Input placeholder="Sobrenome" value={lastName} onChange={e => setLastName(e.target.value)} className="mt-1" />
        </label>
          <label className="font-semibold text-primary-900">Telemóvel
            <div className="flex gap-2 mt-1">
              <select
                value={countryPrefix}
                onChange={e => setCountryPrefix(e.target.value)}
                className="border-2 border-primary-100 rounded-lg p-3 bg-white text-sm font-medium text-primary-900 focus:border-gold focus:ring-2 focus:ring-gold"
              >
                {COUNTRY_OPTIONS.map(opt => (
                  <option key={opt.code} value={opt.prefix}>{opt.label}</option>
                ))}
              </select>
              <Input
                type="tel"
                placeholder="912 345 678"
              value={phone}
                onChange={e => {
                  setPhone(e.target.value);
                setPhoneError(null);
              }}
                onBlur={() => {
                  if (!phone) {
                    setPhoneError('Número de telemóvel é obrigatório');
                  } else if (!phone.startsWith(countryPrefix)) {
                    setPhoneError('');
                  } else if (phone.length < 9) { // Exemplo de validação básica
                    setPhoneError('Número de telemóvel muito curto');
                  } else {
                    setPhoneError(null);
                  }
                }}
                className="flex-1"
              />
            </div>
            {phoneError && <span className="text-red-500 text-xs">{phoneError}</span>}
          </label>
          <label className="font-semibold text-primary-900">E-mail
            <Input placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="mt-1" />
          </label>
        </div>
        {/* Endereço completo */}
        {!dineInActive && (
        <div className="flex flex-col gap-3">
          <label className="font-semibold text-primary-900">Código Postal do Cliente
            <InputMask
              mask="9999-999"
              value={postalCode}
              onChange={async (e: React.ChangeEvent<HTMLInputElement>) => {
                const rawCP = e.target.value.replace(/[^0-9]/g, '');
                setPostalCode(e.target.value);
                setPostalCodeError(null);
                if (rawCP.length === 7) {
                  setPostalCodeLoading(true);
                  const auto = await autoFillFromPostalCode(rawCP.slice(0, 4) + '-' + rawCP.slice(4));
                  setPostalCodeLoading(false);
                  if (auto) {
                    setAddress(addr => ({ ...addr, city: auto.city || addr.city, state: auto.state || addr.state }));
                  } else {
                    setPostalCodeError('Não foi possível encontrar o endereço para este código postal.');
                  }
                }
              }}
              placeholder="Ex: 2550-101"
              className="mt-1"
              onBlur={(e: React.FocusEvent<HTMLInputElement>) => {
                if (e.target.value.replace(/[^0-9]/g, '').length !== 7) {
                  setPostalCodeError('Digite um código postal válido (Ex: 2550-101)');
                }
              }}
            >
              {(inputProps: React.InputHTMLAttributes<HTMLInputElement>) => <Input {...inputProps} />}
            </InputMask>
            {postalCodeLoading && <span className="text-primary-500 text-xs">Buscando endereço...</span>}
            {postalCodeError && <span className="text-red-500 text-xs">{postalCodeError}</span>}
          </label>
          <label className="font-semibold text-primary-900">Rua do Cliente
            <Input placeholder="Ex: Rua da Liberdade" value={address.street} onChange={e => setAddress({ ...address, street: e.target.value })} />
          </label>
          <label className="font-semibold text-primary-900">Bairro do Cliente
            <Input placeholder="Ex: Adão Lobo" value={address.neighborhood} onChange={e => setAddress({ ...address, neighborhood: e.target.value })} />
          </label>
          <label className="font-semibold text-primary-900">Cidade do Cliente
            <Input placeholder="Ex: Cadaval" value={address.city} onChange={e => setAddress({ ...address, city: e.target.value })} />
          </label>
          <label className="font-semibold text-primary-900">Distrito do Cliente
            <Input placeholder="Ex: Lisboa" value={address.state} onChange={e => setAddress({ ...address, state: e.target.value })} />
          </label>
          <label className="font-semibold text-primary-900">Número do Cliente
            <Input placeholder="Ex: 241" value={address.number} onChange={e => setAddress({ ...address, number: e.target.value })} />
          </label>
          <label className="font-semibold text-primary-900">Complemento (opcional)
            <Input placeholder="Ex: Apartamento 2" value={address.complemento} onChange={e => setAddress({ ...address, complemento: e.target.value })} />
          </label>
        </div>
        )}
        {/* Tipo de entrega */}
        {!dineInActive && (
        <div className="mb-2">
          <label className="block mb-1 font-medium text-primary-900">Tipo de Entrega</label>
          <div className="flex gap-3">
           {/* <button
              type="button"
              className={`flex-1 rounded-xl p-3 font-bold border-2 transition-all text-base ${serviceType === 'TAKEAWAY' ? 'bg-primary text-white border-primary shadow' : 'bg-white text-primary border-primary-200 hover:border-gold'}`}
              onClick={() => setServiceType('TAKEAWAY')}
              disabled={restauranteStatus === 'fechado' || statusLoading}
            >
              Takeway
            </button>*/}
            <button
              type="button"
              className={`flex-1 rounded-xl p-3 font-bold border-2 transition-all text-base ${serviceType === 'DELIVERY' ? 'bg-primary text-white border-primary shadow' : 'bg-white text-primary border-primary-200 hover:border-gold'}`}
              onClick={() => setServiceType('DELIVERY')}
              disabled={false}
            >
              Entrega ao domicílio
            </button>
          </div>
        </div>
        )}
        {/* Sem escolha de provedor, fixo Glovo */}
        {/* Forma de pagamento */}
        <div className="mb-2">
          <label className="block mb-1 font-medium text-primary-900">Forma de Pagamento</label>
          <div className="flex gap-3">
            {['Cartão', 'Multibancos'].map((pm) => (
            <button
                key={pm}
              type="button"
                className={`flex-1 rounded-xl p-3 font-bold border-2 transition-all text-base ${paymentMethod === pm ? 'bg-primary text-white border-primary shadow' : 'bg-white text-primary border-primary-200 hover:border-gold'}`}
                onClick={() => setPaymentMethod(pm as 'Cartão' | 'Multibancos')}
            >
                {pm}
            </button>
            ))}
          </div>
        </div>
        {/* Observações */}
        <div>
          <label className="font-semibold text-primary-900 mb-1">Observações</label>
            <textarea
            placeholder="Ex: Sem cebola, alergias"
              value={observacoes}
              onChange={e => setObservacoes(e.target.value)}
            className="w-full border-2 border-primary-100 rounded-xl p-3 focus:border-gold focus:ring-2 focus:ring-gold transition text-base min-h-[50px]"
              maxLength={200}
            />
      </div>
      <Button
        className="w-full text-lg py-4 rounded-full font-bold bg-gold text-primary-900 hover:bg-primary hover:text-white transition-all shadow-lg mt-2"
        onClick={handleStripeCheckout}
        disabled={
          items.length === 0 || 
          stripeLoading || 
          !name || 
          !lastName || 
          !email || 
          (!dineInActive && !phone) || 
          (!dineInActive && (!address.street || !address.number || !address.state || !postalCode)) ||
          // Adicionar validação para taxa de entrega quando for delivery
          (isDelivery && glovoFee === null && !entregaProprios)
        }
        isLoading={stripeLoading}
      >
        {paymentMethod === 'Multibancos' ? 'Gerar referência Multibanco' : 'Pagar com cartão'}
      </Button>
      </div>
    </div>
  );
};
