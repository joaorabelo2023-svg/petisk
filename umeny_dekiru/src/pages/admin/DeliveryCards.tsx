import { Button } from '../../components/ui/Button';
import { useState } from 'react';

interface Order {
  id: string;
  cliente?: { nome?: string; telefone?: string; endereco?: string };
  pratos?: { nome?: string; preco?: number; name?: string; price?: number }[];
  total: number;
  serviceType?: string;
  orderStatus?: string;
  deliveryProvider?: string;
  glovoTrackingNumber?: string;
  uberDeliveryId?: string;
  uberTrackingUrl?: string;
  status?: string;
  eventHistory?: { timestamp: string; status: string }[];
}

export const DeliveryCards = ({ orders }: { orders: Order[] }) => {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [cancelLoading, setCancelLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCancel = async (order: Order) => {
    setCancelLoading(order.id);
    setError(null);
    try {
      if (order.deliveryProvider === 'GLOVO' && order.glovoTrackingNumber) {
        const res = await fetch('/api/glovo-cancel.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trackingNumber: order.glovoTrackingNumber })
        });
        if (!res.ok) throw new Error('Falha ao cancelar entrega Glovo');
      } else if (order.deliveryProvider === 'UBER' && order.uberDeliveryId) {
        // Implemente endpoint de cancelamento Uber se necessário
        setError('Cancelamento Uber não implementado');
      } else {
        setError('Cancelamento não disponível para este provedor');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
    } finally {
      setCancelLoading(null);
    }
  };

  const handleShowDetails = (order: Order) => {
    setSelectedOrder(order);
    setShowDetails(true);
  };

  const handleCloseDetails = () => {
    setShowDetails(false);
    setSelectedOrder(null);
  };

  const handleRefreshStatus = async (order: Order) => {
    try {
      if (order.deliveryProvider === 'GLOVO' && order.glovoTrackingNumber) {
        await fetch(`/api/glovo-get-status?tracking=${order.glovoTrackingNumber}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deliveryOrders: Order[] = orders.filter(o => o.serviceType === 'DELIVERY');
  if (deliveryOrders.length === 0) return <p className="text-primary-700">Nenhum delivery em aberto.</p>;
  return (
    <>
      {error && <div className="text-red-600 font-bold mb-2">{error}</div>}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.isArray(deliveryOrders) && deliveryOrders.map(order => (
          <div key={order.id} className="border-2 border-blue-400 bg-white rounded-2xl p-6 shadow-xl flex flex-col gap-4 transition hover:shadow-2xl">
            <div className="flex justify-between items-center mb-2 gap-2">
              <div>
                <h3 className="text-xl font-extrabold text-blue-900 mb-1 flex items-center gap-2">
                  <span className="inline-block bg-blue-100 text-blue-900 px-3 py-1 rounded-full text-lg shadow">Delivery</span>
                  {order.deliveryProvider && (
                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-bold ml-2 ${order.deliveryProvider === 'UBER' ? 'bg-black text-white' : order.deliveryProvider === 'GLOVO' ? 'bg-yellow-400 text-black' : 'bg-green-200 text-green-900'}`}>
                      {order.deliveryProvider === 'UBER' ? 'Uber' : order.deliveryProvider === 'GLOVO' ? 'Glovo' : 'Estafeta própria'}
                    </span>
                  )}
                </h3>
                <span className="text-sm text-blue-700 font-semibold">{order.cliente?.nome || 'Cliente'}<br/>{order.cliente?.endereco}</span>
              </div>
              <div className="flex flex-col gap-2 items-end">
                <Button size="sm" variant="outline" onClick={() => handleShowDetails(order)}>
                  Detalhes
                </Button>
                <Button size="sm" variant="destructive" onClick={() => handleCancel(order)} disabled={cancelLoading === order.id}>
                  {cancelLoading === order.id ? 'Cancelando...' : 'Cancelar'}
                </Button>
                {order.deliveryProvider === 'UBER' && order.uberTrackingUrl && (
                  <a href={order.uberTrackingUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline text-xs mt-1">Rastreamento Uber</a>
                )}
                {order.deliveryProvider === 'GLOVO' && order.glovoTrackingNumber && (
                  <>
                    <span className="text-xs text-yellow-700 mt-1">Tracking: {order.glovoTrackingNumber}</span>
                    <Button size="sm" variant="outline" onClick={() => handleRefreshStatus(order)} className="mt-1">Atualizar</Button>
                  </>
                )}
              </div>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 mb-2">
              <ul className="text-sm list-disc ml-4 max-h-36 overflow-y-auto pr-2">
                {(order.pratos ?? []).map((i, idx) => {
                  const itemName = (i.name ?? i.nome) ?? '';
                  const itemPrice = (i.price ?? i.preco) ?? 0;
                  return (
                    <li key={idx}>{itemName} - € {itemPrice.toFixed(2)}</li>
                  );
                })}
              </ul>
            </div>
            <div className="flex justify-end items-center mt-2">
              <span className="text-lg font-bold text-blue-900 bg-blue-100 px-4 py-2 rounded-full shadow">Total: € {(typeof order.total === 'number' ? order.total : 0).toFixed(2)}</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs font-semibold text-primary-700">Status: {order.status}</span>
            </div>
          </div>
        ))}
      </div>
      {/* Modal de detalhes */}
      {showDetails && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full shadow-2xl relative">
            <button className="absolute top-2 right-2 text-xl" onClick={handleCloseDetails}>&times;</button>
            <h2 className="text-2xl font-bold mb-4">Detalhes da Entrega</h2>
            <div className="mb-2">
              <strong>Cliente:</strong> {selectedOrder.cliente?.nome}<br/>
              <strong>Endereço:</strong> {selectedOrder.cliente?.endereco}<br/>
              <strong>Status:</strong> {selectedOrder.status}
            </div>
            <div className="mb-2">
              <strong>Produtos:</strong>
              <ul className="list-disc ml-6">
                {(selectedOrder.pratos ?? []).map((i, idx) => (
                  (() => {
                    const itemName = (i.name ?? i.nome) ?? '';
                    const itemPrice = (i.price ?? i.preco) ?? 0;
                    return <li key={idx}>{itemName} - € {itemPrice.toFixed(2)}</li>;
                  })()
                ))}
              </ul>
            </div>
            <div className="mb-2">
              <strong>Provedor:</strong> {selectedOrder.deliveryProvider}
            </div>
            <div className="mb-2">
              <strong>Tracking Glovo:</strong> {selectedOrder.glovoTrackingNumber || '-'}<br/>
              <strong>ID Uber:</strong> {selectedOrder.uberDeliveryId || '-'}
            </div>
            <div className="mb-2">
              <strong>Histórico de eventos:</strong>
              <ul className="list-disc ml-6">
                {Array.isArray(selectedOrder.eventHistory) && selectedOrder.eventHistory?.length > 0 ? (
                  selectedOrder.eventHistory?.map((e, idx) => (
                    <li key={idx}>{e?.timestamp ? new Date(e.timestamp).toLocaleString() : ''} - {e?.status}</li>
                  ))
                ) : (
                  <li>Nenhum evento registrado.</li>
                )}
              </ul>
            </div>
            <div className="flex justify-end mt-4">
              <Button size="sm" variant="outline" onClick={handleCloseDetails}>Fechar</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}; 