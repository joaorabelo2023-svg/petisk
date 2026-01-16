import { addDoc, collection, deleteDoc, doc, getDocs, getDoc, updateDoc, type DocumentData, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db, storage } from '../../lib/firebase';
import { Button } from '../../components/ui/Button';
import type { Product as BaseProduct } from '../../components/ProductCard';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import toast from 'react-hot-toast';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { Input } from '../../components/ui/Input';
import { Plus, Edit, Trash, Image as ImageIcon } from 'lucide-react';
import imageCompression from 'browser-image-compression';

type PizzaPrices = { P: number; G: number };
type FlavorList = string[];

export const AdminProducts = () => {
  interface Product extends BaseProduct { ativo: boolean; prices?: PizzaPrices }
  interface ProductWithFlavors extends Product { sabores?: FlavorList }
  const [products, setProducts] = useState<ProductWithFlavors[]>([]);
  const [form, setForm] = useState<{
    name: string;
    description: string;
    price: number;
    image: string;
    category: string;
    prices?: PizzaPrices;
    ativo: boolean;
    flavors: FlavorList;
  }>({
    name: '',
    description: '',
    price: 0,
    image: '',
    category: '',
    prices: undefined,
    ativo: true,
    flavors: [],
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const uniqueCategories = Array.from(new Set(products.map(p => p.category).filter(Boolean)));
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [bulkPrice, setBulkPrice] = useState('');
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkDescription, setBulkDescription] = useState('');
  const [orderedCategories, setOrderedCategories] = useState<string[]>([]);
  const [productOrder, setProductOrder] = useState<string[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [newFlavor, setNewFlavor] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [quickCat, setQuickCat] = useState('');
  const [showAddCatModal, setShowAddCatModal] = useState(false);
  const quickAddCategory = async () => {
    const cat = quickCat.trim();
    if (!cat) return;
    if (orderedCategories.includes(cat)) {
      toast.error('Categoria já existe');
      return;
    }
    const updated = [...orderedCategories, cat];
    setOrderedCategories(updated);
    setQuickCat('');
    await setDoc(doc(db, 'categoriasOrdem', 'ordem'), { ordem: updated });
    toast.success('Categoria adicionada');
    setShowAddCatModal(false);
  };
  // quickRemoveCategory removido – chips não são mais usados

  const CATEGORY_OPTIONS = [
    ...orderedCategories
  ];

  const fetchProducts = async () => {
    setLoading(true);
    const snapshot = await getDocs(collection(db, 'menuItems'));
    const data = snapshot.docs.map((d: DocumentData) => ({
      id: d.id,
      name: d.data().nome,
      description: d.data().descricao,
      price: d.data().preco,
      image: d.data().imagemURL,
      category: d.data().categoria || '',
      ativo: d.data().ativo !== false,
      sabores: d.data().sabores || [],
    }));
    setProducts(data);
    // Fetch saved product order
    const ordemDoc = await getDoc(doc(db,'produtosOrdem','ordem'));
    let ordemArr: string[] = [];
    if(ordemDoc.exists()) ordemArr = ordemDoc.data().ordem || [];
    // Guarantee all product ids are present
    data.forEach(pr=>{ if(!ordemArr.includes(pr.id)) ordemArr.push(pr.id); });
    setProductOrder(ordemArr);
    setLoading(false);
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    async function fetchCategories() {
      setLoadingCategories(true);
      const snapshot = await getDocs(collection(db, 'menuItems'));
      const allCats = Array.from(new Set(snapshot.docs.map(d => d.data().categoria).filter(Boolean)));
      const ordemSnap = await getDocs(collection(db, 'categoriasOrdem'));
      let ordem: string[] = [];
      if (!ordemSnap.empty) {
        ordem = ordemSnap.docs[0].data().ordem || [];
      }
      const ordered = ordem.concat(allCats.filter(cat => !ordem.includes(cat)));
      setOrderedCategories(ordered);
      setLoadingCategories(false);
    }
    fetchCategories();
  }, [products]);

  const isPizza = form.category.toLowerCase().includes('pizza');

  const handleSubmit = async () => {
    if (!form.category.trim()) {
      toast.error('Selecione ou adicione uma categoria antes de salvar.');
      return;
    }
    try {
      const menuItem: {
        nome: string;
        descricao: string;
        imagemURL: string;
        categoria: string;
        prices?: PizzaPrices;
        preco?: number;
        ativo: boolean;
        sabores?: FlavorList;
      } = {
        nome: form.name,
        descricao: form.description,
        imagemURL: form.image,
        categoria: form.category,
        ativo: form.ativo,
        ...(form.flavors.length > 0 ? { sabores: form.flavors } : {}),
      };
      if (isPizza && form.prices) {
        menuItem.prices = form.prices;
        menuItem.preco = form.prices.P;
      } else {
        menuItem.preco = form.price;
      }
      if (editingId) {
        await updateDoc(doc(db, 'menuItems', editingId), menuItem);
        toast.success('Produto atualizado!');
      } else {
        await addDoc(collection(db, 'menuItems'), menuItem);
        toast.success('Produto cadastrado!');
      }
      setForm({ name: '', description: '', price: 0, image: '', category: '', prices: undefined, ativo: true, flavors: [] });
      setEditingId(null);
      fetchProducts();
    } catch {
      toast.error('Erro ao salvar produto.');
    }
  };

  const handleEdit = (p: ProductWithFlavors) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      description: p.description,
      price: p.price,
      image: p.image,
      category: p.category,
      prices: p.prices,
      ativo: p.ativo,
      flavors: p.sabores || [],
    });
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'menuItems', id));
      toast.success('Produto excluído!');
    fetchProducts();
    } catch {
      toast.error('Erro ao excluir produto.');
    }
  };

  // Duplica um produto
  const handleDuplicate = async (p: ProductWithFlavors) => {
    try {
      // Buscar dados atuais direto do Firestore para garantir consistência
      const snap = await getDoc(doc(db, 'menuItems', p.id));
      if (!snap.exists()) return;
      const data = snap.data();
      // Remove campos que não devem ser copiados/override
      delete data.createdAt;
      // Salva novo documento
      await addDoc(collection(db, 'menuItems'), data);
      toast.success('Produto duplicado!');
      fetchProducts();
    } catch {
      toast.error('Erro ao duplicar produto.');
    }
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const compressedFile = await imageCompression(file, {
        maxSizeMB: 0.3,
        maxWidthOrHeight: 800,
        useWebWorker: true,
        fileType: 'image/webp',
      });
      const imageRef = ref(storage, `pratos/${file.name.split('.')[0]}-${Date.now()}.webp`);
      await uploadBytes(imageRef, compressedFile);
      const url = await getDownloadURL(imageRef);
      setForm((prev) => ({ ...prev, image: url }));
      toast.success('Imagem otimizada e enviada!');
    } catch {
      toast.error('Erro ao enviar imagem.');
    } finally {
      setUploading(false);
    }
  };

  const handleBulkEdit = async () => {
    for (const id of selectedProducts) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const update: {[key: string]: any} = {};
      if (bulkPrice) update.preco = Number(bulkPrice);
      if (bulkCategory) update.categoria = bulkCategory;
      if (bulkDescription) update.descricao = bulkDescription;
      await updateDoc(doc(db, 'menuItems', id), update);
    }
    toast.success('Produtos atualizados!');
    setSelectedProducts([]);
    setShowBulkEdit(false);
    setBulkPrice('');
    setBulkCategory('');
    setBulkDescription('');
    fetchProducts();
  };

  const saveCategoryOrder = async (ordem: string[]) => {
    setOrderedCategories(ordem);
    await setDoc(doc(db, 'categoriasOrdem', 'ordem'), { ordem });
  };

  const moveCategory = (idx: number, dir: -1 | 1) => {
    const newOrder = [...orderedCategories];
    if (idx + dir < 0 || idx + dir >= newOrder.length) return;
    [newOrder[idx], newOrder[idx + dir]] = [newOrder[idx + dir], newOrder[idx]];
    saveCategoryOrder(newOrder);
  };

  const removeCategory = (cat: string) => {
    const updated = orderedCategories.filter(c=>c!==cat);
    saveCategoryOrder(updated);
  };

  const saveProductOrder = async (ordem:string[])=>{
     setProductOrder(ordem);
     await setDoc(doc(db,'produtosOrdem','ordem'),{ordem});
  };

  const moveProduct = (id:string, dir:-1|1)=>{
     const current = [...productOrder];
     // ensure all current product ids present
     products.forEach(pr=>{ if(!current.includes(pr.id)) current.push(pr.id); });
     const idx=current.indexOf(id);
     if(idx<0) return; const newIdx=idx+dir; if(newIdx<0||newIdx>=current.length) return;
     [current[idx], current[newIdx]]=[current[newIdx], current[idx]];
     saveProductOrder(current);
  };

  const filteredProducts = products.filter(p => !categoryFilter || p.category === categoryFilter);
  const sortedProducts = [...filteredProducts].sort((a,b)=>{
     const ia = productOrder.indexOf(a.id);
     const ib = productOrder.indexOf(b.id);
     if(ia===-1 && ib===-1) return 0;
     if(ia===-1) return 1;
     if(ib===-1) return -1;
     return ia-ib;
  });
  const totalPages=Math.ceil(sortedProducts.length/itemsPerPage);
  const paginatedProducts=sortedProducts.slice((currentPage-1)*itemsPerPage,currentPage*itemsPerPage);

  return (
    <div className="min-h-screen flex items-center justify-center bg-primary-50 py-8">
      <div className="relative w-full max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4 pt-12">
          <ImageIcon className="text-gold" size={36} />
          <h1 className="text-3xl md:text-4xl font-extrabold text-primary tracking-tight">Gerenciar Produtos</h1>
        </div>
        <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl p-6 md:p-12 flex flex-col gap-10 border-2 border-gold relative">
          {showCategoryModal && (
            <>
              <div className="fixed inset-0 bg-black bg-opacity-40 z-30" onClick={() => setShowCategoryModal(false)} />
              <div className="fixed left-1/2 top-1/2 z-40 -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-0">
                <div className="bg-white border-2 border-gold rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-lg font-bold text-primary">Ordenar Categorias da Ementa</span>
                    <Button variant="outline" size="sm" onClick={() => setShowCategoryModal(false)}>Fechar</Button>
                  </div>
                  {loadingCategories ? <Skeleton count={2} height={30} /> : (
                    <ul className="flex flex-col gap-2">
                      {orderedCategories.map((cat, idx) => (
                        <li key={cat} className="flex items-center gap-2 bg-primary-50 rounded shadow px-3 py-2">
                          <span className="flex-1 font-semibold text-primary-900 truncate">{cat}</span>
                          <Button size="sm" variant="outline" className="px-3" onClick={() => moveCategory(idx, -1)} disabled={idx === 0}>↑</Button>
                          <Button size="sm" variant="outline" className="px-3" onClick={() => moveCategory(idx, 1)} disabled={idx === orderedCategories.length - 1}>↓</Button>
                          <Button size="sm" variant="destructive" className="px-3" onClick={() => removeCategory(cat)}><Trash size={14}/></Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {/* Removido campo de adicionar categoria aqui */}
                </div>
              </div>
            </>
          )}
          <div className="mb-6 flex flex-col sm:flex-row gap-2 items-center">
            <label className="font-semibold text-primary-900">Filtrar por categoria:</label>
            <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="border rounded px-3 py-2">
              <option value="">Todas</option>
              {uniqueCategories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            {selectedProducts.length > 0 && (
              <Button variant="gold" onClick={() => setShowBulkEdit(true)} className="ml-2">Editar em massa</Button>
            )}
          </div>
          {showBulkEdit && (
            <div className="p-4 bg-white border rounded shadow mb-6 flex flex-col gap-3 max-w-md">
              <h3 className="font-bold text-primary-900 mb-2">Edição em massa</h3>
              <label className="font-semibold text-primary-900">Novo preço (€):
                <input type="number" value={bulkPrice} onChange={e => setBulkPrice(e.target.value)} className="border rounded px-3 py-2 ml-2 w-32" min={0} step={0.01} />
              </label>
              <label className="font-semibold text-primary-900">Nova categoria:
                <input type="text" value={bulkCategory} onChange={e => setBulkCategory(e.target.value)} className="border rounded px-3 py-2 ml-2 w-48" />
              </label>
              <label className="font-semibold text-primary-900">Nova descrição:
                <input type="text" value={bulkDescription} onChange={e => setBulkDescription(e.target.value)} className="border rounded px-3 py-2 ml-2 w-full" />
              </label>
              <div className="flex gap-2 mt-2">
                <Button variant="gold" onClick={handleBulkEdit}>Aplicar</Button>
                <Button variant="outline" onClick={() => setShowBulkEdit(false)}>Cancelar</Button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div className="bg-primary-50 rounded-2xl shadow-lg p-8 flex flex-col gap-4 border border-primary-100">
              {/* Seleção de categoria */}
              <label className="font-semibold text-primary-900">Categoria
                <div className="flex gap-2 mt-1 items-center">
                  <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="flex-1 border-2 border-primary-100 rounded-lg p-2 text-base focus:border-gold focus:ring-2 focus:ring-gold">
                    <option value="">Selecione...</option>
                    {CATEGORY_OPTIONS.map(cat=> <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                  <Button variant="outline" size="sm" onClick={()=>setShowAddCatModal(true)}>+ Categoria</Button>
                  <Button variant="outline" size="sm" onClick={()=>setShowCategoryModal(true)}>Ordenar</Button>
                </div>
              </label>
              {/* Modal de nova categoria */}
              {showAddCatModal && (
                <>
                  <div className="fixed inset-0 bg-black/40 z-40" onClick={()=>setShowAddCatModal(false)} />
                  <div className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm p-0">
                    <div className="bg-white border-2 border-gold rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
                      <h3 className="text-lg font-bold text-primary">Adicionar Categoria</h3>
                      <Input placeholder="Nome da categoria" value={quickCat} onChange={e=>setQuickCat(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'){ e.preventDefault(); quickAddCategory(); }}} />
                      <div className="flex gap-2 justify-end mt-2">
                        <Button variant="outline" onClick={()=>setShowAddCatModal(false)}>Cancelar</Button>
                        <Button variant="gold" onClick={quickAddCategory}>Adicionar</Button>
                      </div>
                    </div>
                  </div>
                </>
              )}
              <label className="font-semibold text-primary-900">Nome do Produto
                <Input placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 text-lg" />
              </label>
              <label className="font-semibold text-primary-900">Descrição
                <textarea className="border-2 border-primary-100 rounded-lg p-3 mt-1 w-full focus:border-gold focus:ring-2 focus:ring-gold transition text-lg" placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
              {isPizza ? (
                <div className="flex gap-4">
                  <label className="font-semibold text-primary-900 flex-1">Preço P (€)
                    <Input type="number" placeholder="Preço P" value={form.prices?.P ?? ''} onChange={e => {
                      const value = Number(e.target.value);
                      setForm(f => ({
                        ...f,
                        prices: { P: value, G: f.prices?.G ?? 0 }
                      }));
                    }} className="mt-1 text-lg" min={0} step={0.01} />
                  </label>
                  <label className="font-semibold text-primary-900 flex-1">Preço G (€)
                    <Input type="number" placeholder="Preço G" value={form.prices?.G ?? ''} onChange={e => {
                      const value = Number(e.target.value);
                      setForm(f => ({
                        ...f,
                        prices: { P: f.prices?.P ?? 0, G: value }
                      }));
                    }} className="mt-1 text-lg" min={0} step={0.01} />
                  </label>
                </div>
              ) : (
                <label className="font-semibold text-primary-900">Preço (€)
                  <Input type="number" placeholder="Preço" value={form.price} onChange={e => setForm({ ...form, price: Number(e.target.value) })} className="mt-1 text-lg" min={0} step={0.01} />
                </label>
              )}
              {/* Campo de sabores */}
              <label className="font-semibold text-primary-900">Sabores (opcional)
                <div className="flex gap-2 mt-1 items-center">
                  <Input
                    placeholder="Adicionar sabor"
                    value={newFlavor}
                    onChange={e => setNewFlavor(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const flavor = newFlavor.trim();
                        if (flavor && !form.flavors.includes(flavor)) {
                          setForm(f => ({ ...f, flavors: [...f.flavors, flavor] }));
                          setNewFlavor('');
                        }
                      }
                    }}
                    className="flex-1"
                  />
                  <Button size="sm" variant="outline" onClick={() => {
                    const flavor = newFlavor.trim();
                    if (flavor && !form.flavors.includes(flavor)) {
                      setForm(f => ({ ...f, flavors: [...f.flavors, flavor] }));
                      setNewFlavor('');
                    }
                  }}>Adicionar</Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {form.flavors.map(fl => (
                    <span key={fl} className="flex items-center bg-primary-50 border border-primary-100 rounded-full px-3 py-1 text-sm">
                      {fl}
                      <button className="ml-1 text-red-500" onClick={() => setForm(f => ({ ...f, flavors: f.flavors.filter(s => s !== fl) }))}>×</button>
                    </span>
                  ))}
                </div>
              </label>
              <label className="font-semibold text-primary-900 flex items-center gap-2">Visível na ementa
                <input type="checkbox" checked={form.ativo} onChange={e=>setForm({...form,ativo:e.target.checked})} />
              </label>
              <label className="font-semibold text-primary-900">Imagem
                <div className="flex flex-col items-center gap-2 mt-1">
                  <input type="file" accept="image/*" id="img-upload" className="hidden" onChange={e => e.target.files && handleImageUpload(e.target.files[0])} />
                  <label htmlFor="img-upload" className="cursor-pointer flex flex-col items-center justify-center border-2 border-dashed border-gold rounded-xl w-full h-40 bg-white hover:bg-gold/10 transition group">
                    {form.image ? (
                      <img src={form.image} alt="Prato" className="h-36 object-contain rounded-xl" />
                    ) : (
                      <>
                        <ImageIcon className="text-gold mb-2 group-hover:scale-110 transition" size={32} />
                        <span className="text-primary-700">Clique ou arraste para enviar imagem</span>
                      </>
                    )}
                  </label>
                  {form.image && (
                    <Button size="sm" variant="outline" className="mt-1" onClick={() => setForm(f => ({ ...f, image: '' }))}>Remover Imagem</Button>
                  )}
                  {uploading && <div className='text-sm text-primary-700'>Enviando imagem...</div>}
                </div>
              </label>
              <Button className="w-full text-lg py-3 rounded-full font-bold bg-gold text-primary-900 hover:bg-primary hover:text-white transition-all shadow-lg mt-2 flex items-center justify-center gap-2" onClick={handleSubmit} isLoading={uploading} disabled={!form.category.trim()}>
                {editingId ? (<><Edit size={20} /> Atualizar</>) : (<><Plus size={20} /> Cadastrar</>)}
              </Button>
            </div>
            <div className="space-y-6">
              {loading ? (
                <Skeleton count={4} height={100} className="mb-2" />
              ) : paginatedProducts.length === 0 ? (
                <p className="text-primary-700">Nenhum produto cadastrado.</p>
              ) : (
                paginatedProducts.map((p) => (
                  <div key={p.id} className="flex items-center gap-6 bg-white border-2 border-primary-100 rounded-2xl p-4 shadow-lg hover:shadow-gold/40 transition-all group">
                    <input
                      type="checkbox"
                      checked={selectedProducts.includes(p.id)}
                      onChange={e => {
                        setSelectedProducts(sel =>
                          e.target.checked ? [...sel, p.id] : sel.filter(id => id !== p.id)
                        );
                      }}
                      className="mr-2 h-5 w-5 text-gold border-primary-200 rounded focus:ring-gold"
                    />
                    {p.image && <img src={p.image} alt={p.name} className="w-20 h-20 object-cover rounded-xl border-2 border-gold group-hover:scale-105 transition" />}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-lg text-primary-900 truncate">{p.name}</h3>
                      <p className="text-sm text-primary-700 truncate">{p.category}</p>
                      <span className="text-black font-bold text-lg">€ {typeof p.price === 'number' ? p.price.toFixed(2) : '—'}</span>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleEdit(p)} className="flex items-center gap-1"><Edit size={16} /> Editar</Button>
                      {(()=>{const idx=sortedProducts.findIndex(it=>it.id===p.id); return (
                      <>
                        <Button size="sm" variant="outline" onClick={()=>moveProduct(p.id,-1)} disabled={idx<=0}>↑</Button>
                        <Button size="sm" variant="outline" onClick={()=>moveProduct(p.id,1)} disabled={idx===sortedProducts.length-1}>↓</Button>
                      </>);})()}
                      <Button variant="outline" size="sm" onClick={() => handleDuplicate(p)} className="flex items-center gap-1"><Plus size={16}/> Duplicar</Button>
                      <Button variant="outline" size="sm" onClick={() => handleDelete(p.id)} className="flex items-center gap-1"><Trash size={16} /> Excluir</Button>
                      <Button size="sm" variant={ p.ativo ? 'destructive':'gold' } onClick={async()=>{
                        await updateDoc(doc(db,'menuItems',p.id),{ativo: !p.ativo});
                        fetchProducts();
                      }}>
                        {p.ativo ? 'Ocultar' : 'Mostrar'}
                      </Button>
                    </div>
                  </div>
                ))
              )}
              {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-6">
                  <Button size="sm" variant="outline" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Anterior</Button>
                  {Array.from({ length: totalPages }).map((_, idx) => (
                    <Button
                      key={idx + 1}
                      size="sm"
                      variant={currentPage === idx + 1 ? 'gold' : 'outline'}
                      onClick={() => setCurrentPage(idx + 1)}
                    >
                      {idx + 1}
                    </Button>
                  ))}
                  <Button size="sm" variant="outline" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Próxima</Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}; 