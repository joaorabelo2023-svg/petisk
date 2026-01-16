import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import clsx from 'clsx';
import logoPizzaria from '../assets/logo.png';
import { useAuth } from '../context/useAuth';
import { useState, useMemo, useCallback } from 'react';
import { LanguageSelector } from './LanguageSelector';
import { useTranslation } from 'react-i18next';

export const Navbar = () => {
  const { items } = useCart();
  const cartCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  const { user, logout } = useAuth();
  const { t } = useTranslation();

  const [menuOpen, setMenuOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const navLinkClasses = useCallback(({ isActive }: { isActive: boolean }) =>
    clsx(
      'px-3 py-2 rounded-md text-sm font-medium transition-colors',
      isActive ? 'bg-primary text-white' : 'text-white hover:bg-primary/80',
    ), []);

  const handleMenuToggle = useCallback(() => setMenuOpen((v) => !v), []);
  const handleMenuClose = useCallback(() => setMenuOpen(false), []);
  const handleLogout = useCallback(() => { logout(); setMenuOpen(false); }, [logout]);

  // Função para scrollar para a ementa
  const handleEmentaClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (location.pathname.startsWith('/delivery') || location.pathname.startsWith('/dinein')) {
      const el = document.querySelector('[ref="cardapioRef"], #ementa, [data-ementa]');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        const h2 = document.querySelector('h2.text-3xl.font-extrabold.text-primary.mb-6.text-center');
        if (h2) h2.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      navigate('/delivery', { replace: false });
      setTimeout(() => {
        const el = document.querySelector('[ref="cardapioRef"], #ementa, [data-ementa]');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else {
          const h2 = document.querySelector('h2.text-3xl.font-extrabold.text-primary.mb-6.text-center');
          if (h2) h2.scrollIntoView({ behavior: 'smooth' });
        }
      }, 400);
    }
  };

  return (
    <nav className="bg-primary fixed top-0 left-0 right-0 z-50 shadow" role="navigation" aria-label={t('nav.home')}>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Brand */}
          <Link to="/delivery" className="flex items-center gap-2" aria-label={t('nav.home')}>
            <div className="flex items-center gap-2">
              <img src={logoPizzaria} alt={`Logo ${t('home.hero.title')}`} className="h-12 w-auto drop-shadow rounded-full border-2 border-gold bg-white" />
              <span className="ml-2 text-xl font-bold text-white select-none hidden sm:inline-block">{t('home.hero.title')}</span>
            </div>
          </Link>
          {/* Hamburger (mobile) */}
          <button
            className="lg:hidden flex flex-col justify-center items-center w-10 h-10 text-gold focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            onClick={handleMenuToggle}
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            tabIndex={0}
          >
            <span className={`block w-6 h-0.5 bg-gold mb-1 transition-all ${menuOpen ? 'rotate-45 translate-y-2' : ''}`}></span>
            <span className={`block w-6 h-0.5 bg-gold mb-1 transition-all ${menuOpen ? 'opacity-0' : ''}`}></span>
            <span className={`block w-6 h-0.5 bg-gold transition-all ${menuOpen ? '-rotate-45 -translate-y-2' : ''}`}></span>
          </button>
          {/* Links */}
          <div className={`flex-col lg:flex-row lg:flex space-y-2 lg:space-y-0 lg:space-x-4 items-center absolute lg:static top-16 left-0 w-full lg:w-auto bg-primary lg:bg-transparent shadow-lg lg:shadow-none p-4 lg:p-0 transition-all duration-300 z-40 ${menuOpen ? 'flex' : 'hidden lg:flex'}`}>
            {/* Seletor de idioma */}
            <LanguageSelector />
            {/* Área do cliente */}
            <NavLink to="/delivery" className={navLinkClasses} onClick={(e) => {
              if (location.pathname.startsWith('/delivery') || location.pathname.startsWith('/dinein')) {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
                setMenuOpen(false);
              } else {
                handleMenuClose();
              }
            }} aria-label={t('nav.home')}>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/delivery" className={navLinkClasses} onClick={handleEmentaClick} aria-label={t('nav.menu')}>
              {t('nav.menu')}
            </NavLink>
            <NavLink to="/checkout" className={navLinkClasses} onClick={handleMenuClose} aria-label={t('nav.cart')}>
              {`${t('nav.cart')}${cartCount > 0 ? ` (${cartCount})` : ''}`}
            </NavLink>
            {/* Área do admin */}
            {user ? (
              <>
                <span className="hidden lg:inline-block text-gold font-bold mx-2" aria-hidden>|</span>
                <NavLink to="/admin" className={navLinkClasses} onClick={handleMenuClose} aria-label={t('nav.admin')}>
                  {t('admin.dashboard')}
                </NavLink>
                <button onClick={handleLogout} className="ml-0 lg:ml-2 px-3 py-2 rounded-md text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors w-full lg:w-auto focus-visible:ring-2 focus-visible:ring-gold" aria-label={t('nav.logout')} tabIndex={0}>{t('nav.logout')}</button>
              </>
            ) : (
              <NavLink to="/admin-login" className={navLinkClasses} onClick={handleMenuClose} aria-label={t('nav.admin')}>
                {t('admin.dashboard')}
              </NavLink>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}; 