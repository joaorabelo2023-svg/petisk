import { getDocs, collection, query, where, updateDoc } from 'firebase/firestore';
import { db } from '../src/lib/firebase';

const PARTNER_SECRET = process.env.GLOVO_PARTNER_SECRET || 'SUA_SECRET_AQUI';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  // Autenticação do webhook
  const authHeader = req.headers['authorization'];
  // A Glovo envia Authorization igual ao partnerSecret (sem Bearer). Aceita os dois formatos.
  if (!authHeader || (authHeader !== PARTNER_SECRET && authHeader !== `Bearer ${PARTNER_SECRET}`)) {
    return res.status(401).json({ error: 'Unauthorized webhook' });
  }

  const event = req.body;
  console.log('Webhook Glovo recebido:', event);

  if (event.eventType === 'STATUS_UPDATE') {
    const trackingNumber = event.trackingNumber;
  const status = event.status;
    if (trackingNumber && status) {
    const ordersRef = collection(db, 'orders');
      const q = query(ordersRef, where('glovoTrackingNumber', '==', trackingNumber));
    const snap = await getDocs(q);
    if (!snap.empty) {
        const docRef = snap.docs[0].ref;
        // Adiciona a entrada no histórico e status atual
        const current = snap.docs[0].data();
        const history = Array.isArray(current.eventHistory) ? current.eventHistory : [];
        history.push({ timestamp: new Date().toISOString(), status });
        await updateDoc(docRef, { status: `GLOVO_${status}`, eventHistory: history });
      }
    }
  }

  res.status(200).json({ received: true });
} 