'use strict';
// Where the restaurant's data is kept.
//  - PostgreSQL when DATABASE_URL is set (recommended for hosting).
//  - Otherwise files in DATA_DIR (good for a computer in the restaurant).
// Both stores keep: the live data, photos, daily restore points (30 days) and an archive of
// orders and sales older than 35 days. A save either fully succeeds or changes nothing.
const fs = require('fs');
const path = require('path');

const KEEP_DAYS = 30;
const today = () => new Date().toISOString().slice(0, 10);
class Conflict extends Error {}

/* ---------------- files ---------------- */
function fileStore(dir) {
  const IMG = path.join(dir, 'img'), FILE = path.join(dir, 'state.json'), BK = path.join(dir, 'backups'), AR = path.join(dir, 'archive');
  for (const d of [IMG, BK, AR]) fs.mkdirSync(d, { recursive: true });
  // write to a temporary file, flush it to the disk, then swap it in: a crash or power cut leaves the old or the new file, never half of one
  function writeSafe(file, data) {
    const tmp = file + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
    try { const d = fs.openSync(path.dirname(file), 'r'); fs.fsyncSync(d); fs.closeSync(d); } catch { /* not supported on this system */ }
  }
  const appendSafe = (file, text) => { const fd = fs.openSync(file, 'a'); try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } };
  const snapName = (reason) => (reason === 'daily' ? `${today()}.json` : `${today()}-${reason}-${Date.now()}.json`);
  const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  let current = null;
  return {
    kind: 'file',
    label: `files in ${dir}`,
    async load() {
      if (!fs.existsSync(FILE)) {
        if (fs.readdirSync(BK).some((f) => f.endsWith('.json'))) {
          throw new Error(`${FILE} is missing, but restore points exist in ${BK}. Copy the newest one to ${FILE} and start again. Nothing was changed.`);
        }
        return null;
      }
      try { current = JSON.parse(fs.readFileSync(FILE, 'utf8')); return current; }
      catch { throw new Error(`${FILE} cannot be read. It was NOT replaced. Copy the newest file from ${BK} over it and start again.`); }
    },
    async save(s, prevV, moved) {
      if (current && prevV !== null && current.v !== prevV) throw new Conflict('changed elsewhere');
      if (moved && (moved.orders.length || moved.sales.length)) {
        const f = path.join(AR, `${today().slice(0, 7)}.jsonl`);
        appendSafe(f, [...moved.orders.map((o) => JSON.stringify({ t: 'order', d: o })), ...moved.sales.map((x) => JSON.stringify({ t: 'sale', d: x }))].join('\n') + '\n');
      }
      writeSafe(FILE, JSON.stringify(s));
      current = s;
    },
    async reload() { return this.load(); },
    async snapshot(s, reason) {
      const f = path.join(BK, snapName(reason));
      if (reason === 'daily' && fs.existsSync(f)) return;
      writeSafe(f, JSON.stringify(s));
      const cut = Date.now() - KEEP_DAYS * 864e5;
      for (const n of fs.readdirSync(BK)) { const p = path.join(BK, n); if (fs.statSync(p).mtimeMs < cut) fs.unlinkSync(p); }
    },
    async snapshots() {
      return fs.readdirSync(BK).filter((n) => n.endsWith('.json')).map((n) => ({ id: n, reason: n.includes('-before') ? 'Before a restore' : 'Daily', at: fs.statSync(path.join(BK, n)).mtimeMs })).sort((a, b) => b.at - a.at);
    },
    async snapshot_get(id) {
      if (!/^[\w.-]+\.json$/.test(id) || !fs.existsSync(path.join(BK, id))) return null;
      return JSON.parse(fs.readFileSync(path.join(BK, id), 'utf8'));
    },
    async putPhoto(name, mime, buf) { writeSafe(path.join(IMG, name), buf); },
    async getPhoto(name) {
      const f = path.join(IMG, path.basename(name));
      if (!fs.existsSync(f)) return null;
      return { mime: MIME[path.extname(f).slice(1)] || 'application/octet-stream', buf: fs.readFileSync(f) };
    },
    async sweepPhotos(used) {
      const cut = Date.now() - (KEEP_DAYS + 1) * 864e5; // photos stay while a restore point may still need them
      for (const n of fs.readdirSync(IMG)) { const p = path.join(IMG, n); if (!used.has(n) && fs.statSync(p).mtimeMs < cut) fs.unlinkSync(p); }
    },
    async archived() {
      const orders = new Map(), sales = new Map();
      for (const n of fs.readdirSync(AR).sort()) {
        for (const line of fs.readFileSync(path.join(AR, n), 'utf8').split('\n')) {
          if (!line.trim()) continue;
          try { const r = JSON.parse(line); (r.t === 'order' ? orders : sales).set(r.d.id, r.d); } catch { /* skip a torn last line */ }
        }
      }
      return { orders: [...orders.values()], sales: [...sales.values()] };
    },
    async close() {}
  };
}

