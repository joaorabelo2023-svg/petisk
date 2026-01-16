import React, { useState, useEffect, type ReactNode } from 'react';
import { LanguageContext, type LanguageContextType } from './LanguageContextTypes';
import i18n from '../lib/i18n';

interface LanguageProviderProps {
  children: ReactNode;
}

export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  const [currentLanguage, setCurrentLanguage] = useState('pt');
  const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState(false);

  useEffect(() => {
    // Carrega o idioma salvo e sincroniza com i18n
    const savedLang = localStorage.getItem('i18nextLng') || 'pt';
    setCurrentLanguage(savedLang);
    
    // Sincroniza com o i18n
    if (i18n.language !== savedLang) {
      i18n.changeLanguage(savedLang);
    }
  }, []);

  const changeLanguage = async (lang: string) => {
    try {
      // Muda o idioma no i18n primeiro
      await i18n.changeLanguage(lang);
      
      // Atualiza o estado local
      setCurrentLanguage(lang);
      localStorage.setItem('i18nextLng', lang);
      setIsLanguageMenuOpen(false);
      
      console.log('Idioma alterado para:', lang);
    } catch (error) {
      console.error('Erro ao alterar idioma:', error);
    }
  };

  const toggleLanguageMenu = () => {
    setIsLanguageMenuOpen(prev => !prev);
  };

  const closeLanguageMenu = () => {
    setIsLanguageMenuOpen(false);
  };

  const value: LanguageContextType = {
    currentLanguage,
    changeLanguage,
    isLanguageMenuOpen,
    toggleLanguageMenu,
    closeLanguageMenu
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}; 