import { useEffect, useState, useRef, useCallback } from 'react';
import { collection, onSnapshot, updateDoc, doc, deleteDoc, getDoc, setDoc, query as fq, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { OrderReceipt } from '../OrderConfirmed';
import { Printer, ArrowRight, Search, XCircle, Download, BarChart2, DollarSign, Users, Star } from 'lucide-react';
import { Input } from '../../components/ui/Input';
import { format } from 'date-fns';
import { Calendar as CalendarIcon, Filter } from 'lucide-react';
import { getRestauranteStatus, setRestauranteStatus, type RestauranteStatus, getMenuItems, createPromotion, getPromotions, type Promotion, type Product } from '../../lib/services';
import { useNavigate, useLocation } from 'react-router-dom';
import { MesasAbertasCards } from './MesasAbertas';
import { alertError } from '../../lib/alertError';
import { Section } from '../../components/ui/Section';
import { X } from 'lucide-react';

interface Order {
  id: string;
  cliente?: { nome?: string; telefone?: string; endereco?: string };
  total: number;
  status: string;
  createdAt?: { seconds: number };
  pratos?: { nome: string; preco: number; categoria?: string }[];
  serviceType?: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  orderStatus?: 'OPEN' | 'PENDING_PAYMENT' | 'CONFIRMED' | 'CLOSED';
  tableIdentifier?: string;
  formaPagamento?: string;
  motivoCancelamento?: string;
  taxa?: number;
  totalComTaxa?: number;
  glovoDeliveryId?: string;
  glovoTrackingUrl?: string;
  glovoPayload?: unknown;
}

// Definir tipo para GlovoDelivery
interface GlovoDelivery {
  id: string;
  status: string;
  dropoff?: {
    contact?: { first_name?: string; last_name?: string };
    address?: { street_address?: string; city?: string };
  };
  created_at?: string;
  tracking_url?: string;
  // Adicione outros campos explicitamente se necessário
}

export const AdminDashboard = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'vendas' | 'pedidos' | 'promocoes'>('vendas');
  const [serviceTab, setServiceTab] = useState<'mesas' | 'delivery' | 'takeaway' | 'todos'>('todos');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // Filtros avançados
  const [dateStart, setDateStart] = useState<string>('');
  const [dateEnd, setDateEnd] = useState<string>('');
  const [productFilter, setProductFilter] = useState<string>('');
  const [paymentFilter, setPaymentFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [deliveryFilter, setDeliveryFilter] = useState<string>('');
  const [searchCliente, setSearchCliente] = useState('');

  const [cancelModal, setCancelModal] = useState<{ open: boolean; order: Order | null }>({ open: false, order: null });
  const [cancelReason, setCancelReason] = useState('');

  // Estado do status do restaurante
  const [restauranteStatus, setStatus] = useState<RestauranteStatus>('fechado');
  const [statusLoading, setStatusLoading] = useState(true);

  // Promoções
  const [promoForm, setPromoForm] = useState<{ title: string; items: { id: string; nome: string; preco: number }[]; discount: number; discountType: 'valor' | 'percentual'; validUntil: string; active: boolean }>({ title: '', items: [], discount: 0, discountType: 'valor', validUntil: '', active: true });
  const [menuItems, setMenuItems] = useState<Product[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loadingPromos, setLoadingPromos] = useState(false);

  // Valor total dos itens selecionados
  const promoTotal = promoForm.items.reduce((sum, i) => sum + (typeof i.preco === 'number' ? i.preco : 0), 0);
  // Cálculo do desconto
  const descontoAplicado = promoForm.discountType === 'percentual'
    ? Math.min(promoTotal, (promoTotal * (Number(promoForm.discount) || 0)) / 100)
    : Math.min(promoTotal, Number(promoForm.discount) || 0);
  // Valor promocional calculado
  const promoPrice = Math.max(0, promoTotal - descontoAplicado);

  const navigate = useNavigate();
  const location = useLocation();

  // Estado para nome de quem recebeu e loading por pedido
  const [nomeRecebedor, setNomeRecebedor] = useState<{ [orderId: string]: string }>({});
  const [enviandoRecebedor, setEnviandoRecebedor] = useState<{ [orderId: string]: boolean }>({});

  // Adicionar estado para repasse da taxa
  const [repasseTaxa, setRepasseTaxa] = useState<boolean | null>(null);
  const [repasseLoading, setRepasseLoading] = useState(true);

  // Carregar valor do repasse do Firestore ao montar
  useEffect(() => {
    async function fetchRepasse() {
      setRepasseLoading(true);
      const ref = doc(db, 'config', 'repasseTaxa');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setRepasseTaxa(!!snap.data().ativo);
      } else {
        setRepasseTaxa(true); // padrão se não existir
      }
      setRepasseLoading(false);
    }
    fetchRepasse();
  }, []);

  // Função para alternar e salvar no Firestore
  const handleToggleRepasse = async () => {
    if (repasseTaxa === null) return;
    const novoValor = !repasseTaxa;
    setRepasseLoading(true);
    setRepasseTaxa(novoValor);
    const ref = doc(db, 'config', 'repasseTaxa');
    await setDoc(ref, { ativo: novoValor }, { merge: true });
    setRepasseLoading(false);
    toast.success(novoValor ? 'Repassar taxa ativado' : 'Repassar taxa desativado');
  };

  // ref para controlar quantidade anterior de pedidos
  const prevOrderCount = useRef(0);

  // função simples para beep usando Web Audio API (não requer arquivo de áudio)
  const playBeep = () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.value = 0.2;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {
      // eslint-disable-next-line no-empty
    }
  };

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'orders'), (snapshot) => {
      const data = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
      // Se chegou novo pedido aguardando, dispara popup + som
      const novos = data.filter(o => o.status === 'Aguardando');
      const novosParaPopup = novos.filter(o => !popupOrders.some(p => p.id === o.id));
      if (novosParaPopup.length > 0) {
        setPopupOrders(prev => [...prev, ...novosParaPopup]);
        playBeep();
      }
      prevOrderCount.current = data.length;
      setOrders(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  // Carregar status do restaurante ao montar
  useEffect(() => {
    getRestauranteStatus().then((status) => {
      setStatus(status);
      setStatusLoading(false);
    });
  }, []);

  // Novo fluxo de status
  const statusFlow: string[] = [
    'Aguardando',
    'Aceite',
    'Pagamento Confirmado',
    'Em preparação',
    'Pronto',
    'DELIVERY_REQUESTED',
    'Em trânsito',
    'Entregue',
    'DELIVERY_ERROR',
  ];

  // Mapeia chaves de status para rótulos amigáveis
  const statusLabels: Record<string, string> = {
    'Aguardando': 'Aguardando',
    'Aceite': 'Aceite',
    'Pagamento Confirmado': 'Pagamento OK',
    'Em preparação': 'Preparação',
    'Pronto': 'Pronto',
    'DELIVERY_REQUESTED': 'Entrega Solicitada',
    'Em trânsito': 'Em trânsito',
    'Entregue': 'Entregue',
    'DELIVERY_ERROR': 'Erro Entrega',
  };

  // Utilitário para cor de status
  const statusColor = (status: string) => {
    switch (status) {
      case 'Aguardando':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'Aceite':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'Pagamento Confirmado':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'Em preparação':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'Pronto':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'Em trânsito':
        return 'bg-cyan-100 text-cyan-800 border-cyan-300';
      case 'Entregue':
        return 'bg-green-200 text-green-900 border-green-400';
      case 'DELIVERY_REQUESTED':
        return 'bg-cyan-50 text-cyan-800 border-cyan-300';
      case 'DELIVERY_ERROR':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const nextStatus = (status: string) => {
    const idx = statusFlow.indexOf(status);
    return statusFlow[Math.min(idx + 1, statusFlow.length - 1)];
  };

  function gerarMensagemStatus(order: Order, novoStatus: string) {
    const nome = order.cliente?.nome || '';
    let msg = `Olá, ${nome}!\n\n`;
    switch (novoStatus) {
      case 'Aceite': {
        const produtos = order.pratos?.map((i: { nome: string }) => `- ${i.nome}`).join('\n');
        msg += 'Seu pedido foi aceito e estamos aguardando a confirmação do pagamento.';
        msg += `\n\nResumo do pedido:\n${produtos}\nTotal: €${order.totalComTaxa ? order.totalComTaxa.toFixed(2) : order.total.toFixed(2)}`;
        break;
      }
      case 'Pagamento Confirmado': {
        const produtos = order.pratos?.map((i: { nome: string }) => `- ${i.nome}`).join('\n');
        msg += 'Pagamento confirmado! Seu pedido será preparado em breve.';
        msg += `\n\nResumo do pedido:\n${produtos}\nTotal: €${order.totalComTaxa ? order.totalComTaxa.toFixed(2) : order.total.toFixed(2)}`;
        break;
      }
      case 'Em preparação':
        msg += 'Seu pedido está sendo preparado na cozinha.';
        break;
      case 'Pronto':
        msg += 'Seu pedido está pronto para retirada ou entrega!';
        break;
      case 'Em trânsito':
        msg += 'Seu pedido saiu para entrega. Aguarde!';
        break;
      case 'Entregue':
        msg += 'Seu pedido foi entregue. Bom apetite!';
        break;
      default:
        msg += 'Seu pedido está em andamento.';
    }
    msg += '\n\nSe tiver dúvidas, fale conosco pelo WhatsApp +351 21 402 1709.';
    return encodeURIComponent(msg);
  }

  function enviarStatusWhatsApp(order: Order, novoStatus: string) {
    const tel = order.cliente?.telefone?.replace(/\D/g, '');
    if (!tel) return toast.error('Telefone do cliente não informado.');
    const msg = gerarMensagemStatus(order, novoStatus);
    const url = `https://wa.me/${tel}?text=${msg}`;
    const isMobile = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = url;
    } else {
      window.open(url, '_blank');
    }
  }

  const handleAdvance = async (order: Order) => {
    const ref = doc(db, 'orders', order.id);
    const novoStatus = nextStatus(order.status);
    await updateDoc(ref, { status: novoStatus });
    toast.success(`Estado alterado para: ${novoStatus}`);
    enviarStatusWhatsApp(order, novoStatus);
  };

  const handlePrint = () => {
    if (printRef.current) {
      const printContents = printRef.current.innerHTML;
      const originalContents = document.body.innerHTML;
      document.body.innerHTML = printContents;
      window.print();
      document.body.innerHTML = originalContents;
      window.location.reload();
    }
  };

  // Extrair lista de produtos e formas de pagamento
  const allProducts = Array.from(new Set(orders.flatMap(o => o.pratos?.map(p => p.nome) || [])));
  const allPayments = Array.from(new Set(orders.map(o => o.formaPagamento || 'Indefinido')));
  const allStatuses = Array.from(new Set(orders.map(o => o.status)));
  const allDeliveries = Array.from(new Set(orders.map(o => {
    const legacy = getTipoEntregaLegacy(o);
    if (o.serviceType) return o.serviceType;
    if (legacy === 'Delivery') return 'DELIVERY';
    if (legacy === 'Retirada') return 'TAKEAWAY';
    return undefined;
  })));

  // Filtra valores válidos e garante tipagem correta
  const deliveryOptions = allDeliveries.filter(Boolean) as ('DINE_IN' | 'TAKEAWAY' | 'DELIVERY')[];

  // Função para extrair tipoEntrega legado de forma segura
  function getTipoEntregaLegacy(o: Partial<Order> & { tipoEntrega?: unknown }): string | undefined {
    return typeof o.tipoEntrega === 'string' ? o.tipoEntrega : undefined;
  }

  // Função para filtrar pedidos
  const filteredOrders = orders.filter(o => {
    // Filtro por TAB de serviço
    const _matchesService = serviceTab === 'todos'
      ? true
      : serviceTab === 'mesas'
      ? (o.serviceType === 'DINE_IN' && o.orderStatus === 'OPEN')
      : serviceTab === 'delivery'
      ? o.serviceType === 'DELIVERY'
      : o.serviceType === 'TAKEAWAY';
    const created = o.createdAt ? new Date(o.createdAt.seconds * 1000) : null;
    const inDate = (!dateStart || (created && created >= new Date(dateStart))) && (!dateEnd || (created && created <= new Date(dateEnd + 'T23:59:59')));
    const hasProduct = !productFilter || (o.pratos && o.pratos.some(p => p.nome === productFilter));
    const hasPayment = !paymentFilter || o.formaPagamento === paymentFilter;
    const hasStatus = !statusFilter || o.status === statusFilter;
    const hasDelivery = !deliveryFilter || ((o.serviceType ?? getTipoEntregaLegacy(o)) === deliveryFilter);
    const hasCliente = !searchCliente || (o.cliente?.nome?.toLowerCase().includes(searchCliente.toLowerCase()));
    return _matchesService && inDate && hasProduct && hasPayment && hasStatus && hasDelivery && hasCliente;
  });

  // KPIs
  const totalPedidos = filteredOrders.length;
  const faturamento = filteredOrders.reduce((sum, o) => sum + (o.totalComTaxa || o.total), 0);
  const ticketMedio = totalPedidos > 0 ? faturamento / totalPedidos : 0;
  const pedidosPorProduto = allProducts.map(prod => ({
    nome: prod,
    quantidade: filteredOrders.reduce((sum, o) => sum + (o.pratos?.filter(p => p.nome === prod).length || 0), 0)
  })).sort((a, b) => b.quantidade - a.quantidade);
  const pedidosPorPagamento = allPayments.map(pag => ({
    forma: pag,
    quantidade: filteredOrders.filter(o => o.formaPagamento === pag).length
  }));

  // Gráfico de faturamento por dia
  const faturamentoPorDia: Record<string, number> = {};
  filteredOrders.forEach(o => {
    if (o.createdAt) {
      const d = format(new Date(o.createdAt.seconds * 1000), 'yyyy-MM-dd');
      faturamentoPorDia[d] = (faturamentoPorDia[d] || 0) + o.total;
    }
  });
  const faturamentoChartData = Object.entries(faturamentoPorDia).map(([date, value]) => ({ date, value }));

  async function handleCancelOrder(order: Order, reason: string) {
    if (!order.id) return;
    await updateDoc(doc(db, 'orders', order.id), { status: 'Cancelado', motivoCancelamento: reason });
    toast.success('Pedido cancelado!');
    enviarCancelamentoWhatsApp(order, reason);
    setCancelModal({ open: false, order: null });
    setCancelReason('');
  }

  function gerarMensagemCancelamento(order: Order, motivo: string) {
    const nome = order.cliente?.nome || '';
    let msg = `Olá, ${nome}!\n\n`;
    msg += '⚠️ Lamentamos, mas o seu pedido foi cancelado pelo restaurante.';
    if (motivo) msg += `\n\nMotivo do cancelamento: ${motivo}`;
    msg += '\n\nSe tiver dúvidas, fale connosco pelo WhatsApp +351 21 402 1709.';
    return encodeURIComponent(msg);
  }

  function enviarCancelamentoWhatsApp(order: Order, motivo: string) {
    const tel = order.cliente?.telefone?.replace(/\D/g, '');
    if (!tel) return toast.error('Telefone do cliente não informado.');
    const msg = gerarMensagemCancelamento(order, motivo);
    const url = `https://wa.me/${tel}?text=${msg}`;
    const isMobile = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = url;
    } else {
      window.open(url, '_blank');
    }
  }

  // Badge de status
  function StatusBadge({ status }: { status: string }) {
    const color = statusColor(status);
    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${color} shadow-sm`}>
        {status === 'Aguardando' && '⏳'}
        {status === 'Aceite' && '✅'}
        {status === 'Pagamento Confirmado' && '💸'}
        {status === 'Em preparação' && '👨‍🍳'}
        {status === 'Pronto' && '🍽️'}
        {status === 'Em trânsito' && '🛵'}
        {status === 'Entregue' && '🎉'}
        {status === 'Cancelado' && '❌'}
        {status === 'DELIVERY_REQUESTED' && '🛵'}
        {status === 'DELIVERY_ERROR' && '❌'}
        {status}
      </span>
    );
  }

  // Handler para mudar status
  const handleStatusChange = async (status: RestauranteStatus) => {
    setStatusLoading(true);
    await setRestauranteStatus(status);
    setStatus(status);
    setStatusLoading(false);
    toast.success(
      status === 'aberto'
        ? 'Restaurante aberto e recebendo pedidos!'
        : status === 'retirada'
        ? 'Restaurante aberto apenas para retirada.'
        : 'Restaurante fechado.'
    );
  };

  useEffect(() => {
    if (tab === 'promocoes') {
      setLoadingPromos(true);
      getMenuItems().then(items => setMenuItems(items));
      getPromotions().then(setPromotions).finally(() => setLoadingPromos(false));
    }
  }, [tab]);

  const handleAddPromoItem = (item: { id: string; nome: string; preco: number }) => {
    if (!promoForm.items.find(i => i.id === item.id)) {
      setPromoForm(f => ({ ...f, items: [...f.items, item] }));
    }
  };
  const handleRemovePromoItem = (id: string) => {
    setPromoForm(f => ({ ...f, items: f.items.filter(i => i.id !== id) }));
  };
  const handlePromoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoForm.title || promoForm.items.length === 0 || !promoForm.validUntil) return;
    await createPromotion({
      title: promoForm.title,
      items: promoForm.items.map(i => ({ id: i.id, name: i.nome, price: i.preco })),
      promoPrice,
      discount: Number(promoForm.discount) || 0,
      discountType: promoForm.discountType,
      validUntil: promoForm.validUntil,
      active: promoForm.active,
    });
    toast.success('Promoção cadastrada!');
    setPromoForm({ title: '', items: [], discount: 0, discountType: 'valor', validUntil: '', active: true });
    getPromotions().then(setPromotions);
  };

  // Função para excluir promoção
  const handleDeletePromotion = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta promoção?')) return;
    await deleteDoc(doc(db, 'promocoes', id));
    toast.success('Promoção excluída!');
    getPromotions().then(setPromotions);
  };

  // Função para editar promoção
  const handleEditPromotion = (promo: Promotion) => {
    setPromoForm({
      title: promo.title,
      items: Array.isArray(promo.items) ? promo.items.map(i => ({
        id: i.id,
        nome: i.name,
        preco: typeof i.price === 'number' ? i.price : 0,
      })) : [],
      discount: Number(promo.discount) || 0,
      discountType: promo.discountType || 'valor',
      validUntil: promo.validUntil || '',
      active: typeof promo.active === 'boolean' ? promo.active : true,
    });
    setTab('promocoes');
  };

  // Função para alternar status ativo/inativo da promoção
  const handleToggleActive = async (promo: Promotion) => {
    if (!promo.id) return;
    await updateDoc(doc(db, 'promocoes', promo.id), { active: !promo.active });
    getPromotions().then(setPromotions);
  };

  // Função para avançar para 'Em preparação' e marcar pagamento na entrega
  const handleReceberNaEntrega = async (order: Order) => {
    const ref = doc(db, 'orders', order.id);
    await updateDoc(ref, { status: 'Em preparação', formaPagamento: 'Na Entrega' });
    toast.success('Pedido marcado para pagamento na entrega e enviado para preparação!');
  };

  // Função para enviar confirmação de entrega via WhatsApp e marcar como entregue
  const handleConfirmarRecebedor = async (order: Order) => {
    setEnviandoRecebedor(prev => ({ ...prev, [order.id]: true }));
    const tel = order.cliente?.telefone?.replace(/\D/g, '');
    if (!tel) {
      toast.error('Telemóvel do cliente não disponível.');
      setEnviandoRecebedor(prev => ({ ...prev, [order.id]: false }));
      return;
    }
    const msg = encodeURIComponent(
      `Olá, ${order.cliente?.nome || ''}!\n\nO seu pedido foi entregue a: ${nomeRecebedor[order.id]}.\nObrigado por escolher Café Carioca!`
    );
    const url = `https://wa.me/${tel}?text=${msg}`;
    window.open(url, '_blank');
    await updateDoc(doc(db, 'orders', order.id), { status: 'Entregue' });
    setEnviandoRecebedor(prev => ({ ...prev, [order.id]: false }));
    setNomeRecebedor(prev => ({ ...prev, [order.id]: '' }));
    toast.success('Pedido marcado como entregue!');
  };

  // Ordenar pedidos por data de criação (mais antigo primeiro) e respeitar filtros aplicados
  const orderedOrders = [...filteredOrders].sort((a, b) => {
    const aTime = a.createdAt?.seconds || 0;
    const bTime = b.createdAt?.seconds || 0;
    return aTime - bTime;
  });

  // Helper para filtrar colunas a renderizar
  const computeStatusesToRender = () =>
    statusFlow.filter((s) => orderedOrders.some((o) => o.status === s) || ['Aguardando', 'DELIVERY_ERROR'].includes(s));

  // Debug log (comentado em produção)
  // console.log('menuItems:', menuItems);

  const entregaLabel = (ord: Order) => {
    const legacy = getTipoEntregaLegacy(ord);
    if (ord.serviceType === 'DELIVERY') return 'Delivery';
    if (ord.serviceType === 'TAKEAWAY') return 'Takeaway';
    if (ord.serviceType === 'DINE_IN') return `Mesa ${ord.tableIdentifier || ''}`;
    return legacy || '-';
  };

  // Estado para deliveries Glovo
  const fetchGlovoDeliveries = useCallback(async () => {
    try {
      const res = await fetch('/api/glovo-list-deliveries');
      let list: GlovoDelivery[] = [];
      try {
        if (res.headers.get('content-type')?.includes('application/json')) {
          const data: unknown = await res.json();
          if (typeof data === 'object' && data !== null && 'deliveries' in data && Array.isArray((data as { deliveries?: unknown }).deliveries)) {
            list = (data as { deliveries: GlovoDelivery[] }).deliveries;
          } else if (Array.isArray(data)) {
            list = data as GlovoDelivery[];
          }
        }
      } catch (parseErr) {
        console.warn('Falha ao analisar resposta Glovo:', parseErr);
      }
      // Sincroniza status dos pedidos com retorno Glovo
      await Promise.all(list.map(async (d: GlovoDelivery) => {
        if (!d.id) return;
        const matchSnap = await getDocs(fq(collection(db, 'orders'), where('glovoDeliveryId', '==', d.id)));
        if (matchSnap.empty) return;
        const orderRef = matchSnap.docs[0].ref;
        let novoStatus: string | null = null;
        if (d.status === 'delivered') novoStatus = 'Entregue';
        else if (d.status === 'canceled') novoStatus = 'DELIVERY_ERROR';
        else if (d.status === 'on_trip' || d.status === 'pickup_complete') novoStatus = 'Em trânsito';
        if (novoStatus) {
          await updateDoc(orderRef, { status: novoStatus });
        }
      }));
    } catch (err) {
      alertError(err, 'Falha ao consultar entregas');
    }
  }, []);

  useEffect(() => {
    if (tab === 'pedidos') {
      fetchGlovoDeliveries();
    }
  }, [tab, fetchGlovoDeliveries]);

  // === Opções de entrega ===
  const [entregaGlovo, setEntregaGlovo] = useState<boolean | null>(null);
  const [loadingEntregaGlovo, setLoadingEntregaGlovo] = useState(true);

  const [entregaProprios, setEntregaProprios] = useState<boolean | null>(null); // Estafetas Próprios
  const [loadingEntregaProprios, setLoadingEntregaProprios] = useState(true);

  // Carregar configurações de entrega (parceiros e próprios)
  useEffect(() => {
    async function fetchDeliverySettings() {
      setLoadingEntregaGlovo(true);
      setLoadingEntregaProprios(true);
      const ref = doc(db, 'config', 'deliverySettings');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setEntregaGlovo(typeof data.entregaGlovo === 'boolean' ? data.entregaGlovo : false);
      } else {
        setEntregaGlovo(false);
      }
      setLoadingEntregaGlovo(false);
      setLoadingEntregaProprios(false);
    }
    fetchDeliverySettings();
  }, []);

  // Agora Uber e Estafetas Próprios podem ficar ativos simultaneamente
  const handleToggleEntregaGlovo = async () => {
    if (entregaGlovo === null) return;
    const novoValorGlovo = !entregaGlovo;
    setLoadingEntregaGlovo(true);
    setEntregaGlovo(novoValorGlovo);
    const ref = doc(db, 'config', 'deliverySettings');
    await setDoc(ref, { entregaGlovo: novoValorGlovo }, { merge: true });
    setLoadingEntregaGlovo(false);
    toast.success(novoValorGlovo ? 'Entrega via Glovo ativada' : 'Entrega via Glovo desativada');
  };

  const handleToggleEntregaProprios = async () => {
    if (entregaProprios === null) return;
    const novoValorProprio = !entregaProprios;
    setLoadingEntregaProprios(true);
    setEntregaProprios(novoValorProprio);
    const ref = doc(db, 'config', 'deliverySettings');
    await setDoc(ref, { entregaProprios: novoValorProprio }, { merge: true });
    setLoadingEntregaProprios(false);
    toast.success(novoValorProprio ? 'Entrega via Estafetas Próprios ativada' : 'Entrega via Estafetas Próprios desativada');
  };

  // ======= Uber Retry =======
  // ...Uber retry removido...

  const [popupOrders, setPopupOrders] = useState<Order[]>([]);

  return (
    <Section className="py-4">
      <h1 className="text-3xl font-extrabold text-primary mb-8">Área Administrativa</h1>
      {/* Status do restaurante e opções de entrega */}
      <div className="flex flex-col gap-4 md:gap-6 mb-8 border border-gold rounded-xl p-4 bg-primary-50">
        {/* Linha 1: Status */}
        <div className="flex flex-col md:flex-row md:items-center gap-2">
          <span className="font-bold text-primary-900 text-sm md:text-base mb-1 md:mb-0">Status do restaurante:</span>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Button
              variant={restauranteStatus === 'aberto' ? 'gold' : 'outline'}
              onClick={() => handleStatusChange('aberto')}
              disabled={statusLoading}
              className="w-full sm:w-auto"
            >
              Aberto
            </Button>
            <Button
              variant={restauranteStatus === 'retirada' ? 'gold' : 'outline'}
              onClick={() => handleStatusChange('retirada')}
              disabled={statusLoading}
              className="w-full sm:w-auto"
            >
              Somente retirada
            </Button>
            <Button
              variant={restauranteStatus === 'fechado' ? 'destructive' : 'outline'}
              onClick={() => handleStatusChange('fechado')}
              disabled={statusLoading}
              className="w-full sm:w-auto"
            >
              Fechado
            </Button>
          </div>
          {statusLoading && <span className="ml-2 text-primary-700 text-sm">Salvando...</span>}
        </div>

        {/* Linha 2: Opções de entrega e taxa */}
        <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
          {/* Glovo */}
          <div className="flex flex-row items-center gap-2">
            <label className="font-bold text-primary-900">Glovo</label>
            <button
              className={`w-14 h-8 flex items-center bg-gray-200 rounded-full p-1 transition-colors duration-300 ${entregaGlovo ? 'bg-green-400' : 'bg-gray-300'} ${loadingEntregaGlovo ? 'opacity-60 cursor-not-allowed' : ''}`}
              onClick={handleToggleEntregaGlovo}
              title="Alternar Glovo"
              type="button"
              disabled={loadingEntregaGlovo || entregaGlovo === null}
            >
              <span className={`w-6 h-6 bg-white rounded-full shadow transform transition-transform duration-300 ${entregaGlovo ? 'translate-x-6' : ''}`}></span>
            </button>
            <span className="text-sm font-semibold text-primary-700">{entregaGlovo === null ? '...' : entregaGlovo ? 'Ativo' : 'Inativo'}</span>
          </div>

          {/* Estafetas Próprios */}
          <div className="flex flex-row items-center gap-2">
            <label className="font-bold text-primary-900">Estafetas Próprios</label>
            <button
              className={`w-14 h-8 flex items-center bg-gray-200 rounded-full p-1 transition-colors duration-300 ${entregaProprios ? 'bg-green-400' : 'bg-gray-300'} ${loadingEntregaProprios ? 'opacity-60 cursor-not-allowed' : ''}`}
              onClick={handleToggleEntregaProprios}
              title="Alternar estafetas próprios"
              type="button"
              disabled={loadingEntregaProprios || entregaProprios === null}
            >
              <span className={`w-6 h-6 bg-white rounded-full shadow transform transition-transform duration-300 ${entregaProprios ? 'translate-x-6' : ''}`}></span>
            </button>
            <span className="text-sm font-semibold text-primary-700">{entregaProprios === null ? '...' : entregaProprios ? 'Ativo' : 'Inativo'}</span>
          </div>

          {/* Repassar taxa */}
          <div className="flex flex-row items-center gap-2">
            <label className="font-bold text-primary-900">Repassar taxa</label>
            <button
              className={`w-14 h-8 flex items-center bg-gray-200 rounded-full p-1 transition-colors duration-300 ${repasseTaxa ? 'bg-green-400' : 'bg-gray-300'} ${repasseLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
              onClick={handleToggleRepasse}
              title="Alternar repasse da taxa de serviço"
              type="button"
              disabled={repasseLoading || repasseTaxa === null}
            >
              <span className={`w-6 h-6 bg-white rounded-full shadow transform transition-transform duration-300 ${repasseTaxa ? 'translate-x-6' : ''}`}></span>
            </button>
            <span className="text-sm font-semibold text-primary-700">{repasseTaxa === null ? '...' : repasseTaxa ? 'Sim' : 'Não'}</span>
          </div>
        </div>
      </div>
      {/* Tabs */}
      <div className="flex gap-2 mb-8">
        <button
          className={`px-4 py-2 rounded-t-lg font-bold border-b-2 transition-all ${tab === 'vendas' ? 'border-gold text-primary bg-primary-50' : 'border-transparent text-primary-700 bg-white hover:bg-primary-50'}`}
          onClick={() => setTab('vendas')}
        >
          Painel de Vendas
        </button>
        <button
          className={`px-4 py-2 rounded-t-lg font-bold border-b-2 transition-all ${tab === 'pedidos' ? 'border-gold text-primary bg-primary-50' : 'border-transparent text-primary-700 bg-white hover:bg-primary-50'}`}
          onClick={() => setTab('pedidos')}
        >
          Painel de Pedidos
        </button>
        <button
          className={`px-4 py-2 rounded-t-lg font-bold border-b-2 transition-all ${tab === 'promocoes' ? 'border-gold text-primary bg-primary-50' : 'border-transparent text-primary-700 bg-white hover:bg-primary-50'}`}
          onClick={() => setTab('promocoes')}
        >
          Promoções
        </button>
        <button
          className={`px-4 py-2 rounded-t-lg font-bold border-b-2 transition-all ${location.pathname === '/admin/produtos' ? 'border-gold text-primary bg-primary-50' : 'border-transparent text-primary-700 bg-white hover:bg-primary-50'}`}
          onClick={() => navigate('/admin/produtos')}
        >
          Produtos
        </button>
        <button
          className={`px-4 py-2 rounded-t-lg font-bold border-b-2 transition-all ${location.pathname === '/admin/cozinha' ? 'border-gold text-primary bg-primary-50' : 'border-transparent text-primary-700 bg-white hover:bg-primary-50'}`}
          onClick={() => navigate('/admin/cozinha')}
        >
          Tela Cozinha
        </button>
      </div>
      {/* Painel de Vendas */}
      {tab === 'vendas' && (
        <>
          {/* StatsPanel removido para evitar duplicidade de cartões */}
          {/* Filtros avançados */}
          <div className="w-full flex flex-wrap gap-4 mb-8">
            <div className="flex-1 min-w-[180px] bg-white border-2 border-gold rounded-xl shadow-lg p-4 flex flex-col gap-2 items-start">
              <label className="text-xs font-bold text-primary-900 flex items-center gap-1"><CalendarIcon size={16}/> Data início</label>
              <Input type="date" value={dateStart} onChange={e => setDateStart(e.target.value)} className="w-full" />
            </div>
            <div className="flex-1 min-w-[180px] bg-white border-2 border-gold rounded-xl shadow-lg p-4 flex flex-col gap-2 items-start">
              <label className="text-xs font-bold text-primary-900 flex items-center gap-1"><CalendarIcon size={16}/> Data fim</label>
              <Input type="date" value={dateEnd} onChange={e => setDateEnd(e.target.value)} className="w-full" />
            </div>
            <div className="flex-1 min-w-[180px] bg-white border-2 border-gold rounded-xl shadow-lg p-4 flex flex-col gap-2 items-start">
              <label className="text-xs font-bold text-primary-900 flex items-center gap-1"><Filter size={16}/> Produto</label>
              <select value={productFilter} onChange={e => setProductFilter(e.target.value)} className="w-full border rounded-lg p-2">
                <option value="">Todos</option>
                {allProducts.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[150px] bg-white border-2 border-gold rounded-xl shadow-lg p-4 flex flex-col gap-2 items-start">
              <label className="text-xs font-bold text-primary-900 flex items-center gap-1"><Filter size={16}/> Pagamento</label>
              <select value={paymentFilter} onChange={e => setPaymentFilter(e.target.value)} className="w-full border rounded-lg p-2">
                <option value="">Todos</option>
                {allPayments.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[150px] bg-white border-2 border-gold rounded-xl shadow-lg p-4 flex flex-col gap-2 items-start">
              <label className="text-xs font-bold text-primary-900 flex items-center gap-1"><Filter size={16}/> Status</label>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-full border rounded-lg p-2">
                <option value="">Todos</option>
                {allStatuses.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[150px] bg-white border-2 border-gold rounded-xl shadow-lg p-4 flex flex-col gap-2 items-start">
              <label className="text-xs font-bold text-primary-900 flex items-center gap-1"><Filter size={16}/> Entrega</label>
              <select value={deliveryFilter} onChange={e => setDeliveryFilter(e.target.value)} className="w-full border rounded-lg p-2">
                <option value="">Todos</option>
                {deliveryOptions.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[200px] bg-white border-2 border-gold rounded-xl shadow-lg p-4 flex flex-col gap-2 items-start">
              <label className="text-xs font-bold text-primary-900 flex items-center gap-1"><Search size={16}/> Cliente</label>
              <div className="relative w-full">
                <Input type="text" placeholder="Buscar cliente..." value={searchCliente} onChange={e => setSearchCliente(e.target.value)} className="w-full pl-8 pr-8" />
                <Search size={16} className="absolute left-2 top-1/2 -translate-y-1/2 text-primary-400"/>
                {searchCliente && (
                  <button className="absolute right-2 top-1/2 -translate-y-1/2 text-primary-700 hover:text-gold" onClick={()=>setSearchCliente('')}><XCircle size={18} /></button>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-1 justify-end min-w-[120px]">
              <button className="flex items-center gap-1 px-3 py-2 rounded-lg bg-gold text-primary-900 font-bold hover:bg-primary hover:text-white transition shadow border-2 border-gold" onClick={()=>{
                setDateStart(''); setDateEnd(''); setProductFilter(''); setPaymentFilter(''); setStatusFilter(''); setDeliveryFilter(''); setSearchCliente('');
              }}><XCircle size={18}/> Limpar</button>
            </div>
          </div>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 mb-10">
            <div className="bg-primary text-white rounded-2xl p-8 shadow-lg flex flex-col items-center border-2 border-gold animate-fade-in">
              <BarChart2 size={36} className="mb-2 text-gold" />
              <span className="text-3xl font-extrabold">{loading ? <Skeleton width={40} /> : totalPedidos}</span>
              <span className="mt-2 text-sm font-semibold uppercase tracking-wider">Pedidos</span>
            </div>
            <div className="bg-gold text-primary-900 rounded-2xl p-8 shadow-lg flex flex-col items-center border-2 border-gold animate-fade-in">
              <DollarSign size={36} className="mb-2 text-primary-900" />
              <span className="text-3xl font-extrabold">{loading ? <Skeleton width={60} /> : `€ ${faturamento.toFixed(2)}`}</span>
              <span className="mt-2 text-sm font-semibold uppercase tracking-wider">Faturamento</span>
            </div>
            <div className="bg-primary-50 text-primary-900 rounded-2xl p-8 shadow-lg flex flex-col items-center border-2 border-gold animate-fade-in">
              <Users size={36} className="mb-2 text-primary-900" />
              <span className="text-3xl font-extrabold">{loading ? <Skeleton width={40} /> : `€ ${ticketMedio.toFixed(2)}`}</span>
              <span className="mt-2 text-sm font-semibold uppercase tracking-wider">Ticket Médio</span>
            </div>
            <div className="bg-primary-50 text-primary-900 rounded-2xl p-8 shadow-lg flex flex-col items-center border-2 border-gold animate-fade-in">
              <Star size={36} className="mb-2 text-gold" />
              <span className="text-3xl font-extrabold">{loading ? <Skeleton width={40} /> : (() => {
                const nomeMaisVendido = pedidosPorProduto[0]?.nome;
                const produtoMaisVendido = menuItems.find(m => m.nome === nomeMaisVendido);
                return (produtoMaisVendido?.categoria ? produtoMaisVendido.categoria + ' de ' : '') + (nomeMaisVendido || '-');
              })()}</span>
              <span className="mt-2 text-sm font-semibold uppercase tracking-wider">Mais vendido</span>
            </div>
          </div>
          {/* Gráficos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div className="bg-white rounded-xl shadow p-6">
              <h2 className="text-xl font-bold mb-4">Faturamento por dia</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={faturamentoChartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#f4a55d" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-white rounded-xl shadow p-6">
              <h2 className="text-xl font-bold mb-4">Pedidos por forma de pagamento</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={pedidosPorPagamento} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="forma" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="quantidade" fill="#FFD700" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          {/* Tabela detalhada */}
          <div className="bg-white rounded-xl shadow p-6 overflow-x-auto">
            <h2 className="text-xl font-bold mb-4">Pedidos Detalhados</h2>
            <div className="flex justify-end mb-2">
              <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white font-bold hover:bg-gold hover:text-primary-900 transition shadow border-2 border-gold" onClick={()=>{
                // Exportação CSV simples
                const csv = [
                  ['Data','Cliente','Produtos','Bruto','Taxa (14,56%)','Líquido','Pagamento','Status','Entrega'],
                  ...filteredOrders.map(o => [
                    o.createdAt ? format(new Date(o.createdAt.seconds * 1000), 'dd/MM/yyyy HH:mm') : '-',
                    o.cliente?.nome,
                    o.pratos?.map(p => (p.categoria ? p.categoria + ' de ' : '') + p.nome).join(', '),
                    o.total.toFixed(2),
                    (typeof o.taxa === 'number' ? o.taxa : (o.total*0.1456)).toFixed(2),
                    (o.total - (typeof o.taxa === 'number' ? o.taxa : o.total*0.1456)).toFixed(2),
                    o.formaPagamento || '-',
                    o.status,
                    entregaLabel(o)
                  ])
                ].map(row => row.map(String).join(';')).join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'pedidos.csv';
                a.click();
                URL.revokeObjectURL(url);
              }}><Download size={18}/> Exportar CSV</button>
            </div>
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-primary-50">
                  <th className="p-2 text-left">Data</th>
                  <th className="p-2 text-left">Cliente</th>
                  <th className="p-2 text-left">Produtos</th>
                  <th className="p-2 text-left">Bruto</th>
                  <th className="p-2 text-left">Taxa (14,56%)</th>
                  <th className="p-2 text-left">Líquido</th>
                  <th className="p-2 text-left">Pagamento</th>
                  <th className="p-2 text-left">Status</th>
                  <th className="p-2 text-left">Entrega</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map(o => (
                  <tr key={o.id} className="border-b hover:bg-primary-50 transition">
                    <td className="p-2">{o.createdAt ? format(new Date(o.createdAt.seconds * 1000), 'dd/MM/yyyy HH:mm') : '-'}</td>
                    <td className="p-2">{o.cliente?.nome}</td>
                    <td className="p-2">{o.pratos?.map(p => (p.categoria ? p.categoria + ' de ' : '') + p.nome).join(', ')}</td>
                    <td className="p-2">€ {o.total.toFixed(2)}</td>
                    <td className="p-2">
                      € { (typeof o.taxa === 'number' ? o.taxa : (o.total*0.1456)).toFixed(2) }
                    </td>
                    <td className="p-2">€ {(o.total - (typeof o.taxa === 'number' ? o.taxa : o.total*0.1456)).toFixed(2)}</td>
                    <td className="p-2">{o.formaPagamento || '-'}</td>
                    <td className="p-2">{o.status}</td>
                    <td className="p-2">{entregaLabel(o)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {/* Painel de Pedidos */}
      {tab === 'pedidos' && (
        <div className="bg-white rounded-2xl shadow-xl p-6 overflow-x-auto">
          <h2 className="text-2xl font-bold mb-6 text-primary">Acompanhamento de Pedidos</h2>
          {/* Seção de pedidos Glovo pode ser adicionada aqui, se necessário */}
          {/* Abas de Serviço */}
          <div className="flex gap-3 mb-6">
            {[
              { key: 'mesas', label: 'Mesas Abertas' },
              { key: 'delivery', label: 'Delivery' },
              { key: 'takeaway', label: 'Takeaway' },
              { key: 'todos', label: 'Todos' },
            ].map(t => (
              <button key={t.key} className={`px-4 py-2 rounded-full font-bold border-2 ${serviceTab === t.key ? 'bg-primary text-white border-primary shadow' : 'bg-white text-primary border-primary-200 hover:border-gold'}`} onClick={() => setServiceTab(t.key as typeof serviceTab)}>{t.label}</button>
            ))}
          </div>
          {serviceTab === 'mesas' && (
            <MesasAbertasCards orders={orders} />
          )}
          {/* Quadro de status apenas para Delivery/Takeaway/Todos */}
          {serviceTab !== 'mesas' && (
            <>
              {loading ? (
                <Skeleton count={4} height={120} className="mb-2" />
              ) : orderedOrders.length === 0 ? (
                <p className="text-primary-700">Nenhum pedido encontrado.</p>
              ) : (
                <div className="overflow-x-auto">
                <div className="flex gap-6 min-w-[900px]">
                  {/* Renderiza apenas colunas que tenham pedidos ou sejam críticas (Aguardando, DELIVERY_ERROR) */}
                  {computeStatusesToRender().map((status) => (
                    <div key={status} className="flex-1 min-w-[260px]">
                      <div className={`text-lg font-bold mb-4 px-2 py-1 rounded-t-xl border-b-4 ${statusColor(status)}`}>{statusLabels[status] ?? status}</div>
                      <div className="flex flex-col gap-4">
                        {orderedOrders.filter(o => o.status === status).length === 0 ? (
                          <div className="text-primary-300 text-sm text-center py-8">Nenhum pedido</div>
                        ) : (
                          orderedOrders.filter(o => o.status === status).map((o) => (
                            <div key={o.id} className={`bg-white border-l-4 ${statusColor(o.status)} rounded-xl p-4 shadow-lg flex flex-col gap-2 transition-all group mb-4`}>
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex flex-col gap-0.5">
                                  <span className="font-semibold text-primary-900 truncate">{o.cliente?.nome || 'Cliente'}</span>
                                  <span className="text-xs text-primary-700 opacity-70">{o.createdAt ? new Date(o.createdAt.seconds * 1000).toLocaleString('pt-PT') : ''}</span>
                                </div>
                                <StatusBadge status={o.status} />
                              </div>
                              <div className="flex flex-wrap gap-2 items-center text-sm mb-1">
                                <span className="font-bold text-gold">€ {o.total.toFixed(2)}</span>
                                <span className="text-primary-900 truncate">{o.pratos?.map(p => (p.categoria ? p.categoria + ' de ' : '') + p.nome).join(', ')}</span>
                              </div>
                              <div className="grid grid-cols-1 text-xs text-primary-900 mt-1 mb-1">
                                <span><b>Telefone:</b> {o.cliente && o.cliente.telefone ? o.cliente.telefone : '-'}</span>
                                <span><b>Endereço:</b> {o.cliente && o.cliente.endereco ? o.cliente.endereco : '-'}</span>
                                <span><b>Tipo de Entrega:</b> {entregaLabel(o)}</span>
                              </div>
                              {/* Motivo do cancelamento */}
                              {o.status === 'Cancelado' && o.motivoCancelamento && (
                                <div className="bg-red-50 border-l-4 border-red-400 rounded p-2 text-red-800 text-xs font-semibold mb-1">
                                  <span className="font-bold">Motivo do cancelamento:</span> {o.motivoCancelamento}
                                </div>
                              )}
                              <div className="flex flex-wrap gap-2 mt-2">
                                {o.status === 'Aceite' && (
                                  <Button size="sm" variant="outline" className="font-bold" onClick={() => handleReceberNaEntrega(o)}>
                                    Receber na Entrega
                                  </Button>
                                )}
                                {o.status !== 'Entregue' && o.status !== 'Cancelado' && o.status !== 'Em trânsito' && o.status !== 'DELIVERY_ERROR' && (
                                  <Button size="sm" className="bg-gold text-primary-900 hover:bg-primary hover:text-white font-bold px-3 py-1 rounded-full shadow flex items-center gap-1 min-w-[110px]" onClick={() => handleAdvance(o)} title="Avançar status do pedido">
                                    <ArrowRight size={16} /> <span className="hidden sm:inline">Avançar</span>
                                  </Button>
                                )}
                                {/* Botão de retry removido pois função não existe */}
                                {o.status !== 'Cancelado' && o.status !== 'Entregue' && (
                                  <Button size="sm" variant="destructive" className="flex items-center gap-1 min-w-[110px]" onClick={() => setCancelModal({ open: true, order: o })} title="Cancelar pedido">
                                    <XCircle size={16} /> <span className="hidden sm:inline">Cancelar</span>
                                  </Button>
                                )}
                                <Button size="sm" variant="outline" className="flex items-center gap-1 min-w-[110px]" onClick={() => setSelectedOrder(o)} title="Imprimir comprovativo">
                                  <Printer size={16} /> <span className="hidden sm:inline">Imprimir</span>
                                </Button>
                              </div>
                              {o.status === 'Em trânsito' && (
                                <div className="flex flex-col gap-2 mt-2">
                                  <label className="font-semibold text-primary-900 mb-1" htmlFor={`recebedor-${o.id}`}>Nome de quem recebeu o pedido</label>
                                  <input
                                    id={`recebedor-${o.id}`}
                                    type="text"
                                    value={nomeRecebedor[o.id] || ''}
                                    onChange={e => setNomeRecebedor(prev => ({ ...prev, [o.id]: e.target.value }))}
                                    placeholder="Ex: João Silva"
                                    className="border rounded px-3 py-2 text-sm focus:border-gold focus:ring-2 focus:ring-gold transition"
                                  />
                                  <Button
                                    size="sm"
                                    variant="gold"
                                    disabled={!nomeRecebedor[o.id] || enviandoRecebedor[o.id]}
                                    onClick={async () => { await handleConfirmarRecebedor(o); }}
                                    className="w-full"
                                  >
                                    Enviar confirmação ao cliente e concluir entrega
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                  </div>
                </div>
              )}
            </>
          )}
          {/* Modal de cancelamento */}
          {cancelModal.open && cancelModal.order && (
            <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
              <div className="bg-white rounded-xl shadow-lg p-6 max-w-md w-full relative">
                <button className="absolute top-2 right-2 text-primary-700" onClick={() => setCancelModal({ open: false, order: null })}>&times;</button>
                <h2 className="text-xl font-bold mb-4 text-primary">Cancelar Pedido</h2>
                <p className="mb-2">Informe o motivo do cancelamento para o cliente:</p>
                <textarea
                  className="w-full border-2 border-primary-100 rounded-lg p-3 focus:border-gold focus:ring-2 focus:ring-gold transition text-lg min-h-[60px] mb-4"
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  placeholder="Motivo do cancelamento"
                  maxLength={200}
                />
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setCancelModal({ open: false, order: null })}>Fechar</Button>
                  <Button variant="destructive" onClick={() => handleCancelOrder(cancelModal.order!, cancelReason)} disabled={!cancelReason.trim()} isLoading={false}>
                    Cancelar Pedido
                  </Button>
                </div>
              </div>
            </div>
          )}
          {/* Modal de impressão do cupom */}
          {selectedOrder && (
            <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
              <div className="bg-white rounded-xl shadow-lg p-6 max-w-md w-full relative">
                <button className="absolute top-2 right-2 text-primary-700" onClick={() => setSelectedOrder(null)}>&times;</button>
                <div ref={printRef}>
                  {/* @ts-expect-error: OrderReceipt aceita cliente opcional */}
                  <OrderReceipt order={selectedOrder} id={selectedOrder.id} />
                </div>
                <div className="mt-4 flex gap-2 no-print">
                  <Button onClick={handlePrint} variant="gold">Imprimir</Button>
                  <Button variant="outline" onClick={() => setSelectedOrder(null)}>Fechar</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {/* Painel de Promoções */}
      {tab === 'promocoes' && (
        <div className="bg-white rounded-2xl shadow-xl p-6 max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold mb-6 text-primary">Cadastrar Promoção</h2>
          <form className="space-y-4" onSubmit={handlePromoSubmit}>
            <div>
              <label className="font-semibold text-primary-900">Título da promoção</label>
              <Input value={promoForm.title} onChange={e => setPromoForm(f => ({ ...f, title: e.target.value }))} className="mt-1" required />
            </div>
            <div>
              <label className="font-semibold text-primary-900">Itens da promoção</label>
              <div className="flex flex-wrap gap-2 mt-2">
                {menuItems.map(item => (
                  (item.prices?.P !== undefined || item.prices?.G !== undefined)
                    ? [
                        item.prices?.P !== undefined && (
                          <button type="button" key={item.id + '-P'} className={`px-3 py-1 rounded-full border-2 font-semibold text-sm transition-all ${promoForm.items.find(i => i.id === item.id + '-P') ? 'bg-gold text-primary-900 border-gold shadow' : 'bg-white text-primary-900 border-primary-100 hover:bg-gold/30'}`} onClick={() => handleAddPromoItem({ id: item.id + '-P', nome: (item.categoria ? item.categoria + ' de ' : '') + item.nome + ' (P)', preco: Number(item.prices?.P) })} disabled={!!promoForm.items.find(i => i.id === item.id + '-P')}>
                            {item.categoria ? item.categoria + ' de ' : ''}{item.nome} (P) <span className="text-xs text-primary-700">€{typeof item.prices?.P === 'number' ? item.prices?.P.toFixed(2) : '—'}</span>
                          </button>
                        ),
                        item.prices?.G !== undefined && (
                          <button type="button" key={item.id + '-G'} className={`px-3 py-1 rounded-full border-2 font-semibold text-sm transition-all ${promoForm.items.find(i => i.id === item.id + '-G') ? 'bg-gold text-primary-900 border-gold shadow' : 'bg-white text-primary-900 border-primary-100 hover:bg-gold/30'}`} onClick={() => handleAddPromoItem({ id: item.id + '-G', nome: (item.categoria ? item.categoria + ' de ' : '') + item.nome + ' (G)', preco: Number(item.prices?.G) })} disabled={!!promoForm.items.find(i => i.id === item.id + '-G')}>
                            {item.categoria ? item.categoria + ' de ' : ''}{item.nome} (G) <span className="text-xs text-primary-700">€{typeof item.prices?.G === 'number' ? item.prices?.G.toFixed(2) : '—'}</span>
                          </button>
                        )
                      ].filter(Boolean)
                    : (
                      <button type="button" key={item.id} className={`px-3 py-1 rounded-full border-2 font-semibold text-sm transition-all ${promoForm.items.find(i => i.id === item.id) ? 'bg-gold text-primary-900 border-gold shadow' : 'bg-white text-primary-900 border-primary-100 hover:bg-gold/30'}`} onClick={() => handleAddPromoItem({ id: item.id, nome: (item.categoria ? item.categoria + ' de ' : '') + item.nome, preco: item.preco })} disabled={!!promoForm.items.find(i => i.id === item.id)}>
                        {item.categoria ? item.categoria + ' de ' : ''}{item.nome} <span className="text-xs text-primary-700">€{typeof item.preco === 'number' ? item.preco.toFixed(2) : '—'}</span>
                      </button>
                    )
                ))}
              </div>
              {promoForm.items.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {promoForm.items.map(i => (
                    <span key={i.id} className="inline-flex items-center bg-primary-50 text-primary-900 px-3 py-1 rounded-full text-sm font-semibold border border-gold">
                      {i.nome} <span className="ml-2 text-xs text-primary-700">€{typeof i.preco === 'number' ? i.preco.toFixed(2) : '—'}</span>
                      <button type="button" className="ml-2 text-red-600 hover:text-red-800" onClick={() => handleRemovePromoItem(i.id)}>&times;</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2 mt-4 mb-2 p-4 bg-primary-50 rounded-xl border border-gold">
              <div className="flex justify-between font-semibold text-black">
                <span>Total dos itens:</span>
                <span>€ {promoTotal.toFixed(2)}</span>
              </div>
              <div className="flex flex-col md:flex-row md:items-center gap-2">
                <span className="font-semibold text-primary-900">Desconto aplicado:</span>
                <div className="flex gap-2 items-center mt-1">
                  <Input type="number" value={promoForm.discount} onChange={e => setPromoForm(f => ({ ...f, discount: Number(e.target.value) }))} className="w-28 rounded-lg px-3 py-2 border-2 border-primary-100 focus:border-gold focus:ring-2 focus:ring-gold transition" min={0} max={promoForm.discountType === 'percentual' ? 100 : promoTotal} step={0.01} placeholder={promoForm.discountType === 'percentual' ? 'Desconto (%)' : 'Desconto (€)'} />
                  <select value={promoForm.discountType} onChange={e => setPromoForm(f => ({ ...f, discountType: e.target.value as 'valor' | 'percentual' }))} className="appearance-none border-2 border-primary-100 rounded-lg px-3 py-2 ml-3 focus:border-gold focus:ring-2 focus:ring-gold transition text-base w-16">
                    <option value="valor">€</option>
                    <option value="percentual">%</option>
                  </select>
                </div>
                <span className="text-black ml-2">Desconto aplicado: {promoForm.discountType === 'percentual' ? descontoAplicado.toFixed(2) + ' € (' + promoForm.discount + '%)' : descontoAplicado.toFixed(2) + ' €'}</span>
              </div>
              <div className="flex justify-between font-bold text-lg text-black">
                <span>Valor promocional:</span>
                <span>€ {promoPrice.toFixed(2)}</span>
              </div>
            </div>
            <div>
              <label className="font-semibold text-primary-900">Validade</label>
              <Input type="date" value={promoForm.validUntil} onChange={e => setPromoForm(f => ({ ...f, validUntil: e.target.value }))} className="mt-1" required />
            </div>
            <Button type="submit" className="w-full mt-2" variant="gold">Cadastrar Promoção</Button>
          </form>
          <h3 className="text-xl font-bold mt-10 mb-4 text-primary">Promoções cadastradas</h3>
          {loadingPromos ? <Skeleton count={2} height={60} /> : promotions.length === 0 ? <p className="text-primary-700">Nenhuma promoção cadastrada.</p> : (
            <div className="space-y-4">
              {promotions.map(promo => (
                <div key={promo.id} className="bg-primary-50 border-l-4 border-gold rounded-xl p-4 shadow flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-primary-900 text-lg">{promo.title}</span>
                    <span className="text-xs text-primary-700">Válido até: {promo.validUntil}</span>
                    <label className="flex items-center gap-1 cursor-pointer select-none ml-2">
                      <input type="checkbox" checked={!!promo.active} onChange={() => handleToggleActive(promo)} className="form-checkbox h-5 w-5 text-gold border-primary-200 rounded focus:ring-gold" />
                      <span className={`text-xs font-semibold ${promo.active ? 'text-green-700' : 'text-red-700'}`}>{promo.active ? 'Ativa' : 'Inativa'}</span>
                    </label>
                    <Button size="sm" variant="outline" className="ml-2" onClick={() => handleEditPromotion(promo)}>Editar</Button>
                    <Button size="sm" variant="destructive" className="ml-2" onClick={() => handleDeletePromotion(promo.id!)}>Excluir</Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Array.isArray(promo.items) && promo.items.length > 0 ? promo.items.map((i: { id: string; name: string; price: number }) => {
                      const baseId = i.id.replace(/-(P|G)$/,'');
                      const found = menuItems.find((m) => m.id === baseId);
                      const nomeCompleto = found ? `${found.categoria ? found.categoria + ' de ' : ''}${found.nome}${i.id.endsWith('-P') ? ' (P)' : i.id.endsWith('-G') ? ' (G)' : ''}` : i.name;
                      return (
                        <span key={i.id} className="inline-flex items-center bg-white text-primary-900 px-3 py-1 rounded-full text-xs font-semibold border border-gold">
                          {nomeCompleto}
                          <span className="ml-1 text-primary-700">€{typeof i.price === 'number' ? i.price.toFixed(2) : '—'}</span>
                        </span>
                      );
                    }) : <span className="text-primary-400 italic">Nenhum item</span>}
                  </div>
                  <div className="flex gap-4 mt-2">
                    <span className="font-bold text-gold">Promo: €{typeof promo.promoPrice === 'number' ? promo.promoPrice.toFixed(2) : '—'}</span>
                    {promo.discount > 0 && <span className="font-bold text-primary-700">Desconto: {promo.discount}%</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Popup de novos pedidos */}
      {popupOrders.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border-2 border-gold shadow-2xl max-w-sm w-full p-6 flex flex-col gap-4 animate-bounce-in">
            <div className="flex justify-between items-start">
              <h3 className="text-xl font-extrabold text-primary">Novo Pedido!</h3>
              <button onClick={()=>setPopupOrders([])} className="text-primary hover:text-red-500"><X size={20}/></button>
            </div>
            {popupOrders[0] && (
              <div className="space-y-2">
                <p className="font-semibold text-primary-900">Cliente: {popupOrders[0].cliente?.nome || '—'}</p>
                <p className="text-primary-700">Total: € {popupOrders[0].total.toFixed(2)}</p>
                <ul className="list-disc pl-5 text-sm text-primary-700 max-h-32 overflow-y-auto">
                  {/** Desativa regra de any para itens vindos do firebase */}
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {popupOrders[0].pratos?.map((p,i)=>(<li key={i}>{(p as any).quantidade ?? 1}x {p.nome}</li>))}
                </ul>
              </div>
            )}
            <div className="flex gap-3 mt-4">
              <Button className="flex-1" variant="gold" onClick={async()=>{
                const ord = popupOrders[0];
                if(!ord) return;
                await updateDoc(doc(db,'orders',ord.id),{status:'Aceite'});
                setPopupOrders(p=>p.slice(1));
              }}>Aceitar</Button>
              <Button className="flex-1" variant="destructive" onClick={async()=>{
                const ord = popupOrders[0];
                if(!ord) return;
                await updateDoc(doc(db,'orders',ord.id),{status:'CANCELLED'});
                setPopupOrders(p=>p.slice(1));
              }}>Cancelar</Button>
            </div>
          </div>
        </div>
      )}
    </Section>
  );
};