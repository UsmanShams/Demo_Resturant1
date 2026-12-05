'use strict';
// Restaurant QR ordering platform (Node 18+): a super admin registers restaurants, each with its own
// login, portals (Owner, Reception, Kitchen, Waiter), menu, tables, QR codes and data.
//   node server.js
// Settings (environment variables, or a file named .env next to this file):
//   DATABASE_URL  PostgreSQL connection address. When set, everything is kept in that database (recommended for hosting).
//   DATA_DIR      folder for the data when no database is set (default ./data)
//   PORT          default 3000
//   SUPERADMIN_USERNAME / SUPERADMIN_PASSWORD   optional: creates the super admin on first start
//                 (otherwise the first start prints a one-time setup code to the log)
//   SUPERADMIN_RESET=yes   with the two above: on the next start, sets the super admin's username and password
//                 to those and turns off two-step sign-in (for a lost password or phone). Remove it afterwards.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').replace(/^﻿/, '').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* no .env file */ }
const Engine = require('./public/engine.js');
const Platform = require('./public/platform.js');
const { fileStore, pgStore, Conflict } = require('./storage.js');

const PORT = +process.env.PORT || 3000;
const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUB = path.join(__dirname, 'public');
const ARCHIVE_AFTER = 35 * 864e5;
const userErr = (msg, status = 400, code) => Object.assign(new Error(msg), { user: true, status, code });

let store, plat, setupCode = null, setupFails = 0;
const tenants = new Map(); // id -> { id, state, queue, clients }

