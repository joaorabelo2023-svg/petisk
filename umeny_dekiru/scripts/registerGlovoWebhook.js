// Script para registrar o webhook da Glovo
// Rode: node scripts/registerGlovoWebhook.js

import fetch from 'node-fetch';

async function getAccessToken() {
  // Usa o endpoint local já criado para obter o access_token
  const res = await fetch('https://umeny-paulinha.vercel.app/api/glovo-auth.js');
  const data = await res.json();
  if (!data.access_token) throw new Error('Falha ao obter access_token');
  return data.access_token;
}

async function registerWebhook() {
  const accessToken = await getAccessToken();
  const callbackUrl = 'https://umeny-paulinha.vercel.app/api/glovo-webhook.js';
  const partnerSecret = 'SUA_SECRET_AQUI'; // Troque por um segredo forte

  const response = await fetch('https://api.glovoapp.com/v2/laas/webhooks', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      callbackUrl,
      eventType: 'STATUS_UPDATE',
      partnerSecret
    })
  });
  const data = await response.json();
  console.log('Resposta do registro do webhook:', data);
}

registerWebhook().catch(console.error); 