// Willow & Whiskers: concept-demo server. Node 18+, zero dependencies (http, fs, path, crypto only).
const http = require('http'), fs = require('fs'), fsp = require('fs/promises'), path = require('path'), crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const PUB = path.join(__dirname, 'public'), DATA = path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });   // startup only; everything after this is non-blocking

// Admin key: from the environment, or random per run (printed once, only when generated here).
let KEY = process.env.ADMIN_KEY, generated = false;
if (!KEY) { KEY = crypto.randomBytes(18).toString('base64url'); generated = true; }
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const keyOk = given => crypto.timingSafeEqual(sha(given), sha(KEY));

// TRUST_PROXY=<number of reverse proxies in front of this server> (e.g. 1 for Render/Railway/Nginx, 2 for Cloudflare + host).
// We read the Nth address from the RIGHT of X-Forwarded-For: those are appended by your own proxies. The leftmost
// entries are client-supplied and can be forged, so trusting them would let anyone dodge the rate limits.
const HOPS = process.env.TRUST_PROXY === '1' ? 1 : Math.max(0, parseInt(process.env.TRUST_PROXY, 10) || 0);
const ip = req => {
  if (HOPS > 0) { const xs = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean); if (xs[xs.length - HOPS]) return xs[xs.length - HOPS]; }
  return req.socket.remoteAddress || 'unknown';
};

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

// ---- storage: async, atomic (temp file + rename), one write queue per file so concurrent posts can't clobber each other ----
const file = n => path.join(DATA, n + '.json');
const read = async n => { try { return JSON.parse(await fsp.readFile(file(n), 'utf8')); } catch { return []; } };
const queues = new Map();
const mutate = (n, fn) => {
  const run = async () => { const a = await read(n), out = fn(a); const tmp = `${file(n)}.${process.pid}.tmp`; await fsp.writeFile(tmp, JSON.stringify(a, null, 2)); await fsp.rename(tmp, file(n)); return out; };
  const next = (queues.get(n) || Promise.resolve()).then(run, run); queues.set(n, next.catch(() => {})); return next;
};
const add = (n, r) => mutate(n, a => { a.push({ id: crypto.randomBytes(5).toString('hex'), at: new Date().toISOString(), ...r }); });
const remove = (n, id) => mutate(n, a => { const i = a.findIndex(x => x.id === id); if (i < 0) return false; a.splice(i, 1); return true; });
const clean = (v, max = 500) => String(v || '').trim().slice(0, max);
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// ---- rate limits (in memory, pruned) ----
const formHits = new Map(), adminFails = new Map();
const hit = (map, who, windowMs) => { const now = Date.now(), a = (map.get(who) || []).filter(t => now - t < windowMs); a.push(now); map.set(who, a); return a.length; };
setInterval(() => { const now = Date.now(); for (const [m, w] of [[formHits, 6e4], [adminFails, 9e5]]) for (const [k, a] of m) if (!a.some(t => now - t < w)) m.delete(k); }, 6e4).unref();

