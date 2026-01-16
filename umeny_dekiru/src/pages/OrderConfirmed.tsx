import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState, useRef } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { db } from '../lib/firebase';
import { glovoCreateOrder } from '../lib/services';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

interface Order {
  cliente: {
    nome: string;
    telefone: string;
    endereco: string;
  };
  serviceType?: string;
  status: string;
  pratos: { nome: string; preco: number }[];
  total: number;
  createdAt?: { seconds: number };
  tableIdentifier?: string;
  trocoPara?: number | null;
}

export const OrderReceipt = ({ order, id }: { order: Order, id: string }) => {
  const { t } = useTranslation();
  const date = order.createdAt ? new Date(order.createdAt.seconds * 1000) : new Date();
  return (
    <div className="max-w-md w-full border p-6 space-y-2 print:border-0 bg-white rounded-xl shadow">
      <div className="flex flex-col items-center mb-2">
        <h1 className="text-2xl font-extrabold text-primary text-center">{t('orderConfirmed.title')}</h1>
        <p className="text-center text-sm text-primary-700">Comprovativo de Pedido</p>
      </div>
      <hr />
      <div className="flex flex-col gap-1 text-primary-900">
        <span><b>Pedido:</b> {id?.slice(-6).toUpperCase()}</span>
        <span><b>Data:</b> {date.toLocaleString('pt-PT')}</span>
        <span><b>Cliente:</b> {order.cliente?.nome}</span>
        <span><b>Telemóvel:</b> {order.cliente?.telefone}</span>
        <span><b>Morada:</b> {order.cliente?.endereco}</span>
        <span><b>Atendimento:</b> {order.serviceType === 'DINE_IN' ? `Comer no Local (${order.tableIdentifier || 'Mesa'})` : order.serviceType === 'TAKEAWAY' ? 'Takeaway' : 'Entrega ao domicílio'}</span>
        <span><b>Estado:</b> {order.status}</span>
        {typeof order.trocoPara === 'number' && order.trocoPara > 0 && (
          <span><b>Troco para:</b> € {order.trocoPara.toFixed(2)} (Levar € {Math.max(order.trocoPara - order.total, 0).toFixed(2)} de troco)</span>
        )}
      </div>
      {order.serviceType === 'DINE_IN' && (
        <>
          <hr />
          <div className="border border-primary-100 rounded-lg p-2 bg-primary-50">
            <p className="font-semibold text-primary-900 text-sm mb-1">Opções de pagamento (selecionar):</p>
            <p className="text-sm text-primary-900">☐ O pedido só será concluído e enviado para a cozinha após confirmação de pagamento.</p>
            <p className="text-sm text-primary-900">☐ O pedido será enviado para a cozinha e no final fecha a conta.</p>
          </div>
        </>
      )}
      <hr />
      <ul className="text-sm space-y-1">
        {order.pratos?.map((i, idx) => (
          <li key={idx} className="flex justify-between">
            <span>{i.nome}</span>
            <span>€ {i.preco.toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <hr />
      <p className="font-extrabold text-right text-lg">{t('checkout.total')}: € {order.total.toFixed(2)}</p>
    </div>
  );
};

export const OrderConfirmed = () => {
  const { id: idParam } = useParams();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const sessionId = queryParams.get('session_id');

  // Recupera de localStorage caso não haja param/query
  const storedId = typeof window !== 'undefined' ? localStorage.getItem('lastOrderId') || '' : '';

  // Prioridade: param > query > localStorage
  const id = idParam || sessionId || storedId;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const prevStatus = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    // Usa listener em tempo-real; garante que quando webhook salvar o pedido nós recebemos a atualização
    const unsub = onSnapshot(doc(db, 'orders', id), async (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Order & { deliveryProvider?: string; glovoOrderCreated?: boolean; endereco?: any; email?: string; };
        setOrder(data);
        if (prevStatus.current !== 'Pagamento Confirmado' && data.status === 'Pagamento Confirmado') {
          toast.success('Pagamento confirmado! O seu pedido está a ser preparado.');
          // Se for delivery Glovo e ainda não criado, chama glovoCreateOrder
          if (data.serviceType === 'DELIVERY' && (data.deliveryProvider === 'GLOVO' || data.deliveryProvider === undefined) && !data.glovoOrderCreated) {
            try {
              await glovoCreateOrder({
                name: data.cliente?.nome || '',
                phone: data.cliente?.telefone || '',
                email: data.email || '',
                address: {
                  rawAddress: data.endereco?.rua + ', ' + data.endereco?.numero + ', ' + data.endereco?.bairro + ', ' + data.endereco?.cidade + ', ' + data.endereco?.distrito + ', ' + data.endereco?.codigoPostal + ', PT',
                },
                manifest: data.pratos?.map((p: any) => `${p.nome} x1`).join(', '),
                items: data.pratos,
                deliveryFee: data.total || 0,
                // quoteId pode ser adicionado se salvo no pedido
              });
              // Opcional: atualizar pedido no Firestore para marcar como criado
              // await updateDoc(doc(db, 'orders', id), { glovoOrderCreated: true });
            } catch (err: any) {
              toast.error('Erro ao criar pedido na Glovo: ' + (err?.message || 'Tente novamente.'));
            }
          }
        }
        prevStatus.current = data.status;
      }
      setLoading(false);
    });

    return () => unsub();
  }, [id]);

  // Ao obter ID válido, salvar para visitas futuras
  useEffect(() => {
    if (id) {
      try {
        localStorage.setItem('lastOrderId', id);
      } catch {
        // ignore persistence errors (e.g., quota exceeded)
      }
    }
  }, [id]);

  if (loading) {
    return <div className="h-screen flex items-center justify-center">A carregar pedido...</div>;
  }

  if (!order) {
    return (
      <div className="h-screen flex flex-col items-center justify-center space-y-4">
        <p className="text-xl">Pedido não encontrado.</p>
        <Link to="/">
          <Button>Voltar ao Início</Button>
        </Link>
      </div>
    );
  }

  const printReceipt = () => {
    window.print();
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 print:p-0 bg-primary-50">
      <OrderReceipt order={order} id={id || ''} />
      <div className="mt-4 flex gap-2 no-print">
        <Button onClick={printReceipt} variant="gold">Imprimir</Button>
        <Link to="/">
          <Button variant="outline">Voltar ao início</Button>
        </Link>
      </div>
    </div>
  );
}; 