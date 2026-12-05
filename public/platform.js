/* Shared by the server and the in-browser demo: registering restaurants and the super admin's figures. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.Platform = factory(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (Engine) {
  'use strict';
  const fail = (msg) => { const e = new Error(msg); e.user = true; throw e; };
  const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

  // A restaurant's details as the super admin enters them. `isNew` requires a password.
  function checkDetails(p, isNew, others) {
    const d = {
      name: clean(p.name, 50), owner: clean(p.owner, 60), phone: clean(p.phone, 30), email: clean(p.email, 80),
      address: clean(p.address, 200), city: clean(p.city, 60), notes: clean(p.notes, 300)
    };
    if (!d.name) fail('Enter the restaurant name');
    if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) fail('That email address does not look right');
    const out = { details: d };
    if (p.username !== undefined || isNew) {
      const u = String(p.username ?? '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(u)) fail('Username: 3 to 30 characters, using letters, numbers, dot, dash or underscore');
      if (others.some((r) => r.username === u)) fail('That username is already taken');
      out.username = u;
    }
    if (p.password || isNew) {
      const pw = String(p.password ?? '');
      if (pw.length < 8) fail('The password needs at least 8 characters');
      if (pw.length > 100) fail('That password is too long');
      out.password = pw;
    }
    if (isNew) {
      const t = Math.round(Number(p.tables ?? 5));
      if (!(t >= 1 && t <= 200)) fail('Number of tables: 1 to 200');
      out.tables = t;
      out.sample = !!p.sample;
    }
    return out;
  }

  function slug(name, taken) {
    const base = String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'restaurant';
    for (;;) { const id = `${base}-${Engine.rnd(4)}`; if (!taken.has(id)) return id; }
  }

  // The new restaurant's own data: its name, tables and QR codes, and either the sample menu or an empty one.
  function newRestaurantState(name, tables, sample) {
    const s = Engine.seed();
    s.settings.name = name;
    s.settings.logo = null;
    if (!sample) { s.categories = []; s.items = []; }
    Engine.apply(s, { role: 'owner' }, 'setTableCount', { count: tables });
    return s;
  }

  // Figures for the super admin's dashboard. tz: the viewer's offset from Date.getTimezoneOffset().
  function stats(s, tz = 0, now = Date.now()) {
    const local = now - tz * 60000, day0 = local - (local % 864e5) + tz * 60000;
    const sum = (arr) => arr.reduce((a, x) => a + x.total, 0);
    const live = (o) => ['placed', 'cooking', 'ready'].includes(o.status);
    const current = new Map(s.tables.map((t) => [t.n, t.session]));
    const busy = s.tables.filter((t) => Engine.tableStatus(s, t.n).code !== 'free').length;
    const salesToday = s.sales.filter((x) => x.at >= day0), sales7 = s.sales.filter((x) => x.at >= day0 - 6 * 864e5), sales30 = s.sales.filter((x) => x.at >= day0 - 29 * 864e5);
    const last = s.orders.reduce((m, o) => Math.max(m, o.at), 0);
    const count = {};
    s.orders.filter((o) => o.at >= day0 - 29 * 864e5 && o.status !== 'rejected').forEach((o) => o.items.forEach((i) => { count[i.name] = (count[i.name] || 0) + i.qty; }));
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return {
      tables: s.tables.length, busy, items: s.items.length, categories: s.categories.length,
      liveOrders: s.orders.filter((o) => live(o) && current.get(o.table) === o.session).length,
      ordersToday: s.orders.filter((o) => o.at >= day0 && o.status !== 'rejected').length,
      salesToday: sum(salesToday), billsToday: salesToday.length, sales7: sum(sales7), sales30: sum(sales30),
      lastOrderAt: last || null, topItem: top ? { name: top[0], qty: top[1] } : null,
      currency: s.settings.currency
    };
  }

  // The 7-day sales line for one restaurant (index 6 is today).
  function week(s, tz = 0, now = Date.now()) {
    const local = now - tz * 60000, day0 = local - (local % 864e5) + tz * 60000;
    return Array.from({ length: 7 }, (_, i) => { const a = day0 - (6 - i) * 864e5; return s.sales.filter((x) => x.at >= a && x.at < a + 864e5).reduce((m, x) => m + x.total, 0); });
  }

  // The activity log: who did what and when. Kept with the restaurant's own data, newest last.
  const ROLE = { owner: 'Admin', reception: 'Reception', kitchen: 'Kitchen', waiter: 'Waiter', admin: 'Super admin', system: 'System' };
  function addLog(s, who, what, extra, now = Date.now()) {
    if (!what) return;
    s.log = s.log || [];
    s.log.push({ at: now, who, what: String(what).slice(0, 200), ...(extra || {}) });
    if (s.log.length > 500) s.log.splice(0, s.log.length - 500);
  }
  // A sentence for a staff action, or null for routine steps that would only add noise.
  function describe(type, p, result, before, after) {
    p = p || {};
    const item = (id, st) => st.items.find((i) => i.id === id)?.name || 'an item';
    const cat = (id, st) => st.categories.find((c) => c.id === id)?.name || 'a category';
    switch (type) {
      case 'confirmOrder': return `Confirmed order #${p.id}`;
      case 'rejectOrder': return `Rejected order #${p.id}${p.reason ? ` (${String(p.reason).slice(0, 80)})` : ''}`;
      case 'editOrder': { const o = after.orders.find((x) => x.id === String(p.id)); const why = o?.changes?.[o.changes.length - 1]?.reason;
        return `Changed order #${p.id}${o ? ` (table ${o.table})` : ''}: ${String(result?.text || '').slice(0, 200)}${why ? ` (${why})` : ''}`; }
      case 'cancelOrder': { const o = after.orders.find((x) => x.id === String(p.id));
        return `Cancelled order #${p.id}${o ? ` (table ${o.table}, ${result?.was === 'served' ? 'already served' : result?.was === 'placed' ? 'not yet confirmed' : result?.was})` : ''}${p.reason ? `: ${String(p.reason).slice(0, 120)}` : ''}`; }
      case 'closeTable': return result?.total ? `Closed table ${p.table}: paid ${after.settings.currency} ${result.total} by ${['cash', 'card', 'online'].includes(p.method) ? p.method : 'cash'}` : `Cleared table ${p.table}`;
      case 'openTable': return `Opened table ${p.table} for guests`;
      case 'toggleItem': { const it = after.items.find((i) => i.id === p.id); return it ? `Marked ${it.name} ${it.available ? 'available' : 'sold out'}` : null; }
      case 'saveItem': { if (!p.id) return `Added ${String(p.name || '').slice(0, 60)} to the menu`; const old = before.items.find((i) => i.id === p.id), nw = after.items.find((i) => i.id === p.id);
        return old && nw && old.price !== nw.price ? `Changed the price of ${nw.name} from ${old.price} to ${nw.price}` : `Edited ${item(p.id, after)}`; }
      case 'deleteItem': return `Deleted ${item(p.id, before)} from the menu`;
      case 'saveCategory': return p.id ? `Renamed ${cat(p.id, before)} to ${cat(p.id, after)}` : `Added the category ${String(p.name || '').slice(0, 40)}`;
      case 'deleteCategory': return `Deleted the category ${cat(p.id, before)}`;
      case 'setTableCount': return before.tables.length !== after.tables.length ? `Changed the number of tables from ${before.tables.length} to ${after.tables.length}` : null;
      case 'newTableKey': return `Made a new QR code for table ${p.table} (the old one stopped working)`;
      case 'saveSettings': { const ch = Object.keys(p).filter((k) => JSON.stringify(before.settings[k]) !== JSON.stringify(after.settings[k]));
        const nm = { name: 'name', currency: 'currency', taxRate: 'tax', theme: 'theme', mode: 'light/dark mode', siteUrl: 'web address for QR codes', lockTables: 'table opening rule' };
        return ch.length ? `Changed the ${ch.map((k) => nm[k] || k).join(', ')}` : null; }
      case 'setPins': return result?.changed?.length ? `Changed the PIN of ${result.changed.map((r) => ROLE[r]).join(', ')}` : null;
      default: return null;
    }
  }

  /* ---------- reports: totals for any period, over the whole history ----------
     A tally can be made from any list of orders and sales and added to another one, so recent orders (in memory)
     and the archive (in the database or files) are counted separately and then put together.
     opts: { from, to } in ms (to not included); tz: the viewer's Date.getTimezoneOffset(); by: 'day' or 'month'
     (the periods the totals are split into); detail: also busiest hours and items sold. */
  function blankTally() {
    return { total: 0, subtotal: 0, tax: 0, bills: 0, methods: { cash: { n: 0, total: 0 }, card: { n: 0, total: 0 }, online: { n: 0, total: 0 } },
      orders: 0, rejected: 0, qty: 0, periods: {}, hours: Array(24).fill(0), items: {} };
  }
  const periodOf = (t, k) => t.periods[k] || (t.periods[k] = { total: 0, bills: 0, orders: 0 });
  const periodKey = (at, opts) => new Date(at - (opts.tz || 0) * 60000).toISOString().slice(0, opts.by === 'month' ? 7 : 10);
  function addSales(t, k, method, n, total, subtotal, tax) {
    const m = t.methods[method] || t.methods.cash, p = periodOf(t, k);
    t.total += total; t.subtotal += subtotal; t.tax += tax; t.bills += n; m.n += n; m.total += total; p.total += total; p.bills += n;
  }
  function addOrders(t, k, n, rejected) { if (rejected) t.rejected += n; else { t.orders += n; periodOf(t, k).orders += n; } }
  function addItem(t, name, qty, value) { const i = t.items[name] || (t.items[name] = { qty: 0, value: 0 }); t.qty += qty; i.qty += qty; i.value += value; }
  // skip: ids to leave out ('o' + order id, 's' + sale id), e.g. archived copies of orders that are also in the live data
  function tally(orders, sales, opts, skip) {
    const t = blankTally(), off = -(opts.tz || 0) * 60000;
    for (const x of sales) if (x.at >= opts.from && x.at < opts.to && !skip?.has('s' + x.id)) addSales(t, periodKey(x.at, opts), x.method, 1, +x.total || 0, +x.subtotal || 0, +x.tax || 0);
    for (const o of orders) {
      if (!(o.at >= opts.from && o.at < opts.to) || skip?.has('o' + o.id)) continue;
      const rejected = o.status === 'rejected';
      addOrders(t, periodKey(o.at, opts), 1, rejected);
      if (rejected || !opts.detail) continue;
      t.hours[new Date(o.at + off).getUTCHours()] += 1;
      for (const i of o.items || []) addItem(t, i.name, i.qty, i.qty * i.price);
    }
    return t;
  }
  function mergeTally(a, b) {
    for (const k of ['total', 'subtotal', 'tax', 'bills', 'orders', 'rejected', 'qty']) a[k] += b[k];
    for (const m of Object.keys(a.methods)) { a.methods[m].n += b.methods[m].n; a.methods[m].total += b.methods[m].total; }
    for (const [k, p] of Object.entries(b.periods)) { const q = periodOf(a, k); q.total += p.total; q.bills += p.bills; q.orders += p.orders; }
    b.hours.forEach((n, h) => { a.hours[h] += n; });
    for (const [name, i] of Object.entries(b.items)) { const j = a.items[name] || (a.items[name] = { qty: 0, value: 0 }); j.qty += i.qty; j.value += i.value; }
    return a;
  }
  // what a report screen shows
  function report(t, opts) {
    const out = { from: opts.from, to: opts.to, by: opts.by, total: t.total, subtotal: t.subtotal, tax: t.tax, bills: t.bills, avg: t.bills ? t.total / t.bills : 0,
      methods: t.methods, orders: t.orders, rejected: t.rejected, periods: Object.keys(t.periods).sort().map((k) => ({ k, ...t.periods[k] })) };
    if (opts.detail) {
      out.qty = t.qty; out.hours = t.hours;
      out.items = Object.entries(t.items).map(([name, i]) => ({ name, qty: i.qty, value: i.value })).sort((a, b) => b.qty - a.qty || b.value - a.value);
      if (opts.by === 'day') {
        out.weekdays = Array.from({ length: 7 }, () => ({ total: 0, orders: 0 }));
        for (const p of out.periods) { const w = out.weekdays[new Date(p.k + 'T00:00:00Z').getUTCDay()]; w.total += p.total; w.orders += p.orders; }
      }
    }
    return out;
  }
  // checks the period a screen asks for
  function reportOpts(q, by, detail) {
    const from = Math.floor(Number(q.from)), to = Math.ceil(Number(q.to)), tz = Math.round(Number(q.tz)) || 0;
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from || to - from > 40 * 366 * 864e5 || Math.abs(tz) > 900) fail('Choose a valid period');
    return { from, to, tz, by, detail };
  }

  return { checkDetails, slug, newRestaurantState, stats, week, addLog, describe, ROLE, blankTally, addSales, addOrders, addItem, tally, mergeTally, report, reportOpts };
});
