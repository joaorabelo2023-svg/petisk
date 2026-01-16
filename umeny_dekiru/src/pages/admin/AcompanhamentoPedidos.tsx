interface Order {
  id: string;
  cliente?: { nome?: string; telefone?: string; endereco?: string };
  total: number;
  serviceType?: string;
  orderStatus?: string;
  status?: string;
}

export const AcompanhamentoPedidos = ({ orders }: { orders: Order[] }) => {
  if (!orders.length) return <p className="text-primary-700">Nenhum pedido encontrado.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm border">
        <thead>
          <tr className="bg-primary-50">
            <th className="p-2 text-left">Cliente</th>
            <th className="p-2 text-left">Tipo</th>
            <th className="p-2 text-left">Status</th>
            <th className="p-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {orders.map(o => (
            <tr key={o.id} className="border-b hover:bg-primary-50 transition">
              <td className="p-2">{o.cliente?.nome || '-'}</td>
              <td className="p-2">{o.serviceType || '-'}</td>
              <td className="p-2">{o.status || o.orderStatus || '-'}</td>
              <td className="p-2 text-right">€ {(typeof o.total === 'number' ? o.total : 0).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}; 