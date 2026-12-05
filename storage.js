'use strict';
// Where the data is kept. Every restaurant has its own record ("key" = its id); the list of
// restaurants and the super admin account live in the record "platform".
//  - PostgreSQL when DATABASE_URL is set (recommended for hosting).
//  - Otherwise files in DATA_DIR (good for a computer in the restaurant).
// Both keep: the live data, photos, daily restore points (30 days) and an archive of
// orders and sales older than 35 days. A save either fully succeeds or changes nothing.
// In the database each order and each sale is a row of its own, so a change writes only the
// orders it touched, not the restaurant's whole history.
const fs = require('fs');
const path = require('path');
const Platform = require('./public/platform.js');

const KEEP_DAYS = 30;
const today = () => new Date().toISOString().slice(0, 10);
class Conflict extends Error {}
// Restore points kept: every one from the last 7 days, then the newest of each week up to 30 days.
// Returns the ones to delete from a list of { id, at }.
function toPrune(list, now = Date.now()) {
  const week = 7 * 864e5, seen = new Set(), drop = [];
  for (const x of [...list].sort((a, b) => b.at - a.at)) {
    const age = now - x.at;
    if (age < week) continue;
    const bucket = Math.floor(age / week);
    if (age >= KEEP_DAYS * 864e5 || seen.has(bucket) || x.before) drop.push(x.id);
    else seen.add(bucket);
  }
  return drop;
}
const okKey = (k) => { if (!/^[a-z0-9-]{1,40}$/.test(k)) throw new Error('Bad key'); return k; };

