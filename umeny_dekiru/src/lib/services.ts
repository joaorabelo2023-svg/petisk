// === GLOVO DELIVERY ===
export async function glovoGetQuote(address: { rawAddress: string; details?: any; coordinates?: any }) {
  try {
    const res = await fetch('/api/glovo-quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address })
    });
    if (!res.ok) throw new Error('Erro ao cotar entrega Glovo');
    return await res.json();
  } catch (err) {
    alertError(err, 'Erro ao cotar entrega Glovo');
    throw err;
  }
}

export async function glovoCreateOrder(order: { name: string; phone: string; email?: string; paymentMethod?: string; address: any; manifest?: string; items?: any[]; deliveryFee?: number; quoteId?: string }) {
  try {
    const res = await fetch('/api/glovo-create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    });
    if (!res.ok) throw new Error('Erro ao criar pedido Glovo');
    return await res.json();
  } catch (err) {
    alertError(err, 'Erro ao criar pedido Glovo');
    throw err;
  }
}

export async function glovoCancelOrder(trackingNumber: string) {
  try {
    const res = await fetch('/api/glovo-cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackingNumber })
    });
    if (!res.ok) throw new Error('Erro ao cancelar pedido Glovo');
    return await res.json();
  } catch (err) {
    alertError(err, 'Erro ao cancelar pedido Glovo');
    throw err;
  }
}

export async function glovoGetStatus(tracking: string) {
  try {
    const res = await fetch(`/api/glovo-get-status?tracking=${encodeURIComponent(tracking)}`);
    if (!res.ok) throw new Error('Erro ao consultar status Glovo');
    return await res.json();
  } catch (err) {
    alertError(err, 'Erro ao consultar status Glovo');
    throw err;
  }
}
import { db, storage } from './firebase';
import { collection, getDocs, addDoc, onSnapshot, updateDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { alertError } from './alertError';

// Busca todos os itens do menu
export interface Product {
  id: string;
  nome: string;
  preco: number;
  descricao: string;
  imagemURL: string;
  categoria: string;
  prices?: Record<string, number>;
}
export async function getMenuItems(): Promise<Product[]> {
  try {
    const snapshot = await getDocs(collection(db, 'menuItems'));
    return snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        nome: data.nome,
        preco: typeof data.preco === 'number' ? data.preco : 0,
        descricao: data.descricao || '',
        imagemURL: data.imagemURL || '',
        categoria: data.categoria || '',
        prices: data.prices || undefined,
      };
    }) as Product[];
  } catch (err) {
    alertError(err, 'Erro ao carregar o menu');
    return [];
  }
}

// Cria um novo pedido
export interface Cliente {
  nome: string;
  telefone: string;
  endereco: string;
}
export interface PratoPedido {
  nome: string;
  preco: number;
}
export interface OrderData {
  pratos: PratoPedido[];
  total: number;
  cliente: Cliente;
  serviceType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  orderStatus: 'OPEN' | 'PENDING_PAYMENT' | 'CONFIRMED' | 'CLOSED';
  tableIdentifier?: string;
}
export async function createOrder(orderData: OrderData): Promise<string> {
  try {
    const orderRef = collection(db, 'orders');
    const docRef = await addDoc(orderRef, {
      ...orderData,
      createdAt: serverTimestamp(),
      status: orderData.orderStatus, // mantém compatibilidade
    });
    return docRef.id;
  } catch (err) {
    alertError(err, 'Erro ao criar pedido');
    throw err;
  }
}

// Escuta pedidos em tempo real
export function getOrdersRealtime(callback: (orders: (OrderData & { id: string })[]) => void) {
  return onSnapshot(collection(db, 'orders'), (snapshot) => {
    const data = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(data as (OrderData & { id: string })[]);
  });
}

// Atualiza status do pedido
export async function updateOrderStatus(orderId: string, status: string) {
  try {
    const orderRef = doc(db, 'orders', orderId);
    // Atualiza ambos os campos para manter compatibilidade legado
    await updateDoc(orderRef, { status, orderStatus: status });
  } catch (err) {
    alertError(err, 'Erro ao atualizar status do pedido');
    throw err;
  }
}

// Faz upload de imagem para o Storage e retorna a URL
export async function uploadImageToStorage(file: File): Promise<string> {
  try {
    const imageRef = ref(storage, `pratos/${file.name}-${Date.now()}`);
    await uploadBytes(imageRef, file);
    return await getDownloadURL(imageRef);
  } catch (err) {
    alertError(err, 'Erro ao enviar imagem');
    throw err;
  }
}

// === STATUS DO RESTAURANTE ===

export type RestauranteStatus = 'aberto' | 'retirada' | 'fechado';

export async function getRestauranteStatus(): Promise<RestauranteStatus> {
  try {
    const docRef = doc(db, 'config', 'statusRestaurante');
    const snap = await (await import('firebase/firestore')).getDoc(docRef);
    if (snap.exists()) {
      return (snap.data().status as RestauranteStatus) || 'fechado';
    }
  } catch (err) {
    alertError(err, 'Erro ao consultar status do restaurante');
  }
  return 'fechado';
}

export async function setRestauranteStatus(status: RestauranteStatus): Promise<void> {
  try {
    const docRef = doc(db, 'config', 'statusRestaurante');
    await setDoc(docRef, { status }, { merge: true });
  } catch (err) {
    alertError(err, 'Erro ao atualizar status do restaurante');
    throw err;
  }
}

export interface Promotion {
  id?: string;
  title: string;
  items: { id: string; name: string; price: number }[];
  promoPrice: number;
  validUntil: string; // ISO date
  discount: number; // percentual aplicado
  discountType?: 'valor' | 'percentual';
  active?: boolean;
}

export async function createPromotion(promo: Omit<Promotion, 'id'>): Promise<void> {
  try {
    await addDoc(collection(db, 'promocoes'), { ...promo, active: promo.active ?? true });
  } catch (err) {
    alertError(err, 'Erro ao criar promoção');
    throw err;
  }
}

export async function getPromotions(): Promise<Promotion[]> {
  try {
    const snapshot = await getDocs(collection(db, 'promocoes'));
    return snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        active: typeof data.active === 'boolean' ? data.active : true,
      };
    }) as Promotion[];
  } catch (err) {
    alertError(err, 'Erro ao buscar promoções');
    return [];
  }
}

// ==== CHECKOUT STRIPE ====
export interface CheckoutItem { name: string; price: number; quantity: number; category?: string; }

// Cria uma sessão de checkout Stripe
export async function createStripeCheckoutSession({ items, customerEmail, customerName, phone, address, connectedAccountId, paymentMethod, serviceType, tableIdentifier, deliveryProvider, valorFrete, orderId }: { items: CheckoutItem[]; customerEmail: string; customerName: string; phone: string; address: string; connectedAccountId?: string; paymentMethod: string; serviceType?: string; tableIdentifier?: string; deliveryProvider?: string; valorFrete?: number; orderId?: string; }) {
  try {
    const res = await fetch('/api/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, customerEmail, customerName, phone, address, connectedAccountId, paymentMethod, serviceType, tableIdentifier, deliveryProvider, valorFrete, orderId })
    });
    if (!res.ok) throw new Error('Erro ao criar sessão de pagamento');
    return await res.json();
  } catch (err) {
    alertError(err, 'Erro ao iniciar pagamento');
    throw err;
  }
} 