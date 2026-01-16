import { getDoc, doc } from 'firebase/firestore';
import { db } from '../src/lib/firebase';
import { createQuote, createParcelFromQuote } from '../src/lib/glovoApi.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  // Verifica se entregaGlovo está ativa
  const cfgSnap = await getDoc(doc(db, 'config', 'deliverySettings'));
  if (!cfgSnap.exists() || cfgSnap.data().entregaGlovo === false) {
    return res.status(403).json({ error: 'Entrega via Glovo está desativada' });
  }

  const {
    name,
    phone,
    email = '',
    paymentMethod = '',
    address,
    manifest,
    items = [],
    deliveryFee = 0,
    quoteId
  } = req.body || {};
  if (!name || !phone || !address) {
    return res.status(400).json({ error: 'Dados incompletos' });
  }

  try {
    let usedQuoteId = quoteId;

    // 1) Se não houver quoteId vindo do front, cria um novo
    if (!usedQuoteId) {
      const pickupAddressBookId = process.env.GLOVO_ADDRESS_BOOK_ID;
      if (!pickupAddressBookId) throw new Error('GLOVO_ADDRESS_BOOK_ID missing');

      const pickupDetails = { addressBook: { id: pickupAddressBookId } };
      const deliveryAddress = {
        rawAddress: `${address.street}, ${address.number}, ${address.city}, ${address.state}, ${address.postalCode}`,
        details: address.complemento || ''
      };
      const quote = await createQuote(pickupDetails, deliveryAddress);
      usedQuoteId = quote.quoteId;
    }

    // 2) Calcula valores e cria parcel a partir do quoteId
    const itemsTotal = Array.isArray(items)
      ? items.reduce((sum, it) => sum + ((it.price || 0) * (it.quantity || 1)), 0)
      : 0;

    const products = Array.isArray(items)
      ? items.map(it => ({
          name: it.name,
          externalId: it.id || '',
          quantity: it.quantity,
          price: { currencyCode: 'EUR', value: it.price },
          attributes: []
        }))
      : [];

    const price = {
      paymentType: paymentMethod.toLowerCase() === 'dinheiro' ? 'CASH_ON_DELIVERY' : 'PAID',
      delivery: { currencyCode: 'EUR', value: deliveryFee || 0 },
      parcel: { currencyCode: 'EUR', value: itemsTotal }
    };

    const payload = {
      contact: { email, name, phone },
      pickupOrderCode: Math.floor(Math.random() * 1e6),
      deliveryAddress: { details: address.complemento || '' },
      packageDetails: {
        contentType: 'FOOD',
        description: manifest,
        parcelValue: itemsTotal,
        products
      },
      price
    };

    const parcel = await createParcelFromQuote(usedQuoteId, payload);

    res.status(201).json(parcel);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Erro interno' });
  }
} 