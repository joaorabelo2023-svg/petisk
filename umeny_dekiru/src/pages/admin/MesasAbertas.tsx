import toast from 'react-hot-toast';
import { Button } from '../../components/ui/Button';
import { createStripeCheckoutSession } from '../../lib/services';
import { useState, useEffect } from 'react';
import { Pencil, CreditCard } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { db } from '../../lib/firebase';
import { updateDoc, doc } from 'firebase/firestore';
import { getMenuItems, type Product } from '../../lib/services';

interface Order {
  id: string;
  tableIdentifier?: string;
  pratos?: { nome?: string; preco?: number; name?: string; price?: number }[];
  total: number;
  serviceType?: string;
  orderStatus?: string;
}

export const MesasAbertasCards = ({ orders }: { orders: Order[] }) => {
  const [loadingMesa, setLoadingMesa] = useState<string | null>(null);
  const [editMesaId, setEditMesaId] = useState<string | null>(null);
  const [editItens, setEditItens] = useState<{ name: string; price: number; quantity: number }[]>([]);
  const [editPedidos, setEditPedidos] = useState<Order[]>([]);
  // Novo estado para adicionar itens
  const [novoItem, setNovoItem] = useState<{ name: string; price: string; quantity: string }>({ name: '', price: '', quantity: '1' });
  const [menuItems, setMenuItems] = useState<Product[]>([]);

  useEffect(() => { getMenuItems().then(setMenuItems); }, []);

  // Estado para modal de pagamento
  const [payMesa, setPayMesa] = useState<{ mesaId: string; pedidos: Order[] } | null>(null);
  const [showCash, setShowCash] = useState(false);
  const [cashValue, setCashValue] = useState('');
  const mesas: Record<string, Order[]> = {};
  orders
    .filter(o => o.serviceType === 'DINE_IN' && (o.orderStatus === 'OPEN' || o.orderStatus === 'PENDING_PAYMENT'))
    .forEach(o => {
      const key = o.tableIdentifier || 'SEM_MESA';
      if (!mesas[key]) mesas[key] = [];
      mesas[key].push(o);
    });

  const openEditModal = (mesaId: string, pedidos: Order[]) => {
    // Agrupa itens
    const itens = pedidos.flatMap(p => p.pratos || []);
    const grouped: Record<string, { name: string; price: number; quantity: number }> = {};
    itens.forEach(i => {
      const itemName = (i.name ?? i.nome) as string;
      const itemPrice = (i.price ?? i.preco) as number;
      if (!grouped[itemName]) grouped[itemName] = { name: itemName, price: itemPrice, quantity: 0 };
      grouped[itemName].quantity += 1;
    });
    setEditMesaId(mesaId);
    setEditPedidos(pedidos);
    setEditItens(Object.values(grouped));
  };

  const closeEditModal = () => {
    setEditMesaId(null);
    setEditItens([]);
    setEditPedidos([]);
  };

  const handleEditChange = (idx: number, value: number) => {
    setEditItens(itens => itens.map((item, i) => i === idx ? { ...item, quantity: value } : item));
  };

  const handleRemoveItem = (idx: number) => {
    setEditItens(itens => itens.filter((_, i) => i !== idx));
  };

  const handleSaveEdit = async () => {
    if (!editPedidos.length) return closeEditModal();
    try {
      toast.loading('Salvando alterações...', { id: 'edit-mesa' });
      // Monta array de pratos para cada pedido
      // Para simplificar, atualiza todos os pedidos da mesa com o mesmo array de itens
      const pratosEditados = editItens.flatMap(item =>
        Array(item.quantity).fill({ nome: item.name, preco: item.price })
      );
      await Promise.all(
        editPedidos.map(pedido =>
          updateDoc(doc(db, 'orders', pedido.id), { pratos: pratosEditados })
        )
      );
      toast.success('Itens atualizados com sucesso!', { id: 'edit-mesa' });
      closeEditModal();
    } catch {
      toast.error('Erro ao salvar alterações!', { id: 'edit-mesa' });
    }
  };

  const handleFecharConta = (mesaId: string, pedidos: Order[]) => {
    setPayMesa({ mesaId, pedidos });
  };

  const processStripeCheckout = async (mesaId: string, pedidos: Order[]) => {
    setLoadingMesa(mesaId);
    try {
      const itens = pedidos.flatMap(p => p.pratos || []);
      const grouped: Record<string, { name: string; price: number; quantity: number }> = {};
      itens.forEach(i => {
        const itemName = (i.name ?? i.nome) as string;
        const itemPrice = (i.price ?? i.preco) as number;
        if (!grouped[itemName]) grouped[itemName] = { name: itemName, price: itemPrice, quantity: 0 };
        grouped[itemName].quantity += 1;
      });
      const items = Object.values(grouped);
      const data = await createStripeCheckoutSession({
        items,
        customerEmail: '',
        customerName: 'Mesa ' + mesaId,
        phone: '',
        address: '',
        paymentMethod: 'Cartão',
        serviceType: 'DINE_IN',
        tableIdentifier: mesaId,
      });
      if (data.url) window.location.href = data.url;
      else toast.error(data.error || 'Falha ao criar sessão Stripe');
    } catch {
      toast.error('Erro ao redirecionar para pagamento');
    } finally {
      setLoadingMesa(null);
      setPayMesa(null);
    }
  };

  const marcarPagamentoDinheiro = async (mesaId: string, pedidos: Order[], valorRecebido: number|null) => {
    setLoadingMesa(mesaId);
    try {
      await Promise.all(pedidos.map(p => updateDoc(doc(db, 'orders', p.id), { formaPagamento: 'Dinheiro', status: 'Em preparação', trocoPara: valorRecebido || null })));
      toast.success('Conta marcada para pagamento em dinheiro e enviada à cozinha');
    } catch {
      toast.error('Não foi possível marcar o pagamento');
    } finally {
      setLoadingMesa(null);
      setPayMesa(null);
    }
  };

  if (Object.keys(mesas).length === 0) return <p className="text-primary-700">Nenhuma mesa aberta.</p>;

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {Object.entries(mesas).map(([mesaId, pedidos]) => {
        const totalMesa = pedidos.reduce((s, p) => s + p.total, 0);
        const itens = pedidos.flatMap(p => p.pratos || []);
        const grouped: Record<string, { name: string; price: number; quantity: number }> = {};
        itens.forEach(i => {
          const itemName = (i.name ?? i.nome) as string;
          const itemPrice = (i.price ?? i.preco) as number;
          if (!grouped[itemName]) grouped[itemName] = { name: itemName, price: itemPrice, quantity: 0 };
          grouped[itemName].quantity += 1;
        });
        const groupedItens = Object.values(grouped);
        return (
          <div key={mesaId} className="flex flex-col items-center gap-2 bg-white rounded-xl p-4 shadow border border-primary-200 hover:shadow-lg transition">
            {/* Círculo da mesa */}
            <button
              className="w-20 h-20 rounded-full bg-gold text-primary-900 font-extrabold text-lg flex flex-col items-center justify-center shadow hover:scale-105 active:scale-100 transition"
              onClick={() => openEditModal(mesaId, pedidos)}
              title={`Editar Mesa ${mesaId}`}
            >
              Mesa
              <span className="text-2xl leading-none">{mesaId}</span>
            </button>
            {/* Ações */}
              <div className="flex gap-2">
              <Button size="sm" variant="outline" title="Editar" onClick={() => openEditModal(mesaId, pedidos)}>
                <Pencil size={14}/>
                </Button>
              <Button size="sm" variant="gold" title="Fechar Conta" onClick={() => handleFecharConta(mesaId, pedidos)} isLoading={loadingMesa===mesaId}>
                <CreditCard size={14}/>
                </Button>
            </div>
            {/* Info */}
            <span className="text-xs text-primary-600 font-semibold">{groupedItens.length} item(s) • € {totalMesa.toFixed(2)}</span>
          </div>
        );
      })}
      {/* Modal de edição */}
      <Dialog.Root open={!!editMesaId} onOpenChange={open => !open && closeEditModal()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40" />
          <Dialog.Content className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md flex flex-col gap-4 border border-gold">
            <Dialog.Title className="text-xl font-bold text-primary-900">Editar Itens da Mesa {editMesaId}</Dialog.Title>
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-xl font-bold text-primary-900">Editar Itens da Mesa {editMesaId}</h2>
              <button onClick={closeEditModal} className="text-primary-700 hover:text-red-600"><X size={22} /></button>
            </div>
            <table className="w-full text-sm mb-4">
              <thead>
                <tr className="text-primary-700">
                  <th className="text-left pb-1">Produto</th>
                  <th className="text-center pb-1">Qtd</th>
                  <th className="text-right pb-1">Preço</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {editItens.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-1 pr-2 text-primary-900 font-medium">{item.name}</td>
                    <td className="py-1 text-center">
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={e => handleEditChange(idx, Math.max(1, Number(e.target.value)))}
                        className="w-14 border rounded px-2 py-1 text-center"
                      />
                    </td>
                    <td className="py-1 text-right">€ {(typeof item.price === 'number' ? item.price : 0).toFixed(2)}</td>
                    <td className="py-1 text-right">
                      <button onClick={() => handleRemoveItem(idx)} className="text-red-600 hover:underline ml-2">Remover</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Adicionar novo item */}
            <div className="flex flex-wrap gap-2 items-end mb-4">
              <select
                value={novoItem.name}
                onChange={e=>{
                  const nm=e.target.value;
                  const prod=menuItems.find(m=>m.nome===nm);
                  setNovoItem({
                    name:nm,
                    price: prod? String(prod.preco):'',
                    quantity:'1'
                  });
                }}
                className="flex-1 border p-2 rounded"
              >
                <option value="">Selecione um produto</option>
                {Array.from(new Set(menuItems.map(m=>m.categoria))).map(cat=>(
                  <optgroup key={cat} label={cat}>
                    {menuItems.filter(m=>m.categoria===cat).map(m=>(
                      <option key={m.id} value={m.nome}>{m.nome} - € {m.preco.toFixed(2)}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <input type="number" value={novoItem.price} onChange={e=>setNovoItem({...novoItem,price:e.target.value})} placeholder="Preço" className="w-24 border p-2 rounded" />
              <input type="number" value={novoItem.quantity} onChange={e=>setNovoItem({...novoItem,quantity:e.target.value})} placeholder="Qtd" className="w-16 border p-2 rounded" min={1} />
              <Button size="sm" variant="gold" onClick={()=>{
                if(!novoItem.name || !novoItem.price) return;
                setEditItens(it=>[...it,{name:novoItem.name,price:Number(novoItem.price),quantity:Number(novoItem.quantity)||1}]);
                setNovoItem({name:'',price:'',quantity:'1'});
              }}>Adicionar</Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={closeEditModal}>Cancelar</Button>
              <Button variant="gold" onClick={handleSaveEdit}>Salvar</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {/* Modal de pagamento */}
      <Dialog.Root open={!!payMesa} onOpenChange={open => !open && setPayMesa(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40" />
          <Dialog.Content className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm flex flex-col gap-4 border border-gold">
            <Dialog.Title className="text-xl font-bold text-primary-900 mb-1">Forma de Pagamento</Dialog.Title>
            {!showCash && (
              <>
                <Button variant="gold" onClick={() => payMesa && processStripeCheckout(payMesa.mesaId, payMesa.pedidos)}>
                  Pagar com Cartão (Stripe)
                </Button>
                <Button variant="outline" onClick={() => setShowCash(true)}>
                  Pagar em Dinheiro
                </Button>
              </>
            )}
            {showCash && payMesa && (
              <>
                <p className="text-sm text-primary-700">Total da mesa: <strong>€ {payMesa.pedidos.reduce((s,p)=>s+p.total,0).toFixed(2)}</strong></p>
                <input
                  type="number"
                  placeholder="Valor recebido (€)"
                  value={cashValue}
                  onChange={e=>setCashValue(e.target.value)}
                  className="border p-2 rounded"
                />
                {parseFloat(cashValue)>0 && (
                  <p className="text-sm text-primary-700">Troco: <strong>€ {(parseFloat(cashValue)-payMesa.pedidos.reduce((s,p)=>s+p.total,0)).toFixed(2)}</strong></p>
                )}
                <Button variant="gold" disabled={parseFloat(cashValue)<=0} onClick={()=>{
                  const valor=parseFloat(cashValue);
                  marcarPagamentoDinheiro(payMesa.mesaId, payMesa.pedidos, isNaN(valor)?null:valor);
                }}>Confirmar</Button>
                <Button variant="outline" onClick={()=>{setShowCash(false); setCashValue('');}}>Voltar</Button>
              </>
            )}
            <Dialog.Close asChild>
              <button className="mt-2 text-primary-700 hover:text-red-600 text-sm">Cancelar</button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}; 