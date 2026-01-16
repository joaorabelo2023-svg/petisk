import { createContext } from 'react';

export interface LanguageContextType {
  currentLanguage: string;
  changeLanguage: (lang: string) => Promise<void>;
  isLanguageMenuOpen: boolean;
  toggleLanguageMenu: () => void;
  closeLanguageMenu: () => void;
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined); 