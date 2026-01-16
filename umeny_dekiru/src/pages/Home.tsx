import { collection, getDocs, type DocumentData, doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { db } from '../lib/firebase';
import { ProductCard, type Product } from '../components/ProductCard';
import { Cart } from '../components/Cart';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import heroImg from '../assets/logo.png';
import bannerImg from '../assets/banner.png';
import { Button } from '../components/ui/Button';
import { Section } from '../components/ui/Section';
import { getRestauranteStatus, type RestauranteStatus, getPromotions, type Promotion } from '../lib/services';
import { useTranslation } from 'react-i18next';

export const Home = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // category filter state
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const cardapioRef = useRef<HTMLHeadingElement>(null);
  const [restauranteStatus, setRestauranteStatus] = useState<RestauranteStatus>('fechado');
  const [statusLoading, setStatusLoading] = useState(true);
  const [activePromos, setActivePromos] = useState<Promotion[]>([]);
  const [categoryOrder, setCategoryOrder] = useState<string[]>([]);
  const [repasseTaxa, setRepasseTaxa] = useState<boolean | null>(null);

  // Hook de tradução deve vir depois de todos os outros hooks
  const { t, i18n } = useTranslation();

  // Otimizações de hooks SEMPRE antes de qualquer return condicional
  const handleCategory = useCallback((cat: string | null) => setActiveCategory(cat), []);
  const handleScrollToMenu = useCallback(() => cardapioRef.current?.scrollIntoView({ behavior: 'smooth' }), []);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'menuItems'));
        const data = snapshot.docs
          .filter((d: DocumentData) => d.data().ativo !== false)
          .map((d: DocumentData) => {
          const item = d.data();
          return {
            id: d.id,
            name: item.nome,
            price: item.preco,
            description: item.descricao,
            image: item.imagemURL,
            category: item.categoria || '',
            prices: item.prices,
            flavors: item.sabores || [],
          };
        });
        setProducts(data);
      } catch (err) {
        console.error(err);
        setError(t('home.error'));
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  useEffect(() => {
    getRestauranteStatus().then((status) => {
      setRestauranteStatus(status);
      setStatusLoading(false);
    });
  }, []);

  // Listen repasseTaxa em tempo real
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'config', 'repasseTaxa'), (snap) => {
      setRepasseTaxa(snap.exists() ? !!snap.data().ativo : false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    getPromotions().then(promos => {
      const now = new Date();
      const validPromos = promos.filter(p => p.active && (!p.validUntil || new Date(p.validUntil) >= now));
      setActivePromos(validPromos);
    });
  }, []);

  useEffect(() => {
    async function fetchCategoryOrder() {
      const snap = await getDocs(collection(db, 'categoriasOrdem'));
      if (!snap.empty) {
        const ordem = snap.docs[0].data().ordem || [];
        setCategoryOrder(ordem);
      }
    }
    fetchCategoryOrder();
  }, []);

  // Função para traduzir dados dos produtos
  const translateProductData = useCallback((text: string, type: 'name' | 'description' | 'category') => {
    if (!text) return text;
    
    try {
      switch (type) {
        case 'name': {
          const translatedName = t(`products.names.${text}`);
          // Se a tradução retornar a chave (não encontrou), retorna o texto original
          if (translatedName.startsWith('products.names.')) {
            console.warn(`Nome não traduzido: ${text} (idioma: ${i18n.language})`);
            return text;
          }
          return translatedName;
        }
        case 'description': {
          // Procura por padrões específicos na descrição
          let translatedDesc = text;
          if (text.includes('Para 3 Pessoas')) {
            translatedDesc = text.replace('Para 3 Pessoas', t('products.descriptions.Para 3 Pessoas'));
          }
          if (text.includes('Para 6 Pessoas')) {
            translatedDesc = text.replace('Para 6 Pessoas', t('products.descriptions.Para 6 Pessoas'));
          }
          if (text.includes('Para 5 Pessoas')) {
            translatedDesc = text.replace('Para 5 Pessoas', t('products.descriptions.Para 5 Pessoas'));
          }
          if (text.includes('Para 2 Pessoas')) {
            translatedDesc = text.replace('Para 2 Pessoas', t('products.descriptions.Para 2 Pessoas'));
          }
          
          // Tenta traduzir a descrição completa
          const fullTranslated = t(`products.descriptions.${text}`);
          if (!fullTranslated.startsWith('products.descriptions.')) {
            return fullTranslated;
          }
          
          return translatedDesc;
        }
        case 'category': {
          const translatedCategory = t(`products.categories.${text}`);
          // Se a tradução retornar a chave (não encontrou), retorna o texto original
          if (translatedCategory.startsWith('products.categories.')) {
            console.warn(`Categoria não traduzida: ${text} (idioma: ${i18n.language})`);
            return text;
          }
          return translatedCategory;
        }
        default:
          return text;
      }
    } catch (error) {
      console.error('Erro na tradução:', error);
      return text; // Retorna o texto original se houver erro na tradução
    }
  }, [t, i18n.language]);

  // Ordenar categorias conforme ordem salva
  const categories = useMemo(() => {
    // Primeiro, traduz todas as categorias únicas dos produtos
    const translatedCategories = Array.from(new Set(products.map((p) => p.category)))
      .map(cat => translateProductData(cat, 'category'));
    
    // Remove duplicatas após tradução
    const uniqueTranslatedCategories = Array.from(new Set(translatedCategories));
    
    // Se há ordem salva, aplica ela
    if (categoryOrder.length > 0) {
      // Filtra apenas as categorias que existem nos produtos
      const validOrderedCategories = categoryOrder.filter(cat => 
        uniqueTranslatedCategories.includes(cat)
      );
      
      // Adiciona as categorias que não estão na ordem mas existem nos produtos
      const remainingCategories = uniqueTranslatedCategories.filter(cat => 
        !validOrderedCategories.includes(cat)
      );
      
      return [...validOrderedCategories, ...remainingCategories];
    }
    
    return uniqueTranslatedCategories;
  }, [products, categoryOrder, translateProductData]);

  if (loading) {
    return (
      <Section className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-40">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="rounded-2xl shadow-lg border border-primary-100 bg-white p-4 flex flex-col gap-3">
            <Skeleton height={176} className="rounded-xl mb-2" />
            <Skeleton height={24} width={120} className="mb-1" />
            <Skeleton height={16} width={180} className="mb-2" />
            <div className="flex items-center gap-2 mt-auto">
              <Skeleton height={36} width={80} />
              <Skeleton height={36} width={100} />
            </div>
          </div>
        ))}
      </Section>
    );
  }

  if (error) {
    return <div className="h-screen flex items-center justify-center text-red-500">{t('home.error')}</div>;
  }

  return (
    <Section>
      {/* PROMOÇÕES ATIVAS */}
      {activePromos.length > 0 && (
        <div className="mb-3 flex flex-row gap-3 overflow-x-auto pb-2">
          {activePromos.map(activePromo => (
            <div key={activePromo.id} className="bg-yellow-50 border border-gold rounded-lg shadow p-2 flex flex-col gap-1 items-start min-w-[240px] max-w-xs">
              <span className="uppercase text-[10px] font-bold text-primary-900 tracking-widest bg-white/80 px-2 py-0.5 rounded mb-1">{t('admin.specialPromotion')}</span>
              <div className="flex flex-wrap gap-1 mb-1">
                <span className="font-bold text-primary-900 text-sm">{activePromo.title}</span>
                {activePromo.validUntil && (
                  <span className="text-[10px] text-primary-700 ml-2">{t('admin.validUntil')}: {new Date(activePromo.validUntil).toLocaleDateString()}</span>
                )}
              </div>
              <ul className="flex flex-wrap gap-1 mb-1">
                {activePromo.items.map(item => (
                  <li key={item.id} className="bg-white/80 px-2 py-0.5 rounded text-primary-900 font-semibold text-xs border border-gold">{item.name}</li>
                ))}
              </ul>
              <div className="flex items-end gap-2 mt-1">
                <span className="text-base font-extrabold text-black">€ {activePromo.promoPrice.toFixed(2)}</span>
                <span className="text-xs line-through text-primary-400">€ {activePromo.items.reduce((sum, i) => sum + (typeof i.price === 'number' ? i.price : 0), 0).toFixed(2)}</span>
                {activePromo.discount > 0 && (
                  <span className="bg-red-500 text-white font-bold px-2 py-0.5 rounded text-xs">-{activePromo.discountType === 'percentual' ? activePromo.discount + '%' : '€' + activePromo.discount}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {/* BANNER PRINCIPAL FULL WIDTH */}
      <div className="relative group mb-16 -mx-4 sm:-mx-6 md:-mx-8 lg:-mx-12 overflow-hidden">
        {/* Imagem */}
        <img
          src={bannerImg}
          alt={t('home.hero.title')}
          className="w-full min-h-[400px] sm:h-[420px] lg:h-[520px] object-cover transition-transform duration-500 group-hover:scale-110"
        />
        {/* Overlay escuro */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/80 via-black/40 to-black/10" />
        {/* Conteúdo */}
        <div className="absolute inset-0 flex flex-col lg:flex-row items-center justify-between gap-8 px-6 sm:px-12 lg:px-24 py-10">
          <div className="flex-1 flex flex-col items-start gap-5 text-left max-w-xl">
            {/* Selo de status */}
            {statusLoading ? (
              <span className="inline-flex items-center gap-2 bg-gray-200 text-gray-800 font-bold px-6 py-2 rounded-full text-base shadow-lg" aria-label={t('home.status.loading')}>
                {t('home.status.loading')}
              </span>
            ) : restauranteStatus === 'aberto' ? (
              <span className="inline-flex items-center gap-2 bg-green-500 text-white font-bold px-6 py-2 rounded-full text-base shadow-lg border-2 border-green-700" aria-label={t('home.status.open')}>
                🟢 {t('home.status.open')} {t('home.status.receivingOrders')}
              </span>
            ) : restauranteStatus === 'retirada' ? (
              <span className="inline-flex items-center gap-2 bg-yellow-400 text-yellow-900 font-bold px-6 py-2 rounded-full text-base shadow-lg border-2 border-yellow-600" aria-label={t('home.status.pickupOnly')}>
                🟡 {t('home.status.open')} {t('home.status.pickupOnly')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 bg-red-500 text-white font-bold px-6 py-2 rounded-full text-base shadow-lg border-2 border-red-700" aria-label={t('home.status.closed')}>
                🔴 {t('home.status.closed')} {t('home.status.atTheMoment')}
              </span>
            )}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white drop-shadow-lg">{t('home.hero.title')}</h1>
            <p className="text-lg sm:text-xl lg:text-2xl text-white/90 max-w-lg">{t('home.hero.subtitle')}</p>
            <Button size="lg" variant="gold" className="text-lg sm:text-xl px-8 py-4 shadow-lg w-full sm:w-auto text-center mt-2" onClick={handleScrollToMenu}>
              {t('home.hero.cta')}
            </Button>
          </div>
          {/* Logo */}
          <div className="hidden lg:flex justify-center flex-1">
            <img src={heroImg} alt="Logo Petisk" className="w-72 h-72 object-contain rounded-3xl shadow-2xl border-4 border-gold bg-white/90" />
          </div>
        </div>
      </div>
      {/* HERO SECTION */}
      <section className="hidden">
        <div className="flex-1 flex flex-col items-start gap-4">
          {/* Selo de status */}
          <div className="w-full flex justify-center mb-4">
            {statusLoading ? (
              <span className="inline-flex items-center gap-2 bg-gray-200 text-gray-800 font-bold px-6 py-2 rounded-full text-base shadow-lg" aria-label={t('home.status.loading')}>
                {t('home.status.loading')}...
              </span>
            ) : restauranteStatus === 'aberto' ? (
              <span className="inline-flex items-center gap-2 bg-green-500 text-white font-bold px-6 py-2 rounded-full text-base shadow-lg border-2 border-green-700" aria-label={t('home.status.open')}>
                🟢 {t('home.status.open')} {t('home.status.receivingOrders')}
              </span>
            ) : restauranteStatus === 'retirada' ? (
              <span className="inline-flex items-center gap-2 bg-yellow-400 text-yellow-900 font-bold px-6 py-2 rounded-full text-base shadow-lg border-2 border-yellow-600" aria-label={t('home.status.pickupOnly')}>
                🟡 {t('home.status.open')} {t('home.status.pickupOnly')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 bg-red-500 text-white font-bold px-6 py-2 rounded-full text-base shadow-lg border-2 border-red-700" aria-label={t('home.status.closed')}>
                🔴 {t('home.status.closed')} {t('home.status.atTheMoment')}
              </span>
            )}
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-primary drop-shadow mb-2 text-center w-full">{t('home.hero.title')}</h1>
          <p className="text-lg md:text-xl text-primary-900 opacity-80 mb-2 max-w-xl">{t('home.hero.subtitle')}</p>
          <Button size="lg" variant="gold" className="text-xl px-8 py-4 shadow-lg" onClick={handleScrollToMenu}>{t('home.hero.cta')}</Button>
        </div>
        <div className="flex-1 flex justify-center">
          <img src={heroImg} alt="Logo Petisk" className="w-80 h-80 object-cover rounded-3xl shadow-2xl border-4 border-gold bg-white" />
        </div>
      </section>
      {/* CARDÁPIO */}
      <h2 ref={cardapioRef} className="text-3xl font-extrabold text-primary mb-6 text-center drop-shadow">{t('nav.menu')}</h2>
      {/* Category filter chips */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        <button
          className={`px-3 py-1 rounded-full text-sm font-bold shadow transition-colors duration-200 ${!activeCategory ? 'bg-red-600 text-white border-2 border-red-800' : 'bg-gray-100 text-gray-800 border border-gray-300'}`}
          onClick={() => handleCategory(null)}
        >
          {t('home.categories.all')}
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            className={`px-3 py-1 rounded-full text-sm font-bold shadow transition-colors duration-200 whitespace-nowrap ${activeCategory === cat ? 'bg-red-600 text-white border-2 border-red-800' : 'bg-gray-100 text-gray-800 border border-gray-300'}`}
            onClick={() => handleCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>
      {(activeCategory ? [activeCategory] : categories).map((cat) => (
        <section key={cat} className="mb-8">
          <h2 className="text-2xl font-bold mb-4">{cat}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {products
              .filter((p) => {
                // Filtra produtos pela categoria original ou traduzida
                const productCategory = p.category;
                const translatedCategory = translateProductData(productCategory, 'category');
                return translatedCategory === cat;
              })
              .map((p) => {
                // Cria um produto com dados traduzidos
                const translatedProduct = {
                  ...p,
                  name: translateProductData(p.name, 'name'),
                  description: translateProductData(p.description, 'description'),
                  category: translateProductData(p.category, 'category')
                };
                
                return (
                  <ProductCard key={p.id} product={translatedProduct} repasseTaxa={repasseTaxa} />
                );
              })}
          </div>
        </section>
      ))}
      <Cart />
    </Section>
  );
}; 
