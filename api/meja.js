// Meja bersama: semua HP yang bergabung bisa mencatat skor dan melihatnya.
// Penyimpanan: Upstash Redis (dihubungkan lewat Vercel > Storage).
// GET  /api/meja?c=KODE[&v=versi]   -> {v, s}, atau 204 jika belum berubah
// POST /api/meja {s}                -> buat meja baru, balas {c, v}
// POST /api/meja {c, base, s}       -> simpan jika versi meja masih `base` -> {v};
//                                      jika HP lain sudah mengubahnya -> 409 {v, s}

// Cari alamat & token Redis, juga jika Vercel menambahkan awalan nama (misalnya MEJA_KV_REST_API_URL).
function findStore(env) {
  for (const [u, t] of [['KV_REST_API_URL', 'KV_REST_API_TOKEN'], ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']]) {
    if (env[u] && env[t]) return [env[u], env[t]];
    for (const k of Object.keys(env)) {
      if (k.endsWith('_' + u)) { const tk = k.slice(0, -u.length) + t; if (env[tk]) return [env[k], env[tk]]; }
    }
  }
  return [null, null];
}
const [URL_, TOKEN] = findStore(process.env);
const TTL = 60 * 60 * 24 * 3; // meja hilang 3 hari setelah perubahan terakhir
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX = 20000;

// Simpan hanya jika versi belum berubah (dijalankan sekaligus di Redis).
const CAS = `local cur=redis.call('GET',KEYS[2])
if not cur then return {-1,''} end
if cur~=ARGV[1] then return {0,redis.call('GET',KEYS[1]) or ''} end
redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[4])
redis.call('SET',KEYS[2],ARGV[3],'EX',ARGV[4])
return {1,''}`;

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
}

const newCode = () => Array.from(require('crypto').randomBytes(4), x => ABC[x % ABC.length]).join('');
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
      if (JSON.stringify(b.s).length > MAX) return res.status(413).json({ error: 'size' });
      if (!b.c) {
        const v = String(Date.now());
        for (let i = 0; i < 8; i++) {
          const c = newCode();
          if (await redis(['SET', 'mv:' + c, v, 'NX', 'EX', TTL]) === 'OK') {
            await redis(['SET', 'm:' + c, JSON.stringify({ v, s: b.s }), 'EX', TTL]);
            return res.status(200).json({ c, v });
          }
        }
        return res.status(500).json({ error: 'busy' });
      }
      const c = String(b.c).toUpperCase();
      if (!codeOk(c)) return res.status(400).json({ error: 'code' });
      const base = String(b.base || '');
      let v = String(Date.now());
      if (v === base) v = String(+v + 1);
      const [ok, cur] = await redis(['EVAL', CAS, 2, 'm:' + c, 'mv:' + c, base, JSON.stringify({ v, s: b.s }), v, TTL]);
      if (ok === -1) return res.status(404).json({ error: 'notfound' });
      if (ok === 0) { const d = JSON.parse(cur); return res.status(409).json({ v: d.v, s: d.s }); }
      return res.status(200).json({ c, v });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(502).json({ error: 'store' });
  }
};
