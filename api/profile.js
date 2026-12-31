// api/profile.js
// Профильді жаңарту

import { sql } from '../lib/db.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'POST') {
      const { phone: rawPhone, full_name, city, role } = req.body || {};
      const phone = normalizePhone(rawPhone);

      if (!phone) return res.status(400).json({ error: 'Телефон қажет' });
      if (!full_name || full_name.trim().length < 2) {
        return res.status(400).json({ error: 'Аты-жөні қажет' });
      }

      const safeRole = (role === 'employer') ? 'employer' : 'seeker';

      const updated = await sql`
        UPDATE users
        SET full_name = ${full_name.trim()},
            city = ${city || null},
            role = ${safeRole}
        WHERE phone = ${phone}
        RETURNING id, phone, full_name, city, role, created_at
      `;

      if (updated.length === 0) {
        return res.status(404).json({ error: 'Пайдаланушы табылмады' });
      }

      return res.status(200).json({ user: updated[0] });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('profile.js қатесі:', error);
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
