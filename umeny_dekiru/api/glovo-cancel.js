import { cancelParcel } from '../src/lib/glovoApi.js';


export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }
  const { trackingNumber } = req.body || {};
  if (!trackingNumber) {
    return res.status(400).json({ error: 'trackingNumber é obrigatório' });
  }

  try {
    const result = await cancelParcel(trackingNumber);
    res.status(200).json(result || { cancelled: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || 'Erro ao cancelar' });
  }
} 