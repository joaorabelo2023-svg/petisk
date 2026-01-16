import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Home } from './Home';
import { DineInModal } from '../components/DineInModal';
import { useDineIn } from '../context/DineInContext';

export const DineInMenu = () => {
  const { mesa } = useParams<{ mesa: string }>();
  const { active, tableId } = useDineIn();
  const [modalOpen, setModalOpen] = useState(() => !(active && tableId === mesa));

  useEffect(() => {
    if (!mesa) return;
    // If context resets or table changes, reopen modal
    if (!(active && tableId === mesa)) {
      setModalOpen(true);
    }
  }, [mesa, active, tableId]);

  return (
    <>
      <DineInModal open={modalOpen} onOpenChange={setModalOpen} />
      <Home />
    </>
  );
};

export default DineInMenu; 