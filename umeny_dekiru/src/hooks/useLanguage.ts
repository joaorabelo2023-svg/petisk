import { useContext } from 'react';
import { LanguageContext } from '../context/LanguageContextTypes';
import { useTranslation } from 'react-i18next';

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

// Hook para debug das traduções
export const useTranslationDebug = () => {
  const { t, i18n } = useTranslation();
  
  const debugTranslation = (key: string, defaultValue?: string) => {
    const translation = t(key, defaultValue || '');
    if (translation === key) {
      console.warn(`Tradução não encontrada para: ${key} (idioma: ${i18n.language})`);
    }
    return translation;
  };
  
  return { t, i18n, debugTranslation };
}; 