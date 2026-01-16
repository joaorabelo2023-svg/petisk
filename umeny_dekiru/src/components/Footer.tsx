import { Link } from 'react-router-dom';
import React from 'react';
import logoUmeny from '../assets/umeny.png';
import { useTranslation } from 'react-i18next';

const FooterComponent = () => {
  const { t } = useTranslation();
  
  return (
    <footer className="bg-primary text-white py-8 mt-16 border-t border-gold">
      <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col items-center md:items-start gap-2">
          <span className="font-bold text-lg">Petisk</span>
          <span className="text-sm opacity-80">📍 Amora-PT</span>
          <span className="text-sm opacity-80">Rua de Cutame 7A, Seixal, Lisboa, Portugal 2845-080</span>
          <span className="text-sm opacity-80">Telefone: <a href='https://wa.me/351929491890' className='underline hover:text-gold' target='_blank' rel='noopener noreferrer'>+351 929 491 890</a></span>
        </div>
        <div className="flex gap-4">
          <a href="https://wa.me/351929491890" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="hover:text-gold transition"><svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="feather feather-message-circle"><path d="M21 11.5a8.38 8.38 0 0 1-1.9 5.4 8.5 8.5 0 0 1-6.6 3.1 8.38 8.38 0 0 1-5.4-1.9L3 21l2.9-3.1A8.38 8.38 0 0 1 3 11.5a8.5 8.5 0 0 1 3.1-6.6A8.38 8.38 0 0 1 11.5 3a8.5 8.5 0 0 1 6.6 3.1A8.38 8.38 0 0 1 21 11.5z"></path></svg></a>
        </div>
        <div className="flex flex-col items-center md:items-end gap-2">
          <div className="flex gap-3 text-sm">
            <Link to="/" className="hover:text-gold transition">{t('nav.home')}</Link>
            <Link to="/cardapio" className="hover:text-gold transition">{t('nav.menu')}</Link>
            <Link to="/checkout" className="hover:text-gold transition">{t('nav.cart')}</Link>
            <Link to="/admin-login" className="hover:text-gold transition">{t('nav.admin')}</Link>
          </div>
          <span className="text-xs opacity-60 mt-2">© {new Date().getFullYear()} {t('home.hero.title')}. {t('footer.rights')}.</span>
        </div>
      </div>
      <div className="w-full flex flex-col items-center justify-center mt-6">
        <img src={logoUmeny} alt="Logo UMeny" className="h-8 mb-1" />
        <span className="text-xs text-gray-300">Desenvolvido por UMeny</span>
      </div>
    </footer>
  );
};

export const Footer = React.memo(FooterComponent); 
