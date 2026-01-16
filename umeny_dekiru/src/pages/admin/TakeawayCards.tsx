import { Button } from '../../components/ui/Button';
import { CreditCard } from 'lucide-react';

interface Order {
  id: string;
  cliente?: { nome?: string; telefone?: string; endereco?: string };
  pratos?: { nome?: string; preco?: number; name?: string; price?: number }[];
  total: number;
  serviceType?: string;
  orderStatus?: string;
}

export const TakeawayCards = ({ orders }: { orders: Order[] }) => {
  const takeawayOrders = orders.filter(o => o.serviceType === 'TAKEAWAY');
  if (takeawayOrders.length === 0) return <p className="text-primary-700">Nenhum takeaway em aberto.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {takeawayOrders.map(order => (
        <div key={order.id} className="border-2 border-green-400 bg-white rounded-2xl p-6 shadow-xl flex flex-col gap-4 transition hover:shadow-2xl">
          <div className="flex justify-between items-center mb-2 gap-2">
            <div>
              <h3 className="text-xl font-extrabold text-green-900 mb-1 flex items-center gap-2">
                <span className="inline-block bg-green-100 text-green-900 px-3 py-1 rounded-full text-lg shadow">Takeaway</span>
              </h3>
              <span className="text-sm text-green-700 font-semibold">{order.cliente?.nome || 'Cliente'}<br/>{order.cliente?.telefone}</span>
            </div>
            <Button size="sm" variant="gold" title="Fechar Conta e Pagar" onClick={() => alert('Pagamento em breve!')}>
              <CreditCard size={18} className="mr-1" /> Fechar Conta
            </Button>
          </div>
          <div className="bg-green-50 rounded-xl p-4 mb-2">
            <ul className="text-sm list-disc ml-4 max-h-36 overflow-y-auto pr-2">
              {order.pratos?.map((i, idx) => {
                const itemName = (i.name ?? i.nome) as string;
                const itemPrice = (i.price ?? i.preco) as number;
                return (
                  <li key={idx}>{itemName} - € {(typeof itemPrice === 'number' ? itemPrice : 0).toFixed(2)}</li>
                );
              })}
            </ul>
          </div>
          <div className="flex justify-end items-center mt-2">
            <span className="text-lg font-bold text-green-900 bg-green-100 px-4 py-2 rounded-full shadow">Total: € {(typeof order.total === 'number' ? order.total : 0).toFixed(2)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}; 