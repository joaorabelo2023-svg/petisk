import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format } from 'date-fns';
import type { RestauranteStatus } from '../lib/services';
import { useTranslation } from 'react-i18next';

interface Order {
  id: string;
  cliente?: { nome?: string };
  createdAt?: { seconds: number };
  pratos?: { nome: string; quantidade?: number; categoria?: string }[];
  status: string;
  serviceType?: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  tableIdentifier?: string | null;
}

export const KitchenDisplay = () => {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusRestaurante, setStatusRestaurante] = useState<RestauranteStatus>('fechado');

  const STATUSES = [
    t('kitchen.newOrders'),
    t('kitchen.accepted'),
    t('kitchen.paymentConfirmed'),
    t('kitchen.inProgress'),
    t('kitchen.ready'),
  ];

  // Escuta status restaurante
  useEffect(()=>{
    const unsub = onSnapshot(doc(db,'config','statusRestaurante'),(snap)=>{
      if(snap.exists()){
        setStatusRestaurante((snap.data().status as RestauranteStatus) || 'fechado');
      }
    });
    return unsub;
  },[]);

  useEffect(() => {
    // escuta em tempo-real apenas pedidos não entregues/cancelados
    const q = query(collection(db, 'orders'), where('status', 'in', STATUSES));
    const unsub = onSnapshot(q, (snap) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list: Order[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
      setOrders(list);
    });
    return unsub;
  }, []);

  const grouped = STATUSES.map((s) => ({
    status: s,
    orders: orders.filter((o) => o.status === s).sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)),
  }));

  return (
    <div className="min-h-screen bg-black text-white overflow-hidden">
      <div className="bg-primary py-4 flex flex-col items-center gap-2">
        <h1 className="text-4xl font-extrabold">{t('kitchen.title')}</h1>
        <span className={`inline-flex items-center gap-2 px-4 py-1 rounded-full text-sm font-bold ${statusRestaurante==='aberto'?'bg-green-500':statusRestaurante==='retirada'?'bg-yellow-400 text-primary-900':'bg-red-500'}`}>
          {statusRestaurante==='aberto'?`🟢 ${t('home.status.open')}`:statusRestaurante==='retirada'?`🟡 ${t('home.status.open')} (${t('common.pickup')})`:`🔴 ${t('home.status.closed')}`}
        </span>
      </div>
      <div className="overflow-x-auto h-[calc(100vh-64px)]">
        <div className="flex gap-6 px-6 min-w-[1200px]">
          {grouped.map(({ status, orders }) => (
            <div key={status} className="flex-1 min-w-[220px]">
              <h2 className="text-2xl font-bold mb-4 text-center bg-primary-900 py-2 rounded-lg shadow-lg">
                {status}
              </h2>
              <div className="flex flex-col gap-4 overflow-y-auto max-h-[calc(100vh-160px)] pr-2">
                {orders.length === 0 && (
                  <div className="text-center text-primary-400">—</div>
                )}
                {orders.map((o) => (
                  <div key={o.id} className="bg-primary-800 rounded-xl p-4 shadow-lg flex flex-col gap-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="font-bold">{o.cliente?.nome || 'Cliente'}</span>
                      <span className="font-mono text-xs opacity-70">
                        {o.createdAt ? format(new Date(o.createdAt.seconds * 1000), 'HH:mm') : ''}
                      </span>
                    </div>
                    {/* Tipo de serviço */}
                    {o.serviceType && (
                      <span className="text-xs font-semibold bg-gold text-primary-900 px-2 py-0.5 rounded-full self-start">
                        {o.serviceType=== 'DELIVERY' ? 'Delivery' : o.serviceType=== 'TAKEAWAY' ? 'Takeaway' : `Mesa ${o.tableIdentifier||''}`}
                      </span>
                    )}
                    {/* Categorias */}
                    {o.pratos && (
                      <div className="flex flex-wrap gap-1">
                        {Array.from(new Set(o.pratos.map(p=>p.categoria).filter(Boolean))).map((c,idx)=>(
                          <span key={idx} className="text-xs bg-primary-700 px-2 py-0.5 rounded-full">{c}</span>
                        ))}
                      </div>
                    )}
                    <ul className="text-sm leading-snug">
                      {o.pratos?.map((p, idx) => (
                        <li key={idx} className="flex gap-1">
                          <span className="font-bold">{p.quantidade || 1}x</span>
                          <span>{p.nome}</span>
                          {p.categoria && (
                            <span className="italic opacity-80">({p.categoria})</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}; 