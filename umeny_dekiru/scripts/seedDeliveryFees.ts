import 'dotenv/config';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'node:fs';
import path from 'node:path';

/*
 * Script: seedDeliveryFees.ts
 * --------------------------------------
 * Popula o Firestore com a tabela de fretes para estafetas próprios (ex.: Lisboa).
 * A estrutura criada será:
 *   Collection: deliveryFees
 *     Doc ID: lisboa
 *       city: "Lisboa"
 *       ranges: [ { minKm, maxKm, fee } ]
 * 
 * Como usar:
 *   1. Garanta que o arquivo serviceAccountKey.json está na raiz do projeto 
 *      OU defina FIREBASE_SERVICE_ACCOUNT_PATH no .env apontando para ele.
 *   2. No terminal, execute:  ts-node scripts/seedDeliveryFees.ts
 *      (ou "npm run ts-node -- scripts/seedDeliveryFees.ts")
 */

// Caminho do service account
const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || path.resolve('serviceAccountKey.json');

if (!fs.existsSync(serviceAccountPath)) {
  console.error(`❌ Service account file not found at: ${serviceAccountPath}`);
  process.exit(1);
}

initializeApp({
  credential: cert(JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))),
});

const db = getFirestore();

// Tabela de frete para Lisboa (valores em euros)
const LISBOA_TABLE = [
  { minKm: 0, maxKm: 1, fee: 3.72 },
  { minKm: 1, maxKm: 2, fee: 4.12 },
  { minKm: 2, maxKm: 3, fee: 4.28 },
  { minKm: 3, maxKm: 4, fee: 4.97 },
  { minKm: 4, maxKm: 5, fee: 5.85 },
  { minKm: 5, maxKm: 6, fee: 6.57 },
  { minKm: 6, maxKm: 7, fee: 8.14 },
  { minKm: 7, maxKm: 8, fee: 9.94 },
  { minKm: 8, maxKm: 9, fee: 11.96 },
  { minKm: 9, maxKm: 10, fee: 14.27 },
];

async function seed() {
  const ref = db.collection('deliveryFees').doc('lisboa');
  await ref.set({
    city: 'Lisboa',
    updatedAt: new Date(),
    ranges: LISBOA_TABLE,
  });
  console.log('✅ Tabela de fretes de Lisboa carregada com sucesso!');
  process.exit();
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
}); 