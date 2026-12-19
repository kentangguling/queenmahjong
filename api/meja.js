// Meja bersama: pencatat mengirim skor, pemain lain melihatnya.
// Penyimpanan: Upstash Redis (dihubungkan lewat Vercel > Storage).
// GET  /api/meja?c=KODE[&v=versi]   -> {v, s} atau 204 jika belum berubah
// POST /api/meja {s}                -> buat meja baru, balas {c, k, v}
// POST /api/meja {c, k, s}          -> perbarui meja (k = kunci pencatat)

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 60 * 60 * 24 * 3; // meja hilang 3 hari setelah perubahan terakhir
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX = 20000;

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
}

const rnd = (n, set) => {
  const b = require('crypto').randomBytes(n);
  return Array.from(b, x => set[x % set.length]).join('');
};
const codeOk = c => typeof c === 'string' && /^[A-Z0-9]{4,8}$/.test(c);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'nostore' });
  try {
    if (req.method === 'GET') {
      const c = String(req.query.c || '').toUpperCase();
      if (!codeOk(c)) return res.status(400).json({ error: 'code' });
      const raw = await redis(['GET', 'm:' + c]);
      if (!raw) return res.status(404).json({ error: 'notfound' });
      const d = JSON.parse(raw);
      if (req.query.v && String(d.v) === String(req.query.v)) return res.status(204).end();
      return res.status(200).json({ v: d.v, s: d.s });
    }
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
      if (!b || typeof b.s !== 'object' || b.s === null) return res.status(400).json({ error: 'body' });
      const s = JSON.stringify(b.s);
      if (s.length > MAX) return res.status(413).json({ error: 'size' });
      const v = Date.now();
      const val = JSON.stringify({ v, s: b.s });
      if (!b.c) {
        for (let i = 0; i < 8; i++) {
          const c = rnd(4, ABC), k = rnd(24, ABC);
          const ok = await redis(['SET', 'mk:' + c, k, 'NX', 'EX', TTL]);
          if (ok === 'OK') {
            await redis(['SET', 'm:' + c, val, 'EX', TTL]);
            return res.status(200).json({ c, k, v });
          }
        }
        return res.status(500).json({ error: 'busy' });
      }
      const c = String(b.c).toUpperCase();
      if (!codeOk(c)) return res.status(400).json({ error: 'code' });
      const key = await redis(['GET', 'mk:' + c]);
      if (!key) return res.status(404).json({ error: 'notfound' });
      if (key !== b.k) return res.status(403).json({ error: 'key' });
      await redis(['SET', 'm:' + c, val, 'EX', TTL]);
      await redis(['EXPIRE', 'mk:' + c, TTL]);
      return res.status(200).json({ c, v });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(502).json({ error: 'store' });
  }
};
