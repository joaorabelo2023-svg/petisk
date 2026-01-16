import { getParcel } from '../src/lib/glovoApi.js';
import { collection, query, where, getDocs, updateDoc } from 'firebase/firestore';
import { db } from '../src/lib/firebase';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  const trackingNumber = req.query.tracking;
  if (!trackingNumber) {
    return res.status(400).json({ error: 'tracking query param required' });
  }
  try {
    const parcel = await getParcel(trackingNumber);
    // Atualiza pedido no Firestore
    const ordersRef = collection(db, 'orders');
    const q = query(ordersRef, where('glovoTrackingNumber', '==', trackingNumber));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const docRef = snap.docs[0].ref;
      const current = snap.docs[0].data();
      const history = Array.isArray(current.eventHistory) ? current.eventHistory : [];
      history.push({ timestamp: new Date().toISOString(), status: parcel.status?.state || 'UNKNOWN' });
      await updateDoc(docRef, { status: `GLOVO_${parcel.status?.state}`, eventHistory: history });
    }
    res.status(200).json(parcel);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Erro interno' });
  }
} 