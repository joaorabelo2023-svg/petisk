import { Plus, Minus } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCart } from '../context/CartContext';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  prices?: { P: number; G: number };
  // Lista opcional de sabores disponíveis para o produto
  flavors?: string[];
}

interface Props {
  product: Product;
  repasseTaxa: boolean | null;
}

// Taxa percentual da plataforma vinda do .env (VITE_SPLIT_PERCENT).
// Aceita formatos "0.10" (fração) ou "10" (porcentagem).
const TAXA_PERCENTUAL = (() => {
  const rawEnv = import.meta.env.VITE_SPLIT_PERCENT;
  if(rawEnv===undefined) return 0.10; // default 10%
  const raw = Number(rawEnv);
  if (!Number.isFinite(raw)) return 0.10;
  return raw > 1 ? raw / 100 : raw;
})();
export const ProductCard = ({ product, repasseTaxa }: Props) => {
  const { t } = useTranslation();
  const { items, addItem, removeItem } = useCart();
  const hasFlavors = Array.isArray(product.flavors) && product.flavors.length > 0;
  const isPizza = product.category.toLowerCase().includes('pizza');
  const [showFlavorBox, setShowFlavorBox] = useState(false);
  const [selectedFlavors, setSelectedFlavors] = useState<string[]>([]);
  const [size, setSize] = useState<'P' | 'G' | null>(null);
  const [showSizeBox, setShowSizeBox] = useState(false);
  const cartId = isPizza && size ? `${product.id}-${size}` : product.id;
  // Se o produto tiver sabores, somamos todas as variações dele no carrinho
  const inCart = hasFlavors
    ? items.filter(i => i.id.startsWith(product.id)).reduce((sum, i) => sum + i.quantity, 0)
    : items.find(i => i.id === cartId)?.quantity || 0;

  // Função utilitária para calcular preço com taxa
  function calcularPrecoComTaxa(preco: number, repasseTaxa: boolean | null) {
    if (repasseTaxa === null) return preco; // loading
    return repasseTaxa ? preco * (1 + TAXA_PERCENTUAL) : preco;
  }

  // Handler para abrir seleção de tamanho
  const handleOpenSizeBox = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowSizeBox(true);
  };
  // Handler para selecionar tamanho e adicionar ao carrinho
  const handleSelectSizeAndAdd = (s: 'P' | 'G') => {
    setSize(s);
    setShowSizeBox(false);
    addItem({ id: `${product.id}-${s}`, name: `${product.name} (${s})`, price: calcularPrecoComTaxa(product.prices ? product.prices[s] : 0, repasseTaxa), quantity: 1, image: product.image, category: product.category });
  };

  // Abre modal de sabores
  const handleOpenFlavorBox = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowFlavorBox(true);
  };

  // Alterna seleção de um sabor
  const toggleFlavor = (flavor: string) => {
    setSelectedFlavors((prev) => {
      if (prev.includes(flavor)) {
        return prev.filter(f => f !== flavor);
      }
      if (prev.length >= 4) return prev; // limite de 4 sabores
      return [...prev, flavor];
    });
  };

  // Quantidade para o item de sabores
  const [qty, setQty] = useState(1);

  const totalPrice = calcularPrecoComTaxa(product.price, repasseTaxa) * qty;

  const decrementQty = () => setQty(q => Math.max(1, q - 1));
  const incrementQty = () => setQty(q => q + 1);

  // Adiciona produto com sabores ao carrinho
  const handleAddWithFlavors = () => {
    if (selectedFlavors.length === 0) return;
    const flavorId = `${product.id}-${selectedFlavors.sort().join('-')}`;
    addItem({
      id: flavorId,
      name: `${product.name} (${selectedFlavors.join(', ')})`,
      price: calcularPrecoComTaxa(product.price, repasseTaxa),
      quantity: qty,
      image: product.image,
      category: product.category,
    });
    setShowFlavorBox(false);
    setSelectedFlavors([]);
    setQty(1);
  };

  return (
    <>
      <motion.div
        className="bg-white rounded-2xl shadow-lg overflow-hidden flex flex-col group relative border border-primary-100 hover:border-gold transition-all duration-200"
        whileHover={showFlavorBox || showSizeBox ? undefined : { scale: 1.03 }}
        transition={{ type: 'spring', stiffness: 300 }}
      >
        <div className="relative">
          <img src={product.image} alt={product.name} className="w-full h-44 object-cover" loading="lazy" />
          {/* Preço só para não-pizza */}
          {!isPizza && (
            <span className="absolute top-2 right-2 bg-white text-red-600 px-3 py-1 rounded-full font-bold shadow border-2 border-red-600">
              € {calcularPrecoComTaxa(product.price, repasseTaxa).toFixed(2)}
            </span>
          )}
          {product.category && (
            <span className="absolute top-2 left-2 bg-white text-red-600 px-2 py-0.5 rounded-full text-xs font-bold border-2 border-red-600 shadow">
              {product.category}
            </span>
          )}
        </div>
        <div className="p-4 flex-1 flex flex-col">
          <h3 className="text-lg font-bold mb-1 truncate text-red-600">{product.name}</h3>
          <p className="text-sm text-red-600 mb-2 line-clamp-2">{product.description}</p>
          {/* Se for pizza, mostrar caixa de seleção de tamanho ao clicar no botão + */}
          {isPizza && showSizeBox && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[1100]">
              <div className="bg-white rounded-xl shadow-lg p-6 flex flex-col gap-4 min-w-[220px] border-2 border-gold">
                <span className="font-bold text-primary-900 text-lg mb-2">Escolha o tamanho:</span>
                {product.prices ? (
                  <>
                    <button
                      className="w-full px-4 py-2 rounded-full border-2 border-gold bg-gold text-primary-900 font-bold text-base hover:bg-primary hover:text-white transition mb-2"
                      onClick={e => { e.stopPropagation(); handleSelectSizeAndAdd('P'); }}
                    >
                      P - € {calcularPrecoComTaxa(product.prices.P, repasseTaxa).toFixed(2)}
                    </button>
                    <button
                      className="w-full px-4 py-2 rounded-full border-2 border-gold bg-gold text-primary-900 font-bold text-base hover:bg-primary hover:text-white transition"
                      onClick={e => { e.stopPropagation(); handleSelectSizeAndAdd('G'); }}
                    >
                      G - € {calcularPrecoComTaxa(product.prices.G, repasseTaxa).toFixed(2)}
                    </button>
                  </>
                ) : (
                  <span className="text-danger font-bold">Pizza sem preços cadastrados!</span>
                )}
                <button
                  className="w-full mt-2 px-4 py-1 rounded-full border-2 border-primary-100 bg-white text-primary-900 font-semibold text-sm hover:bg-primary-50 transition"
                  onClick={e => { e.stopPropagation(); setShowSizeBox(false); }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
          {/* Modal de seleção de sabores */}
          {hasFlavors && showFlavorBox && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[1100]">
              <div className="bg-white rounded-xl shadow-lg p-6 flex flex-col gap-4 w-full max-w-sm border-2 border-gold max-h-[90vh]">
                <div className="flex flex-col gap-1 mb-2">
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-primary-900 text-lg">Escolha os Sabores</h2>
                    <span className="bg-red-600 text-white text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wide">Obrigatório</span>
                  </div>
                  <span className="text-sm text-primary-700">Seleciona 4</span>
                </div>
                <button className="absolute top-3 right-3 text-primary-700 text-xl font-bold" onClick={()=>setShowFlavorBox(false)} aria-label="Fechar">×</button>
                <div className="flex-1 overflow-y-auto divide-y">
                  {product.flavors!.map(f => {
                    const checked = selectedFlavors.includes(f);
                    return (
                      <label key={f} className="flex items-center justify-between py-3 px-1 cursor-pointer select-none gap-4">
                        <div className="flex items-center gap-3">
                          <input type="checkbox" className="form-checkbox w-5 h-5 text-gold border-primary-300" checked={checked} onChange={e=>{e.stopPropagation(); toggleFlavor(f);}} />
                          <span className="text-primary-900 text-sm">{f}</span>
                        </div>
                        <span className="text-primary-700 text-sm font-semibold">+0,00 €</span>
                      </label>
                    );
                  })}
                </div>
                {/* Nota opcional pode ser adicionada aqui se quiser */}
                <div className="pt-4 flex items-center justify-between gap-3">
                  {/* Stepper */}
                  <div className="flex items-center bg-primary-50 rounded-full px-4 py-2 gap-4">
                    <button onClick={decrementQty} className="text-primary-900 text-xl font-bold" aria-label="-">−</button>
                    <span className="font-semibold text-primary-900">{qty}</span>
                    <button onClick={incrementQty} className="text-primary-900 text-xl font-bold" aria-label="+">+</button>
                  </div>
                  {/* Add button */}
                  <button
                    className="flex-1 bg-gold hover:bg-primary text-primary-900 hover:text-white font-bold py-3 rounded-full disabled:opacity-50 transition"
                    disabled={selectedFlavors.length === 0}
                    onClick={e => {e.stopPropagation(); handleAddWithFlavors();}}
                  >
                    {t('products.addToCart')}<br/>€ {totalPrice.toFixed(2)}
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="mt-auto flex items-center gap-2">
            {!hasFlavors && inCart > 0 && (
              <>
                <button
                  className="bg-primary text-white rounded-full p-2 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-gold"
                  onClick={() => removeItem(cartId)}
                  aria-label="Remover"
                >
                  <Minus size={18} />
                </button>
                <motion.span
                  className="font-bold"
                  initial={{ scale: 0.8 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 400 }}
                >
                  {inCart}
                </motion.span>
              </>
            )}
            {/* Botão de adicionar: abre popup para pizza, adiciona direto para outros */}
            <button
              className="bg-gold text-primary-900 rounded-full p-2 ml-auto shadow hover:bg-primary hover:text-white transition focus:outline-none focus:ring-2 focus:ring-gold"
              onClick={isPizza ? handleOpenSizeBox : hasFlavors ? handleOpenFlavorBox : (e => { e.stopPropagation(); addItem({ id: cartId, name: product.name, price: calcularPrecoComTaxa(product.price, repasseTaxa), quantity: 1, image: product.image, category: product.category }); })}
              aria-label="Adicionar"
            >
              <Plus size={20} />
            </button>
          </div>
        </div>
      </motion.div>
      {/* Portals for modals */}
      {showFlavorBox && createPortal(
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[1100]" onClick={()=>{setShowFlavorBox(false);}}>
          <div className="bg-white rounded-xl shadow-lg p-6 flex flex-col gap-4 w-full max-w-sm border-2 border-gold max-h-[90vh]" onClick={e=>e.stopPropagation()}>
            <div className="flex flex-col gap-1 mb-2">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-primary-900 text-lg">Escolha os Sabores</h2>
                <span className="bg-red-600 text-white text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wide">{t('common.required')}</span>
              </div>
              <span className="text-sm text-primary-700">Seleciona 4</span>
            </div>
            <button className="absolute top-3 right-3 text-primary-700 text-xl font-bold" onClick={()=>setShowFlavorBox(false)} aria-label="Fechar">×</button>
            <div className="flex-1 overflow-y-auto divide-y">
              {product.flavors!.map(f => {
                const checked = selectedFlavors.includes(f);
                return (
                  <label key={f} className="flex items-center justify-between py-3 px-1 cursor-pointer select-none gap-4">
                    <div className="flex items-center gap-3">
                      <input type="checkbox" className="form-checkbox w-5 h-5 text-gold border-primary-300" checked={checked} onChange={()=>toggleFlavor(f)} />
                      <span className="text-primary-900 text-sm">{f}</span>
                    </div>
                    <span className="text-primary-700 text-sm font-semibold">+0,00 €</span>
                  </label>
                );
              })}
            </div>
            {/* Nota do cliente */}
            <div className="pt-4">
              <textarea rows={2} placeholder="Deixa uma nota (sem alface, molho extra, etc.)" className="w-full border border-primary-100 rounded-lg p-3 text-sm placeholder:text-primary-400 focus:outline-none focus:ring-2 focus:ring-gold" />
              <span className="text-xs text-primary-500 mt-1 block">Pode não ser possível satisfazer todos os pedidos</span>
            </div>
            <div className="pt-4 flex items-center justify-between gap-3">
              <div className="flex items-center bg-primary-50 rounded-full px-4 py-2 gap-4">
                <button onClick={decrementQty} className="text-primary-900 text-xl font-bold" aria-label="-">−</button>
                <span className="font-semibold text-primary-900">{qty}</span>
                <button onClick={incrementQty} className="text-primary-900 text-xl font-bold" aria-label="+">+</button>
              </div>
              <button
                className="flex-1 bg-gold hover:bg-primary text-primary-900 hover:text-white font-bold py-3 rounded-full disabled:opacity-50 transition"
                disabled={selectedFlavors.length === 0}
                onClick={handleAddWithFlavors}
              >
                Adicionar<br/>€ {totalPrice.toFixed(2)}
              </button>
            </div>
          </div>
        </div>, document.body)}
      {showSizeBox && createPortal(
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[1100]" onClick={()=>setShowSizeBox(false)}>
          <div className="bg-white rounded-xl shadow-lg p-6 flex flex-col gap-4 min-w-[220px] border-2 border-gold" onClick={e=>e.stopPropagation()}>
            <span className="font-bold text-primary-900 text-lg mb-2">Escolha o tamanho:</span>
            {product.prices ? (
              <>
                <button
                  className="w-full px-4 py-2 rounded-full border-2 border-gold bg-gold text-primary-900 font-bold text-base hover:bg-primary hover:text-white transition mb-2"
                  onClick={() => handleSelectSizeAndAdd('P')}
                >
                  P - € {calcularPrecoComTaxa(product.prices.P, repasseTaxa).toFixed(2)}
                </button>
                <button
                  className="w-full px-4 py-2 rounded-full border-2 border-gold bg-gold text-primary-900 font-bold text-base hover:bg-primary hover:text-white transition"
                  onClick={() => handleSelectSizeAndAdd('G')}
                >
                  G - € {calcularPrecoComTaxa(product.prices.G, repasseTaxa).toFixed(2)}
                </button>
              </>
            ) : (
              <span className="text-danger font-bold">Pizza sem preços cadastrados!</span>
            )}
            <button
              className="w-full mt-2 px-4 py-1 rounded-full border-2 border-primary-100 bg-white text-primary-900 font-semibold text-sm hover:bg-primary-50 transition"
              onClick={() => setShowSizeBox(false)}
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>, document.body)}
    </>
  );
}; 