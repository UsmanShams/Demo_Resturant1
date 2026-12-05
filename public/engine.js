/* Restaurant engine: every rule of the system in one place.
   Used by the server (Node) and by the in-browser demo, so both behave the same.
   Order flow: placed (guest) -> cooking (reception confirms) -> ready (kitchen) -> served (waiter).
   Reception can reject a placed order and closes the table when the guests pay.
   Changes: the guest can change or cancel an order until the restaurant confirms it; after that Reception or the
   Admin can change or cancel it until the table pays. A cancelled order is kept as 'rejected' with o.cancelled set,
   so everything that leaves rejected orders out of bills and totals leaves cancelled ones out too. */
(function (root, factory) {
  const E = factory();
  if (typeof module === 'object' && module.exports) module.exports = E; else root.Engine = E;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROLES = ['owner', 'reception', 'kitchen', 'waiter'];
  const THEMES = ['ember', 'saffron', 'basil', 'ocean', 'plum', 'graphite'];
  const STATUS = ['placed', 'cooking', 'ready', 'served', 'rejected'];

  function rnd(n) {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    let out = '';
    const c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
    if (c) { const a = new Uint8Array(n); c.getRandomValues(a); for (const b of a) out += chars[b % chars.length]; }
    else { const nc = require('crypto'); for (const b of nc.randomBytes(n)) out += chars[b % chars.length]; }
    return out;
  }
  const uid = (p) => p + rnd(8);
  const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const fail = (msg) => { const e = new Error(msg); e.user = true; throw e; };
  const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

  function seed() {
    const cat = (name) => ({ id: uid('c'), name });
    const C = { st: cat('Starters'), bu: cat('Burgers'), ma: cat('Mains'), si: cat('Sides'), dr: cat('Drinks'), de: cat('Desserts') };
    const it = (c, name, price, desc, extra = {}) => ({ id: uid('i'), catId: C[c].id, name, price, desc, img: null, available: true, veg: false, ...extra });
    const s = {
      v: 1, seq: 100,
      settings: { name: 'Crunch Corner', currency: 'Rs', taxRate: 0.05, theme: 'ember', mode: 'light', siteUrl: '' },
      pins: { owner: '1111', reception: '2222', kitchen: '3333', waiter: '4444' },
      categories: Object.values(C),
      items: [
        it('st', 'Crispy Chicken Wings', 690, 'Six wings, tossed in house hot sauce, ranch on the side.'),
        it('st', 'Loaded Nachos', 590, 'Cheese sauce, jalapeños, salsa and sour cream.', { veg: true }),
        it('st', 'Chicken Spring Rolls', 450, 'Four rolls with sweet chilli dip.'),
        it('st', 'Garlic Mushrooms', 520, 'Pan-fried in garlic butter, toasted bread.', { veg: true }),
        it('bu', 'Classic Crispy Burger', 750, 'Crispy fillet, lettuce, mayo, brioche bun.'),
        it('bu', 'Double Smash Burger', 990, 'Two beef patties, cheddar, pickles, house sauce.'),
        it('bu', 'Spicy Zest Burger', 820, 'Hot fillet, slaw, chipotle mayo.'),
        it('ma', 'Chicken Alfredo Pasta', 1150, 'Fettuccine in parmesan cream with grilled chicken.'),
        it('ma', 'Grilled Chicken Platter', 1290, 'Half chicken, rice, grilled vegetables, garlic sauce.'),
        it('ma', 'Beef Steak', 2450, '250 g sirloin, pepper sauce, mash and greens.'),
        it('ma', 'Veg Biryani', 850, 'Fragrant basmati, seasonal vegetables, raita.', { veg: true }),
        it('si', 'Fries', 290, 'Salted, crisp and hot.', { veg: true }),
        it('si', 'Coleslaw', 220, 'Creamy and crunchy.', { veg: true }),
        it('si', 'Garlic Bread', 350, 'With mozzarella.', { veg: true }),
        it('dr', 'Mint Margarita', 380, 'Fresh mint, lemon, crushed ice.', { veg: true }),
        it('dr', 'Fresh Lime Soda', 280, 'Sweet or salted.', { veg: true }),
        it('dr', 'Soft Drink', 180, 'Cola, lemon-lime or orange.', { veg: true }),
        it('dr', 'Mineral Water', 120, '500 ml.', { veg: true }),
        it('de', 'Molten Lava Cake', 650, 'Warm chocolate cake, vanilla ice cream.', { veg: true }),
        it('de', 'Kulfi', 300, 'Pistachio kulfi on a stick.', { veg: true })
      ],
      tables: [],
      orders: [],
      sales: []
    };
    setCount(s, 6);
    return s;
  }

  function setCount(s, count) {
    while (s.tables.length < count) s.tables.push({ n: s.tables.length + 1, key: rnd(10), session: 1, calls: [] });
    const busy = s.tables.slice(count).find((t) => sessionOrders(s, t.n).some((o) => o.status !== 'rejected'));
    if (busy) fail(`Table ${busy.n} still has guests. Close it before removing it.`);
    s.tables.length = Math.min(s.tables.length, count);
  }
  const table = (s, n) => s.tables.find((t) => t.n === Number(n));
  const sessionOrders = (s, n) => { const t = table(s, n); return t ? s.orders.filter((o) => o.table === t.n && o.session === t.session) : []; };
  const orderTotal = (o) => o.items.reduce((a, i) => a + i.price * i.qty, 0);

  /* What every portal shows for a table. */
  function tableStatus(s, n) {
    const t = table(s, n), os = sessionOrders(s, n), live = os.filter((o) => o.status !== 'rejected');
    const calls = (t?.calls || []).filter((c) => !c.ack);
    const has = (st) => live.some((o) => o.status === st);
    let code = 'free';
    if (has('placed')) code = 'placed';
    else if (has('ready')) code = 'ready';
    else if (has('cooking')) code = 'cooking';
    else if (live.length) code = 'dining';
    else if (t?.open) code = 'open';
    if (calls.some((c) => c.type === 'bill') && (code === 'dining' || code === 'free' || code === 'open')) code = 'bill';
    const total = live.filter((o) => o.status !== 'placed').reduce((a, o) => a + orderTotal(o), 0);
    return { code, orders: os, calls, total, since: live.length ? Math.min(...live.map((o) => o.at)) : null };
  }
  const LABEL = { free: 'Free', open: 'Open for guests', placed: 'New order', cooking: 'Cooking', ready: 'Ready to serve', dining: 'Dining', bill: 'Wants the bill' };

  const CAN = {
    placeOrder: ['customer'], callWaiter: ['customer'],
    confirmOrder: ['owner', 'reception'], rejectOrder: ['owner', 'reception'], closeTable: ['owner', 'reception'],
    editOrder: ['customer', 'owner', 'reception'], cancelOrder: ['customer', 'owner', 'reception'],
    markReady: ['owner', 'kitchen'], toggleItem: ['owner', 'kitchen'],
    markServed: ['owner', 'waiter'], ackCall: ['owner', 'waiter', 'reception'], openTable: ['owner', 'waiter', 'reception'],
    saveItem: ['owner'], deleteItem: ['owner'], saveCategory: ['owner'], deleteCategory: ['owner'], moveCategory: ['owner'],
    setTableCount: ['owner'], newTableKey: ['owner'], saveSettings: ['owner'], setPins: ['owner']
  };

  /* Applies one action to the state (mutating it). Throws an Error with a message fit for the user. */
  function apply(s, actor, type, p, now = Date.now()) {
    p = p || {};
    if (!CAN[type]) fail('Unknown action');
    if (!CAN[type].includes(actor.role)) fail('Your portal cannot do that');
    if (actor.role === 'customer') {
      const t = table(s, actor.table);
      if (!t || t.key !== actor.key) fail('This table code is out of date. Please scan the QR code on your table again.');
    }
    const order = () => { const o = s.orders.find((x) => x.id === String(p.id)); if (!o) fail('Order not found'); return o; };
    const step = (o, from, to) => {
      if (o.status !== from) fail(`Order #${o.id} is already ${o.cancelled ? 'cancelled' : o.status}`);
      o.status = to; o.history.push({ s: to, at: now, by: actor.role });
    };
    // whether an order can still be changed or cancelled by this person; returns true for the guest
    const changeable = (o) => {
      const t = table(s, o.table);
      if (actor.role === 'customer') {
        if (o.table !== Number(actor.table) || o.session !== t.session) fail('Order not found');
        if (o.status === 'rejected') fail(`This order was already ${o.cancelled ? 'cancelled' : 'not accepted'}`);
        if (o.status !== 'placed') fail('The restaurant has already confirmed this order, so it can no longer be changed here. Please call a waiter.');
        return true;
      }
      if (!t || o.session !== t.session) fail(`Table ${o.table} has already paid, so order #${o.id} can no longer be changed`);
      if (o.status === 'rejected') fail(`Order #${o.id} was already ${o.cancelled ? 'cancelled' : 'rejected'}`);
      return false;
    };
    let result = null;
    switch (type) {
      case 'placeOrder': {
        const t = table(s, actor.table), mine = sessionOrders(s, t.n);
        // a photo of the QR code taken earlier cannot be used to order from elsewhere: when the owner turns this on,
        // a table takes orders only after a staff member opens it for the guests sitting there
        if (s.settings.lockTables && !t.open && !mine.some((o) => o.status !== 'rejected')) fail('Please ask a staff member to open your table for ordering.');
        if (mine.filter((o) => o.status === 'placed').length >= 3) fail('Your earlier orders are still waiting for the restaurant to confirm them. Please wait a moment.');
        if (!Array.isArray(p.lines) || !p.lines.length) fail('Your order is empty');
        if (p.lines.length > 60) fail('That is a very big order. Please ask the staff.');
        const items = p.lines.map((l) => {
          const it = s.items.find((i) => i.id === l.itemId);
          if (!it) fail('Something in your order is no longer on the menu');
          if (!it.available) fail(`${it.name} has just sold out. Please remove it.`);
          const qty = int(l.qty, 1, 50); if (qty === null) fail('Quantity must be between 1 and 50');
          return { itemId: it.id, name: it.name, price: it.price, qty, note: clean(l.note, 120) };
        });
        const o = { id: String(++s.seq), table: t.n, session: t.session, items, note: clean(p.note, 200), status: 'placed', at: now, history: [{ s: 'placed', at: now, by: 'customer' }] };
        s.orders.push(o); result = { id: o.id };
        break;
      }
      case 'callWaiter': {
        const t = table(s, actor.table), kind = p.type === 'bill' ? 'bill' : 'waiter';
        const open = t.calls.find((c) => c.type === kind && !c.ack);
        if (!open) t.calls.push({ id: uid('k'), type: kind, at: now, ack: null });
        break;
      }
      case 'confirmOrder': step(order(), 'placed', 'cooking'); break;
      case 'rejectOrder': { const o = order(); step(o, 'placed', 'rejected'); o.reason = clean(p.reason, 120) || 'Not available right now'; break; }
      case 'editOrder': {
        const o = order(), guest = changeable(o);
        // p.qty: the new quantity of each line as the person saw them (0 removes it); p.n: how many changes they saw,
        // so a change made by someone else meanwhile is not overwritten by mistake
        if (!Array.isArray(p.qty) || p.qty.length !== o.items.length || int(p.n, 0, 1e6) !== (o.changes || []).length) fail('This order has just been changed by someone else. Please look at it again.');
        if ((o.changes || []).length >= 20) fail('This order has been changed many times already. Please cancel it and order again, or ask the staff.');
        const items = [], text = [];
        o.items.forEach((it, i) => {
          const q = int(p.qty[i], 0, 50); if (q === null) fail('Quantity must be between 0 and 50');
          if (q) items.push({ ...it, qty: q });
          if (q !== it.qty) text.push(q ? `${it.name} ${it.qty} → ${q}` : `removed ${it.qty} × ${it.name}`);
        });
        const add = guest || !Array.isArray(p.add) ? [] : p.add;
        if (add.length > 20) fail('Add at most 20 items at a time');
        for (const l of add) {
          const it = s.items.find((i) => i.id === l?.itemId);
          if (!it) fail('Something you added is no longer on the menu');
          if (!it.available) fail(`${it.name} is sold out`);
          const q = int(l.qty, 1, 50); if (q === null) fail('Quantity must be between 1 and 50');
          items.push({ itemId: it.id, name: it.name, price: it.price, qty: q, note: clean(l.note, 120) }); text.push(`added ${q} × ${it.name}`);
        }
        if (!text.length) fail('Nothing was changed');
        if (!items.length) fail('To take everything off, cancel the order instead');
        if (items.length > 60) fail('That is a very big order. Please split it.');
        o.items = items;
        o.changes = [...(o.changes || []), { at: now, by: actor.role, text: text.join(', '), ...(guest ? {} : { reason: clean(p.reason, 120) }) }];
        result = { text: text.join(', ') };
        break;
      }
      case 'cancelOrder': {
        const o = order(), guest = changeable(o), was = o.status;
        o.status = 'rejected'; o.cancelled = actor.role; o.history.push({ s: 'rejected', at: now, by: actor.role });
        o.reason = guest ? 'Cancelled by the guest' : clean(p.reason, 120) || 'Cancelled by the restaurant';
        result = { was };
        break;
      }
      case 'markReady': step(order(), 'cooking', 'ready'); break;
      case 'markServed': step(order(), 'ready', 'served'); break;
      case 'ackCall': {
        const t = table(s, p.table); if (!t) fail('Table not found');
        const c = t.calls.find((x) => x.id === p.id); if (!c) fail('That call was already answered');
        if (!c.ack) { c.ack = now; c.by = actor.role; }
        break;
      }
      case 'closeTable': {
        const t = table(s, p.table); if (!t) fail('Table not found');
        const os = sessionOrders(s, t.n);
        if (os.some((o) => ['placed', 'cooking', 'ready'].includes(o.status))) fail(`Table ${t.n} still has food on the way. Serve or reject it first.`);
        const served = os.filter((o) => o.status === 'served');
        if (served.length) {
          const subtotal = served.reduce((a, o) => a + orderTotal(o), 0), tax = Math.round(subtotal * s.settings.taxRate);
          const method = ['cash', 'card', 'online'].includes(p.method) ? p.method : 'cash';
          s.sales.push({ id: uid('s'), table: t.n, session: t.session, at: now, subtotal, tax, total: subtotal + tax, method, orders: served.map((o) => o.id) });
          result = { total: subtotal + tax };
        }
        t.session += 1; t.calls = []; t.open = false;
        break;
      }
      case 'openTable': { const t = table(s, p.table); if (!t) fail('Table not found'); t.open = true; break; }
      case 'toggleItem': { const it = s.items.find((i) => i.id === p.id); if (!it) fail('Item not found'); it.available = !it.available; break; }
      case 'saveItem': {
        const name = clean(p.name, 60); if (name.length < 2) fail('Give the item a name');
        const price = int(p.price, 0, 10000000); if (price === null) fail('Enter a price in whole numbers');
        if (!s.categories.some((c) => c.id === p.catId)) fail('Choose a category');
        const img = p.img == null || p.img === '' ? null : String(p.img);
        if (img && !(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img) && img.length < 450000) && !/^\/img\/[\w.-]+$/.test(img)) fail('That photo could not be used. Try a smaller JPG or PNG.');
        const data = { name, price, catId: p.catId, desc: clean(p.desc, 200), img, available: p.available !== false, veg: !!p.veg };
        if (p.id) { const it = s.items.find((i) => i.id === p.id); if (!it) fail('Item not found'); Object.assign(it, data); result = { id: it.id }; }
        else { const it = { id: uid('i'), ...data }; s.items.push(it); result = { id: it.id }; }
        break;
      }
      case 'deleteItem': { const n = s.items.length; s.items = s.items.filter((i) => i.id !== p.id); if (s.items.length === n) fail('Item not found'); break; }
      case 'saveCategory': {
        const name = clean(p.name, 40); if (name.length < 2) fail('Give the category a name');
        if (s.categories.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== p.id)) fail('That category already exists');
        if (p.id) { const c = s.categories.find((x) => x.id === p.id); if (!c) fail('Category not found'); c.name = name; }
        else { const c = { id: uid('c'), name }; s.categories.push(c); result = { id: c.id }; }
        break;
      }
      case 'deleteCategory': {
        const n = s.items.filter((i) => i.catId === p.id).length;
        if (n) fail(`Move or delete its ${n} item${n > 1 ? 's' : ''} first`);
        s.categories = s.categories.filter((c) => c.id !== p.id);
        break;
      }
      case 'moveCategory': {
        const i = s.categories.findIndex((c) => c.id === p.id), j = i + (p.dir < 0 ? -1 : 1);
        if (i < 0 || j < 0 || j >= s.categories.length) break;
        [s.categories[i], s.categories[j]] = [s.categories[j], s.categories[i]];
        break;
      }
      case 'setTableCount': { const n = int(p.count, 1, 200); if (n === null) fail('Enter a number of tables from 1 to 200'); setCount(s, n); break; }
      case 'newTableKey': { const t = table(s, p.table); if (!t) fail('Table not found'); t.key = rnd(10); break; }
      case 'saveSettings': {
        const st = s.settings;
        if (p.name !== undefined) { const v = clean(p.name, 50); if (v.length < 2) fail('Enter the restaurant name'); st.name = v; }
        if (p.currency !== undefined) st.currency = clean(p.currency, 6) || 'Rs';
        if (p.taxRate !== undefined) { const v = Number(p.taxRate); if (!(v >= 0 && v <= 0.5)) fail('Tax must be between 0 and 50%'); st.taxRate = Math.round(v * 10000) / 10000; }
        if (p.theme !== undefined) { if (!THEMES.includes(p.theme)) fail('Unknown theme'); st.theme = p.theme; }
        if (p.mode !== undefined) st.mode = p.mode === 'dark' ? 'dark' : 'light';
        if (p.lockTables !== undefined) st.lockTables = !!p.lockTables;
        if (p.siteUrl !== undefined) { const v = clean(p.siteUrl, 200).replace(/\/+$/, ''); if (v && !/^https?:\/\/[^\s/]+/.test(v)) fail('The web address must start with https://'); st.siteUrl = v; }
        break;
      }
      case 'setPins': {
        const next = { ...s.pins };
        for (const r of ROLES) if (p[r] !== undefined) { const v = String(p[r]).trim(); if (!/^\d{4,8}$/.test(v)) fail('Each PIN must be 4 to 8 digits'); next[r] = v; }
        if (new Set(ROLES.map((r) => next[r])).size !== ROLES.length) fail('Every portal needs a different PIN');
        result = { changed: ROLES.filter((r) => next[r] !== s.pins[r]) };
        s.pins = next;
        break;
      }
    }
    // tidy: answered calls disappear after two minutes
    for (const t of s.tables) t.calls = t.calls.filter((c) => !c.ack || now - c.ack < 120000);
    s.v += 1;
    return result;
  }

  /* The slice of state each portal may see. */
  function view(s, actor) {
    if (actor.role === 'customer') {
      const t = table(s, actor.table);
      if (!t || t.key !== actor.key) return { error: 'This table code is out of date. Please scan the QR code on your table again.', settings: { ...s.settings } };
      return { v: s.v, settings: { ...s.settings }, categories: s.categories, items: s.items, table: { n: t.n, session: t.session, calls: t.calls, open: !!t.open },
        orders: s.orders.filter((o) => o.table === t.n && o.session === t.session) };
    }
    // Each portal gets only what it shows: Reception, Kitchen and Waiter the orders of tables in use now,
    // the Owner the last 31 days (dashboard, orders list). Older data stays on the server and in backups.
    const cur = new Map(s.tables.map((t) => [t.n, t.session])), live = (o) => cur.get(o.table) === o.session;
    const since = Date.now() - 31 * 864e5, owner = actor.role === 'owner';
    const out = { v: s.v, settings: s.settings, categories: s.categories, items: s.items,
      orders: owner ? s.orders.filter((o) => o.at >= since || live(o)) : s.orders.filter(live), sales: owner ? s.sales.filter((x) => x.at >= since) : [],
      tables: s.tables.map((t) => (actor.role === 'owner' ? t : { n: t.n, session: t.session, calls: t.calls, open: !!t.open })) };
    if (actor.role === 'owner') { out.pins = s.pins; out.log = s.log || []; }
    return out;
  }

  /* Sample history so a new demo's dashboard is not empty. */
  function demoData(s, now = Date.now()) {
    const day = 864e5, pick = (i) => s.items[(i * 7 + 3) % s.items.length];
    const actorFor = (t) => ({ role: 'customer', table: t.n, key: t.key });
    for (let d = 7; d >= 0; d--) {
      const n = 6 + ((d * 5) % 7);
      for (let k = 0; k < n; k++) {
        const t = s.tables[(d + k) % s.tables.length], at = now - d * day - (d ? 0 : 2 * 3600e3) + (k - n) * 25 * 60000;
        const lines = [0, 1, 2].slice(0, 1 + ((d + k) % 3)).map((j) => ({ itemId: pick(d * 3 + k + j * 5).id, qty: 1 + ((k + j) % 2) }));
        apply(s, actorFor(t), 'placeOrder', { lines }, at);
        const id = String(s.seq);
        apply(s, { role: 'reception' }, 'confirmOrder', { id }, at + 60000);
        apply(s, { role: 'kitchen' }, 'markReady', { id }, at + 14 * 60000);
        apply(s, { role: 'waiter' }, 'markServed', { id }, at + 16 * 60000);
        apply(s, { role: 'reception' }, 'closeTable', { table: t.n, method: k % 3 ? 'cash' : 'card' }, at + 55 * 60000);
      }
    }
    // a few tables busy right now, one in each state
    const live = [[1, 'served', [[4, 2], [11, 1], [16, 2]], 38], [2, 'ready', [[5, 1], [12, 1]], 15], [3, 'cooking', [[8, 1], [14, 2]], 7], [4, 'placed', [[0, 1], [15, 1]], 1]];
    for (const [n, upto, lines, minsAgo] of live) {
      const t = table(s, n), at = now - minsAgo * 60000;
      apply(s, actorFor(t), 'placeOrder', { lines: lines.map(([i, q]) => ({ itemId: s.items[i].id, qty: q })) }, at);
      const id = String(s.seq), flow = [['confirmOrder', 'reception', 'cooking'], ['markReady', 'kitchen', 'ready'], ['markServed', 'waiter', 'served']];
      for (const [a, r, st] of flow) { if (STATUS.indexOf(st) > STATUS.indexOf(upto)) break; apply(s, { role: r }, a, { id }, at + 60000 * (1 + flow.findIndex((f) => f[0] === a) * 4)); }
    }
    return s;
  }

  /* Runs an action on a copy and returns the new state, so a failed action changes nothing. */
  /* A copy to change. Orders and sales are never changed in place except the one order an action names,
     so the others are shared with the previous state instead of copied: an action stays fast however long
     the history is, and the server can tell exactly which orders changed. */
  function copy(s, p) {
    const { orders, sales, ...rest } = s;
    const c = JSON.parse(JSON.stringify(rest));
    c.orders = orders.slice(); c.sales = sales.slice();
    const i = p && p.id !== undefined ? c.orders.findIndex((o) => o.id === String(p.id)) : -1;
    if (i >= 0) c.orders[i] = JSON.parse(JSON.stringify(c.orders[i]));
    return c;
  }
  function run(s, actor, type, p, now) {
    const next = copy(s, p);
    const result = apply(next, actor, type, p, now);
    return { state: next, result };
  }

  return { run, copy, ROLES, THEMES, STATUS, LABEL, seed, apply, view, tableStatus, sessionOrders, orderTotal, demoData, rnd };
});
