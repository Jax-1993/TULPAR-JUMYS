// api/favorites.js
// Таңдаулылар: алу (GET) және қосу/өшіру (POST)

import { sql } from '../lib/db.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    // ===== GET /api/favorites?phone=+77011234567 =====
    if (req.method === 'GET') {
      const phone = normalizePhone(req.query.phone);
      if (!phone) return res.status(400).json({ error: 'Телефон қажет' });

      const user = await sql`
        SELECT id FROM users WHERE phone = ${phone} LIMIT 1
      `;
      if (user.length === 0) {
        return res.status(200).json({ favorites: [] });
      }

      const rows = await sql`
        SELECT job_id FROM favorites WHERE user_id = ${user[0].id}
      `;
      const favoriteIds = rows.map(r => r.job_id);
      return res.status(200).json({ favorites: favoriteIds });
    }

    // ===== POST /api/favorites =====
    // Body: { phone, job_id }
    if (req.method === 'POST') {
      const { phone: rawPhone, job_id } = req.body || {};
      const phone = normalizePhone(rawPhone);
      const jobId = parseInt(job_id);

      if (!phone) return res.status(400).json({ error: 'Телефон қажет' });
      if (!jobId) return res.status(400).json({ error: 'job_id қажет' });

      const user = await sql`
        SELECT id FROM users WHERE phone = ${phone} LIMIT 1
      `;
      if (user.length === 0) {
        return res.status(404).json({ error: 'Пайдаланушы табылмады' });
      }
      const userId = user[0].id;

      // Бар ма?
      const existing = await sql`
        SELECT id FROM favorites WHERE user_id = ${userId} AND job_id = ${jobId}
      `;

      if (existing.length > 0) {
        // Бар — өшіру
        await sql`DELETE FROM favorites WHERE id = ${existing[0].id}`;
        return res.status(200).json({ action: 'removed', job_id: jobId });
      } else {
        // Жоқ — қосу
        await sql`
          INSERT INTO favorites (user_id, job_id) VALUES (${userId}, ${jobId})
        `;
        return res.status(201).json({ action: 'added', job_id: jobId });
      }
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('favorites.js қатесі:', error);
    return res.status(500).json({ error: 'Сервер қатесі', details: error.message });
  }
}

function normalizePhone(p) {
  if (!p) return '';
  let digits = String(p).replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('8')) digits = '7' + digits.slice(1);
  if (digits.length === 10 && !digits.startsWith('7')) digits = '7' + digits;
  return digits.length >= 10 ? ('+' + digits) : '';
}
