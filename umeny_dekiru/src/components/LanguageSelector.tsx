import React from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { useTranslation } from 'react-i18next';

export const LanguageSelector: React.FC = () => {
  const { currentLanguage, changeLanguage, isLanguageMenuOpen, toggleLanguageMenu, closeLanguageMenu } = useLanguage();
  const { i18n } = useTranslation();

  const languages = [
    { code: 'pt', name: 'Português', flag: '🇵🇹' },
    { code: 'en', name: 'English', flag: '🇺🇸' }
  ];

  const currentLang = languages.find(lang => lang.code === currentLanguage) || languages[0];

  // Debug: mostra o idioma atual do i18n
  const debugInfo = `i18n: ${i18n.language}, context: ${currentLanguage}`;

  return (
    <div className="relative">
      <button
        onClick={toggleLanguageMenu}
        className="flex items-center gap-2 px-3 py-2 text-white hover:bg-primary/80 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-gold"
        aria-label="Selecionar idioma"
        title={debugInfo}
      >
        <span className="text-lg">{currentLang.flag}</span>
        <span className="hidden sm:inline-block">{currentLang.code.toUpperCase()}</span>
        {/* Indicador de debug */}
        {process.env.NODE_ENV === 'development' && (
          <span className="text-xs opacity-50">({i18n.language})</span>
        )}
      </button>

      {isLanguageMenuOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-10" 
            onClick={closeLanguageMenu}
          />
          
          {/* Menu */}
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-20 border border-gray-200">
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => changeLanguage(lang.code)}
                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 transition-colors flex items-center gap-3 ${
                  currentLanguage === lang.code ? 'bg-primary text-white' : 'text-gray-700'
                }`}
              >
                <span className="text-lg">{lang.flag}</span>
                <span>{lang.name}</span>
                {currentLanguage === lang.code && (
                  <span className="ml-auto text-xs">✓</span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}; 