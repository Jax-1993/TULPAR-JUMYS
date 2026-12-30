// api/health.js
// Дерекқор қосылымын тексеру үшін

import { sql } from '../lib/db.js';

export default async function handler(req, res) {
  try {
    // Ең қарапайым сұраныс — 1 қайтарады
    const result = await sql`SELECT 1 as ok`;
    
    // Кестелерді тексеру
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `;
    
    return res.status(200).json({
      status: 'ok',
      message: 'Дерекқорға қосылу сәтті',
      db_time: result[0].ok,
      tables: tables.map(t => t.table_name),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Health check қатесі:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Дерекқорға қосылу сәтсіз',
      error: error.message
    });
  }
}
