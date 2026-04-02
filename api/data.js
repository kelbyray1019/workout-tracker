const { Redis } = require('@upstash/redis');

const redis = new Redis({
  url:   process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

const DATA_KEY = 'workoutTracker';

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // ── GET: load saved state ─────────────────────────────────────────────────
  if (req.method === 'GET') {
    try {
      const data = await redis.get(DATA_KEY);
      return res.status(200).json({ data: data ?? null });
    } catch (err) {
      console.error('Redis GET error:', err);
      return res.status(500).json({ error: 'Failed to load data' });
    }
  }

  // ── POST: save state ──────────────────────────────────────────────────────
  if (req.method === 'POST') {
    const { data } = req.body ?? {};

    // Basic guard — don't overwrite with empty/corrupt payloads
    if (!data || typeof data !== 'object' || !data.history) {
      return res.status(400).json({ error: 'Invalid payload' });
    }

    try {
      await redis.set(DATA_KEY, data);
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('Redis SET error:', err);
      return res.status(500).json({ error: 'Failed to save data' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
