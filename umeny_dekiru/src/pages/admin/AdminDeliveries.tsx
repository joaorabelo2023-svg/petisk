import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { DeliveryCards } from './DeliveryCards';
import Skeleton from 'react-loading-skeleton';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface DeliveryOrder { id: string; serviceType?: string; total: number; [key: string]: any; }

export const AdminDeliveries = () => {
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'orders'), snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() })) as DeliveryOrder[];
      setOrders(data.filter(o => o.serviceType === 'DELIVERY'));
      setLoading(false);
    });
    return unsub;
  }, []);

  return (
    <div className="container mx-auto p-6">
      <h1 className="text-3xl font-extrabold text-primary mb-6">Entregas (Delivery)</h1>
      {loading ? <Skeleton height={120} count={3}/> : <DeliveryCards orders={orders} />}
    </div>
  );
}; 