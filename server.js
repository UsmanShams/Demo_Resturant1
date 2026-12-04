'use strict';
// Restaurant QR ordering system (Node 18+).
//   node server.js
// Settings (environment variables):
//   DATABASE_URL  PostgreSQL connection address. When set, everything is kept in that database (recommended for hosting).
//   DATA_DIR      folder for the data when no database is set (default ./data)
//   PORT          default 3000
//   DEMO_DATA=1   start a new restaurant with a week of sample sales
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
// settings can also come from a file named .env next to this file (KEY=value lines); real environment variables win
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* no .env file */ }
const Engine = require('./public/engine.js');
const { fileStore, pgStore, Conflict } = require('./storage.js');

const PORT = +process.env.PORT || 3000;
const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUB = path.join(__dirname, 'public');
const ARCHIVE_AFTER = 35 * 864e5;

let store, state;

/* ---------- saving: one change at a time, and only what the store confirmed is kept ---------- */
let queue = Promise.resolve();
const serial = (fn) => { const r = queue.then(fn); queue = r.catch(() => {}); return r; };
const userErr = (msg, status = 400) => Object.assign(new Error(msg), { user: true, status });
async function commit(next, moved) {
  next.saveId = crypto.randomBytes(9).toString('hex'); // tells our own save apart from anyone else's
  try {
    await store.save(next, state.v, moved);
  } catch (e) {
    if (e instanceof Conflict) {
      // the stored data is newer than ours: take it, and never overwrite it
      const fresh = await store.reload().catch(() => null);
      if (fresh && fresh.saveId === next.saveId) { state = fresh; push(); return; } // our save did go through before the connection dropped
      if (fresh) { state = fresh; push(); }
      throw userErr('The data was changed somewhere else at the same moment. Please try again.', 409);
    }
    console.error('Save failed:', e.message);
    throw userErr('Could not save: the database is not reachable. Nothing was changed. Please try again in a moment.', 503);
  }
  state = next;
  push();
}

/* ---------- sessions & live clients ---------- */
const sessions = new Map();   // token -> { role, exp }
const fails = new Map();      // device|portal -> { n, until }
const clients = new Set();    // { res, actor, token }
const ip = (req) => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
function staff(token) { const s = token && sessions.get(token); return s && s.exp > Date.now() ? { role: s.role } : null; }
const bearer = (req) => (req.headers.authorization || '').replace(/^Bearer /, '');
function actorFrom(req, q, body) {
  const auth = bearer(req) || q.get('token') || '';
  if (auth) return staff(auth);
  const n = Number(body?.table ?? q.get('table')), key = String(body?.key ?? q.get('key') ?? '');
  return n && key ? { role: 'customer', table: n, key } : null;
}
function push() {
  for (const c of clients) {
    if (c.actor.role !== 'customer' && !staff(c.token)) { c.res.end(); clients.delete(c); continue; }
    c.res.write(`data: ${JSON.stringify(Engine.view(state, c.actor))}\n\n`);
  }
}

/* ---------- helpers ---------- */
function send(res, code, obj, extra = {}) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...HEAD, ...extra });
  res.end(JSON.stringify(obj));
}
function readBody(req, limit = 900000) {
  return new Promise((ok, no) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > limit) { no(userErr('That upload is too large', 413)); req.destroy(); } });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch { no(userErr('Invalid request')); } });
    req.on('error', no);
  });
}
// Photos arrive as data URLs and are kept by the store, so live updates stay small.
const photoCache = new Map();
async function storePhoto(p) {
  const m = typeof p.img === 'string' && p.img.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 320000) throw userErr('That photo is too large. Use one under 300 KB.');
  const name = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  try { await store.putPhoto(name, 'image/' + m[1], buf); }
  catch (e) { console.error('Photo save failed:', e.message); throw userErr('Could not save the photo. Nothing was changed. Please try again.', 503); }
  p.img = '/img/' + name;
}
const usedPhotos = (s) => new Set(s.items.map((i) => i.img).filter((u) => u && u.startsWith('/img/')).map((u) => u.slice(5)));
async function photoAsDataUrl(img) {
  if (!img || !img.startsWith('/img/')) return img || null;
  const ph = await store.getPhoto(img.slice(5)).catch(() => null);
  return ph ? `data:${ph.mime};base64,${Buffer.from(ph.buf).toString('base64')}` : null;
}
const validState = (s) => s && s.settings && Array.isArray(s.items) && Array.isArray(s.categories) && Array.isArray(s.tables) && Array.isArray(s.orders) && Array.isArray(s.sales) && s.pins;

