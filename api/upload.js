// api/upload.js
// Суретті Cloudinary-ге жүктеу

import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '6mb'
    }
  }
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { image } = req.body || {};
    if (!image || typeof image !== 'string') {
      return res.status(400).json({ error: 'Сурет деректері қажет' });
    }
    // base64 немесе data URL екенін тексеру
    if (!image.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Тек сурет файлын жүктеңіз' });
    }
    // Өлшем шегі ~5 MB
    if (image.length > 7 * 1024 * 1024) {
      return res.status(413).json({ error: 'Сурет тым үлкен (макс 5 MB)' });
    }

    const uploaded = await cloudinary.uploader.upload(image, {
      folder: 'tulpar-jumys/jobs',
      resource_type: 'image',
      transformation: [
        { width: 1000, height: 1000, crop: 'limit' },
        { quality: 'auto', fetch_format: 'auto' }
      ]
    });

    return res.status(200).json({
      url: uploaded.secure_url,
      public_id: uploaded.public_id
    });

  } catch (error) {
    console.error('upload.js қатесі:', error);
    return res.status(500).json({ error: 'Суретті жүктеу сәтсіз', details: error.message });
  }
}
