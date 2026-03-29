// api/daily-update.js
// Runs every day at 07:00 Israel time (05:00 UTC) via Vercel Cron
// Calls Google Gemini to select 4 new architecture projects,
// then fetches a matching image from Unsplash, saves everything to KV

import { kv } from '@vercel/kv';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const UNSPLASH_KEY  = process.env.UNSPLASH_ACCESS_KEY; // Jd9OSyfX0VeFi4Ee8qj8AbgtM1lMUkLhuK2SsqNZh3E
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

// Fetch best matching image URL from Unsplash for a given query
async function fetchUnsplashImage(query) {
  try {
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape&client_id=${UNSPLASH_KEY}`
    );
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      return data.results[0].urls.regular; // ~1080px wide, perfect for web
    }
  } catch(e) {
    console.warn('Unsplash fetch failed:', e.message);
  }
  return null;
}

const PROMPTS = {
  contemporary: `You are an architecture curator. Pick ONE interesting contemporary architecture project published recently on sites like ArchDaily, Dezeen, or Detail magazine. It should be a real, current project — not necessarily by a famous architect.

Respond ONLY with a JSON object (no markdown, no extra text):
{
  "title": "Project name",
  "architect": "Architect / Studio name",
  "year": "Year",
  "location": "City, Country",
  "locationHe": "עיר, מדינה בעברית",
  "lat": 0.0,
  "lng": 0.0,
  "source": "ArchDaily / Dezeen / Detail",
  "desc": "תיאור קצר בעברית (2-3 משפטים) על הפרויקט ומה מיוחד בו",
  "descEn": "Short description in English (2-3 sentences)",
  "unsplashQuery": "3-4 word search query for Unsplash to find a relevant image"
}`,

  classic: `You are an architecture historian. Pick ONE iconic or historically significant architectural project — from antiquity, Renaissance, Baroque, Modernism, Brutalism, or any historic era.

Respond ONLY with a JSON object (no markdown, no extra text):
{
  "title": "Project name",
  "architect": "Architect name",
  "year": "Year or period",
  "location": "City, Country",
  "locationHe": "עיר, מדינה בעברית",
  "lat": 0.0,
  "lng": 0.0,
  "source": "Wikipedia / ArchDaily",
  "desc": "תיאור קצר בעברית (2-3 משפטים) על הפרויקט ומשמעותו ההיסטורית",
  "descEn": "Short description in English (2-3 sentences) about its historical significance",
  "unsplashQuery": "3-4 word search query for Unsplash"
}`,

  israel: `You are an Israeli architecture expert. Pick ONE notable Israeli architectural project — could be historic, modern, or contemporary. It must be located in Israel.

Respond ONLY with a JSON object (no markdown, no extra text):
{
  "title": "שם הפרויקט בעברית",
  "titleEn": "Project name in English",
  "architect": "שם האדריכל",
  "year": "שנה",
  "location": "City, Israel",
  "locationHe": "עיר, ישראל",
  "lat": 0.0,
  "lng": 0.0,
  "source": "מקור",
  "desc": "תיאור קצר בעברית (2-3 משפטים)",
  "descEn": "Short description in English (2-3 sentences)",
  "unsplashQuery": "3-4 word search query for Unsplash"
}`,

  art: `You are an art curator focused on art that inspires architecture students. Pick ONE artwork — sculpture, installation, painting, or any visual art — that relates to themes of composition, materiality, space, light, or structure.

Respond ONLY with a JSON object (no markdown, no extra text):
{
  "title": "Artwork title — Artist name",
  "architect": "Artist name",
  "year": "Year",
  "location": "Museum / City, Country",
  "locationHe": "מוזיאון / עיר, מדינה בעברית",
  "lat": 0.0,
  "lng": 0.0,
  "source": "Museum name",
  "desc": "תיאור קצר בעברית (2-3 משפטים) מדוע היצירה מעניינת לסטודנטים לאדריכלות",
  "descEn": "Short description in English (2-3 sentences) of why it inspires architecture students",
  "unsplashQuery": "3-4 word search query for Unsplash"
}`
};

async function askGemini(prompt) {
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.9, maxOutputTokens: 500 }
    })
  });

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

  // Strip markdown fences if present
  const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(clean);
}

export default async function handler(req, res) {
  // Security: only allow Vercel Cron or manual trigger with secret
  const authHeader = req.headers['authorization'];
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && process.env.NODE_ENV !== 'development') {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const categories = ['contemporary', 'classic', 'israel', 'art'];
  const results = {};
  const errors = [];

  for (const cat of categories) {
    try {
      const project = await askGemini(PROMPTS[cat]);

      // Add metadata
      project.id = `${cat[0]}${Date.now()}`;
      project.date = today;
      project.cat = cat;
      const colors = {
        contemporary: '#D85A30',
        classic: '#8B6914',
        israel: '#1D6B4E',
        art: '#5B3A8C'
      };
      project.color = colors[cat];

      // Fetch relevant image from Unsplash using the query Gemini suggested
      const imageUrl = await fetchUnsplashImage(project.unsplashQuery || project.title);
      if (imageUrl) project.imageUrl = imageUrl;

      results[cat] = project;
    } catch (e) {
      errors.push({ cat, error: e.message });
      console.error(`Failed to fetch ${cat}:`, e);
    }
  }

  if (Object.keys(results).length === 0) {
    return res.status(500).json({ error: 'All categories failed', errors });
  }

  // Save today's projects to KV
  await kv.set(`projects:${today}`, JSON.stringify(results));
  await kv.set('projects:latest', JSON.stringify(results));

  // Also append to archive (keep last 90 days)
  for (const [cat, project] of Object.entries(results)) {
    const archiveKey = `archive:${cat}`;
    const existing = await kv.get(archiveKey) || '[]';
    const archive = JSON.parse(existing);
    archive.unshift(project);
    // Keep only last 90 entries
    if (archive.length > 90) archive.splice(90);
    await kv.set(archiveKey, JSON.stringify(archive));
  }

  return res.status(200).json({
    success: true,
    date: today,
    categories: Object.keys(results),
    errors
  });
}