/* ---------- saving: one change at a time per record, and only what the store confirmed is kept ---------- */
function serial(box, fn) { const r = (box.queue || Promise.resolve()).then(fn); box.queue = r.catch(() => {}); return r; }
async function saveDoc(key, cur, next, moved) {
  next.saveId = crypto.randomBytes(9).toString('hex'); // tells our own save apart from anyone else's
  try { await store.save(key, next, cur.v, moved); return next; }
  catch (e) {
    if (e instanceof Conflict) {
      const fresh = await store.load(key).catch(() => null);
      if (fresh && fresh.saveId === next.saveId) return fresh; // our save did go through before the connection dropped
      const err = userErr('The data was changed somewhere else at the same moment. Please try again.', 409); err.fresh = fresh; throw err;
    }
    console.error('Save failed:', e.message);
    throw userErr('Could not save: the database is not reachable. Nothing was changed. Please try again in a moment.', 503);
  }
}
async function commit(t, next, moved) {
  try { t.state = settle(await saveDoc(t.id, t.state, next, moved)); }
  catch (e) { if (e.fresh) { t.state = settle(e.fresh); push(t); } throw e; }
  push(t);
}
// Saved orders and sales are never changed in place (a changed order is a new object), so a change copies only
// what it touches and the database writes only those orders. Freezing them makes any mistake fail loudly
// instead of being missed.
const freeze = (x) => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const v of Object.values(x)) freeze(v); } return x; };
function settle(s) { for (const o of s.orders) if (!Object.isFrozen(o)) freeze(o); for (const x of s.sales) if (!Object.isFrozen(x)) freeze(x); return s; }
const platBox = {};
async function commitPlat(next) {
  next.v = plat.v + 1;
  try { plat = await saveDoc('platform', plat, next); }
  catch (e) { if (e.fresh) plat = e.fresh; throw e; }
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const copy = (s) => Engine.copy(s); // a restaurant's data to change: everything but the orders and sales, which are shared

/* ---------- passwords and signed sign-in tokens (they survive restarts) ---------- */
function hashPw(pw) { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: crypto.scryptSync(pw, salt, 32).toString('hex') }; }
function checkPw(pw, rec) { if (!rec?.hash) return false; const h = crypto.scryptSync(String(pw), rec.salt, 32); return crypto.timingSafeEqual(h, Buffer.from(rec.hash, 'hex')); }
const b64 = (s) => Buffer.from(s).toString('base64url');
const mac = (s) => crypto.createHmac('sha256', plat.secret).update(s).digest('base64url');
const pinTag = (tid, role, pin) => mac(`${tid}|${role}|${pin}`).slice(0, 12);
function sign(obj, hours) { const body = b64(JSON.stringify({ ...obj, exp: Date.now() + hours * 3600e3 })); return body + '.' + mac(body); }
const restaurant = (id) => plat.restaurants.find((r) => r.id === id);
// returns { kind: 'admin' } | { kind: 'account', tenant } | { kind: 'staff', tenant, role } or null
function verify(token) {
  if (!token || typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || sig.length !== 43) return null;
  const want = mac(body);
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  let o; try { o = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
  if (!(o.exp > Date.now())) return null;
  if (o.k === 'admin') return o.pv === plat.admin?.pv ? { kind: 'admin' } : null;
  const r = restaurant(o.t), t = tenants.get(o.t);
  if (!r || !t || r.status !== 'active' || o.pv !== r.pv) return null;
  if (o.k === 'account') return { kind: 'account', tenant: o.t };
  if (o.k === 'staff' && Engine.ROLES.includes(o.r) && o.pt === pinTag(o.t, o.r, t.state.pins[o.r])) return { kind: 'staff', tenant: o.t, role: o.r };
  return null;
}
const bearer = (req) => (req.headers.authorization || '').replace(/^Bearer /, '');

/* ---------- two-step sign-in for the super admin (codes from an authenticator app) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32enc(buf) { let bits = 0, val = 0, out = ''; for (const b of buf) { val = ((val << 8) | b) & 0xffff; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(val << (5 - bits)) & 31]; return out; }
function b32dec(str) { let bits = 0, val = 0; const out = []; for (const c of String(str).toUpperCase()) { const i = B32.indexOf(c); if (i < 0) continue; val = ((val << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); }
function totpAt(secret, step) {
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', b32dec(secret)).update(b).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
let lastTotpStep = 0, pending2fa = null;
function totpOk(secret, code) { // a code works once, within about 30 seconds either side
  code = String(code || '').replace(/\D/g, '');
  if (!secret || code.length !== 6) return false;
  const now = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) if (now + d > lastTotpStep && crypto.timingSafeEqual(Buffer.from(totpAt(secret, now + d)), Buffer.from(code))) { lastTotpStep = now + d; return true; }
  return false;
}

/* ---------- live clients ----------
   A staff screen loads its full view once, compressed, from /api/view (the stream tells it when). After that,
   each change sends only what changed (orders and sales that are new or moved on, and any other part that is
   different), so a busy restaurant's staff screens stay fast and the hosting's bandwidth goes much further.
   Guests' views are small and sent whole on the stream. */
const SMALL = ['settings', 'categories', 'items', 'tables', 'pins'];
function summarize(view) {
  const fp = (arr, f) => new Map((arr || []).map((x) => [x.id, f(x)]));
  const log = view.log || [], last = log[log.length - 1];
  return { v: view.v, orders: fp(view.orders, (o) => `${o.status}|${o.history.length}|${o.reason || ''}|${o.changes?.length || 0}`), sales: fp(view.sales, () => 1),
    small: Object.fromEntries(SMALL.filter((k) => view[k] !== undefined).map((k) => [k, JSON.stringify(view[k])])),
    logLen: log.length, logLast: last ? last.at + '|' + last.what : '' };
}
function diff(prev, next, view) {
  const keyed = (name, fps) => {
    const up = view[name].filter((x) => prev[name].get(x.id) !== fps.get(x.id)), rm = [];
    for (const id of prev[name].keys()) if (!fps.has(id)) rm.push(id);
    return up.length || rm.length ? { up, rm } : undefined;
  };
  const patch = { from: prev.v, v: view.v, set: {} };
  for (const k of SMALL) if (next.small[k] !== prev.small[k]) patch.set[k] = view[k];
  patch.orders = keyed('orders', next.orders); patch.sales = keyed('sales', next.sales);
  if (view.log) {
    const log = view.log;
    let i = log.length - 1; while (i >= 0 && log[i].at + '|' + log[i].what !== prev.logLast) i--;
    if (i < 0 && prev.logLast) patch.set.log = log; else { patch.logAdd = log.slice(i + 1); patch.logLen = log.length; }
  }
  return patch;
}
// The current view of a portal, made once per change and shared by its screens. Its compressed copy for
// /api/view is kept only for a short while (it can be large).
function staffView(t, role) {
  const vc = t.views || (t.views = {});
  let h = vc[role];
  if (!h || h.v !== t.state.v) h = vc[role] = { v: t.state.v, view: Engine.view(t.state, { role }) };
  return h;
}
function viewBytes(h, gz) {
  if (!h.body) { h.body = Buffer.from(JSON.stringify(h.view)); h.gz = null; setTimeout(() => { h.body = h.gz = null; }, 20000).unref(); }
  if (gz && !h.gz) h.gz = gzip(h.body);
  return h;
}
// one patch per portal per change, shared by every screen of that portal
function roleView(t, role, cache) {
  if (cache[role]) return cache[role];
  const { view } = staffView(t, role), sum = summarize(view), prev = t.sent?.[role];
  let full;
  return (cache[role] = { sum, prevV: prev?.v, patch: prev ? `data: ${JSON.stringify({ patch: diff(prev, sum, view) })}\n\n` : null, full: () => full || (full = `data: ${JSON.stringify(view)}\n\n`) });
}
const RELOAD = `data: {"reload":1}\n\n`; // "load your full view again"
function push(t) {
  const cache = {};
  for (const c of t.clients) {
    if (c.token && !verify(c.token)) { c.res.end(); t.clients.delete(c); continue; }
    if (c.actor.role === 'customer') { c.res.write(`data: ${JSON.stringify(viewFor(t, c.actor))}\n\n`); continue; }
    const rv = roleView(t, c.actor.role, cache);
    c.res.write(rv.patch && c.v === rv.prevV ? rv.patch : c.fetch ? RELOAD : rv.full());
    c.v = rv.sum.v;
  }
  t.sent = t.sent || {};
  for (const [role, rv] of Object.entries(cache)) t.sent[role] = rv.sum;
}
// a screen that just connected: guests get their view, staff the signal to load theirs; and the starting point for the next changes
function firstView(t, c) {
  if (c.actor.role === 'customer') return JSON.stringify(viewFor(t, c.actor));
  const { view } = staffView(t, c.actor.role);
  t.sent = t.sent || {};
  if (t.sent[c.actor.role]?.v !== view.v) {
    for (const o of t.clients) if (o !== c && o.actor.role === c.actor.role) o.v = -1; // they load their full view again next time
    t.sent[c.actor.role] = summarize(view);
  }
  c.v = view.v;
  return c.fetch ? '{"reload":1}' : JSON.stringify(view); // a screen still running the app from before an update gets its view on the stream
}
function viewFor(t, actor) {
  const r = restaurant(t.id);
  if (actor.role === 'customer' && r?.status !== 'active') return { error: 'This restaurant is not taking orders online right now. Please ask the staff.', settings: { ...t.state.settings } };
  return Engine.view(t.state, actor);
}
function endTenantClients(t) { for (const c of t.clients) if (c.token) { c.res.end(); t.clients.delete(c); } else c.res.write(`data: ${JSON.stringify(viewFor(t, c.actor))}\n\n`); }

/* ---------- helpers ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'self'" };
// Answers larger than 1 KB are compressed when the browser accepts it (all do): JSON shrinks to about a tenth.
const gzip = (buf) => new Promise((ok, no) => zlib.gzip(buf, { level: 6 }, (e, z) => (e ? no(e) : ok(z))));
function reply(res, code, body, headers, zipped) {
  if (res.hsts) headers['Strict-Transport-Security'] = 'max-age=31536000';
  if (body.length <= 1024) { res.writeHead(code, headers); return res.end(body); }
  headers.Vary = 'Accept-Encoding';
  if (!res.gz) { res.writeHead(code, { ...headers, 'Content-Length': body.length }); return res.end(body); }
  res.writeHead(code, { ...headers, 'Content-Encoding': 'gzip' });
  (zipped || gzip(body)).then((z) => res.end(z), () => res.destroy());
}
function send(res, code, obj, extra = {}) {
  reply(res, code, Buffer.from(JSON.stringify(obj)), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...HEAD, ...extra });
}
function readBody(req, limit = 900000) {
  return new Promise((ok, no) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > limit) { no(userErr('That upload is too large', 413)); req.destroy(); } });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch { no(userErr('Invalid request')); } });
    req.on('error', no);
  });
}
// Photos and logos arrive as data URLs and are kept by the store, so live updates stay small.
const photoCache = new Map();
async function storePhoto(p, field = 'img') {
  const m = typeof p[field] === 'string' && p[field].match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 320000) throw userErr('That picture is too large. Use one under 300 KB.');
  const name = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  try { await store.putPhoto(name, 'image/' + m[1], buf); }
  catch (e) { console.error('Photo save failed:', e.message); throw userErr('Could not save the picture. Nothing was changed. Please try again.', 503); }
  p[field] = '/img/' + name;
}
function usedPhotos() {
  const used = new Set(), add = (u) => { if (u && u.startsWith('/img/')) used.add(u.slice(5)); };
  for (const t of tenants.values()) { t.state.items.forEach((i) => add(i.img)); add(t.state.settings.logo); }
  return used;
}
async function photoAsDataUrl(img) {
  if (!img || !img.startsWith('/img/')) return img || null;
  const ph = await store.getPhoto(img.slice(5)).catch(() => null);
  return ph ? `data:${ph.mime};base64,${Buffer.from(ph.buf).toString('base64')}` : null;
}
const validState = (s, pinsOptional) => s && s.settings && Array.isArray(s.items) && Array.isArray(s.categories) && Array.isArray(s.tables) && Array.isArray(s.orders) && Array.isArray(s.sales) && (pinsOptional || s.pins);
// The app's files: read and compressed once (until the file changes), with a tag so a browser that already
// has the current version gets a short "not modified" instead of the file again.
const statics = new Map(), ZIP = new Set(['.html', '.js', '.css', '.svg', '.webmanifest', '.json']);
function file(req, res, base, rel) {
  const f = path.normalize(path.join(base, rel)), nf = () => { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); };
  if (!f.startsWith(base + path.sep)) return send(res, 403, { error: 'Forbidden' });
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) return nf();
    const go = (c) => {
      const zip = !!(res.gz && c.gz), tag = `"${c.tag}${zip ? '-gz' : ''}"`;
      const h = { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: tag, ...(c.gz ? { Vary: 'Accept-Encoding' } : {}), ...HEAD, ...(res.hsts ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}) };
      if (String(req.headers['if-none-match'] || '').split(',').some((x) => x.trim().replace(/^W\//, '') === tag)) { res.writeHead(304, h); return res.end(); }
      const body = zip ? c.gz : c.body;
      res.writeHead(200, { ...h, ...(zip ? { 'Content-Encoding': 'gzip' } : {}), 'Content-Length': body.length });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const c = statics.get(f);
    if (c && c.mtime === st.mtimeMs && c.size === st.size) return go(c);
    fs.readFile(f, (e, data) => {
      if (e) return nf();
      const n = { mtime: st.mtimeMs, size: st.size, body: data, tag: crypto.createHash('sha1').update(data).digest('base64url').slice(0, 16),
        gz: ZIP.has(path.extname(f)) && data.length > 1024 ? zlib.gzipSync(data, { level: 9 }) : null };
      if (data.length < 3e6) statics.set(f, n);
      go(n);
    });
  });
}
// Wrong passwords, PINs and codes are limited twice:
//  - per device and account: 8 wrong tries, then a 2-minute wait (one person's typos never lock out the others)
//  - per account from everywhere together: 20 wrong tries, then a 10-minute wait that doubles each time (up to 2 hours),
//    so changing or faking the network address does not allow more guessing. Devices already signed in keep working.
const fails = new Map();
const RULE = { dev: { max: 8, wait: 2 * 60000 }, acct: { max: 20, wait: 10 * 60000 } };
function guard(...keys) {
  for (const key of keys) {
    const f = fails.get(key);
    if (f && f.until > Date.now()) throw userErr(`Too many wrong tries. Try again in ${Math.ceil((f.until - Date.now()) / 60000)} min.`, 429);
  }
}
function failed(keys, what) {
  let left = 99;
  for (const key of keys) {
    const r = key.startsWith('acct|') ? RULE.acct : RULE.dev, f = fails.get(key) || { n: 0, locks: 0 };
    if (f.until && f.until <= Date.now()) { f.n = 0; f.until = 0; }
    f.n += 1; f.at = Date.now();
    if (f.n >= r.max) { f.locks += 1; f.until = Date.now() + Math.min(r.wait * 2 ** (key.startsWith('acct|') ? f.locks - 1 : 0), 2 * 3600e3); f.n = 0; }
    fails.set(key, f);
    left = Math.min(left, f.until > Date.now() ? 0 : r.max - f.n);
  }
  return userErr(left === 0 ? `Wrong ${what}. Too many wrong tries: wait a few minutes.` : left <= 3 ? `Wrong ${what}. ${left} tries left before a wait.` : `Wrong ${what}`, 401);
}
const passed = (keys) => { for (const k of keys) if (!k.startsWith('acct|')) fails.delete(k); else { const f = fails.get(k); if (f && !(f.until > Date.now())) f.n = 0; } };
setInterval(() => { const old = Date.now() - 864e5; for (const [k, f] of fails) if (f.at < old && !(f.until > Date.now())) fails.delete(k); }, 3600e3).unref();
// The visitor's address. Behind a hosting proxy (Render), the last address in X-Forwarded-For is the one the proxy
// itself saw; earlier ones are whatever the visitor sent, so they are ignored.
const ip = (req) => { const x = String(req.headers['x-forwarded-for'] || '').split(',').map((v) => v.trim()).filter(Boolean); return x.length ? x[x.length - 1] : req.socket.remoteAddress || ''; };

function staffOf(req, q) { const a = verify(bearer(req) || q.get('token')); return a?.kind === 'staff' ? a : null; }
function ownerOf(req, q, what) { const a = staffOf(req, q); if (a?.role !== 'owner') throw userErr(`Only the Admin portal can ${what}`, 401); return tenants.get(a.tenant); }
function adminOf(req) { if (verify(bearer(req))?.kind !== 'admin') throw userErr('Please sign in again', 401); }
function liveTenant(id) {
  const t = tenants.get(id || plat.defaultTenant || ''), r = t && restaurant(t.id);
  if (!t || !r || r.status === 'deleted') throw userErr('This restaurant was not found. Please scan the QR code on your table again.', 404);
  return t;
}

// Writes one line to a restaurant's activity log (never stops what is being done if it fails).
function logT(t, who, what) {
  return serial(t, async () => { const next = copy(t.state); Platform.addLog(next, who, what); next.v += 1; await commit(t, next); }).catch((e) => console.error('Activity log not saved:', e.message));
}
function logP(what) {
  return serial(platBox, async () => { const next = clone(plat); Platform.addLog(next, 'admin', what); await commitPlat(next); }).catch((e) => console.error('Activity log not saved:', e.message));
}

// Replace a restaurant's data with a backup or restore point. A restore point of the current data is taken first.
async function replaceAll(t, incoming, what) {
  if (!validState(incoming, true)) throw userErr('That file is not a backup from this system');
  await serial(t, async () => {
    try { await store.snapshot(t.id, t.state, 'before-restore'); }
    catch { throw userErr('Could not make a safety copy first, so nothing was restored. Please try again.', 503); }
    const next = clone(incoming);
    for (const it of next.items) if (it.img && it.img.startsWith('data:')) { try { await storePhoto(it); } catch { it.img = null; } }
    if (next.settings.logo && next.settings.logo.startsWith('data:')) { try { await storePhoto(next.settings, 'logo'); } catch { next.settings.logo = null; } }
    if (!next.pins) next.pins = t.state.pins; // backup files carry no PINs: the current ones stay
    next.log = t.state.log || []; Platform.addLog(next, 'owner', what);
    next.v = t.state.v + 1;
    await commit(t, next);
  });
  endTenantClients(t); // staff sign in again: PINs may have changed
  housekeeping();
}

// Daily: a restore point of every record, old orders and sales into the archive, tidying unused photos.
async function housekeeping() {
  try {
    for (const t of tenants.values()) {
      await serial(t, async () => {
        const cut = Date.now() - ARCHIVE_AFTER, live = new Map(t.state.tables.map((x) => [x.n, x.session]));
        const orders = t.state.orders.filter((o) => o.at < cut && live.get(o.table) !== o.session), sales = t.state.sales.filter((x) => x.at < cut);
        if (orders.length || sales.length) {
          const next = copy(t.state), oid = new Set(orders.map((o) => o.id)), sid = new Set(sales.map((x) => x.id));
          next.orders = next.orders.filter((o) => !oid.has(o.id)); next.sales = next.sales.filter((x) => !sid.has(x.id)); next.v += 1;
          await commit(t, next, { orders, sales });
        }
        await store.snapshot(t.id, t.state, 'daily');
      });
    }
    await serial(platBox, () => store.snapshot('platform', plat, 'daily'));
    await store.sweepPhotos(usedPhotos());
  } catch (e) { console.error('Daily tidy-up will retry later:', e.message); }
}

// Report totals over the whole history (live data and archive) of some restaurants
async function tallies(ids, opts) {
  try { return await store.tally(ids, opts, (id) => tenants.get(id).state); }
  catch (e) { console.error('Report failed:', e.message); throw userErr('Could not read the history right now. Please try again in a moment.', 503); }
}

/* ---------- super admin ---------- */
const guestPath = (id) => (plat.defaultTenant === id ? '/t/' : `/r/${id}/t/`);
function overview(tz) {
  const list = plat.restaurants.map((r) => {
    const t = tenants.get(r.id), s = t.state;
    return { id: r.id, name: s.settings.name, logo: s.settings.logo || null, username: r.username, details: r.details, status: r.status, createdAt: r.createdAt,
      theme: s.settings.theme, stats: Platform.stats(s, tz), week: Platform.week(s, tz), guestPath: guestPath(r.id),
      firstTable: s.tables[0] ? { n: s.tables[0].n, key: s.tables[0].key } : null, hasPassword: !!r.hash };
  });
  return { admin: { username: plat.admin.username, twofa: !!plat.admin.totp }, restaurants: list, log: (plat.log || []).slice(-300) };
}
async function createRestaurant(p) {
  const d = Platform.checkDetails(p, true, plat.restaurants.filter((r) => r.status !== 'deleted'));
  if (d.username === plat.admin?.username) throw userErr('That username is already taken');
  const id = Platform.slug(d.details.name, new Set(plat.restaurants.map((r) => r.id)));
  const s = Platform.newRestaurantState(d.details.name, d.tables, d.sample);
  if (p.logo) { const h = { logo: p.logo }; await storePhoto(h, 'logo'); s.settings.logo = h.logo.startsWith('/img/') ? h.logo : null; }
  await store.save(id, s, null);
  const t = { id, state: s, clients: new Set() };
  tenants.set(id, t);
  const next = clone(plat);
  next.restaurants.push({ id, username: d.username, ...hashPw(d.password), pv: 1, status: 'active', createdAt: Date.now(), details: d.details });
  Platform.addLog(next, 'admin', `Registered ${d.details.name} (username ${d.username})`);
  await commitPlat(next);
  return { id };
}
async function updateRestaurant(p) {
  const r = restaurant(String(p.id || ''));
  if (!r) throw userErr('Restaurant not found', 404);
  const t = tenants.get(r.id), next = clone(plat), nr = next.restaurants.find((x) => x.id === r.id);
  let signOut = false;
  if (p.details) {
    const d = Platform.checkDetails({ ...p.details, username: p.details.username ?? r.username, password: p.details.password }, false, plat.restaurants.filter((x) => x.id !== r.id && x.status !== 'deleted'));
    if (d.username === plat.admin?.username) throw userErr('That username is already taken');
    nr.details = d.details; if (d.username !== r.username) { nr.username = d.username; signOut = true; }
    if (d.password) { Object.assign(nr, hashPw(d.password)); signOut = true; }
    else if (!nr.hash) throw userErr('Set a password so the restaurant can sign in');
    if (d.details.name !== t.state.settings.name || p.logo !== undefined) {
      await serial(t, async () => {
        const s = copy(t.state); s.settings.name = d.details.name;
        if (p.logo === null) s.settings.logo = null;
        else if (p.logo) { const h = { logo: p.logo }; await storePhoto(h, 'logo'); s.settings.logo = h.logo; }
        s.v += 1; await commit(t, s);
      });
    }
  }
  if (p.status) {
    if (!['active', 'suspended', 'deleted'].includes(p.status)) throw userErr('Unknown status');
    if (p.status === 'active' && r.status === 'deleted' && plat.restaurants.some((x) => x.id !== r.id && x.status !== 'deleted' && x.username === r.username)) throw userErr('Another restaurant now uses this username. Change it first.');
    nr.status = p.status; signOut = signOut || p.status !== 'active';
  }
  if (signOut) nr.pv = (nr.pv || 1) + 1;
  const what = [p.details && 'details', p.details?.password && 'password', p.logo !== undefined && 'logo', p.status && { active: 'activated', suspended: 'paused access', deleted: 'removed' }[p.status]].filter(Boolean);
  Platform.addLog(next, 'admin', `${nr.details.name}: ${what.join(', ')}`);
  await serial(platBox, () => commitPlat(next));
  if (p.details?.password) logT(t, 'admin', 'The super admin set a new password for the restaurant');
  if (p.status) logT(t, 'admin', { active: 'The super admin activated the restaurant', suspended: 'The super admin paused access', deleted: 'The super admin removed the restaurant' }[p.status]);
  if (signOut || p.status) endTenantClients(t);
  return { ok: true };
}

async function purgeRestaurant(p) {
  const r = restaurant(String(p.id || ''));
  if (!r) throw userErr('Restaurant not found', 404);
  if (r.status !== 'deleted') throw userErr('Remove the restaurant first. Only removed restaurants can be deleted forever.');
  const t = tenants.get(r.id), name = t.state.settings.name;
  if (String(p.confirm || '').trim().toLowerCase() !== name.trim().toLowerCase()) throw userErr('Type the restaurant name exactly to confirm');
  await serial(platBox, async () => {
    const next = clone(plat);
    next.restaurants = next.restaurants.filter((x) => x.id !== r.id);
    if (next.defaultTenant === r.id) next.defaultTenant = null;
    Platform.addLog(next, 'admin', `Deleted ${name} forever, with all its data`);
    await commitPlat(next);
  });
  for (const c of t.clients) c.res.end();
  tenants.delete(r.id);
  await serial(t, () => store.drop(r.id, r.id === 'main'));
  housekeeping();
  return { ok: true };
}

/* ---------- routes ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname, q = url.searchParams;
  res.hsts = req.headers['x-forwarded-proto'] === 'https';
  res.gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  try {
    if (p === '/api/public' && req.method === 'GET') {
      const id = q.get('r') || plat.defaultTenant, t = id && tenants.get(id), r = t && restaurant(id);
      const s = t && r && r.status !== 'deleted' ? t.state.settings : null;
      return send(res, 200, { setup: !plat.admin, settings: s ? { name: s.name, logo: s.logo || null, currency: s.currency, theme: s.theme, mode: s.mode } : null });
    }
    if (p === '/api/setup' && req.method === 'POST') {
      const b = await readBody(req);
      const keys = ['setup|' + ip(req), 'acct|setup'];
      guard(...keys);
      if (plat.admin) throw userErr('Setup is already done. Sign in instead.');
      if (!setupCode) throw userErr('Setup is locked after too many wrong codes. Restart the server: it prints a new code.', 403);
      if (String(b.code || '').replace(/[\s-]/g, '').toUpperCase() !== setupCode) {
        if (++setupFails >= 20) { setupCode = null; console.log('Setup locked after 20 wrong codes. Restart the server for a new code.'); }
        throw failed(keys, 'setup code');
      }
      const u = String(b.username || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw userErr('Username: 3 to 30 characters, using letters, numbers, dot, dash or underscore');
      if (String(b.password || '').length < 10) throw userErr('The super admin password needs at least 10 characters');
      if (plat.restaurants.some((r) => r.username === u && r.status !== 'deleted')) throw userErr('A restaurant already uses that username');
      await serial(platBox, () => { const next = clone(plat); next.admin = { username: u, ...hashPw(String(b.password)), pv: 1 }; Platform.addLog(next, 'admin', `Super admin ${u} created`); return commitPlat(next); });
      setupCode = null;
      return send(res, 200, { kind: 'admin', token: sign({ k: 'admin', pv: 1 }, 12) });
    }
    if (p === '/api/signin' && req.method === 'POST') {
      const b = await readBody(req), u = String(b.username || '').trim().toLowerCase().slice(0, 40), keys = [ip(req) + '|' + u, 'acct|' + u];
      guard(...keys);
      const hours = b.remember ? 24 * 30 : 12; // "keep me signed in on this device", otherwise 12 hours
      if (plat.admin && u === plat.admin.username) {
        if (!checkPw(b.password, plat.admin)) { logP('Wrong password when signing in as super admin'); throw failed(keys, 'username or password'); }
        if (plat.admin.totp) {
          if (!b.code) return send(res, 200, { kind: '2fa' });
          if (!totpOk(plat.admin.totp, b.code)) { logP('Wrong two-step code when signing in as super admin'); throw failed(keys, 'code'); }
        }
        passed(keys); logP('Super admin signed in');
        return send(res, 200, { kind: 'admin', token: sign({ k: 'admin', pv: plat.admin.pv }, 12) });
      }
      const r = plat.restaurants.find((x) => x.username === u && x.status !== 'deleted');
      if (!r || !checkPw(b.password, r)) { if (r) logT(tenants.get(r.id), 'system', 'Wrong password when signing in'); throw failed(keys, 'username or password'); }
      if (r.status !== 'active') throw userErr("This restaurant's access is paused. Please contact the administrator.", 403);
      passed(keys);
      const t = tenants.get(r.id), s = t.state.settings;
      logT(t, 'system', `Signed in on a device${b.remember ? ' (kept signed in)' : ''}`);
      return send(res, 200, { kind: 'account', token: sign({ k: 'account', t: r.id, pv: r.pv }, hours), tenant: r.id, name: s.name, logo: s.logo || null, guestPath: guestPath(r.id), remember: !!b.remember });
    }
    if (p === '/api/login' && req.method === 'POST') { // a portal's PIN, after the restaurant signed in
      const acc = verify(bearer(req));
      if (acc?.kind !== 'account') throw userErr("Please sign in with the restaurant's username and password again", 401, 'signin');
      const b = await readBody(req), t = tenants.get(acc.tenant), role = Engine.ROLES.includes(b.role) ? b.role : 'owner';
      const keys = [ip(req) + '|' + acc.tenant + '|' + role, 'acct|' + acc.tenant + '|' + role];
      guard(...keys);
      const pin = String(b.pin ?? '').replace(/\D/g, '');
      if (!Engine.ROLES.includes(b.role) || !crypto.timingSafeEqual(Buffer.from(mac('p' + pin)), Buffer.from(mac('p' + t.state.pins[b.role])))) { logT(t, 'system', `Wrong PIN for the ${Platform.ROLE[role]} portal`); throw failed(keys, 'PIN'); }
      passed(keys); logT(t, b.role, `Opened the ${Platform.ROLE[b.role]} portal`);
      return send(res, 200, { token: sign({ k: 'staff', t: acc.tenant, r: b.role, pt: pinTag(acc.tenant, b.role, t.state.pins[b.role]), pv: restaurant(acc.tenant).pv }, 14), role: b.role });
    }
    if (p === '/api/logout' && req.method === 'POST') return send(res, 200, { ok: true });
    if (p === '/api/session' && req.method === 'GET') {
      const a = verify(bearer(req));
      if (a?.kind === 'admin') return send(res, 200, { kind: 'admin', username: plat.admin.username });
      if (a?.kind === 'account') { const s = tenants.get(a.tenant).state.settings; return send(res, 200, { kind: 'account', tenant: a.tenant, name: s.name, logo: s.logo || null, guestPath: guestPath(a.tenant) }); }
      return send(res, 200, { kind: null });
    }
    if (p === '/api/stream' && req.method === 'GET') {
      const token = q.get('token');
      let actor, t;
      if (token) { const a = verify(token); if (a?.kind !== 'staff') return send(res, 401, { error: 'Please log in' }); t = tenants.get(a.tenant); actor = { role: a.role }; }
      else { t = liveTenant(q.get('r')); actor = { role: 'customer', table: Number(q.get('table')), key: String(q.get('key') || '') }; }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      const c = { res, actor, token, fetch: q.get('fetch') === '1' };
      res.write(`retry: 2000\ndata: ${firstView(t, c)}\n\n`);
      t.clients.add(c);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(ping); t.clients.delete(c); });
      return;
    }
    if (p === '/api/view' && req.method === 'GET') { // a staff screen's full view (compressed); then the stream sends the changes
      const a = staffOf(req, q);
      if (!a) return send(res, 401, { error: 'Please log in again' });
      const h = viewBytes(staffView(tenants.get(a.tenant), a.role), res.gz);
      return reply(res, 200, h.body, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...HEAD }, h.gz);
    }
    if (p === '/api/act' && req.method === 'POST') {
      const b = await readBody(req);
      let actor, t;
      if (bearer(req)) { const a = staffOf(req, q); if (!a) return send(res, 401, { error: 'Please log in again' }); t = tenants.get(a.tenant); actor = { role: a.role }; }
      else {
        t = liveTenant(b.r);
        if (restaurant(t.id).status !== 'active') throw userErr('This restaurant is not taking orders online right now. Please ask the staff.', 403);
        actor = { role: 'customer', table: Number(b.table), key: String(b.key || '') };
      }
      const type = String(b.type), payload = b.p || {};
      const result = await serial(t, async () => {
        if (type === 'saveItem') await storePhoto(payload);
        const { state: next, result: r } = Engine.run(t.state, actor, type, payload);
        if (actor.role !== 'customer') Platform.addLog(next, actor.role, Platform.describe(type, payload, r, t.state, next));
        await commit(t, next);
        return r;
      });
      if (type === 'setPins' && result?.changed?.length) push(t); // portals whose PIN changed are signed out
      return send(res, 200, { ok: true, result });
    }
    /* owner: data safety */
    if (p === '/api/backup' && req.method === 'GET') {
      const t = ownerOf(req, q, 'download a backup');
      const s = t.state, old = await store.archived(t.id), oid = new Set(s.orders.map((o) => o.id)), sid = new Set(s.sales.map((x) => x.id));
      const { pins, ...out } = s; // a backup file never holds the PINs; restoring one keeps the PINs in use
      out.orders = [...old.orders.filter((o) => !oid.has(o.id)), ...s.orders];
      out.sales = [...old.sales.filter((x) => !sid.has(x.id)), ...s.sales];
      out.items = await Promise.all(s.items.map(async (it) => ({ ...it, img: await photoAsDataUrl(it.img) })));
      out.settings = { ...s.settings, logo: await photoAsDataUrl(s.settings.logo) };
      logT(t, 'owner', 'Downloaded a backup file');
      return send(res, 200, { backup: 'restaurant-system', at: Date.now(), state: out }, { 'Content-Disposition': `attachment; filename="restaurant-backup-${new Date().toISOString().slice(0, 10)}.json"` });
    }
    if (p === '/api/restore' && req.method === 'POST') {
      const t = ownerOf(req, q, 'restore a backup');
      const b = await readBody(req, 40e6);
      if (!b || b.backup !== 'restaurant-system') throw userErr('That file is not a backup from this system');
      await replaceAll(t, b.state, 'Restored the data from a backup file');
      return send(res, 200, { ok: true });
    }
    if (p === '/api/report' && req.method === 'GET') { // the restaurant's totals for any period, over its whole history
      const t = ownerOf(req, q, 'see reports'), opts = Platform.reportOpts(Object.fromEntries(q), 'day', true);
      const tl = (await tallies([t.id], opts)).get(t.id);
      return send(res, 200, { ...Platform.report(tl, opts), currency: t.state.settings.currency });
    }
    if (p === '/api/storage' && req.method === 'GET') {
      const t = ownerOf(req, q, 'see this');
      return send(res, 200, { kind: store.kind, label: store.label, points: await store.snapshots(t.id) });
    }
    if (p === '/api/restore-point' && req.method === 'POST') {
      const t = ownerOf(req, q, 'restore data');
      const b = await readBody(req);
      const snap = await store.snapshotGet(t.id, String(b.id || ''));
      if (!snap) throw userErr('That restore point no longer exists');
      await replaceAll(t, snap, 'Restored the data from a restore point');
      return send(res, 200, { ok: true });
    }
    if (p === '/api/owner/signout-all' && req.method === 'POST') {
      const t = ownerOf(req, q, 'do this');
      await serial(platBox, () => { const next = clone(plat); const r = next.restaurants.find((x) => x.id === t.id); r.pv = (r.pv || 1) + 1; Platform.addLog(next, 'admin', `${r.details.name}: the restaurant's Admin portal signed out every device`); return commitPlat(next); });
      logT(t, 'owner', 'Signed out every device');
      endTenantClients(t);
      return send(res, 200, { ok: true });
    }
    /* super admin */
    if (p === '/api/admin/overview' && req.method === 'GET') { adminOf(req); return send(res, 200, overview(Number(q.get('tz')) || 0)); }
    if (p === '/api/admin/report' && req.method === 'GET') { // every restaurant's totals for any period, by month
      adminOf(req);
      const opts = Platform.reportOpts(Object.fromEntries(q), 'month', false);
      const list = plat.restaurants.filter((r) => r.status !== 'deleted' && tenants.has(r.id)), tl = await tallies(list.map((r) => r.id), opts);
      return send(res, 200, { from: opts.from, to: opts.to, restaurants: list.map((r) => { const st = tenants.get(r.id).state.settings; return { id: r.id, name: st.name, logo: st.logo || null, status: r.status, currency: st.currency, ...Platform.report(tl.get(r.id), opts) }; }) });
    }
    if (p === '/api/admin/restaurant' && req.method === 'POST') {
      adminOf(req);
      const b = await readBody(req);
      return send(res, 200, await serial(platBox, () => createRestaurant(b)));
    }
    if (p === '/api/admin/restaurant/update' && req.method === 'POST') { adminOf(req); return send(res, 200, await updateRestaurant(await readBody(req))); }
    if (p === '/api/admin/restaurant/purge' && req.method === 'POST') { adminOf(req); return send(res, 200, await purgeRestaurant(await readBody(req))); }
    if (p === '/api/admin/2fa/start' && req.method === 'POST') {
      adminOf(req);
      const secret = b32enc(crypto.randomBytes(20));
      pending2fa = { secret, until: Date.now() + 15 * 60000 };
      const label = encodeURIComponent('Restaurant platform:' + plat.admin.username);
      return send(res, 200, { secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('Restaurant platform')}` });
    }
    if (p === '/api/admin/2fa' && req.method === 'POST') { // turn on (with a code from the new secret) or off (with a current code)
      adminOf(req);
      const b = await readBody(req), keys = [ip(req) + '|2fa', 'acct|' + plat.admin.username];
      guard(...keys);
      if (!checkPw(b.current, plat.admin)) throw failed(keys, 'current password');
      const on = !!b.on;
      if (on) { if (!pending2fa || pending2fa.until < Date.now()) throw userErr('Start again: the setup expired'); if (!totpOk(pending2fa.secret, b.code)) throw failed(keys, 'code. Check the time on the phone and try the newest code'); }
      else if (plat.admin.totp && !totpOk(plat.admin.totp, b.code)) throw failed(keys, 'code');
      passed(keys);
      await serial(platBox, () => { const next = clone(plat); next.admin.totp = on ? pending2fa.secret : null; next.admin.pv += 1; Platform.addLog(next, 'admin', on ? 'Turned on two-step sign-in' : 'Turned off two-step sign-in'); return commitPlat(next); });
      pending2fa = null;
      return send(res, 200, { token: sign({ k: 'admin', pv: plat.admin.pv }, 12) });
    }
    if (p === '/api/admin/account' && req.method === 'POST') {
      adminOf(req);
      const b = await readBody(req);
      const keys = [ip(req) + '|acct', 'acct|' + plat.admin.username];
      guard(...keys);
      if (!checkPw(b.current, plat.admin)) throw failed(keys, 'current password');
      passed(keys);
      const u = String(b.username || plat.admin.username).trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw userErr('Username: 3 to 30 characters, using letters, numbers, dot, dash or underscore');
      if (plat.restaurants.some((r) => r.username === u && r.status !== 'deleted')) throw userErr('A restaurant already uses that username');
      if (b.password && String(b.password).length < 10) throw userErr('The super admin password needs at least 10 characters');
      await serial(platBox, () => { const next = clone(plat); const was = next.admin.username; next.admin.username = u; if (b.password) Object.assign(next.admin, hashPw(String(b.password))); next.admin.pv += 1;
        Platform.addLog(next, 'admin', [u !== was && `Changed the super admin username to ${u}`, b.password && 'Changed the super admin password'].filter(Boolean).join('; ') || 'Saved the super admin account'); return commitPlat(next); });
      return send(res, 200, { token: sign({ k: 'admin', pv: plat.admin.pv }, 12) });
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'Not found' });
    if (p.startsWith('/img/')) {
      const name = path.basename(p);
      let ph = photoCache.get(name);
      if (!ph) { ph = await store.getPhoto(name); if (ph) { photoCache.set(name, ph); if (photoCache.size > 300) photoCache.delete(photoCache.keys().next().value); } }
      if (!ph) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': ph.mime, 'Cache-Control': 'public, max-age=31536000, immutable', ...HEAD });
      return res.end(Buffer.from(ph.buf));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
    if (p === '/' || /^\/t\/\d+$/.test(p) || /^\/r\/[a-z0-9-]+\/t\/\d+$/.test(p)) return file(req, res, PUB, 'index.html');
    return file(req, res, PUB, decodeURIComponent(p).slice(1));
  } catch (e) {
    if (!e.user) console.error(e);
    if (!res.headersSent) send(res, e.status || 400, { error: e.user ? e.message : 'Something went wrong. Nothing was changed.', code: e.code });
  }
});

/* ---------- start ---------- */
(async () => {
  store = process.env.DATABASE_URL ? await pgStore(process.env.DATABASE_URL) : fileStore(DIR);
  plat = await store.load('platform');
  if (!plat) {
    // first start of this version: bring over the restaurant earlier versions kept, if there is one
    plat = { v: 1, secret: crypto.randomBytes(32).toString('hex'), admin: null, defaultTenant: null, restaurants: [] };
    let old = await store.legacy();
    if (!old && store.kind === 'pg') { const f = await fileStore(DIR).legacy().catch(() => null); if (f) old = f; }
    if (old && validState(old.state)) {
      const id = 'main', s = old.state;
      if (!(await store.load(id))) {
        for (const it of s.items) if (it.img && it.img.startsWith('/img/') && !(await store.getPhoto(it.img.slice(5)))) {
          const ph = await fileStore(DIR).getPhoto(it.img.slice(5)).catch(() => null);
          if (ph) await store.putPhoto(it.img.slice(5), ph.mime, ph.buf); else it.img = null;
        }
        s.settings.logo = s.settings.logo || null;
        await store.save(id, s, null, old.archived.orders.length || old.archived.sales.length ? old.archived : null);
        await store.adoptLegacy(id);
      }
      plat.defaultTenant = id; // QR codes printed before keep working
      plat.restaurants.push({ id, username: null, pv: 1, status: 'active', createdAt: Date.now(), details: { name: s.settings.name, owner: '', phone: '', email: '', address: '', city: '', notes: 'Brought over from the earlier single-restaurant version.' } });
      console.log(`Brought "${s.settings.name}" over as the first restaurant. Give it a username and password in the super admin portal.`);
    }
    await store.save('platform', plat, null);
  }
  for (const r of plat.restaurants) {
    const s = await store.load(r.id);
    if (!validState(s)) throw new Error(`The data of restaurant ${r.id} is missing or not in the expected format. It was NOT replaced.`);
    tenants.set(r.id, { id: r.id, state: settle(s), clients: new Set() });
  }
  // data from an earlier version: store its orders as rows now, so reports can count them
  for (const t of tenants.values()) {
    if (!store.inline?.(t.id)) continue;
    try { await serial(t, async () => { const next = copy(t.state); next.v += 1; await commit(t, next); }); console.log(`Converted the data of ${t.state.settings.name} to the faster layout.`); }
    catch (e) { console.error(`Could not convert the data of ${t.id} yet (it will be on its next change):`, e.message); }
  }
  if (plat.admin && /^(yes|true|1)$/i.test(process.env.SUPERADMIN_RESET || '')) {
    const u = (process.env.SUPERADMIN_USERNAME || '').trim().toLowerCase(), pw = process.env.SUPERADMIN_PASSWORD || '';
    if (/^[a-z0-9._-]{3,30}$/.test(u) && pw.length >= 10) {
      const next = clone(plat); next.admin = { username: u, ...hashPw(pw), pv: (plat.admin.pv || 1) + 1, totp: null };
      Platform.addLog(next, 'system', 'Super admin reset from the server settings (password set, two-step sign-in off)'); await commitPlat(next);
      console.log(`Super admin reset to "${u}". Remove SUPERADMIN_RESET and SUPERADMIN_PASSWORD from the settings now.`);
    } else console.log('SUPERADMIN_RESET needs SUPERADMIN_USERNAME and a SUPERADMIN_PASSWORD of at least 10 characters. Nothing was reset.');
  }
  if (!plat.admin) {
    const u = (process.env.SUPERADMIN_USERNAME || '').trim().toLowerCase(), pw = process.env.SUPERADMIN_PASSWORD || '';
    if (/^[a-z0-9._-]{3,30}$/.test(u) && pw.length >= 10) {
      const next = clone(plat); next.admin = { username: u, ...hashPw(pw), pv: 1 }; await commitPlat(next);
      console.log(`Super admin "${u}" created from SUPERADMIN_USERNAME / SUPERADMIN_PASSWORD.`);
    } else {
      setupCode = b32enc(crypto.randomBytes(8)).slice(0, 12);
      console.log(`\n  FIRST-TIME SETUP: open the site and create the super admin with this setup code: ${setupCode}\n  (a new code is made at every start until the super admin exists)\n`);
    }
  }
  server.listen(PORT, () => console.log(`Restaurant platform running on http://localhost:${PORT} (data: ${store.label}, restaurants: ${tenants.size})`));
  housekeeping();
  setInterval(housekeeping, 6 * 3600e3).unref();
})().catch((e) => { console.error('Could not start: ' + e.message); process.exit(1); });

// finish the saves in progress before stopping
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close();
    for (const t of tenants.values()) for (const c of t.clients) c.res.end();
    Promise.all([...tenants.values()].map((t) => t.queue).concat(platBox.queue)).finally(() => Promise.resolve(store?.close()).finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 8000).unref();
  });
}
