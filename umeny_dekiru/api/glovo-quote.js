import { createQuote } from '../src/lib/glovoApi.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  try {
    const { address } = req.body || {};
    if (!address || !address.rawAddress) {
      return res.status(400).json({ error: 'address.rawAddress is required' });
    }
    const pickupAddressBookId = process.env.GLOVO_ADDRESS_BOOK_ID;
    if (!pickupAddressBookId) throw new Error('GLOVO_ADDRESS_BOOK_ID missing');

    const pickupDetails = { addressBook: { id: pickupAddressBookId } };
    const deliveryAddress = address; // Deve conter rawAddress (e opcional details, coordinates)

    const quote = await createQuote(pickupDetails, deliveryAddress);
    res.status(201).json(quote);
  } catch (err) {
    console.error(err);
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('LOGISTICS_UNAVAILABLE')) {
      return res.status(400).json({
        errorCode: 'LOGISTICS_UNAVAILABLE',
        error: 'Desculpe, ainda não entregamos nesse endereço. Tente outro local ou escolha Take-Away.'
      });
    }
    res.status(500).json({ error: msg || 'Erro interno' });
  }
} 