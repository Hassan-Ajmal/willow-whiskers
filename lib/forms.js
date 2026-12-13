'use strict';
const store = require('./store'), { PRODUCTS, send, htmlPage, parseBody, clean, okEmail, ip } = require('./common');
const holdUntil = () => new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
const build = {
  contact: b => ({ name: clean(b.name, 80), email: clean(b.email, 120), message: clean(b.message, 1000) }),
  subscribe: b => ({ email: clean(b.email, 120) }),
  reservations: b => {   // never trust the client's product name: look the id up in products.json
    const prod = PRODUCTS.find(p => p.id === clean(b.productId, 20));
    return prod ? { name: clean(b.name, 80), phone: clean(b.phone, 30), productId: prod.id, product: prod.name, holdUntil: holdUntil() } : null;
  },
};
const valid = { contact: r => r.name && okEmail(r.email) && r.message, subscribe: r => okEmail(r.email), reservations: r => r.name && r.phone.length >= 6 };
const THANKS = { contact: ['Thank you', "We've got your message and will reply soon."], subscribe: ["You're on the list", 'Thank you. You can unsubscribe at any time.'], reservations: ['Reserved', 'We will hold it for three days. Pay in store.'] };

module.exports = name => async (req, res) => {
  try {
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' }, { Allow: 'POST' });
    const json = /json/.test(req.headers['content-type'] || '');
    const fail = (code, msg) => (json ? send(res, code, { error: msg }) : htmlPage(res, code, 'Something needs fixing', msg));
    const b = parseBody(req); if (b === null) return fail(413, 'That request was too large.');
    if ((await store.hit('form:' + ip(req), 60)) > 20) return fail(429, 'Too many requests. Please wait a minute.');
    if (clean(b.website, 200)) return json ? send(res, 201, { ok: true }) : htmlPage(res, 200, ...THANKS[name]);   // honeypot: accept and discard
    const rec = build[name](b);
    if (!rec || !valid[name](rec)) return fail(400, 'Please check the details and try again.');
    await store.add(name, rec);
    return json ? send(res, 201, { ok: true, holdUntil: rec.holdUntil }) : htmlPage(res, 200, ...THANKS[name]);
  } catch { return send(res, 503, { error: 'Something went wrong. Please try again later.' }); }
};
