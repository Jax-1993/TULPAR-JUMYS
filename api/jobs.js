// api/jobs.js
// GET — белсенді жарнамаларды алу
// POST — жаңа жарнама қосу
// PATCH — бар жарнаманы жаңарту

import { sql } from '../lib/db.js';

const MAX_ACTIVE_JOBS_PER_USER = 10;
const ALLOWED_KINDS = ['sağat', 'kelisim', 'koterme', 'qurylys', 'mausym'];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const jobs = await sql`
        SELECT
          j.id, j.title, j.description, j.kind, j.city,
          j.salary, j.workers_needed, j.contact_phone,
          j.contact_whatsapp, j.image_url, j.lat, j.lng, j.address,
          j.created_at, u.full_name AS employer_name
        FROM jobs j
        LEFT JOIN users u ON u.id = j.employer_id
        WHERE j.is_active = TRUE
        ORDER BY j.created_at DESC
        LIMIT 100
      `;
      return res.status(200).json({ jobs });
    }

    if (req.method === 'POST') {
      const {
        title, description, kind, city, salary,
        workers_needed, contact_phone, contact_whatsapp,
        employer_phone, image_url, lat, lng, address
      } = req.body || {};

      if (!title || title.trim().length < 3) return res.status(400).json({ error: 'Жұмыс атауын енгізіңіз' });
      if (!kind || !ALLOWED_KINDS.includes(kind)) return res.status(400).json({ error: 'Жұмыс түрін таңдаңыз' });
      if (!city || city.trim().length < 2) return res.status(400).json({ error: 'Қаланы таңдаңыз' });
      if (!salary || salary.trim().length < 1) return res.status(400).json({ error: 'Жалақыны енгізіңіз' });
      if (!contact_phone || String(contact_phone).replace(/\D/g,'').length < 10) return res.status(400).json({ error: 'Байланыс телефонын енгізіңіз' });

      const workers = Math.max(1, parseInt(workers_needed) || 1);

      let employerId = null;
      if (employer_phone) {
        const norm = normalizePhone(employer_phone);
        if (norm) {
          const found = await sql`SELECT id FROM users WHERE phone = ${norm} LIMIT 1`;
          if (found.length > 0) employerId = found[0].id;
        }
      }

      if (employerId) {
        const countRes = await sql`
          SELECT COUNT(*)::int AS cnt FROM jobs
          WHERE employer_id = ${employerId} AND is_active = TRUE
        `;
        if ((countRes[0]?.cnt || 0) >= MAX_ACTIVE_JOBS_PER_USER) {
          return res.status(429).json({
            error: `Сізде ${MAX_ACTIVE_JOBS_PER_USER} белсенді жарнама бар. Жаңасын қосу үшін ескісін өшіріңіз.`,
            code: 'MAX_JOBS_REACHED'
          });
        }
      }

      const latVal = (lat !== null && lat !== undefined && lat !== '') ? parseFloat(lat) : null;
      const lngVal = (lng !== null && lng !== undefined && lng !== '') ? parseFloat(lng) : null;
      const safeLat = (Number.isFinite(latVal) && latVal >= -90 && latVal <= 90) ? latVal : null;
      const safeLng = (Number.isFinite(lngVal) && lngVal >= -180 && lngVal <= 180) ? lngVal : null;

      const inserted = await sql`
        INSERT INTO jobs (
          title, description, kind, city, salary,
          workers_needed, contact_phone, contact_whatsapp,
          image_url, lat, lng, address, employer_id, is_active, is_paid
        )
        VALUES (
          ${title.trim()},
          ${description ? description.trim() : null},
          ${kind},
          ${city.trim()},
          ${salary.trim()},
          ${workers},
          ${String(contact_phone).trim()},
          ${contact_whatsapp ? String(contact_whatsapp).trim() : null},
          ${image_url ? String(image_url).trim() : null},
          ${safeLat},
          ${safeLng},
          ${address ? String(address).trim() : null},
          ${employerId},
          TRUE,
          FALSE
        )
        RETURNING *
      `;
      return res.status(201).json({ job: inserted[0] });
    }

    if (req.method === 'PATCH') {
      const {
        id, title, description, kind, city, salary,
        workers_needed, contact_phone, contact_whatsapp,
        employer_phone, image_url, lat, lng, address
      } = req.body || {};

      const jobId = parseInt(id);
      if (!jobId) return res.status(400).json({ error: 'id қажет' });
      if (!title || title.trim().length < 3) return res.status(400).json({ error: 'Жұмыс атауын енгізіңіз' });
      if (!kind || !ALLOWED_KINDS.includes(kind)) return res.status(400).json({ error: 'Жұмыс түрін таңдаңыз' });
      if (!city || city.trim().length < 2) return res.status(400).json({ error: 'Қаланы таңдаңыз' });
      if (!salary || salary.trim().length < 1) return res.status(400).json({ error: 'Жалақыны енгізіңіз' });
      if (!contact_phone || String(contact_phone).replace(/\D/g,'').length < 10) return res.status(400).json({ error: 'Байланыс телефонын енгізіңіз' });

      const phone = normalizePhone(employer_phone);
      if (!phone) return res.status(400).json({ error: 'Тіркелу қажет' });

      const user = await sql`SELECT id FROM users WHERE phone = ${phone} LIMIT 1`;
      if (user.length === 0) return res.status(404).json({ error: 'Пайдаланушы табылмады' });

      const workers = Math.max(1, parseInt(workers_needed) || 1);
      const latVal = (lat !== null && lat !== undefined && lat !== '') ? parseFloat(lat) : null;
      const lngVal = (lng !== null && lng !== undefined && lng !== '') ? parseFloat(lng) : null;
      const safeLat = (Number.isFinite(latVal) && latVal >= -90 && latVal <= 90) ? latVal : null;
      const safeLng = (Number.isFinite(lngVal) && lngVal >= -180 && lngVal <= 180) ? lngVal : null;

      const updated = await sql`
        UPDATE jobs
        SET title = ${title.trim()},
            description = ${description ? description.trim() : null},
            kind = ${kind},
            city = ${city.trim()},
            salary = ${salary.trim()},
            workers_needed = ${workers},
            contact_phone = ${String(contact_phone).trim()},
            contact_whatsapp = ${contact_whatsapp ? String(contact_whatsapp).trim() : null},
            image_url = ${image_url ? String(image_url).trim() : null},
            lat = ${safeLat},
            lng = ${safeLng},
            address = ${address ? String(address).trim() : null}
        WHERE id = ${jobId} AND employer_id = ${user[0].id}
        RETURNING *
      `;

      if (updated.length === 0) return res.status(403).json({ error: 'Бұл жарнаманы өңдеуге құқығыңыз жоқ' });
      return res.status(200).json({ job: updated[0] });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('jobs.js қатесі:', error);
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
