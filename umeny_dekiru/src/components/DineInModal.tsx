import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { useDineIn } from '../context/DineInContext';
import { useParams } from 'react-router-dom';

interface DineInModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const DineInModal = ({ open, onOpenChange }: DineInModalProps) => {
  const { mesa } = useParams<{ mesa: string }>();
  const { setDineIn } = useDineIn();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [nif, setNif] = useState('');

  const handleConfirm = () => {
    if (!mesa) return;
    setDineIn({ active: true, tableId: mesa, customerName: name, email, nif });
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed inset-0 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4 border relative">
            <Dialog.Title className="text-xl font-bold text-primary text-center">
              Detalhes da Mesa
            </Dialog.Title>
            <p className="text-center text-primary-700 mb-1">Preencha os seus dados para começar o pedido na mesa <strong>{mesa}</strong>.</p>
            <div className="flex flex-col gap-3">
              <label className="font-semibold text-primary-900">Nome
                <Input value={name} onChange={e=>setName(e.target.value)} placeholder="Seu nome" className="mt-1" />
              </label>
              <label className="font-semibold text-primary-900">E-mail
                <Input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="E-mail" className="mt-1" />
              </label>
              <label className="font-semibold text-primary-900">NIF / Documento
                <Input value={nif} onChange={e=>setNif(e.target.value)} placeholder="NIF ou Documento" className="mt-1" />
              </label>
            </div>
            <Button className="w-full" disabled={!name || !email || !nif} onClick={handleConfirm}>Começar Pedido</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}; 