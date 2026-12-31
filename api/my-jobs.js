// api/my-jobs.js
// Пайдаланушының өз жарнамалары: алу (GET), өшіру (DELETE)

import { sql } from '../lib/db.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    // ===== GET /api/my-jobs?phone=... =====
    // Немесе GET /api/my-jobs?id=123&phone=... — бір жарнаманы алу
    if (req.method === 'GET') {
      const phone = normalizePhone(req.query.phone);
      if (!phone) return res.status(400).json({ error: 'Телефон қажет' });

      const user = await sql`
        SELECT id FROM users WHERE phone = ${phone} LIMIT 1
      `;
      if (user.length === 0) {
        return res.status(200).json({ jobs: [] });
      }
      const userId = user[0].id;

      // Бір жарнаманы сұрау
      if (req.query.id) {
        const jobId = parseInt(req.query.id);
        if (!jobId) return res.status(400).json({ error: 'id қате' });
        const one = await sql`
          SELECT id, title, description, kind, city, salary,
                 workers_needed, contact_phone, contact_whatsapp,
                 is_active, created_at
          FROM jobs
          WHERE id = ${jobId} AND employer_id = ${userId}
          LIMIT 1
        `;
        if (one.length === 0) {
          return res.status(404).json({ error: 'Жарнама табылмады' });
        }
        return res.status(200).json({ job: one[0] });
      }

      // Барлық жарнамалар
      const jobs = await sql`
        SELECT id, title, description, kind, city, salary,
               workers_needed, contact_phone, contact_whatsapp,
               is_active, created_at
        FROM jobs
        WHERE employer_id = ${userId}
        ORDER BY created_at DESC
      `;
      return res.status(200).json({ jobs });
    }

    // ===== DELETE =====
    if (req.method === 'DELETE') {
      const phone = normalizePhone(req.query.phone);
      const jobId = parseInt(req.query.id);
      if (!phone) return res.status(400).json({ error: 'Телефон қажет' });
      if (!jobId) return res.status(400).json({ error: 'id қажет' });

      const user = await sql`
        SELECT id FROM users WHERE phone = ${phone} LIMIT 1
      `;
      if (user.length === 0) return res.status(404).json({ error: 'Пайдаланушы табылмады' });

      const deleted = await sql`
        DELETE FROM jobs
        WHERE id = ${jobId} AND employer_id = ${user[0].id}
        RETURNING id
      `;
      if (deleted.length === 0) {
        return res.status(403).json({ error: 'Бұл жарнаманы өшіруге құқығыңыз жоқ' });
      }
      return res.status(200).json({ action: 'deleted', id: jobId });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('my-jobs.js қатесі:', error);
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