// Replace everything with a backup or restore point. A restore point of the current data is taken first, so a restore can be undone.
async function replaceAll(incoming) {
  if (!validState(incoming)) throw userErr('That file is not a backup from this system');
  return serial(async () => {
    try { await store.snapshot(state, 'before-restore'); }
    catch { throw userErr('Could not make a safety copy first, so nothing was restored. Please try again.', 503); }
    const next = JSON.parse(JSON.stringify(incoming));
    for (const it of next.items) {
      if (it.img && it.img.startsWith('data:')) { const h = { img: it.img }; try { await storePhoto(h); it.img = h.img; } catch { it.img = null; } }
    }
    next.v = state.v + 1;
    await commit(next);
  }).then(() => housekeeping());
}

// Daily: a restore point, moving orders and sales older than 35 days into the archive, tidying unused photos.
async function housekeeping() {
  return serial(async () => {
    const cut = Date.now() - ARCHIVE_AFTER, live = new Map(state.tables.map((t) => [t.n, t.session]));
    const orders = state.orders.filter((o) => o.at < cut && live.get(o.table) !== o.session);
    const sales = state.sales.filter((x) => x.at < cut);
    if (orders.length || sales.length) {
      const next = JSON.parse(JSON.stringify(state)), oid = new Set(orders.map((o) => o.id)), sid = new Set(sales.map((x) => x.id));
      next.orders = next.orders.filter((o) => !oid.has(o.id)); next.sales = next.sales.filter((x) => !sid.has(x.id)); next.v += 1;
      await commit(next, { orders, sales });
    }
    await store.snapshot(state, 'daily');
    await store.sweepPhotos(usedPhotos(state));
  }).catch((e) => console.error('Daily tidy-up will retry later:', e.message));
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'self'" };
function file(res, base, rel) {
  const f = path.normalize(path.join(base, rel));
  if (!f.startsWith(base + path.sep)) return send(res, 403, { error: 'Forbidden' });
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...HEAD });
    res.end(data);
  });
}
const ownerOnly = (req, q, what) => { if (actorFrom(req, q, null)?.role !== 'owner') throw userErr(`Only the owner can ${what}`, 401); };

