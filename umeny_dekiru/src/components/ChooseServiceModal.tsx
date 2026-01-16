import * as Dialog from '@radix-ui/react-dialog';
import { useState, useEffect } from 'react';
import { Button } from './ui/Button';
import { Scanner as QrScanner } from '@yudiel/react-qr-scanner';
import { useDineIn } from '../context/DineInContext';
import { useNavigate } from 'react-router-dom';

export const ChooseServiceModal = () => {
  const { setDineIn } = useDineIn();
  const [step, setStep] = useState<'choose' | 'scan' | 'name'>('choose');
  const [tableId, setTableId] = useState('');
  const [name, setName] = useState('');
  const navigate = useNavigate();
  const [open, setOpen] = useState(() => !localStorage.getItem('serviceChosen'));

  // Sincroniza o estado do modal com o localStorage em tempo real (apenas entre abas)
  useEffect(() => {
    const syncModal = () => {
      setOpen(!localStorage.getItem('serviceChosen'));
    };
    window.addEventListener('storage', syncModal);
    return () => window.removeEventListener('storage', syncModal);
  }, []);

  // Fecha o modal automaticamente se serviceChosen for definido
  useEffect(() => {
    if (localStorage.getItem('serviceChosen')) {
      setOpen(false);
    }
  }, [open]);

  const resetModal = () => {
    setStep('choose');
    setTableId('');
    setName('');
  };

  const handleDelivery = () => {
    localStorage.setItem('serviceChosen', 'delivery');
    resetModal();
    setOpen(false);
    navigate('/');
  };

  const handleScanResult = (codes: { rawValue: string }[]) => {
    if (codes && codes.length > 0) {
      const text = codes[0].rawValue;
      setTableId(text);
      setStep('name');
    }
  };

  const handleConfirm = () => {
    if (!name.trim()) {
      setStep('name');
      return;
    }
    setDineIn({ active: true, tableId, customerName: name });
    localStorage.setItem('dineIn', JSON.stringify({ active: true, tableId, customerName: name }));
    localStorage.setItem('serviceChosen', 'dinein');
    setStep('choose');
    setOpen(false);
    navigate('/cardapio');
  };

  const handleClose = () => {
    resetModal();
    setOpen(false);
    localStorage.setItem('serviceChosen', 'closed');
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed inset-0 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4 border relative">
            <button
              className="absolute top-2 right-2 text-primary-700 text-2xl font-bold hover:bg-primary-50 rounded-full w-8 h-8 flex items-center justify-center"
              onClick={handleClose}
              aria-label="Fechar modal"
              type="button"
            >
              ×
            </button>
            <Dialog.Title className="text-xl font-bold text-primary text-center">
              Escolha o atendimento
            </Dialog.Title>
            <Dialog.Description className="text-center text-primary-700 mb-2">
              Selecione uma das opções para continuar.
            </Dialog.Description>
            {step === 'choose' && (
              <>
                <Button className="w-full" onClick={() => setStep('scan')}>🍽️ Comer no Local</Button>
                <Button className="w-full" variant="outline" onClick={handleDelivery}>🏠 Delivery / Takeaway</Button>
              </>
            )}
            {step === 'scan' && (
              <>
                <h2 className="text-xl font-bold text-primary text-center mb-2">Aponte para o QR Code da mesa</h2>
                <QrScanner
                  constraints={{ facingMode: 'environment' }}
                  onScan={handleScanResult}
                  onError={(err: unknown) => console.error(err)}
                  classNames={{ container: 'w-full' }}
                />
                <Button variant="outline" className="w-full" onClick={() => setOpen(false)}>Voltar</Button>
              </>
            )}
            {step === 'name' && (
              <>
                <h2 className="text-xl font-bold text-primary text-center">Mesa {tableId}</h2>
                <input className="w-full border rounded px-3 py-2" placeholder="Seu nome" value={name} onChange={e=>setName(e.target.value)} />
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={()=>setStep('scan')}>Voltar</Button>
                  <Button className="flex-1" disabled={!name.trim()} onClick={handleConfirm}>Confirmar</Button>
                </div>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}; 