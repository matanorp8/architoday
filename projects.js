// api/projects.js
// Returns today's projects and archive from Vercel KV

import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  // CORS for local dev
  res.setHeader('Access-Control-Allow-Origin', '*');

  const { type, cat } = req.query;

  try {
    if (type === 'today') {
      // Return today's 4 projects
      const data = await kv.get('projects:latest');
      if (!data) {
        return res.status(404).json({ error: 'No projects yet. Run /api/daily-update first.' });
      }
      return res.status(200).json(JSON.parse(data));
    }

    if (type === 'archive' && cat) {
      // Return archive for a specific category
      const data = await kv.get(`archive:${cat}`) || '[]';
      return res.status(200).json(JSON.parse(data));
    }

    return res.status(400).json({ error: 'Usage: ?type=today or ?type=archive&cat=contemporary' });

  } catch (e) {
    console.error('KV error:', e);
    return res.status(500).json({ error: e.message });
  }
}
