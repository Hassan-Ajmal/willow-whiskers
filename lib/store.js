'use strict';
// Storage + rate-limit counters in Upstash Redis, via its REST API (plain fetch, no dependencies).
// Env (injected automatically by the Vercel "Upstash Redis" integration): UPSTASH_REDIS_REST_URL / _TOKEN, or the older KV_REST_API_URL / _TOKEN.
const crypto = require('crypto');
// The Vercel integration may add a custom prefix (e.g. STORAGE_KV_REST_API_URL), so match on the variable's ending.
const find = re => { const k = Object.keys(process.env).find(n => re.test(n) && process.env[n]); return k ? process.env[k] : undefined; };
const base = () => find(/(^|_)(UPSTASH_REDIS_REST_URL|KV_REST_API_URL)$/);
const token = () => find(/(^|_)(UPSTASH_REDIS_REST_TOKEN|KV_REST_API_TOKEN)$/);

async function call(path, payload) {
  if (!base() || !token()) throw new Error('storage-not-configured');
  const r = await fetch(base().replace(/\/$/, '') + path, { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  if (!r.ok) throw new Error('storage-error');
  return r.json();
}
const run = async (...cmd) => { const d = await call('', cmd); if (d.error) throw new Error('storage-error'); return d.result; };
const pipe = async cmds => (await call('/pipeline', cmds)).map(x => { if (x.error) throw new Error('storage-error'); return x.result; });
const bucket = sec => Math.floor(Date.now() / (sec * 1000));

module.exports = {
  configured: () => !!(base() && token()),
  ping: () => run('PING'),
  // fixed-window counters (functions are stateless, so limits must live in the database)
  async hit(key, sec) { const k = `ww:rl:${key}:${bucket(sec)}`; return (await pipe([['INCR', k], ['EXPIRE', k, sec * 2]]))[0]; },
  async count(key, sec) { return Number(await run('GET', `ww:rl:${key}:${bucket(sec)}`)) || 0; },
  // one hash per collection: field = id, value = JSON record
  async add(coll, rec) { const id = crypto.randomBytes(5).toString('hex'); await run('HSET', 'ww:' + coll, id, JSON.stringify({ id, at: new Date().toISOString(), ...rec })); return id; },
  async list(coll) {
    const flat = (await run('HGETALL', 'ww:' + coll)) || [], out = [];
    for (let i = 1; i < flat.length; i += 2) { try { out.push(JSON.parse(flat[i])); } catch {} }
    return out.sort((a, b) => (a.at < b.at ? -1 : 1));
  },
  async remove(coll, id) { return (await run('HDEL', 'ww:' + coll, id)) === 1; },
};
