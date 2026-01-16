import * as Dialog from '@radix-ui/react-dialog';
import { ShoppingCart, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { Button } from './ui/Button';
import { useState, useCallback } from 'react';
import { useDineIn } from '../context/DineInContext';
import toast from 'react-hot-toast';
import { createStripeCheckoutSession } from '../lib/services';
import { useTranslation } from 'react-i18next';

export const Cart = () => {
  const { t } = useTranslation();
  const { items, total, removeItem } = useCart();
  const { active, tableId, customerName } = useDineIn();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const connectedAccountIdEnv = import.meta.env.VITE_CONNECTED_ACCOUNT_ID as string | undefined;

  const handleOpen = useCallback(() => setOpen(true), []);
  const handleRemove = useCallback((id: string) => removeItem(id), [removeItem]);

  const handlePayDineIn = async () => {
    if (items.length === 0 || sending) return;
    setSending(true);
    try {
      const data = await createStripeCheckoutSession({
        items: items.map(i => ({ name: i.name, price: i.price, quantity: i.quantity })),
        customerEmail: '',
        customerName: customerName || 'Cliente',
        phone: '',
        address: '',
        ...(connectedAccountIdEnv && { connectedAccountId: connectedAccountIdEnv }),
        paymentMethod: 'Cartão',
        serviceType: 'DINE_IN',
        tableIdentifier: tableId,
      });
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error(data.error || 'Falha ao redirecionar para pagamento');
      }
    } catch {
      toast.error('Erro ao criar sessão de pagamento');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          className="fixed bottom-6 right-6 z-50 bg-primary text-white rounded-full shadow-lg p-4 flex items-center gap-2 hover:bg-primary-700 transition-all focus:outline-none focus:ring-2 focus:ring-gold"
          aria-label="Abrir carrinho"
          onClick={handleOpen}
        >
          <ShoppingCart size={24} />
          {items.length > 0 && (
            <span className="ml-2 font-bold">{items.length}</span>
          )}
        </button>
      </Dialog.Trigger>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                className="fixed inset-0 bg-black/40 z-40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild>
              <motion.div
                className="fixed top-0 right-0 h-full w-full sm:w-[400px] bg-white shadow-2xl z-50 flex flex-col"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              >
                <div className="flex items-center justify-between p-4 border-b">
                  <h2 className="text-xl font-bold text-primary">{t('cart.title')}</h2>
                  <Dialog.Close asChild>
                    <button className="p-2 rounded-full hover:bg-primary-50 focus:outline-none" aria-label="Fechar">
                      <X size={22} />
                    </button>
                  </Dialog.Close>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {items.length === 0 ? (
                    <p className="text-center text-primary-700 opacity-70">{t('cart.empty')}</p>
                  ) : (
                    items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 border-b pb-3">
                        <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded-lg border" />
                        <div className="flex-1">
                          <h4 className="font-semibold text-primary-900 truncate">{item.name}</h4>
                          <p className="text-sm text-primary-700">{t('cart.quantity')}: {item.quantity}</p>
                          <p className="text-sm text-primary-900 font-bold">€ {(item.price * item.quantity).toFixed(2)}</p>
                        </div>
                        <button
                          className="ml-2 p-2 rounded-full bg-red-100 text-red-600 hover:bg-red-200 transition"
                          onClick={() => handleRemove(item.id)}
                          aria-label="Remover"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <div className="p-4 border-t bg-primary-50">
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-semibold text-lg">{t('cart.total')}:</span>
                    <span className="font-extrabold text-2xl text-primary-900">€ {total.toFixed(2)}</span>
                  </div>
                  {active ? (
                    <Button className="w-full text-lg py-3 rounded-full font-bold bg-gold text-primary-900 hover:bg-primary hover:text-white transition-all" onClick={handlePayDineIn} isLoading={sending} disabled={items.length===0}>
                      {t('checkout.placeOrder')}
                    </Button>
                  ) : (
                  <Link to="/checkout" className="block">
                    <Button className="w-full text-lg py-3 rounded-full font-bold bg-primary text-white hover:bg-primary-700 transition-all" onClick={() => setOpen(false)}>
                      {t('checkout.placeOrder')}
                    </Button>
                  </Link>
                  )}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}; 