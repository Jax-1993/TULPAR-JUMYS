// api/auth.js
// Тіркелу / кіру API-ы (телефон арқылы)

import { sql } from '../lib/db.js';

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    // ===== GET /api/auth?phone=+77011234567 =====
    // Телефон бойынша пайдаланушыны іздеу
    if (req.method === 'GET') {
      const phone = normalizePhone(req.query.phone);
      if (!phone) {
        return res.status(400).json({ error: 'Телефон нөмірі қажет' });
      }

      const users = await sql`
        SELECT id, phone, full_name, city, role, created_at
        FROM users
        WHERE phone = ${phone}
        LIMIT 1
      `;

      if (users.length === 0) {
        return res.status(200).json({ exists: false });
      }

      return res.status(200).json({ exists: true, user: users[0] });
    }

    // ===== POST /api/auth =====
    // Тіркелу немесе кіру
    // Body: { phone, full_name?, city?, role? }
    if (req.method === 'POST') {
      const { phone: rawPhone, full_name, city, role } = req.body || {};
      const phone = normalizePhone(rawPhone);

      if (!phone) {
        return res.status(400).json({ error: 'Телефон нөмірі қажет' });
      }
      if (phone.length < 10) {
        return res.status(400).json({ error: 'Телефон нөмірі тым қысқа' });
      }

      // 1) Пайдаланушы бар ма?
      const existing = await sql`
        SELECT id, phone, full_name, city, role, created_at
        FROM users
        WHERE phone = ${phone}
        LIMIT 1
      `;

      if (existing.length > 0) {
        // Бар — кіру
        return res.status(200).json({
          action: 'login',
          user: existing[0]
        });
      }

      // 2) Жоқ — тіркелу үшін аты-жөні қажет
      if (!full_name || full_name.trim().length < 2) {
        return res.status(200).json({
          action: 'need_name',
          message: 'Аты-жөніңізді енгізіңіз'
        });
      }

      const safeRole = (role === 'employer') ? 'employer' : 'seeker';

      const inserted = await sql`
        INSERT INTO users (phone, full_name, city, role)
        VALUES (${phone}, ${full_name.trim()}, ${city || null}, ${safeRole})
        RETURNING id, phone, full_name, city, role, created_at
      `;

      return res.status(201).json({
        action: 'register',
        user: inserted[0]
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('auth.js қатесі:', error);
    return res.status(500).json({
      error: 'Сервер қатесі',
      details: error.message
    });
  }
}

// Телефон нөмірін қалыпқа келтіру: тек цифрлар, +7...
function normalizePhone(p) {
  if (!p) return '';
  let digits = String(p).replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('8')) {
    digits = '7' + digits.slice(1);
  }
  if (digits.length === 10 && !digits.startsWith('7')) {
    digits = '7' + digits;
  }
  return digits.length >= 10 ? ('+' + digits) : '';
}