/* ---------------- files ---------------- */
function fileStore(dir) {
  const IMG = path.join(dir, 'img');
  fs.mkdirSync(IMG, { recursive: true });
  const where = (key) => {
    okKey(key);
    const base = key === 'platform' ? path.join(dir, 'platform') : path.join(dir, 'restaurants', key);
    return { file: path.join(base, 'state.json'), bk: path.join(base, 'backups'), ar: path.join(base, 'archive') };
  };
  const ensure = (w) => { for (const d of [w.bk, w.ar]) fs.mkdirSync(d, { recursive: true }); };
  // write to a temporary file, flush it to the disk, then swap it in: a crash or power cut leaves the old or the new file, never half of one
  function writeSafe(file, data) {
    const tmp = file + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
    try { const d = fs.openSync(path.dirname(file), 'r'); fs.fsyncSync(d); fs.closeSync(d); } catch { /* not supported on this system */ }
  }
  const appendSafe = (file, text) => { const fd = fs.openSync(file, 'a'); try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } };
  const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  const current = new Map();
  function readOrRefuse(file, bk) {
    if (!fs.existsSync(file)) {
      if (fs.existsSync(bk) && fs.readdirSync(bk).some((f) => f.endsWith('.json'))) throw new Error(`${file} is missing, but restore points exist in ${bk}. Copy the newest one to ${file} and start again. Nothing was changed.`);
      return null;
    }
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch { throw new Error(`${file} cannot be read. It was NOT replaced. Copy the newest file from ${bk} over it and start again.`); }
  }
  function readArchive(ar) {
    const orders = new Map(), sales = new Map();
    if (fs.existsSync(ar)) for (const n of fs.readdirSync(ar).sort()) {
      for (const line of fs.readFileSync(path.join(ar, n), 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try { const r = JSON.parse(line); (r.t === 'order' ? orders : sales).set(r.d.id, r.d); } catch { /* skip a torn last line */ }
      }
    }
    return { orders: [...orders.values()], sales: [...sales.values()] };
  }
  return {
    kind: 'file',
    label: `files in ${dir}`,
    async load(key) { const w = where(key); const s = readOrRefuse(w.file, w.bk); if (s) current.set(key, s.v); return s; },
    async save(key, s, prevV, moved) {
      const w = where(key); ensure(w);
      if (prevV === null ? fs.existsSync(w.file) : current.get(key) !== prevV) throw new Conflict('changed elsewhere');
      if (moved && (moved.orders.length || moved.sales.length)) {
        appendSafe(path.join(w.ar, `${today().slice(0, 7)}.jsonl`), [...moved.orders.map((o) => JSON.stringify({ t: 'order', d: o })), ...moved.sales.map((x) => JSON.stringify({ t: 'sale', d: x }))].join('\n') + '\n');
      }
      writeSafe(w.file, JSON.stringify(s));
      current.set(key, s.v);
    },
    async snapshot(key, s, reason) {
      const w = where(key); ensure(w);
      const f = path.join(w.bk, reason === 'daily' ? `${today()}.json` : `${today()}-${reason}-${Date.now()}.json`);
      if (reason === 'daily' && fs.existsSync(f)) return;
      writeSafe(f, JSON.stringify(s));
      const list = fs.readdirSync(w.bk).map((n) => ({ id: n, at: fs.statSync(path.join(w.bk, n)).mtimeMs, before: n.includes('-before') }));
      for (const n of toPrune(list)) fs.unlinkSync(path.join(w.bk, n));
    },
    async snapshots(key) {
      const w = where(key); if (!fs.existsSync(w.bk)) return [];
      return fs.readdirSync(w.bk).filter((n) => n.endsWith('.json')).map((n) => ({ id: n, reason: n.includes('-before') ? 'Before a restore' : 'Daily', at: fs.statSync(path.join(w.bk, n)).mtimeMs })).sort((a, b) => b.at - a.at);
    },
    async snapshotGet(key, id) {
      const w = where(key);
      if (!/^[\w.-]+\.json$/.test(id) || !fs.existsSync(path.join(w.bk, id))) return null;
      return JSON.parse(fs.readFileSync(path.join(w.bk, id), 'utf8'));
    },
    async archived(key) { return readArchive(where(key).ar); },
    // report totals over the whole history: the live data (given) and the archive files, each order counted once
    async tally(keys, opts, liveFor) {
      const out = new Map();
      for (const key of keys) {
        const live = liveFor(key), old = readArchive(where(key).ar);
        const skip = new Set([...live.orders.map((o) => 'o' + o.id), ...live.sales.map((x) => 's' + x.id)]);
        out.set(key, Platform.mergeTally(Platform.tally(live.orders, live.sales, opts), Platform.tally(old.orders, old.sales, opts, skip)));
      }
      return out;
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
    // the single restaurant of earlier versions, to bring into the new layout
    async legacy() {
      const s = readOrRefuse(path.join(dir, 'state.json'), path.join(dir, 'backups'));
      return s ? { state: s, archived: readArchive(path.join(dir, 'archive')) } : null;
    },
    async adoptLegacy(key) {
      const from = path.join(dir, 'backups'), w = where(key); ensure(w);
      if (fs.existsSync(from)) for (const n of fs.readdirSync(from)) if (!fs.existsSync(path.join(w.bk, n))) fs.copyFileSync(path.join(from, n), path.join(w.bk, n));
    },
    // permanently deletes one restaurant: its data, restore points and archive (and, for the restaurant
    // brought over from the single-restaurant version, the old files too)
    async drop(key, legacyToo) {
      if (okKey(key) === 'platform') throw new Error('Bad key');
      fs.rmSync(path.join(dir, 'restaurants', key), { recursive: true, force: true }); current.delete(key);
      if (legacyToo) for (const n of ['state.json', 'state.json.tmp', 'backups', 'archive']) fs.rmSync(path.join(dir, n), { recursive: true, force: true });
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
  async function tx(fn, begin = 'BEGIN') {
    const c = await pool.connect();
    try { await c.query(begin); const r = await fn(c); await c.query('COMMIT'); return r; }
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
  const exists = async (t) => (await q('SELECT to_regclass($1) AS t', [t])).rows[0].t !== null;
  await retry(() => q(`
    CREATE TABLE IF NOT EXISTS rs_docs (key text PRIMARY KEY, v bigint NOT NULL, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS rs_photos (name text PRIMARY KEY, mime text NOT NULL, data bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS rs_snaps (id bigserial PRIMARY KEY, key text NOT NULL, reason text NOT NULL, taken_at timestamptz NOT NULL DEFAULT now(), data jsonb NOT NULL);
    CREATE INDEX IF NOT EXISTS rs_snaps_key ON rs_snaps (key, taken_at);
    CREATE TABLE IF NOT EXISTS rs_archive (key text NOT NULL, kind text NOT NULL, id text NOT NULL, at bigint NOT NULL, data jsonb NOT NULL, PRIMARY KEY (key, kind, id));
    CREATE TABLE IF NOT EXISTS rs_rows (key text NOT NULL, kind text NOT NULL, id text NOT NULL, at bigint NOT NULL, data jsonb NOT NULL, PRIMARY KEY (key, kind, id));
    CREATE INDEX IF NOT EXISTS rs_archive_at ON rs_archive (key, kind, at);`));
  // Orders and sales as rows. "saved" holds, per restaurant, the state whose orders and sales the rows match
  // right now; the next save compares with it and writes only the orders and sales that are new or changed
  // (the app never changes an order in place: a changed order is a new object). Without it (first save
  // after a start, or a record from an earlier version that still holds everything in one piece), the rows are
  // all written again. A record whose rows were written carries rows: true.
  const saved = new Map(), inline = new Set(); // inline: records still in the earlier one-piece form
  const KINDS = [['order', 'orders'], ['sale', 'sales']];
  const asRows = (key, s) => key !== 'platform' && Array.isArray(s.orders) && Array.isArray(s.sales);
  async function putRows(c, table, key, kind, list) {
    for (let i = 0; i < list.length; i += 2000) {
      const part = list.slice(i, i + 2000);
      await c.query(`INSERT INTO ${table} (key, kind, id, at, data) SELECT $1, $2, u.id, u.at, u.data FROM unnest($3::text[], $4::bigint[], $5::jsonb[]) AS u(id, at, data)
        ON CONFLICT (key, kind, id) DO ${table === 'rs_rows' ? 'UPDATE SET at = EXCLUDED.at, data = EXCLUDED.data' : 'NOTHING'}`,
      [key, kind, part.map((x) => String(x.id)), part.map((x) => Math.round(Number(x.at)) || 0), part.map((x) => JSON.stringify(x))]);
    }
  }
  async function writeRows(c, key, s) {
    const before = saved.get(key);
    if (!before) await c.query('DELETE FROM rs_rows WHERE key = $1', [key]);
    for (const [kind, field] of KINDS) {
      const now = s[field];
      if (!before) { await putRows(c, 'rs_rows', key, kind, now); continue; }
      const was = new Map(before[field].map((x) => [x.id, x])), up = [];
      for (const x of now) { if (was.get(x.id) !== x) up.push(x); was.delete(x.id); }
      if (was.size) await c.query('DELETE FROM rs_rows WHERE key = $1 AND kind = $2 AND id = ANY($3::text[])', [key, kind, [...was.keys()]]);
      await putRows(c, 'rs_rows', key, kind, up);
    }
  }
  const head = (s) => { const { orders, sales, ...rest } = s; return JSON.stringify({ ...rest, rows: true }); };
  return {
    kind: 'pg',
    label: `PostgreSQL database at ${u.hostname}`,
    async load(key) {
      okKey(key);
      // the record and its rows are read as of one moment, so a save by another server in between cannot mix them
      return retry(() => tx(async (c) => {
        const d = (await c.query('SELECT data FROM rs_docs WHERE key = $1', [key])).rows[0]?.data || null;
        if (!d || !d.rows) { saved.delete(key); if (d && asRows(key, d)) inline.add(key); return d; }
        delete d.rows; d.orders = []; d.sales = [];
        const r = await c.query('SELECT kind, data FROM rs_rows WHERE key = $1 ORDER BY at, length(id), id', [key]);
        for (const x of r.rows) (x.kind === 'order' ? d.orders : d.sales).push(x.data);
        saved.set(key, d);
        return d;
      }, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'));
    },
    save(key, s, prevV, moved) {
      okKey(key);
      const rows = asRows(key, s), data = rows ? head(s) : JSON.stringify(s);
      return retry(() => tx(async (c) => {
        if (prevV === null) {
          const r = await c.query('INSERT INTO rs_docs (key, v, data) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING', [key, s.v, data]);
          if (!r.rowCount) throw new Conflict('already exists');
          saved.delete(key);
        } else {
          // only replaces the version this server last saw: two servers can never overwrite each other
          const r = await c.query('UPDATE rs_docs SET v = $1, data = $2, updated_at = now() WHERE key = $3 AND v = $4', [s.v, data, key, prevV]);
          if (!r.rowCount) throw new Conflict('changed elsewhere');
          if (saved.get(key)?.v !== prevV) saved.delete(key);
        }
        if (rows) await writeRows(c, key, s);
        if (moved) for (const [kind, field] of KINDS) await putRows(c, 'rs_archive', key, kind, moved[field]);
      }).then(() => { if (rows) { saved.set(key, s); inline.delete(key); } }, (e) => { saved.delete(key); throw e; }));
    },
    inline: (key) => inline.has(key),
    // Report totals over the whole history, counted by the database: only the totals travel, not the orders.
    // The live rows and the archive are read as of one moment; an order in both is counted once.
    async tally(keys, opts) {
      const P = Platform, out = new Map(keys.map((k) => [k, P.blankTally()]));
      const fmt = opts.by === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD', off = -(opts.tz || 0) * 60000;
      const src = (kind) => `(SELECT key, at, data FROM rs_rows WHERE key = ANY($1) AND kind = '${kind}' AND at >= $2 AND at < $3
        UNION ALL SELECT a.key, a.at, a.data FROM rs_archive a WHERE a.key = ANY($1) AND a.kind = '${kind}' AND a.at >= $2 AND a.at < $3
          AND NOT EXISTS (SELECT 1 FROM rs_rows r WHERE r.key = a.key AND r.kind = '${kind}' AND r.id = a.id)) s`;
      const period = `to_char(to_timestamp((s.at + $4) / 1000.0) AT TIME ZONE 'UTC', '${fmt}')`;
      const args = [keys, opts.from, opts.to, off];
      await retry(() => tx(async (c) => {
        for (const t of out.values()) Object.assign(t, P.blankTally()); // a retry starts again from zero
        const sales = await c.query(`SELECT s.key, ${period} AS k, s.data->>'method' AS m, count(*)::int AS n, coalesce(sum((s.data->>'total')::numeric), 0)::float8 AS total,
          coalesce(sum((s.data->>'subtotal')::numeric), 0)::float8 AS sub, coalesce(sum((s.data->>'tax')::numeric), 0)::float8 AS tax FROM ${src('sale')} GROUP BY 1, 2, 3`, args);
        for (const r of sales.rows) P.addSales(out.get(r.key), r.k, r.m, r.n, r.total, r.sub, r.tax);
        const orders = await c.query(`SELECT s.key, ${period} AS k, s.data->>'status' = 'rejected' AS rej, count(*)::int AS n FROM ${src('order')} GROUP BY 1, 2, 3`, args);
        for (const r of orders.rows) P.addOrders(out.get(r.key), r.k, r.n, r.rej);
        if (!opts.detail) return;
        const hours = await c.query(`SELECT s.key, ((s.at + $4) % 86400000) / 3600000 AS h, count(*)::int AS n FROM ${src('order')} WHERE s.data->>'status' <> 'rejected' GROUP BY 1, 2`, args);
        for (const r of hours.rows) out.get(r.key).hours[Number(r.h)] += r.n;
        const items = await c.query(`SELECT s.key, i->>'name' AS name, sum((i->>'qty')::numeric)::float8 AS qty, sum((i->>'qty')::numeric * (i->>'price')::numeric)::float8 AS value
          FROM ${src('order')} CROSS JOIN LATERAL jsonb_array_elements(s.data->'items') i WHERE s.data->>'status' <> 'rejected' GROUP BY 1, 2`, args.slice(0, 3));
        for (const r of items.rows) P.addItem(out.get(r.key), r.name, r.qty, r.value);
      }, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'));
      return out;
    },
    async snapshot(key, s, reason) {
      okKey(key);
      await retry(() => tx(async (c) => {
        if (reason === 'daily') await c.query(`INSERT INTO rs_snaps (key, reason, data) SELECT $1, 'daily', $2 WHERE NOT EXISTS (SELECT 1 FROM rs_snaps WHERE key = $1 AND reason = 'daily' AND taken_at::date = now()::date)`, [key, JSON.stringify(s)]);
        else await c.query('INSERT INTO rs_snaps (key, reason, data) VALUES ($1, $2, $3)', [key, reason, JSON.stringify(s)]);
        const all = (await c.query('SELECT id, reason, taken_at FROM rs_snaps WHERE key = $1', [key])).rows;
        const drop = toPrune(all.map((x) => ({ id: String(x.id), at: new Date(x.taken_at).getTime(), before: x.reason !== 'daily' })));
        if (drop.length) await c.query('DELETE FROM rs_snaps WHERE key = $1 AND id = ANY($2::bigint[])', [key, drop]);
      }));
    },
    async snapshots(key) {
      const r = await retry(() => q('SELECT id, reason, taken_at FROM rs_snaps WHERE key = $1 ORDER BY taken_at DESC', [okKey(key)]));
      return r.rows.map((x) => ({ id: String(x.id), reason: x.reason === 'daily' ? 'Daily' : 'Before a restore', at: new Date(x.taken_at).getTime() }));
    },
    async snapshotGet(key, id) {
      if (!/^\d+$/.test(String(id))) return null;
      const r = await retry(() => q('SELECT data FROM rs_snaps WHERE id = $1 AND key = $2', [id, okKey(key)]));
      return r.rows[0]?.data || null;
    },
    async archived(key) {
      const r = await q('SELECT kind, data FROM rs_archive WHERE key = $1 ORDER BY at', [okKey(key)]);
      return { orders: r.rows.filter((x) => x.kind === 'order').map((x) => x.data), sales: r.rows.filter((x) => x.kind === 'sale').map((x) => x.data) };
    },
    putPhoto(name, mime, buf) { return retry(() => q('INSERT INTO rs_photos (name, mime, data) VALUES ($1, $2, $3) ON CONFLICT (name) DO NOTHING', [name, mime, buf])); },
    async getPhoto(name) { const r = await retry(() => q('SELECT mime, data FROM rs_photos WHERE name = $1', [name])); return r.rows[0] ? { mime: r.rows[0].mime, buf: r.rows[0].data } : null; },
    sweepPhotos(used) { return retry(() => q(`DELETE FROM rs_photos WHERE NOT (name = ANY($1)) AND created_at < now() - interval '${KEEP_DAYS + 1} days'`, [[...used]])); },
    // the single restaurant of earlier versions (tables rs_state, rs_snapshots, rs_archive_*), left in place untouched
    async legacy() {
      if (!(await exists('rs_state'))) return null;
      const r = await q('SELECT data FROM rs_state WHERE id = 1');
      if (!r.rows[0]) return null;
      const archived = { orders: [], sales: [] };
      if (await exists('rs_archive_orders')) archived.orders = (await q('SELECT data FROM rs_archive_orders ORDER BY at')).rows.map((x) => x.data);
      if (await exists('rs_archive_sales')) archived.sales = (await q('SELECT data FROM rs_archive_sales ORDER BY at')).rows.map((x) => x.data);
      return { state: r.rows[0].data, archived };
    },
    async adoptLegacy(key) {
      if (await exists('rs_snapshots')) await q(`INSERT INTO rs_snaps (key, reason, taken_at, data) SELECT $1, reason, taken_at, data FROM rs_snapshots WHERE NOT EXISTS (SELECT 1 FROM rs_snaps WHERE key = $1)`, [okKey(key)]);
    },
    async drop(key, legacyToo) {
      if (okKey(key) === 'platform') throw new Error('Bad key');
      await retry(() => tx(async (c) => {
        await c.query('DELETE FROM rs_docs WHERE key = $1', [key]);
        await c.query('DELETE FROM rs_rows WHERE key = $1', [key]);
        await c.query('DELETE FROM rs_snaps WHERE key = $1', [key]);
        await c.query('DELETE FROM rs_archive WHERE key = $1', [key]);
        if (legacyToo) for (const t of ['rs_state', 'rs_snapshots', 'rs_archive_orders', 'rs_archive_sales']) await c.query(`DROP TABLE IF EXISTS ${t}`);
      }));
      saved.delete(key);
    },
    close() { return pool.end(); }
  };
}

module.exports = { fileStore, pgStore, Conflict, toPrune };