/* ---------------- PostgreSQL ---------------- */
async function pgStore(url) {
  let Pool;
  try { ({ Pool } = require('pg')); } catch { throw new Error('DATABASE_URL is set but the database driver is missing. Run "npm install" first.'); }
  const u = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1', ''].includes(u.hostname);
  let ssl;
  if (process.env.DB_SSL === 'off' || (local && process.env.DB_SSL !== 'on')) ssl = false;
  else if (process.env.DB_SSL === 'no-verify') ssl = { rejectUnauthorized: false };
  else ssl = { rejectUnauthorized: true }; // encrypted, and the server's certificate is checked
  u.searchParams.delete('sslmode'); u.searchParams.delete('channel_binding');
  const pool = new Pool({ connectionString: u.toString(), ssl, max: 4, connectionTimeoutMillis: 20000, idleTimeoutMillis: 30000 });
  pool.on('error', (e) => console.error('Database connection problem:', e.message));
  const q = (sql, args) => pool.query(sql, args);
  async function tx(fn) {
    const c = await pool.connect();
    try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
    catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
    finally { c.release(); }
  }
  // retries short network blips; a refused save is never half-applied because everything runs in one transaction
  async function retry(fn) {
    for (let i = 0; ; i++) {
      try { return await fn(); }
      catch (e) { if (e instanceof Conflict || i >= 2 || !/ECONNRESET|ETIMEDOUT|terminat|Connection|timeout|EPIPE|57P01|08006|08003/i.test(e.message + (e.code || ''))) throw e; await new Promise((r) => setTimeout(r, 400 * (i + 1))); }
    }
  }
  await retry(() => q(`
    CREATE TABLE IF NOT EXISTS rs_state (id int PRIMARY KEY, v bigint NOT NULL, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS rs_photos (name text PRIMARY KEY, mime text NOT NULL, data bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS rs_snapshots (id bigserial PRIMARY KEY, reason text NOT NULL, taken_at timestamptz NOT NULL DEFAULT now(), data jsonb NOT NULL);
    CREATE TABLE IF NOT EXISTS rs_archive_orders (id text PRIMARY KEY, at bigint NOT NULL, data jsonb NOT NULL);
    CREATE TABLE IF NOT EXISTS rs_archive_sales (id text PRIMARY KEY, at bigint NOT NULL, data jsonb NOT NULL);`));
  return {
    kind: 'pg',
    label: `PostgreSQL database at ${u.hostname}`,
    async load() { const r = await retry(() => q('SELECT data FROM rs_state WHERE id = 1')); return r.rows[0]?.data || null; },
    async reload() { return this.load(); },
    save(s, prevV, moved) {
      return retry(() => tx(async (c) => {
        if (prevV === null) {
          const r = await c.query('INSERT INTO rs_state (id, v, data) VALUES (1, $1, $2) ON CONFLICT (id) DO NOTHING', [s.v, JSON.stringify(s)]);
          if (!r.rowCount) throw new Conflict('already exists');
        } else {
          // only replaces the version this server last saw: two servers can never overwrite each other
          const r = await c.query('UPDATE rs_state SET v = $1, data = $2, updated_at = now() WHERE id = 1 AND v = $3', [s.v, JSON.stringify(s), prevV]);
          if (!r.rowCount) throw new Conflict('changed elsewhere');
        }
        if (moved) {
          for (const o of moved.orders) await c.query('INSERT INTO rs_archive_orders (id, at, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [o.id, o.at, JSON.stringify(o)]);
          for (const x of moved.sales) await c.query('INSERT INTO rs_archive_sales (id, at, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [x.id, x.at, JSON.stringify(x)]);
        }
      }));
    },
    async snapshot(s, reason) {
      await retry(() => tx(async (c) => {
        if (reason === 'daily') await c.query(`INSERT INTO rs_snapshots (reason, data) SELECT 'daily', $1 WHERE NOT EXISTS (SELECT 1 FROM rs_snapshots WHERE reason = 'daily' AND taken_at::date = now()::date)`, [JSON.stringify(s)]);
        else await c.query('INSERT INTO rs_snapshots (reason, data) VALUES ($1, $2)', [reason, JSON.stringify(s)]);
        await c.query(`DELETE FROM rs_snapshots WHERE taken_at < now() - interval '${KEEP_DAYS} days'`);
      }));
    },
    async snapshots() {
      const r = await retry(() => q('SELECT id, reason, taken_at FROM rs_snapshots ORDER BY taken_at DESC'));
      return r.rows.map((x) => ({ id: String(x.id), reason: x.reason === 'daily' ? 'Daily' : 'Before a restore', at: new Date(x.taken_at).getTime() }));
    },
    async snapshot_get(id) {
      if (!/^\d+$/.test(String(id))) return null;
      const r = await retry(() => q('SELECT data FROM rs_snapshots WHERE id = $1', [id]));
      return r.rows[0]?.data || null;
    },
    putPhoto(name, mime, buf) { return retry(() => q('INSERT INTO rs_photos (name, mime, data) VALUES ($1, $2, $3) ON CONFLICT (name) DO NOTHING', [name, mime, buf])); },
    async getPhoto(name) { const r = await retry(() => q('SELECT mime, data FROM rs_photos WHERE name = $1', [name])); return r.rows[0] ? { mime: r.rows[0].mime, buf: r.rows[0].data } : null; },
    sweepPhotos(used) { return retry(() => q(`DELETE FROM rs_photos WHERE NOT (name = ANY($1)) AND created_at < now() - interval '${KEEP_DAYS + 1} days'`, [[...used]])); },
    async archived() {
      const [o, s] = await Promise.all([q('SELECT data FROM rs_archive_orders ORDER BY at'), q('SELECT data FROM rs_archive_sales ORDER BY at')]);
      return { orders: o.rows.map((r) => r.data), sales: s.rows.map((r) => r.data) };
    },
    close() { return pool.end(); }
  };
}

module.exports = { fileStore, pgStore, Conflict };