// ---- responses ----
const baseHeaders = req => {
  const h = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': CSP };
  if (req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https') h['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  return h;
};
const send = (req, res, code, obj, extra = {}) => { res.writeHead(code, { ...baseHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...extra }); res.end(JSON.stringify(obj)); };
// Plain HTML reply for forms posted without JavaScript (static text only, never user input)
const htmlPage = (req, res, code, title, msg) => {
  res.writeHead(code, { ...baseHeaders(req), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | Willow &amp; Whiskers</title><link rel="stylesheet" href="/styles.css"></head><body class="page"><main class="wrap"><a class="back" href="/">← Back to the shop</a><h1>${title}</h1><p>${msg}</p></main></body></html>`);
};
const isJson = req => /json/.test(req.headers['content-type'] || '');
const body = req => new Promise(r => {
  let d = ''; req.on('data', c => { d += c; if (d.length > 1e4) req.destroy(); });
  req.on('end', () => { try { r(isJson(req) ? JSON.parse(d) : Object.fromEntries(new URLSearchParams(d))); } catch { r({}); } });
  req.on('error', () => r({}));
});

// ---- forms ----
const holdUntil = () => new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
const build = {
  contact: async b => ({ name: clean(b.name, 80), email: clean(b.email, 120), message: clean(b.message, 1000) }),
  subscribe: async b => ({ email: clean(b.email, 120) }),
  reservations: async b => {   // never trust the client's product name: look the id up in products.json
    const prod = (await read('products')).find(p => p.id === clean(b.productId, 20));
    return prod ? { name: clean(b.name, 80), phone: clean(b.phone, 30), productId: prod.id, product: prod.name, holdUntil: holdUntil() } : null;
  },
};
const valid = { contact: r => r.name && okEmail(r.email) && r.message, subscribe: r => okEmail(r.email), reservations: r => r.name && r.phone.length >= 6 };
const THANKS = { contact: ['Thank you', "We've got your message and will reply soon."], subscribe: ['You\'re on the list', 'Thank you. You can unsubscribe at any time.'], reservations: ['Reserved', 'We will hold it for three days. Pay in store.'] };

// ---- static files ----
async function serveFile(req, res, p, status, st) {
  const ext = path.extname(p), isAsset = p.startsWith(path.join(PUB, 'assets') + path.sep);
  const etag = '"' + st.size.toString(16) + '-' + Math.floor(st.mtimeMs).toString(16) + '"';
  const h = { ...baseHeaders(req), 'Content-Type': MIME[ext] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Last-Modified': st.mtime.toUTCString(), 'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache' };
  if (!isAsset) h.ETag = etag;
  if (path.basename(p) === 'admin.html') h['X-Robots-Tag'] = 'noindex';
  if (status === 200 && !isAsset && req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); }
  const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (rg && status === 200) {
    const s0 = rg[1] ? +rg[1] : 0, e0 = rg[2] ? Math.min(+rg[2], st.size - 1) : st.size - 1;
    if (s0 > e0 || s0 >= st.size) { res.writeHead(416, { ...h, 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, { ...h, 'Content-Range': `bytes ${s0}-${e0}/${st.size}`, 'Content-Length': e0 - s0 + 1 });
    return req.method === 'HEAD' ? res.end() : fs.createReadStream(p, { start: s0, end: e0 }).pipe(res);
  }
  res.writeHead(status, { ...h, 'Content-Length': st.size });
  return req.method === 'HEAD' ? res.end() : fs.createReadStream(p).pipe(res);
}

// ---- admin auth (shared by list and delete) ----
function adminOk(req, res) {
  const who = ip(req);
  if ((adminFails.get(who) || []).filter(t => Date.now() - t < 9e5).length >= 10) { send(req, res, 429, { error: 'Too many attempts. Try again later.' }); return false; }
  if (!keyOk(req.headers['x-admin-key'] || '')) { hit(adminFails, who, 9e5); send(req, res, 401, { error: 'Unauthorized' }); return false; }
  return true;
}

http.createServer(async (req, res) => {
  try {
    const route = new URL(req.url, 'http://x').pathname;
    const del = /^\/api\/admin\/(contact|subscribe|reservations)\/([a-z0-9]{1,20})$/.exec(route);
    if (del) {
      if (req.method !== 'DELETE') return send(req, res, 405, { error: 'Method not allowed' }, { Allow: 'DELETE' });
      if (!adminOk(req, res)) return;
      return send(req, res, (await remove(del[1], del[2])) ? 200 : 404, { ok: true });
    }
    const api = /^\/api\/(products|admin|contact|subscribe|reservations)$/.exec(route);
    if (api) {
      const name = api[1], isPost = ['contact', 'subscribe', 'reservations'].includes(name);
      if (req.method !== (isPost ? 'POST' : 'GET')) return send(req, res, 405, { error: 'Method not allowed' }, { Allow: isPost ? 'POST' : 'GET' });
      if (name === 'products') return send(req, res, 200, await read('products'));
      if (name === 'admin') { if (!adminOk(req, res)) return; return send(req, res, 200, { contact: await read('contact'), subscribe: await read('subscribe'), reservations: await read('reservations') }); }
      const json = isJson(req), fail = (code, msg) => json ? send(req, res, code, { error: msg }) : htmlPage(req, res, code, 'Something needs fixing', msg);
      if (hit(formHits, ip(req), 6e4) > 20) return fail(429, 'Too many requests. Please wait a minute.');
      const b = await body(req);
      if (clean(b.website, 200)) return json ? send(req, res, 201, { ok: true }) : htmlPage(req, res, 200, ...THANKS[name]);   // honeypot: accept and discard
      const rec = await build[name](b);
      if (!rec || !valid[name](rec)) return fail(400, 'Please check the details and try again.');
      await add(name, rec);
      return json ? send(req, res, 201, { ok: true, holdUntil: rec.holdUntil }) : htmlPage(req, res, 200, ...THANKS[name]);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(req, res, 405, { error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
    let rel; try { rel = decodeURIComponent(route); } catch { rel = '/404'; }
    if (rel.includes('\0')) rel = '/404';
    const p = path.normalize(path.join(PUB, rel === '/' ? 'index.html' : rel));
    if (p === PUB || p.startsWith(PUB + path.sep)) { const st = await fsp.stat(p).catch(() => null); if (st && st.isFile()) return serveFile(req, res, p, 200, st); }
    const p404 = path.join(PUB, '404.html'); return serveFile(req, res, p404, 404, await fsp.stat(p404));
  } catch { try { send(req, res, 500, { error: 'Something went wrong.' }); } catch {} }
}).listen(PORT, () => {
  console.log(`Willow & Whiskers (concept demo) running at http://localhost:${PORT}`);
  if (generated) console.log(`Admin inbox: /admin.html   key (this run only): ${KEY}`);
  else console.log('Admin inbox: /admin.html   (key from ADMIN_KEY)');
  if (HOPS) console.log(`Trusting ${HOPS} proxy hop(s) for client IPs.`);
});
