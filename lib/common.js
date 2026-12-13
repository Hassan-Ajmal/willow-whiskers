'use strict';
const crypto = require('crypto'), store = require('./store');
const PRODUCTS = require('../data/products.json');   // bundled with the functions; edit and redeploy to change the shelf
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
const SEC = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': CSP };

const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const keyOk = given => crypto.timingSafeEqual(sha(given), sha(process.env.ADMIN_KEY));
const clean = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
// On Vercel, x-real-ip is set by the platform (client-supplied values are overwritten), so it is safe to rate-limit on.
const ip = req => String(req.headers['x-real-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0] || (req.socket && req.socket.remoteAddress) || 'unknown').trim();

function send(res, code, obj, extra = {}) {
  res.statusCode = code;
  for (const [k, v] of Object.entries({ ...SEC, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...extra })) res.setHeader(k, v);
  res.end(JSON.stringify(obj));
}
// Plain HTML reply for forms posted without JavaScript (static text only, never user input)
function htmlPage(res, code, title, msg) {
  res.statusCode = code;
  for (const [k, v] of Object.entries({ ...SEC, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })) res.setHeader(k, v);
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | Willow &amp; Whiskers</title><link rel="stylesheet" href="/styles.css"></head><body class="page"><main class="wrap"><a class="back" href="/">← Back to the shop</a><h1>${title}</h1><p>${msg}</p></main></body></html>`);
}
function parseBody(req) {   // Vercel pre-parses JSON and urlencoded bodies into req.body
  let b = req.body;
  if (typeof b === 'string') { try { b = /json/.test(req.headers['content-type'] || '') ? JSON.parse(b) : Object.fromEntries(new URLSearchParams(b)); } catch { b = {}; } }
  if (!b || typeof b !== 'object' || Buffer.isBuffer(b)) b = {};
  return JSON.stringify(b).length > 10000 ? null : b;
}
async function adminOk(req, res) {
  if (!process.env.ADMIN_KEY) { send(res, 503, { error: 'Admin is not configured.' }); return false; }
  const who = 'admin:' + ip(req);
  if ((await store.count(who, 900)) >= 10) { send(res, 429, { error: 'Too many attempts. Try again later.' }); return false; }
  if (!keyOk(req.headers['x-admin-key'] || '')) { await store.hit(who, 900); send(res, 401, { error: 'Unauthorized' }); return false; }
  return true;
}
const unavailable = (res, e) => send(res, 503, { error: e && e.message === 'storage-not-configured' ? 'The inbox is not connected yet. Please try again later.' : 'Something went wrong. Please try again later.' });
module.exports = { unavailable, PRODUCTS, send, htmlPage, parseBody, adminOk, clean, okEmail, ip };
