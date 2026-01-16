import { useEffect } from 'react';
import { Home } from './Home';
import { useDineIn } from '../context/DineInContext';

export const DeliveryMenu = () => {
  const { reset } = useDineIn();

  useEffect(() => {
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <Home />;
};

export default DeliveryMenu; 