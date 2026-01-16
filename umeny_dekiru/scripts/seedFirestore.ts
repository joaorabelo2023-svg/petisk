import 'dotenv/config';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'node:fs';
import path from 'node:path';

// -------- CONFIGURAÇÃO --------
// 1) Faça o download da chave de conta de serviço (serviceAccountKey.json)
//    no Console do Firebase: ⚙️ Project Settings → Service Accounts → Generate new private key.
// 2) Coloque o arquivo na pasta raiz do projeto ou informe o caminho via env.
// 3) Defina FIREBASE_SERVICE_ACCOUNT_PATH no .env se o arquivo não se chama serviceAccountKey.json
// --------------------------------

const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || path.resolve('serviceAccountKey.json');

if (!fs.existsSync(serviceAccountPath)) {
  console.error(`Arquivo de conta de serviço não encontrado em: ${serviceAccountPath}`);
  process.exit(1);
}

// Conecta usando firebase-admin
initializeApp({
  credential: cert(JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))),
});

const db = getFirestore();

// ---------- DADOS INICIAIS -------------
interface ProductSeed {
  name: string;
  description: string;
  image: string;
  category: string;
  price: number;
}

const products: ProductSeed[] = [
  // Nenhum produto mocado. Adicione seus produtos reais aqui.
];

async function seed() {
  const batch = db.batch();
  const col = db.collection('products');

  for (const p of products) {
    const ref = col.doc();
    batch.set(ref, p);
  }

  await batch.commit();
  console.log(`✅ Inseridos ${products.length} produtos em Firestore.`);
  process.exit();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
}); 