/* ---------- routes ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname, q = url.searchParams;
  try {
    if (p === '/api/public' && req.method === 'GET') {
      const s = state.settings;
      return send(res, 200, { settings: { name: s.name, currency: s.currency, theme: s.theme, mode: s.mode } });
    }
    if (p === '/api/login' && req.method === 'POST') {
      const b = await readBody(req);
      // count wrong PINs per device and portal, so one person's typos never lock out the others
      const who = ip(req) + '|' + b.role;
      let f = fails.get(who);
      if (f && f.until && f.until <= Date.now()) { fails.delete(who); f = null; }
      if (f && f.until > Date.now()) return send(res, 429, { error: `Too many wrong PINs. Try again in ${Math.ceil((f.until - Date.now()) / 60000)} min.` });
      const pin = String(b.pin ?? '').replace(/\D/g, '');
      if (!Engine.ROLES.includes(b.role) || !same(pin, state.pins[b.role])) {
        const n = (f?.n || 0) + 1; fails.set(who, { n, until: n >= 8 ? Date.now() + 2 * 60000 : 0 });
        return send(res, 401, { error: n >= 5 && n < 8 ? `Wrong PIN. ${8 - n} tries left before a short wait.` : 'Wrong PIN' });
      }
      fails.delete(who);
      const token = crypto.randomBytes(24).toString('hex');
      sessions.set(token, { role: b.role, exp: Date.now() + 14 * 3600e3 });
      return send(res, 200, { token, role: b.role });
    }
    if (p === '/api/logout' && req.method === 'POST') {
      sessions.delete(bearer(req));
      return send(res, 200, { ok: true });
    }
    if (p === '/api/stream' && req.method === 'GET') {
      const actor = actorFrom(req, q, null);
      if (!actor) return send(res, 401, { error: 'Please log in' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write(`retry: 2000\ndata: ${JSON.stringify(Engine.view(state, actor))}\n\n`);
      const c = { res, actor, token: q.get('token') };
      clients.add(c);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(ping); clients.delete(c); });
      return;
    }
    if (p === '/api/act' && req.method === 'POST') {
      const b = await readBody(req);
      const actor = actorFrom(req, q, b);
      if (!actor) return send(res, 401, { error: 'Please log in again' });
      const type = String(b.type), payload = b.p || {};
      const result = await serial(async () => {
        if (type === 'saveItem') await storePhoto(payload);
        const { state: next, result: r } = Engine.run(state, actor, type, payload);
        await commit(next);
        return r;
      });
      if (type === 'setPins' && result?.changed?.length) {
        for (const [t, s] of sessions) if (result.changed.includes(s.role) && t !== bearer(req)) sessions.delete(t);
      }
      return send(res, 200, { ok: true, result });
    }
    if (p === '/api/backup' && req.method === 'GET') {
      ownerOnly(req, q, 'download a backup');
      const copy = JSON.parse(JSON.stringify(state)), old = await store.archived();
      copy.orders = [...old.orders.filter((o) => !copy.orders.some((x) => x.id === o.id)), ...copy.orders];
      copy.sales = [...old.sales.filter((o) => !copy.sales.some((x) => x.id === o.id)), ...copy.sales];
      for (const it of copy.items) it.img = await photoAsDataUrl(it.img);
      return send(res, 200, { backup: 'restaurant-system', at: Date.now(), state: copy }, { 'Content-Disposition': `attachment; filename="restaurant-backup-${new Date().toISOString().slice(0, 10)}.json"` });
    }
    if (p === '/api/restore' && req.method === 'POST') {
      ownerOnly(req, q, 'restore a backup');
      const b = await readBody(req, 40e6);
      if (!b || b.backup !== 'restaurant-system') throw userErr('That file is not a backup from this system');
      await replaceAll(b.state);
      for (const t of [...sessions.keys()]) if (t !== bearer(req)) sessions.delete(t);
      return send(res, 200, { ok: true });
    }
    if (p === '/api/storage' && req.method === 'GET') {
      ownerOnly(req, q, 'see this');
      return send(res, 200, { kind: store.kind, label: store.label, points: await store.snapshots() });
    }
    if (p === '/api/restore-point' && req.method === 'POST') {
      ownerOnly(req, q, 'restore data');
      const b = await readBody(req);
      const snap = await store.snapshot_get(String(b.id || ''));
      if (!snap) throw userErr('That restore point no longer exists');
      await replaceAll(snap);
      for (const t of [...sessions.keys()]) if (t !== bearer(req)) sessions.delete(t);
      return send(res, 200, { ok: true });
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
    if (p === '/' || /^\/t\/\d+$/.test(p)) return file(res, PUB, 'index.html');
    return file(res, PUB, decodeURIComponent(p).slice(1));
  } catch (e) {
    if (!e.user) console.error(e);
    if (!res.headersSent) send(res, e.status || 400, { error: e.user ? e.message : 'Something went wrong. Nothing was changed.' });
  }
});

/* ---------- start ---------- */
(async () => {
  store = process.env.DATABASE_URL ? await pgStore(process.env.DATABASE_URL) : fileStore(DIR);
  let s = await store.load();
  if (!s && store.kind === 'pg' && fs.existsSync(path.join(DIR, 'state.json'))) {
    // first start with a database: bring over the data this computer already had
    const old = fileStore(DIR), from = await old.load();
    if (from && validState(from)) {
      for (const it of from.items) {
        if (it.img && it.img.startsWith('/img/')) { const ph = await old.getPhoto(it.img.slice(5)); if (ph) await store.putPhoto(it.img.slice(5), ph.mime, ph.buf); else it.img = null; }
      }
      const arch = await old.archived();
      await store.save(from, null, arch.orders.length || arch.sales.length ? arch : null);
      s = from;
      console.log(`Moved the existing data from ${DIR} into the database.`);
    }
  }
  if (!s) {
    s = Engine.seed();
    if (process.env.DEMO_DATA === '1') Engine.demoData(s);
    await store.save(s, null);
    console.log('Created a new restaurant. Staff PINs: owner 1111, reception 2222, kitchen 3333, waiter 4444. Change them in Owner > Settings.');
  }
  if (!validState(s)) throw new Error('The saved data is not in the expected format. It was NOT replaced.');
  state = s;
  server.listen(PORT, () => console.log(`Restaurant system running on http://localhost:${PORT} (data: ${store.label})`));
  housekeeping();
  setInterval(housekeeping, 6 * 3600e3).unref();
})().catch((e) => { console.error('Could not start: ' + e.message); process.exit(1); });

// finish the save in progress before stopping
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close();
    for (const c of clients) c.res.end();
    queue.finally(() => Promise.resolve(store?.close()).finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 8000).unref();
  });
}
