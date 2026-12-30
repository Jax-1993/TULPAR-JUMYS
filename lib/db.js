// lib/db.js
// Бұл файл ТЕК СЕРВЕРДЕ істейді. Браузерге шығарылмайды.

import { neon } from '@neondatabase/serverless';

// DATABASE_URL тек Vercel-дің Environment Variables-тан келеді
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL орнатылмаған. Vercel Environment Variables-ты тексеріңіз.');
}

// Neon HTTP драйвері — байланыс пулын басқарудың қажеті жоқ
export const sql = neon(process.env.DATABASE_URL);
