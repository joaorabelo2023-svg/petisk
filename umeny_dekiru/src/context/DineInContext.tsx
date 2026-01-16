/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from 'react';

export interface DineInState {
  active: boolean;
  tableId?: string;
  customerName?: string;
  email?: string;
  nif?: string;
  comandaId?: string;
}

interface DineInContextValue extends DineInState {
  setDineIn: (state: DineInState) => void;
  reset: () => void;
}

const DineInContext = createContext<DineInContextValue | undefined>(undefined);

export const DineInProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<DineInState>(() => {
    try {
      const saved = localStorage.getItem('dineIn');
      if (saved) return JSON.parse(saved) as DineInState;
    } catch {
      /* ignore */
    }
    return { active: false };
  });

  const setDineIn = (newState: DineInState) => {
    setState(newState);
    try {
      localStorage.setItem('dineIn', JSON.stringify(newState));
    } catch {
      /* ignore */
    }
  };

  const reset = () => setDineIn({ active: false });

  return (
    <DineInContext.Provider value={{ ...state, setDineIn, reset }}>
      {children}
    </DineInContext.Provider>
  );
};

export const useDineIn = () => {
  const ctx = useContext(DineInContext);
  if (!ctx) throw new Error('useDineIn must be used within DineInProvider');
  return ctx;
}; 