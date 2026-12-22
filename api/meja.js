// Meja bersama Queen Mahjong.
// - Hanya ADMIN (dengan password) yang bisa membuat atau menutup meja. Password diatur di Vercel:
//   Settings > Environment Variables > ADMIN_PASSWORD (nama lama ADMIN_PIN juga diterima).
// - Setiap meja punya batas waktu (dipilih admin). Setelah habis, meja hilang otomatis.
// - Semua HP yang bergabung (lewat kode/QR) bisa mencatat dan melihat skor.
// Penyimpanan: Upstash Redis (Vercel > Storage).
//
// GET  /api/meja?c=KODE[&v=versi]        -> {v, s}, atau 204 jika belum berubah, 404 jika habis
// POST /api/meja {a:'cek', pin}          -> cek PIN admin
// POST /api/meja {a:'buat', pin, jam, s} -> buat meja baru -> {c, v}
// POST /api/meja {a:'tutup', pin, c}     -> tutup meja sekarang
// POST /api/meja {c, base, s}            -> simpan jika versi masih `base` -> {v}; jika HP lain
//                                           sudah menyimpan lebih dulu -> 409 {v, s}
// Versi berbentuk "<habis>-<waktu simpan>" (milidetik), jadi HP tahu kapan meja berakhir.
//
// Aturan faan yang dinonaktifkan admin, berlaku untuk semua meja:
// GET  /api/meja?a=aturan[&t=angka]      -> {off:[nama aturan]}. Tanpa t, jawabannya disimpan 20 detik
//                                           di CDN Vercel (hemat perintah Redis); dengan t selalu terbaru.
// POST /api/meja {a:'aturan', pin, n, on} -> aktifkan (on:true) atau nonaktifkan (on:false) aturan n -> {off}

const crypto = require('crypto');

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
const PIN = process.env.ADMIN_PASSWORD || process.env.ADMIN_PIN || '';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX = 20000;
const MAX_JAM = 72;
const OFF = 'mj:nonaktif'; // daftar nama aturan yang dinonaktifkan (Redis set, tanpa batas waktu)

// Simpan hanya jika versi belum berubah; sisa waktu meja tidak berubah (KEEPTTL).
const CAS = `local cur=redis.call('GET',KEYS[2])
if not cur then return {-1,''} end
if cur~=ARGV[1] then return {0,redis.call('GET',KEYS[1]) or ''} end
redis.call('SET',KEYS[1],ARGV[2],'KEEPTTL')
redis.call('SET',KEYS[2],ARGV[3],'KEEPTTL')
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

const newCode = () => Array.from(crypto.randomBytes(4), x => ABC[x % ABC.length]).join('');
const codeOk = c => typeof c === 'string' && /^[A-Z0-9]{4,8}$/.test(c);
const pinOk = p => {
  if (!PIN || typeof p !== 'string') return false;
  const a = crypto.createHash('sha256').update(p).digest(), b = crypto.createHash('sha256').update(PIN).digest();
  return crypto.timingSafeEqual(a, b);
};
const slow = () => new Promise(r => setTimeout(r, 1200)); // memperlambat tebak-tebakan PIN

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      if (!URL_ || !TOKEN) return res.status(503).json({ error: 'nostore' });
      if (req.query.a === 'aturan') {
        const off = await redis(['SMEMBERS', OFF]);
        if (!req.query.t) res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=20');
        return res.status(200).json({ off: off || [] });
      }
      const c = String(req.query.c || '').toUpperCase();
      if (!codeOk(c)) return res.status(400).json({ error: 'code' });
      const raw = await redis(['GET', 'm:' + c]);
      if (!raw) return res.status(404).json({ error: 'notfound' });
      const d = JSON.parse(raw);
      if (req.query.v && String(d.v) === String(req.query.v)) return res.status(204).end();
      return res.status(200).json({ v: d.v, s: d.s });
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'method' }); }

    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== 'object') return res.status(400).json({ error: 'body' });

    if (b.a === 'cek' || b.a === 'buat' || b.a === 'tutup' || b.a === 'aturan') {
      if (!PIN) return res.status(503).json({ error: 'nopin' });
      if (!pinOk(b.pin)) { await slow(); return res.status(401).json({ error: 'pin' }); }
      if (b.a === 'cek') return res.status(200).json({ ok: true });
      if (!URL_ || !TOKEN) return res.status(503).json({ error: 'nostore' });
      if (b.a === 'aturan') {
        if (typeof b.n !== 'string' || !/^[\w /-]{2,40}$/.test(b.n) || typeof b.on !== 'boolean') return res.status(400).json({ error: 'aturan' });
        await redis([b.on ? 'SREM' : 'SADD', OFF, b.n]);
        return res.status(200).json({ off: await redis(['SMEMBERS', OFF]) });
      }
      if (b.a === 'tutup') {
        const c = String(b.c || '').toUpperCase();
        if (!codeOk(c)) return res.status(400).json({ error: 'code' });
        await redis(['DEL', 'm:' + c, 'mv:' + c]);
        return res.status(200).json({ ok: true });
      }
      // buat
      const jam = Math.round(Number(b.jam) * 2) / 2;
      if (!(jam >= 0.5 && jam <= MAX_JAM)) return res.status(400).json({ error: 'jam' });
      if (typeof b.s !== 'object' || b.s === null || JSON.stringify(b.s).length > MAX) return res.status(400).json({ error: 'body' });
      const ttl = Math.round(jam * 3600), now = Date.now(), v = (now + ttl * 1000) + '-' + now;
      for (let i = 0; i < 8; i++) {
        const c = newCode();
        if (await redis(['SET', 'mv:' + c, v, 'NX', 'EX', ttl]) === 'OK') {
          await redis(['SET', 'm:' + c, JSON.stringify({ v, s: b.s }), 'EX', ttl]);
          return res.status(200).json({ c, v });
        }
      }
      return res.status(500).json({ error: 'busy' });
    }

    // simpan perubahan skor (semua yang punya kode meja)
    if (!URL_ || !TOKEN) return res.status(503).json({ error: 'nostore' });
    if (!b.c) return res.status(400).json({ error: 'code' });
    if (typeof b.s !== 'object' || b.s === null) return res.status(400).json({ error: 'body' });
    if (JSON.stringify(b.s).length > MAX) return res.status(413).json({ error: 'size' });
    const c = String(b.c).toUpperCase();
    if (!codeOk(c)) return res.status(400).json({ error: 'code' });
    const base = String(b.base || '');
    const end = base.split('-')[0];
    let now = Date.now();
    let v = end + '-' + now;
    if (v === base) v = end + '-' + (now + 1);
    const [ok, cur] = await redis(['EVAL', CAS, 2, 'm:' + c, 'mv:' + c, base, JSON.stringify({ v, s: b.s }), v]);
    if (ok === -1) return res.status(404).json({ error: 'notfound' });
    if (ok === 0) { const d = JSON.parse(cur); return res.status(409).json({ v: d.v, s: d.s }); }
    return res.status(200).json({ c, v });
  } catch (e) {
    return res.status(502).json({ error: 'store' });
  }
};
