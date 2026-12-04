(() => {
'use strict';
/* ================= basics ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const E = window.Engine;
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* storage off */ } }
};
const ROLE = { owner: 'Owner', reception: 'Reception', kitchen: 'Kitchen', waiter: 'Waiter' };
const P = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  owner: P('<path d="M3 21h18M5 21V10l7-6 7 6v11"/><path d="M9 21v-6h6v6"/>'),
  reception: P('<path d="M4 18h16M6 18a6 6 0 0 1 12 0M12 9V7M10 7h4"/><path d="M3 21h18"/>'),
  kitchen: P('<path d="M7 21h10M8 21v-6.5A4 4 0 0 1 6 7a4 4 0 0 1 6-3 4 4 0 0 1 6 3 4 4 0 0 1-2 7.5V21"/><path d="M8 17h8"/>'),
  waiter: P('<path d="M4 15h16M6 15a6 6 0 0 1 12 0"/><path d="M12 9V7"/><path d="M3 19h18"/><path d="M17 4l3 3"/>'),
  bell: P('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21a2 2 0 0 0 4 0"/>'),
  bill: P('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  qr: P('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>'),
  menu: P('<path d="M4 6h16M4 12h16M4 18h10"/>'),
  chart: P('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  list: P('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'),
  out: P('<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>'),
  sndOn: P('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  sndOff: P('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'), check: P('<path d="M5 12.5l4.5 4.5L19 7"/>'), x: P('<path d="M6 6l12 12M18 6 6 18"/>'),
  up: P('<path d="m6 15 6-6 6 6"/>'), down: P('<path d="m6 9 6 6 6-6"/>'), edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  trash: P('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'), print: P('<path d="M7 9V3h10v6M7 18H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>'),
  cart: P('<path d="M3 4h2l2.4 11h11L21 8H6.2"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>'),
  back: P('<path d="M15 5l-7 7 7 7"/>'), home: P('<path d="M3 11l9-7 9 7v9H3z"/>'), refresh: P('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>')
};
let toastT = 0;
function toast(msg, bad) {
  const d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.textContent = msg;
  const box = $('#toasts'); box.append(d); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => d.remove(), 3200 + (toastT++ % 1));
}
let S = null;
const cur = () => S?.settings?.currency || 'Rs';
const money = (n) => `${cur()} ${Math.round(n || 0).toLocaleString('en-US')}`;
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const ago = (t) => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const mmss = (t) => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const agoS = (t) => { const a = ago(t); return a === 'just now' ? a : a + ' ago'; };
const fmtT = (t, f) => (f === 'clock' ? mmss(t) : f === 'agos' ? agoS(t) : ago(t));
const since = (t, fmt = 'ago') => `<span data-since="${t}" data-fmt="${fmt}">${fmtT(t, fmt)}</span>`;
const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const total = (o) => E.orderTotal(o);
const when = (o, st) => (o.history.find((h) => h.s === st) || {}).at;
const thumb = (it, cls = 'thumb') => `<div class="${cls}">${it.img ? `<img src="${esc(it.img)}" alt="">` : esc((it.name || '?').trim()[0]?.toUpperCase() || '?')}</div>`;

/* ================= backend: server or in-browser demo ================= */
function ServerBackend() {
  const toks = {}, tok = (r) => toks[r] || '';
  for (const r of Object.keys(ROLE)) LS.del('rt_tok_' + r); // drop logins remembered by older versions
  async function post(url, body, token) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Something went wrong. Check the connection and try again.'); e.auth = r.status === 401; throw e; }
    return j;
  }
  return {
    mode: 'server',
    hasSession: (r) => !!tok(r),
    async login(role, pin) { const j = await post('/api/login', { role, pin }); toks[role] = j.token; },
    async logout(role) { const t = tok(role); delete toks[role]; if (t) await post('/api/logout', {}, t).catch(() => {}); },
    async publicInfo() { const r = await fetch('/api/public'); return r.json(); },
    connect(actor, onState, onStatus, onAuth) {
      const q = actor.role === 'customer' ? `table=${actor.table}&key=${encodeURIComponent(actor.key)}` : `token=${encodeURIComponent(tok(actor.role))}`;
      const es = new EventSource('/api/stream?' + q);
      es.onopen = () => onStatus(true);
      es.onmessage = (e) => { onStatus(true); onState(JSON.parse(e.data)); };
      es.onerror = async () => {
        onStatus(false);
        if (actor.role === 'customer') return;
        const ac = new AbortController();
        try { const r = await fetch('/api/stream?' + q, { signal: ac.signal }); ac.abort(); if (r.status === 401) { es.close(); delete toks[actor.role]; onAuth(); } } catch { /* offline: EventSource retries */ }
      };
      return () => es.close();
    },
    act(actor, type, p) {
      const body = { type, p };
      if (actor.role === 'customer') { body.table = actor.table; body.key = actor.key; }
      return post('/api/act', body, actor.role === 'customer' ? '' : tok(actor.role)).then((j) => j.result);
    },
    async backup() {
      const r = await fetch('/api/backup', { headers: { Authorization: 'Bearer ' + tok('owner') } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Backup failed');
      const url = URL.createObjectURL(await r.blob()), a = document.createElement('a');
      a.href = url; a.download = `restaurant-backup-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    },
    async storageInfo() {
      const r = await fetch('/api/storage', { headers: { Authorization: 'Bearer ' + tok('owner') } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not load');
      return r.json();
    },
    async restorePoint(id) {
      const r = await fetch('/api/restore-point', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok('owner') }, body: JSON.stringify({ id }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Restore failed');
    },
    async restore(text) {
      const r = await fetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok('owner') }, body: text });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Restore failed');
    },
    guestUrl(t) { return `${S.settings.siteUrl || location.origin}/t/${t.n}?k=${t.key}`; },
    guestLink(t) { return `/t/${t.n}?k=${t.key}`; },
    canPrint: true
  };
}
const B = window.LocalBackend || ServerBackend();

/* ================= sound ================= */
let actx = null;
function unlock() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch { /* no audio */ } }
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('keydown', unlock, true);
const soundOn = (r) => LS.get('rt_snd_' + r, true);
function play(kind) {
  if (!route || !ROLE[route.view] || !soundOn(route.view) || !actx || actx.state !== 'running') return;
  const seq = { order: [660, 880], ticket: [523, 659, 784], ready: [880, 1175, 880], ring: [988, 784, 988, 784, 988, 784], bill: [740, 554] }[kind] || [660];
  seq.forEach((f, i) => {
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.17;
    o.type = kind === 'ring' ? 'square' : 'sine'; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === 'ring' ? 0.22 : 0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.start(t); o.stop(t + 0.16);
  });
}
const audioLocked = () => !actx || actx.state !== 'running';

/* ================= routing & connection ================= */
let route = null, actor = null, stop = null, online = true, fresh = new Set();
const ui = { ownerRange: 'today', ownerCat: null, orderFilter: 'all', gtab: 'menu' };
function parseRoute() {
  const h = decodeURIComponent(location.hash.slice(1));
  let m = h.match(/^table-(\d+)-([a-z0-9]+)$/);
  if (m) return { view: 'guest', table: +m[1], key: m[2] };
  m = location.pathname.match(/^\/t\/(\d+)$/);
  if (m) { const k = new URLSearchParams(location.search).get('k'); if (k) return { view: 'guest', table: +m[1], key: k }; }
  m = h.match(/^(owner|reception|kitchen|waiter)(?:-(\w+))?$/);
  if (m) return { view: m[1], tab: m[2] || '' };
  return { view: 'home' };
}
function theme(st) {
  if (!st) return;
  document.documentElement.dataset.theme = st.theme || 'ember';
  document.documentElement.dataset.mode = st.mode || 'light';
}
async function go() {
  const prev = route;
  route = parseRoute();
  const sameConn = prev && actor && ((route.view === 'guest' && actor.role === 'customer' && actor.table === route.table && actor.key === route.key) || (route.view === actor.role));
  if (sameConn && S) { render(); window.scrollTo(0, 0); return; }
  if (stop) { stop(); stop = null; }
  if (loginOff) loginOff();
  // leaving a staff portal logs it out, so entering it again always asks for the PIN
  if (prev && ROLE[prev.view] && prev.view !== route.view) B.logout(prev.view);
  S = null; actor = null; closeModal();
  if (route.view === 'home') {
    try { const info = await B.publicInfo(); theme(info.settings); S = { settings: info.settings, links: info.links }; } catch { /* offline */ }
    render(); return;
  }
  if (route.view === 'guest') actor = { role: 'customer', table: route.table, key: route.key };
  else if (!B.hasSession(route.view)) {
    try { const info = await B.publicInfo(); theme(info.settings); S = { settings: info.settings }; } catch { /* offline */ }
    renderLogin(route.view); return;
  } else actor = { role: route.view };
  $('#app').innerHTML = '<p class="empty" style="margin:60px auto;max-width:300px;border:0">Connecting…</p>';
  const mine = actor;
  stop = B.connect(actor, (st) => { if (actor !== mine) return; const old = S; S = st; theme(S.settings); alerts(old, S); render(); },
    (ok) => { if (online !== ok) { online = ok; const l = $('.live'); if (l) { l.className = 'live' + (ok ? '' : ' off'); l.textContent = ok ? 'Live' : 'Reconnecting'; } } },
    () => { toast('Please log in again'); go(); });
}
window.addEventListener('hashchange', go);

/* ================= alerts ================= */
function alerts(a, b) {
  if (!a || !b || !b.orders || !route) return;
  const before = new Map(a.orders.map((o) => [o.id, o.status]));
  const changed = (st) => b.orders.filter((o) => o.status === st && before.get(o.id) !== st);
  const v = route.view;
  if (v === 'reception' || v === 'owner') {
    const n = changed('placed'); n.forEach((o) => fresh.add(o.id));
    if (n.length) { play('order'); toast(n.length > 1 ? `${n.length} new orders` : `New order from Table ${n[0].table}`); }
  }
  if (v === 'kitchen') { const n = changed('cooking'); n.forEach((o) => fresh.add(o.id)); if (n.length) { play('ticket'); toast(`New ticket: Table ${n[0].table}`); } }
  if (v === 'waiter') { const n = changed('ready'); n.forEach((o) => fresh.add(o.id)); if (n.length) { play('ready'); toast(`Food ready for Table ${n[0].table}`); } }
  if (b.tables && (v === 'waiter' || v === 'reception')) {
    const old = new Set(a.tables.flatMap((t) => t.calls.map((c) => c.id)));
    for (const t of b.tables) for (const c of t.calls) if (!old.has(c.id)) {
      if (c.type === 'waiter' && v === 'waiter') toast(`Table ${t.n} needs a waiter`);
      if (c.type === 'bill') { toast(`Table ${t.n} asks for the bill`); if (v === 'reception') play('bill'); }
    }
  }
  if (v === 'guest') {
    const msg = { cooking: 'Your order is confirmed and cooking', ready: 'Your food is ready and on its way', served: 'Enjoy your meal', rejected: 'Sorry, an order could not be accepted' };
    for (const o of b.orders) { const was = before.get(o.id); if (was && was !== o.status && msg[o.status]) toast(msg[o.status], o.status === 'rejected'); }
    const acked = (st) => new Set(st.table.calls.filter((c) => c.ack).map((c) => c.id));
    const na = acked(b), oa = acked(a);
    for (const id of na) if (!oa.has(id)) toast('A waiter is on the way');
  }
  setTimeout(() => fresh.clear(), 4000);
}
const seen = new Set(LS.get('rt_seen_tickets', []));
const unseen = () => (S?.orders || []).filter((o) => o.status === 'cooking' && !seen.has(o.id));
function markSeen() { const u = unseen(); if (!u.length) return; u.forEach((o) => seen.add(o.id)); LS.set('rt_seen_tickets', [...seen].slice(-300)); render(); }
document.addEventListener('pointerdown', () => { if (route?.view === 'kitchen' && S?.orders) setTimeout(markSeen, 0); });
function ringing() {
  if (!S?.orders || !route) return '';
  const v = route.view;
  if (v === 'waiter' && S.tables.some((t) => t.calls.some((c) => c.type === 'waiter' && !c.ack))) return 'waiter';
  if (v === 'reception' && S.orders.some((o) => o.status === 'placed')) return 'order';
  if (v === 'kitchen' && unseen().length) return 'ticket';
  return '';
}
setInterval(() => { if (ringing()) { play('ring'); try { navigator.vibrate?.([300, 150, 300]); } catch { /* no vibration */ } } }, 2600);
setInterval(() => {
  for (const el of $$('[data-since]')) el.textContent = fmtT(+el.dataset.since, el.dataset.fmt);
  for (const el of $$('.tk[data-late]')) el.classList.toggle('late', Date.now() - +el.dataset.late > 20 * 60000);
}, 1000);

/* ================= actions ================= */
async function act(type, p, okMsg) {
  try { const r = await B.act(actor, type, p); if (okMsg) toast(okMsg); return r ?? true; }
  catch (e) { toast(e.message, true); if (e.auth) go(); return null; }
}

/* ================= rendering ================= */
function render() {
  if (!route) return;
  if (route.view === 'home') return renderHome();
  if (!S) return;
  if (S.error) { $('#app').innerHTML = `<div class="login"><div class="pi">${I.qr}</div><h1>Please scan again</h1><p class="mute">${esc(S.error)}</p></div>`; return; }
  document.title = `${S.settings.name}${route.view === 'guest' ? '' : ' · ' + ROLE[route.view]}`;
  // keep anything typed into a form that has not been saved yet
  const keep = {};
  for (const el of $$('#main [data-touched]')) if (el.id) keep[el.id] = el.type === 'checkbox' ? el.checked : el.value;
  const focus = document.activeElement?.id, y = window.scrollY;
  const html = { guest: guestView, owner: ownerView, reception: receptionView, kitchen: kitchenView, waiter: waiterView }[route.view]();
  $('#app').innerHTML = html;
  for (const [id, v] of Object.entries(keep)) { const el = document.getElementById(id); if (el) { if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dataset.touched = '1'; } }
  if (focus) { const el = document.getElementById(focus); if (el && el.matches('input,textarea,select')) { el.focus({ preventScroll: true }); try { const n = el.value.length; el.setSelectionRange?.(n, n); } catch { /* not text */ } } }
  window.scrollTo(0, y);
  if (modalLive) modalLive();
}
document.addEventListener('input', (e) => { if (e.target.closest('#main')) e.target.dataset.touched = '1'; });

/* ---------- home ---------- */
function renderHome() {
  const st = S?.settings || { name: 'Restaurant' };
  document.title = st.name;
  const card = (r, d) => `<a class="portal" href="#${r}"><div class="pi">${I[r]}</div><b>${ROLE[r]}</b><span>${d}</span></a>`;
  $('#app').innerHTML = `<div class="land"><div class="brand" style="margin-bottom:26px"><div class="mark">${esc(st.name[0] || 'R')}</div><b style="font-size:18px">${esc(st.name)}</b></div>
    <h1>Every table, every order, live.</h1>
    <p class="lead">Guests scan the QR code on their table to order. Reception confirms, the kitchen cooks, waiters serve, and the owner sees it all.</p>
    <div class="portals">${card('owner', 'Menu, tables and QR codes, theme, sales and best sellers')}${card('reception', 'Confirm new orders, watch tables, take payment')}${card('kitchen', 'Cooking tickets with timers, mark food ready')}${card('waiter', 'Calls from tables, food ready to serve')}</div>
    ${S?.links?.length ? `<div class="guests"><h2 style="font-size:20px">Try it as a guest</h2><p class="mute" style="margin:4px 0 0">Each button opens what a guest sees after scanning that table's QR code.</p><div class="row">${S.links.map((t) => `<a class="btn soft" href="#table-${t.n}-${esc(t.key)}">Table ${t.n}</a>`).join('')}</div>
      <p class="hint" style="margin-top:14px">Demo PINs: owner 1111 · reception 2222 · kitchen 3333 · waiter 4444</p></div>` : '<p class="hint" style="margin-top:22px">Guests: scan the QR code on your table.</p>'}</div>`;
}

/* ---------- login ---------- */
let loginOff = null;
function renderLogin(role) {
  let pin = '', busy = false;
  $('#app').innerHTML = `<div class="login"><a class="btn soft s" href="#" style="margin-bottom:24px">${I.back} All portals</a><div class="pi">${I[role]}</div><h1>${ROLE[role]}</h1>
    <p class="mute" style="margin:6px 0 0">${esc(S?.settings?.name || '')} · enter your PIN</p>
    <div class="dots" id="dots"></div><p class="err" id="perr" role="alert" style="min-height:22px;margin:10px 0"></p>
    <div class="pad" id="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button type="button" data-d="${d}">${d}</button>`).join('')}<button type="button" data-d="del" aria-label="Delete">⌫</button><button type="button" data-d="0">0</button><button type="button" class="go" data-d="go">Enter</button></div>
    ${B.mode === 'local' ? `<p class="hint" style="margin-top:16px">Demo PIN: ${{ owner: '1111', reception: '2222', kitchen: '3333', waiter: '4444' }[role]}</p>` : ''}</div>`;
  const dots = () => { $('#dots').innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<i class="${i < pin.length ? 'f' : ''}"></i>`).join(''); $('#dots').setAttribute('aria-label', `${pin.length} digits entered`); };
  const say = (m) => { $('#perr').textContent = m || ''; };
  const submit = async () => {
    if (busy) return;
    if (pin.length < 4) return say('Enter at least 4 digits');
    busy = true; say('');
    try { await B.login(role, pin); off(); unlock(); go(); }
    catch (e) { pin = ''; dots(); say(e.message); }
    busy = false;
  };
  const press = (d) => { if (busy) return; if (d === 'go') return submit(); if (d === 'del') pin = pin.slice(0, -1); else if (pin.length < 8) pin += d; say(''); dots(); if (pin.length === 8) submit(); };
  // pointerdown answers at once, so fast taps on the same key never turn into a zoom or get lost
  const tap = (e) => { const b = e.target.closest('#pad [data-d]'); if (!b) return; e.preventDefault(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 120); press(b.dataset.d); };
  const key = (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'Enter') { e.preventDefault(); press('go'); } };
  const pad = $('#pad');
  pad.addEventListener('pointerdown', tap);
  pad.addEventListener('click', (e) => e.preventDefault());
  document.addEventListener('keydown', key);
  const off = () => { document.removeEventListener('keydown', key); loginOff = null; };
  loginOff = off;
  dots();
}

/* ---------- staff shell ---------- */
function shell(nav, body) {
  const r = route.view, st = S.settings;
  const lockBar = soundOn(r) && audioLocked() && r !== 'owner' ? `<div class="soundbar"><span>${I.sndOn} Sound is off until you tap: turn it on so the bell can ring</span><button class="btn s" data-a="unlock">Turn on sound</button></div>` : '';
  return `<header class="bar"><div class="in2"><div class="brand"><div class="mark">${esc(st.name[0] || 'R')}</div><div><b>${esc(st.name)}</b><small>${ROLE[r]} portal</small></div></div>
    <nav class="nav">${nav.map(([h, label, icon, n]) => `<a href="#${h}" class="${('#' + h) === (location.hash || '#' + r) ? 'on' : ''}">${I[icon]}${label}${n ? `<span class="n">${n}</span>` : ''}</a>`).join('')}</nav>
    <div class="tools"><span class="live${online ? '' : ' off'}">${online ? 'Live' : 'Reconnecting'}</span>
    <button class="ib" data-a="sound" title="${soundOn(r) ? 'Mute alerts' : 'Turn alerts on'}" aria-label="${soundOn(r) ? 'Mute alerts' : 'Turn alerts on'}">${soundOn(r) ? I.sndOn : I.sndOff}</button>
    <button class="ib" data-a="logout" title="Log out" aria-label="Log out">${I.out}</button></div></div></header>
    <main class="main" id="main">${lockBar}${body}</main>`;
}
const tstat = (n) => E.tableStatus(S, n);
function tableGrid() {
  return `<div class="tables">${S.tables.map((t) => {
    const s = tstat(t.n), call = s.calls.find((c) => c.type === 'waiter');
    return `<button class="tbl ${s.code}" data-a="table" data-n="${t.n}">${call ? `<span class="callb">${I.bell}Call</span>` : ''}<b>Table ${t.n}</b><span class="chip ${s.code}">${E.LABEL[s.code]}</span>
      <span class="meta">${s.since ? `${since(s.since)} · ${money(s.total)}` : 'Ready for guests'}</span></button>`;
  }).join('')}</div>`;
}
function orderCard(o, role) {
  const acts = [];
  if (o.status === 'placed' && ['reception', 'owner'].includes(role)) acts.push(`<button class="btn ok" data-a="confirm" data-id="${o.id}">${I.check} Confirm, send to kitchen</button>`, `<button class="btn danger" data-a="reject" data-id="${o.id}">Reject</button>`);
  if (o.status === 'cooking' && ['kitchen', 'owner'].includes(role)) acts.push(`<button class="btn ok" data-a="ready" data-id="${o.id}">${I.check} Food is ready</button>`);
  if (o.status === 'ready' && ['waiter', 'owner'].includes(role)) acts.push(`<button class="btn ok" data-a="served" data-id="${o.id}">${I.check} Served to table</button>`);
  const label = { placed: 'Waiting for confirmation', cooking: 'Cooking', ready: 'Ready to serve', served: 'Served', rejected: 'Rejected' }[o.status];
  return `<article class="ord${fresh.has(o.id) ? ' fresh' : ''}"><div class="top"><span class="t">T${o.table}</span><b>#${o.id}</b><span class="chip ${o.status}">${label}</span><span class="mute sm" style="margin-left:auto">${since(o.at)}</span></div>
    <ul>${o.items.map((i) => `<li><span class="q">${i.qty}×</span><span class="nm">${esc(i.name)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span><span class="num mute">${money(i.price * i.qty)}</span></li>`).join('')}</ul>
    ${o.note ? `<div class="note">Note: ${esc(o.note)}</div>` : ''}${o.reason ? `<div class="hint">Reason: ${esc(o.reason)}</div>` : ''}
    <div class="foot"><span>Placed ${clock(o.at)}</span><b class="num" style="color:var(--ink)">${money(total(o))}</b></div>
    ${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}</article>`;
}
const listOr = (arr, fn, empty) => arr.length ? `<div class="stack">${arr.map(fn).join('')}</div>` : `<p class="empty">${empty}</p>`;
const byAge = (a, b) => a.at - b.at;
const openOrders = (st) => S.orders.filter((o) => o.status === st && o.session === (S.tables.find((t) => t.n === o.table)?.session)).sort(byAge);

/* ---------- reception ---------- */
function receptionView() {
  const placed = openOrders('placed'), cooking = openOrders('cooking'), ready = openOrders('ready');
  const bills = S.tables.flatMap((t) => t.calls.filter((c) => c.type === 'bill' && !c.ack).map((c) => ({ t, c })));
  const busy = S.tables.filter((t) => tstat(t.n).code !== 'free').length;
  return shell([['reception', 'Front desk', 'reception', placed.length]], `
    ${placed.length ? `<div class="ringbar">${I.bell}<b>${placed.length > 1 ? placed.length + ' new orders are' : 'A new order is'} waiting. The bell rings until you confirm or reject.</b></div>` : ''}<div class="head"><h1>Front desk</h1></div>
    <div class="kpis"><div class="kpi"><small>New orders</small><b>${placed.length}</b></div><div class="kpi"><small>In the kitchen</small><b>${cooking.length}</b></div><div class="kpi"><small>Ready to serve</small><b>${ready.length}</b></div><div class="kpi"><small>Tables in use</small><b>${busy}<em> / ${S.tables.length}</em></b></div></div>
    <div class="grid2"><div class="stack">
      ${bills.map(({ t, c }) => `<div class="callrow bill"><div class="bell">${I.bill}</div><div class="tx"><b>Table ${t.n} asks for the bill</b><span class="mute">${since(c.at, 'agos')}</span></div><button class="btn" data-a="table" data-n="${t.n}">Open bill</button></div>`).join('')}
      <section class="panel"><h2 class="sect">New orders <span class="c">${placed.length}</span></h2>${listOr(placed, (o) => orderCard(o, 'reception'), 'No new orders. They appear here the moment a guest orders.')}</section>
      <section class="panel"><h2 class="sect">In progress <span class="c">${cooking.length + ready.length}</span></h2>${listOr([...cooking, ...ready], (o) => `<div class="itemrow"><span class="ord" style="padding:0;border:0;box-shadow:none;background:none"><span class="t">T${o.table}</span></span><div class="tx"><b>#${o.id} · ${o.items.reduce((a, i) => a + i.qty, 0)} items</b><span>${esc(o.items.map((i) => i.name).join(', '))}</span></div><span class="chip ${o.status}">${o.status === 'cooking' ? 'Cooking' : 'Ready'}</span></div>`, 'Nothing cooking right now.')}</section>
    </div><section class="panel"><h2 class="sect">Tables</h2>${tableGrid()}<p class="hint">Tap a table to see its orders, print the bill and close it when the guests pay.</p></section></div>`);
}

/* ---------- kitchen ---------- */
function kitchenView() {
  const cooking = openOrders('cooking'), ready = openOrders('ready');
  const nav = [['kitchen', 'Tickets', 'kitchen', cooking.length], ['kitchen-menu', 'Sold out', 'list']];
  if (route.tab === 'menu') {
    return shell(nav, `<div class="head"><h1>What's available</h1></div><p class="mute" style="margin-top:-8px">Switch off anything that runs out. Guests can't order it until you switch it back on.</p>
      ${S.categories.map((c) => { const its = S.items.filter((i) => i.catId === c.id); return its.length ? `<section class="panel" style="margin-bottom:14px"><h2 class="sect">${esc(c.name)}</h2><div class="items">${its.map((i) => `<div class="itemrow${i.available ? '' : ' off'}">${thumb(i)}<div class="tx"><b>${esc(i.name)}</b><span>${i.available ? 'Available' : 'Sold out'}</span></div><button class="sw" aria-pressed="${i.available}" data-a="avail" data-id="${i.id}" aria-label="${esc(i.name)} available"></button></div>`).join('')}</div></section>` : ''; }).join('')}`);
  }
  const nu = unseen().length;
  return shell(nav, `${nu ? `<div class="ringbar">${I.bell}<b>${nu > 1 ? nu + ' new tickets' : 'New ticket'}! Tap anywhere to stop the ring.</b></div>` : ''}<div class="head"><h1>Kitchen</h1><span class="chip cooking">${cooking.length} cooking</span><span class="chip ready">${ready.length} waiting for a waiter</span></div>
    ${cooking.length ? `<div class="tickets">${cooking.map((o) => { const t0 = when(o, 'cooking') || o.at; return `<article class="tk${fresh.has(o.id) ? ' fresh' : ''}${Date.now() - t0 > 20 * 60000 ? ' late' : ''}" data-late="${t0}"><div class="th"><b>Table ${o.table}</b><span class="mute sm" style="color:inherit">#${o.id}</span><span class="tm num">${since(t0, 'clock')}</span></div>
      <ul>${o.items.map((i) => `<li><span class="q">${i.qty}×</span><span>${esc(i.name)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span></li>`).join('')}</ul>${o.note ? `<div class="tf"><div class="note">${esc(o.note)}</div></div>` : ''}
      <div class="tf"><button class="btn ok big wide" data-a="ready" data-id="${o.id}">${I.check} Food is ready</button></div></article>`; }).join('')}</div>` : '<p class="empty" style="padding:60px 12px">No tickets. Confirmed orders appear here with a timer.</p>'}
    ${ready.length ? `<h2 class="sect" style="margin-top:26px">Waiting for a waiter <span class="c">${ready.length}</span></h2><div class="tables">${ready.map((o) => `<div class="tbl ready"><b>Table ${o.table}</b><span class="chip ready">Ready ${since(when(o, 'ready') || o.at)}</span><span class="meta">#${o.id} · ${o.items.reduce((a, i) => a + i.qty, 0)} items</span></div>`).join('')}</div>` : ''}`);
}

/* ---------- waiter ---------- */
function waiterView() {
  const ready = openOrders('ready');
  const calls = S.tables.flatMap((t) => t.calls.map((c) => ({ t, c }))).sort((a, b) => (!!a.c.ack - !!b.c.ack) || a.c.at - b.c.at);
  const open = calls.filter((x) => !x.c.ack && x.c.type === 'waiter').length;
  return shell([['waiter', 'Floor', 'waiter', open + ready.length]], `<div class="head"><h1>Floor</h1></div>
    <div class="grid2"><div class="stack">
      <section class="panel"><h2 class="sect">Calls from tables <span class="c">${open}</span></h2>${calls.length ? `<div class="stack">${calls.map(({ t, c }) => `<div class="callrow${c.ack ? ' acked' : c.type === 'bill' ? ' bill' : ''}"><div class="bell">${c.ack ? I.check : c.type === 'bill' ? I.bill : I.bell}</div><div class="tx"><b>${c.type === 'bill' ? `Table ${t.n} asks for the bill` : `Waiter needed at Table ${t.n}`}</b><span class="mute">${c.ack ? `Answered ${since(c.ack, 'agos')}` : `Waiting ${since(c.at, 'clock')}`}</span></div>${c.ack ? '' : `<button class="btn${c.type === 'bill' ? '' : ' ok'}" data-a="ack" data-n="${t.n}" data-id="${c.id}">${c.type === 'bill' ? 'Bringing the bill' : 'On my way'}</button>`}</div>`).join('')}</div>` : '<p class="empty">No calls. When a guest taps Call waiter, it rings here.</p>'}</section>
      <section class="panel"><h2 class="sect">Ready to serve <span class="c">${ready.length}</span></h2>${listOr(ready, (o) => orderCard(o, 'waiter'), 'Nothing to carry right now.')}</section>
    </div><section class="panel"><h2 class="sect">Tables</h2>${tableGrid()}</section></div>`);
}

/* ---------- owner ---------- */
function ownerView() {
  const placed = openOrders('placed').length;
  const nav = [['owner', 'Dashboard', 'chart'], ['owner-tables', 'Tables & QR', 'qr'], ['owner-menu', 'Menu', 'menu'], ['owner-orders', 'Orders', 'list', placed], ['owner-settings', 'Settings', 'gear']];
  const t = route.tab;
  if (t !== 'settings') ui.storage = undefined;
  return shell(nav, t === 'tables' ? ownerTables() : t === 'menu' ? ownerMenu() : t === 'orders' ? ownerOrders() : t === 'settings' ? ownerSettings() : ownerDash());
}
function ownerDash() {
  const day0 = startOfDay(), range = ui.ownerRange, from = range === 'today' ? day0 : range === 'week' ? day0 - 6 * 864e5 : day0 - 29 * 864e5;
  const sales = S.sales.filter((s) => s.at >= from), revenue = sales.reduce((a, s) => a + s.total, 0);
  const orders = S.orders.filter((o) => o.at >= from && o.status !== 'rejected');
  const cookT = orders.map((o) => (when(o, 'ready') && when(o, 'cooking') ? when(o, 'ready') - when(o, 'cooking') : null)).filter((x) => x != null);
  const avgCook = cookT.length ? cookT.reduce((a, b) => a + b, 0) / cookT.length / 60000 : 0;
  const busy = S.tables.filter((t) => tstat(t.n).code !== 'free').length;
  const open = S.tables.reduce((a, t) => a + tstat(t.n).total, 0);
  const days = Array.from({ length: 7 }, (_, i) => { const a = day0 - (6 - i) * 864e5, b = a + 864e5; return { a, v: S.sales.filter((s) => s.at >= a && s.at < b).reduce((x, s) => x + s.total, 0) }; });
  const mx = Math.max(1, ...days.map((d) => d.v));
  const top = {};
  orders.forEach((o) => o.items.forEach((i) => { const k = top[i.itemId] || (top[i.itemId] = { name: i.name, qty: 0, rev: 0 }); k.qty += i.qty; k.rev += i.qty * i.price; }));
  const tops = Object.values(top).sort((a, b) => b.qty - a.qty || b.rev - a.rev).slice(0, 8), tmx = Math.max(1, ...tops.map((x) => x.qty));
  const methods = ['cash', 'card', 'online'].map((m) => [m, sales.filter((s) => s.method === m).reduce((a, s) => a + s.total, 0)]);
  const label = { today: 'today', week: 'last 7 days', month: 'last 30 days' }[range];
  return `<div class="head"><h1>Dashboard</h1><div class="nav" style="flex:none">${[['today', 'Today'], ['week', '7 days'], ['month', '30 days']].map(([k, l]) => `<a href="#owner" data-a="range" data-k="${k}" class="${range === k ? 'on' : ''}">${l}</a>`).join('')}</div></div>
    <div class="kpis"><div class="kpi"><small>Sales ${label}</small><b class="num">${money(revenue)}</b><em>${sales.length} bills paid</em></div>
      <div class="kpi"><small>Orders ${label}</small><b class="num">${orders.length}</b><em>${S.orders.filter((o) => o.at >= from && o.status === 'rejected').length} rejected</em></div>
      <div class="kpi"><small>Average bill</small><b class="num">${money(sales.length ? revenue / sales.length : 0)}</b></div>
      <div class="kpi"><small>Tables in use now</small><b>${busy}<em> / ${S.tables.length}</em></b><em>${money(open)} on open tables</em></div>
      <div class="kpi"><small>Average cooking time</small><b>${avgCook ? avgCook.toFixed(0) + ' min' : 'No data'}</b></div></div>
    <div class="grid2" style="margin-bottom:18px"><section class="panel"><h2>Top selling products <span class="mute sm" style="font-weight:600">${label}</span></h2>
      ${tops.length ? `<div class="bars">${tops.map((x, i) => `<div class="row"><span><b>${i + 1}.</b> ${esc(x.name)}</span><span class="track"><i style="width:${(x.qty / tmx * 100).toFixed(1)}%"></i></span><span class="num nowrap"><b>${x.qty}</b> sold · ${money(x.rev)}</span></div>`).join('')}</div>` : '<p class="empty">No orders in this period yet.</p>'}</section>
      <section class="panel"><h2>Sales, last 7 days</h2><div class="cols">${days.map((d, i) => `<div><span class="v num">${d.v ? (d.v >= 1000 ? (d.v / 1000).toFixed(1) + 'k' : d.v) : ''}</span><i class="${i === 6 ? 'today' : ''}" style="height:${(d.v / mx * 100).toFixed(1)}%"></i>${new Date(d.a).toLocaleDateString([], { weekday: 'short' })}</div>`).join('')}</div>
      <div class="bars" style="margin-top:14px">${methods.map(([m, v]) => `<div class="row"><span>${m[0].toUpperCase() + m.slice(1)}</span><span class="track"><i style="width:${revenue ? (v / revenue * 100).toFixed(1) : 0}%"></i></span><span class="num nowrap">${money(v)}</span></div>`).join('')}</div></section></div>
    <section class="panel"><h2>Tables right now</h2>${tableGrid()}</section>`;
}
function qrSvg(text) {
  const q = window.qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="q" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR code"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`;
}
function qrCard(t) {
  const url = B.guestUrl(t);
  return `<div class="qrc"><span class="rn">${esc(S.settings.name)}</span><span class="tn">Table ${t.n}</span>${qrSvg(url)}<span class="sc">Scan to see the menu and order</span><span class="url">${esc(url)}</span>
    <div class="acts"><a class="btn soft s" href="${esc(B.guestLink(t))}" target="${B.mode === 'local' ? '_self' : '_blank'}">Open as guest</a><button class="btn soft s" data-a="printqr" data-n="${t.n}">${I.print} Print</button><button class="btn soft s" data-a="newkey" data-n="${t.n}" title="Makes the old QR code stop working">New code</button></div></div>`;
}
function ownerTables() {
  return `<div class="head"><h1>Tables & QR codes</h1><button class="btn" data-a="printqr">${I.print} Print all QR codes</button></div>
    <section class="panel" style="margin-bottom:18px"><h2>How many tables does the restaurant have?</h2>
      <form data-f="tables" style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><label class="field" style="margin:0;width:180px"><span>Number of tables</span><input class="in num" id="tcount" type="number" min="1" max="200" value="${S.tables.length}" required></label><button class="btn">Update tables</button></form>
      <p class="hint">Each table gets its own QR code. Print them and place each one on its table. A guest who scans it orders for that table only.${B.mode === 'local' ? ' <b>Demo only:</b> these codes point to an example address, so they will not open on a phone. Use "Open as guest" to try the guest menu here. In the full app the codes open on guests\' phones.' : ''}</p>${!S.settings.siteUrl && /^(localhost|127\.|\[?::1)/.test(location.hostname) ? `<p class="err">These codes point to "${esc(location.host)}", which only works on this computer, so phones cannot open them. Open the system using this computer's network address (for example http://192.168.1.20:${esc(location.port || '80')}) or set your web address in Settings, then print the codes again.</p>` : ''}</section>
    <div class="qrs">${S.tables.map(qrCard).join('')}</div>`;
}
function ownerMenu() {
  if (!S.categories.some((c) => c.id === ui.ownerCat)) ui.ownerCat = S.categories[0]?.id || null;
  const cat = S.categories.find((c) => c.id === ui.ownerCat), items = S.items.filter((i) => i.catId === ui.ownerCat);
  return `<div class="head"><h1>Menu</h1><button class="btn" data-a="item" ${S.categories.length ? '' : 'disabled'}>${I.plus} Add item</button></div>
    <div class="grid2" style="grid-template-columns:minmax(0,320px) minmax(0,1fr)"><section class="panel"><h2>Categories</h2>
      <div class="cats">${S.categories.map((c, i) => `<div class="catrow${c.id === ui.ownerCat ? ' on' : ''}"><button class="nm" data-a="cat" data-id="${c.id}">${esc(c.name)} <span class="mute sm">${S.items.filter((x) => x.catId === c.id).length}</span></button>
        <button class="ib" data-a="catmove" data-id="${c.id}" data-dir="-1" aria-label="Move up" ${i ? '' : 'disabled'}>${I.up}</button><button class="ib" data-a="catmove" data-id="${c.id}" data-dir="1" aria-label="Move down" ${i < S.categories.length - 1 ? '' : 'disabled'}>${I.down}</button><button class="ib" data-a="catedit" data-id="${c.id}" aria-label="Rename">${I.edit}</button></div>`).join('')}</div>
      <form data-f="cat" style="display:flex;gap:8px;margin-top:12px"><input class="in" id="newcat" placeholder="New category, e.g. Starters" maxlength="40" required><button class="btn" aria-label="Add category">${I.plus}</button></form></section>
    <section class="panel"><h2>${cat ? esc(cat.name) : 'No categories yet'} <span class="mute sm" style="font-weight:600">${items.length} item${items.length === 1 ? '' : 's'}</span></h2>
      ${items.length ? `<div class="items">${items.map((i) => `<div class="itemrow${i.available ? '' : ' off'}">${thumb(i)}<div class="tx"><b>${esc(i.name)}${i.veg ? '<i class="veg" title="Vegetarian"></i>' : ''}</b><span>${esc(i.desc || 'No description')}</span></div><b class="num nowrap">${money(i.price)}</b>
        <button class="sw" aria-pressed="${i.available}" data-a="avail" data-id="${i.id}" aria-label="${esc(i.name)} available" title="${i.available ? 'Available' : 'Sold out'}"></button><button class="ib" data-a="item" data-id="${i.id}" aria-label="Edit ${esc(i.name)}">${I.edit}</button></div>`).join('')}</div>` : `<p class="empty">No items in this category. ${cat ? `<button class="btn s" data-a="item" style="margin-left:6px">${I.plus} Add one</button>` : ''}</p>`}
      ${cat && !items.length ? `<button class="btn danger s" data-a="catdel" data-id="${cat.id}" style="margin-top:12px">${I.trash} Delete this category</button>` : ''}</section></div>`;
}
function ownerOrders() {
  const f = ui.orderFilter, list = S.orders.filter((o) => f === 'all' || o.status === f).sort((a, b) => b.at - a.at).slice(0, 150);
  const lbl = { all: 'All', placed: 'New', cooking: 'Cooking', ready: 'Ready', served: 'Served', rejected: 'Rejected' };
  return `<div class="head"><h1>Orders</h1><div class="nav" style="flex:none">${Object.entries(lbl).map(([k, l]) => `<a href="#owner-orders" data-a="ofilter" data-k="${k}" class="${f === k ? 'on' : ''}">${l}</a>`).join('')}</div></div>
    ${list.length ? `<div class="stack">${list.map((o) => orderCard(o, 'owner')).join('')}</div>` : '<p class="empty">No orders here.</p>'}`;
}
function dataSafety() {
  const info = ui.storage;
  if (info === undefined) { ui.storage = null; B.storageInfo().then((x) => { ui.storage = x; render(); }).catch(() => { ui.storage = { error: true }; render(); }); }
  const where = !info ? '<p class="mute">Checking…</p>' : info.error ? '<p class="err">Could not check the data storage.</p>'
    : info.kind === 'pg' ? `<div class="banner ok" style="margin:0 0 12px">${I.check}Saved in a database: ${esc(info.label)}. Every change is stored there the moment it is made.</div>`
    : `<div class="banner wait" style="margin:0 0 12px">${I.bell}Saved in files: ${esc(info.label)}. Safe on a computer you control; on free hosting this is wiped on restart, so connect a database there.</div>`;
  const pts = info?.points || [];
  return `<section class="panel"><h2>Data safety</h2>${where}
    <h3 style="margin:14px 0 6px;font-size:16px">Restore points</h3><p class="mute" style="margin:0 0 8px">One is made every day and kept for 30 days, and one just before any restore, so a restore can be undone.</p>
    ${pts.length ? `<div class="stack" style="gap:6px">${pts.slice(0, 12).map((p) => `<div class="itemrow" style="padding:8px 12px"><div class="tx"><b>${new Date(p.at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</b><span>${esc(p.reason)}</span></div><button class="btn soft s" data-a="rpoint" data-id="${esc(p.id)}">Restore</button></div>`).join('')}</div>` : '<p class="empty">No restore points yet.</p>'}
    <h3 style="margin:16px 0 6px;font-size:16px">Backup file</h3><p class="mute" style="margin:0 0 8px">Everything in one file: menu with photos, tables, PINs and all orders and sales. Keep a copy somewhere else, for example once a week.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-a="backup">Download backup</button><label class="btn soft" style="cursor:pointer">Restore from file<input type="file" id="restore" accept=".json,application/json" hidden></label></div></section>`;
}
function ownerSettings() {
  const st = S.settings, sw = { ember: ['#E4572E', '#FCE6DE'], saffron: ['#E9A400', '#FDF1CC'], basil: ['#23875A', '#DCF1E6'], ocean: ['#1F63D6', '#DFE9FB'], plum: ['#8A3FA0', '#F1E3F5'], graphite: ['#2F3338', '#E6E7E9'] };
  return `<div class="head"><h1>Settings</h1></div><div class="grid2"><div class="stack">
    <section class="panel"><h2>Look of the system</h2><p class="mute" style="margin-top:-6px">Changes every portal and the guest menu at once.</p>
      <div class="themes">${E.THEMES.map((k) => `<button class="th-op" data-a="theme" data-k="${k}" aria-pressed="${st.theme === k}"><i><span style="background:${sw[k][0]}"></span><span style="background:${sw[k][1]}"></span></i>${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
      <div class="nav" style="margin-top:14px">${['light', 'dark'].map((m) => `<a href="#owner-settings" data-a="mode" data-k="${m}" class="${st.mode === m ? 'on' : ''}">${m === 'light' ? 'Light' : 'Dark'}</a>`).join('')}</div></section>
    <section class="panel"><h2>Restaurant</h2><form data-f="settings">
      <label class="field"><span>Restaurant name</span><input class="in" id="s-name" value="${esc(st.name)}" maxlength="50" required></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><label class="field"><span>Currency</span><input class="in" id="s-cur" value="${esc(st.currency)}" maxlength="6"></label><label class="field"><span>Tax (%)</span><input class="in num" id="s-tax" type="number" step="0.5" min="0" max="50" value="${+(st.taxRate * 100).toFixed(2)}"></label></div>
      <label class="field"><span>Web address for QR codes</span><input class="in" id="s-url" value="${esc(st.siteUrl)}" placeholder="${B.mode === 'local' ? 'https://your-restaurant.com' : esc(location.origin)}"></label>
      <p class="hint" style="margin-top:-8px">Leave empty to use ${B.mode === 'local' ? 'a placeholder address' : 'this address'}. Changing it changes every QR code: print them again.</p>
      <button class="btn" style="margin-top:10px">Save</button></form></section></div>
    <div class="stack"><section class="panel"><h2>Portal PINs</h2><p class="mute" style="margin-top:-6px">Each portal has its own PIN. Changing a PIN logs that portal out everywhere.</p><form data-f="pins">
      ${E.ROLES.map((r) => `<label class="field"><span>${ROLE[r]}</span><input class="in num" id="pin-${r}" inputmode="numeric" pattern="[0-9]{4,8}" value="${esc(S.pins[r])}" maxlength="8" required></label>`).join('')}
      <button class="btn">Save PINs</button></form></section>
      ${B.mode === 'server' ? dataSafety() : ''}
      ${B.mode === 'local' ? `<section class="panel"><h2>Demo data</h2><p class="mute" style="margin-top:-6px">Start again with the sample menu, tables and sales.</p><button class="btn danger" data-a="reset">Reset the demo</button></section>` : ''}</div></div>`;
}

/* ---------- guest ---------- */
const cartKey = () => `rt_cart_${S.table.n}_${S.table.session}`;
const getCart = () => LS.get(cartKey(), []).filter((l) => S.items.some((i) => i.id === l.itemId && i.available));
const setCart = (c) => { LS.set(cartKey(), c); render(); };
const qtyIn = (cart, id) => cart.filter((l) => l.itemId === id).reduce((a, l) => a + l.qty, 0);
function guestView() {
  const st = S.settings, cart = getCart(), n = cart.reduce((a, l) => a + l.qty, 0);
  const sub = cart.reduce((a, l) => a + (S.items.find((i) => i.id === l.itemId)?.price || 0) * l.qty, 0);
  const call = S.table.calls.find((c) => c.type === 'waiter'), active = S.orders.filter((o) => ['placed', 'cooking', 'ready'].includes(o.status)).length;
  document.body.classList.toggle('has-cart', n > 0 && ui.gtab === 'menu');
  const head = `<div class="ghead"><div class="r1"><div class="mark">${esc(st.name[0] || 'R')}</div><div><h1>${esc(st.name)}</h1><span class="tno">Table ${S.table.n}</span></div>
    <button class="callbtn${call && !call.ack ? ' on' : ''}" data-a="gcall" data-k="waiter">${I.bell}${call && !call.ack ? 'Waiter called' : 'Call waiter'}</button></div>
    ${ui.gtab === 'menu' ? `<div class="gtabs">${S.categories.filter((c) => S.items.some((i) => i.catId === c.id)).map((c) => `<a href="#${esc(location.hash.slice(1))}" data-a="gcat" data-id="${c.id}">${esc(c.name)}</a>`).join('')}</div>` : '<div style="height:12px"></div>'}</div>`;
  const banner = call ? `<div class="banner ${call.ack ? 'ok' : 'wait'}">${I.bell}${call.ack ? 'A waiter is on the way to your table.' : 'We have let the waiters know. Someone will be with you shortly.'}</div>` : '';
  let body;
  if (ui.gtab === 'menu') {
    body = S.categories.map((c) => { const its = S.items.filter((i) => i.catId === c.id); if (!its.length) return '';
      return `<section class="gsec" id="g-${c.id}"><h2>${esc(c.name)}</h2>${its.map((i) => { const q = qtyIn(cart, i.id);
        return `<div class="dish${i.available ? '' : ' off'}" data-a="gitem" data-id="${i.id}" role="button" tabindex="0">${thumb(i)}<div class="tx"><b>${esc(i.name)}${i.veg ? '<i class="veg" title="Vegetarian"></i>' : ''}</b><p>${esc(i.desc)}</p><span class="pr num">${money(i.price)}</span></div>
          ${!i.available ? '<span class="chip">Sold out</span>' : q ? `<div class="step"><button data-a="gq" data-id="${i.id}" data-d="-1" aria-label="One less">−</button><b class="num">${q}</b><button data-a="gq" data-id="${i.id}" data-d="1" aria-label="One more">+</button></div>` : `<button class="addb" data-a="gq" data-id="${i.id}" data-d="1">Add</button>`}</div>`; }).join('')}</section>`; }).join('');
  } else {
    const live = S.orders.filter((o) => o.status !== 'rejected'), subT = live.reduce((a, o) => a + total(o), 0), tax = Math.round(subT * st.taxRate);
    const bill = S.table.calls.find((c) => c.type === 'bill');
    body = S.orders.length ? [...S.orders].reverse().map((o) => {
      const steps = [['placed', 'Sent'], ['cooking', 'Cooking'], ['ready', 'Ready'], ['served', 'Served']], idx = steps.findIndex((s) => s[0] === o.status);
      const big = { placed: 'Waiting for the restaurant to confirm', cooking: 'Your food is being cooked', ready: 'Ready, on its way to you', served: 'Served. Enjoy!', rejected: 'This order could not be accepted' }[o.status];
      return `<article class="gord"><div style="display:flex;justify-content:space-between;gap:8px"><span class="mute sm">Order #${o.id} · ${clock(o.at)}</span><span class="chip ${o.status}">${{ placed: 'Sent', cooking: 'Cooking', ready: 'Ready', served: 'Served', rejected: 'Not accepted' }[o.status]}</span></div>
        <div class="big-status">${big}</div>${o.status === 'rejected' ? `<p class="mute" style="margin:4px 0">${esc(o.reason || '')}. Nothing will be charged for it.</p>` : `<div class="prog">${steps.map((s, i) => `<div class="${i < idx || o.status === 'served' ? 'done' : i === idx ? 'now' : ''}"><i></i>${s[1]}</div>`).join('')}</div>`}
        <div style="margin-top:8px">${o.items.map((i) => `<div class="tot"><span>${i.qty} × ${esc(i.name)}${i.note ? ` <span class="mute sm">(${esc(i.note)})</span>` : ''}</span><span class="num nowrap">${money(i.qty * i.price)}</span></div>`).join('')}</div></article>`;
    }).join('') + `<div class="gord"><div class="tot"><span>Your table so far</span><span class="num">${money(subT)}</span></div><div class="tot"><span>Tax ${+(st.taxRate * 100).toFixed(2)}%</span><span class="num">${money(tax)}</span></div><div class="tot b"><span>Total</span><span class="num">${money(subT + tax)}</span></div>
        <button class="btn ${bill ? 'soft' : ''} wide big" style="margin-top:12px" data-a="gcall" data-k="bill" ${bill ? 'disabled' : ''}>${I.bill}${bill ? (bill.ack ? 'The bill is on its way' : 'Bill requested') : 'Ask for the bill'}</button></div>`
      : `<div class="gord" style="text-align:center"><p class="big-status" style="margin:0">No orders yet</p><p class="mute">Choose something from the menu and it will show up here with live updates.</p><button class="btn" data-a="gtab" data-k="menu">See the menu</button></div>`;
  }
  return `<div class="g">${head}${banner}${body}</div>
    ${n && ui.gtab === 'menu' ? `<div class="cartbar"><button class="btn" data-a="gcart"><span>${I.cart} ${n} item${n > 1 ? 's' : ''} · Review order</span><span class="num">${money(sub)}</span></button></div>` : ''}
    <nav class="gnav"><a href="#${esc(location.hash.slice(1))}" data-a="gtab" data-k="menu" class="${ui.gtab === 'menu' ? 'on' : ''}">${I.menu}Menu</a><a href="#${esc(location.hash.slice(1))}" data-a="gtab" data-k="orders" class="${ui.gtab === 'orders' ? 'on' : ''}">${I.list}Your orders${active ? `<span class="n">${active}</span>` : ''}</a></nav>`;
}

/* ================= modals ================= */
let modalLive = null;
function openModal(html, live) {
  $('#modal').innerHTML = `<div class="ov" id="ov"><div class="dlg" role="dialog" aria-modal="true">${html}</div></div>`;
  modalLive = live || null;
  const f = $('#ov input:not([type=file]), #ov textarea'); if (f && !live) f.focus({ preventScroll: true });
}
function closeModal() { $('#modal').innerHTML = ''; modalLive = null; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#ov')) closeModal(); });
const mhead = (t) => `<div class="dh"><h2>${t}</h2><button class="ib" data-a="close" aria-label="Close">${I.x}</button></div>`;

function tableModal(n) {
  const draw = () => {
    const t = S.tables.find((x) => x.n === n); if (!t) return closeModal();
    const s = tstat(n), r = route.view, live = s.orders.filter((o) => o.status !== 'rejected');
    const served = live.filter((o) => o.status === 'served'), sub = served.reduce((a, o) => a + total(o), 0), tax = Math.round(sub * S.settings.taxRate);
    const pending = live.some((o) => o.status !== 'served'), canClose = ['reception', 'owner'].includes(r);
    const y = $('#ov .db')?.scrollTop || 0;
    $('#modal').innerHTML = `<div class="ov" id="ov"><div class="dlg" role="dialog" aria-modal="true">${mhead(`Table ${n} <span class="chip ${s.code}" style="vertical-align:4px">${E.LABEL[s.code]}</span>`)}<div class="db">
      ${s.calls.map((c) => `<div class="callrow${c.ack ? ' acked' : c.type === 'bill' ? ' bill' : ''}" style="margin-bottom:10px"><div class="bell">${c.type === 'bill' ? I.bill : I.bell}</div><div class="tx"><b>${c.type === 'bill' ? 'Asked for the bill' : 'Called a waiter'}</b><span class="mute">${since(c.at, 'agos')}${c.ack ? ' · answered' : ''}</span></div>${c.ack ? '' : `<button class="btn s" data-a="ack" data-n="${n}" data-id="${c.id}">Answer</button>`}</div>`).join('')}
      ${s.orders.length ? `<div class="stack">${s.orders.map((o) => orderCard(o, r)).join('')}</div>` : '<p class="empty">No orders at this table.</p>'}
      ${served.length ? `<div class="panel" style="margin-top:14px;box-shadow:none"><div class="tot"><span>Served items</span><span class="num">${money(sub)}</span></div><div class="tot"><span>Tax</span><span class="num">${money(tax)}</span></div><div class="tot b"><span>Bill total</span><span class="num">${money(sub + tax)}</span></div></div>` : ''}
      </div>${canClose && s.orders.length ? `<div class="df" style="flex-wrap:wrap">${pending ? '<p class="hint" style="margin:0;flex-basis:100%">Serve or reject every order before closing this table.</p>' : ''}
        ${served.length ? `<select class="in" id="paym" style="flex:1;min-width:130px"><option value="cash">Paid in cash</option><option value="card">Paid by card</option><option value="online">Paid online</option></select>${B.canPrint ? `<button class="btn soft" data-a="printbill" data-n="${n}">${I.print} Bill</button>` : ''}` : ''}
        <button class="btn" data-a="close-table" data-n="${n}" ${pending ? 'disabled' : ''} style="flex:1">${served.length ? 'Paid, close table' : 'Clear table'}</button></div>` : ''}</div></div>`;
    $('#ov .db').scrollTop = y;
  };
  draw(); modalLive = draw;
}
function rejectModal(id) {
  openModal(`${mhead(`Reject order #${esc(id)}`)}<form class="db" data-f="reject" data-id="${esc(id)}"><p class="mute" style="margin-top:0">The guest sees this reason on their phone.</p>
    ${['An item is sold out', 'The kitchen is closing', 'Please order at the counter'].map((r, i) => `<label class="check"><input type="radio" name="why" value="${r}" ${i ? '' : 'checked'}> ${r}</label>`).join('')}
    <label class="check"><input type="radio" name="why" value="other"> Other</label><input class="in" id="why-other" maxlength="120" placeholder="Write a short reason"></form>
    <div class="df"><button class="btn soft" data-a="close">Cancel</button><button class="btn danger" style="flex:1" data-a="reject-go" data-id="${esc(id)}">Reject order</button></div>`);
}
function itemModal(id) {
  const it = id ? S.items.find((i) => i.id === id) : { name: '', price: '', desc: '', catId: ui.ownerCat, img: null, available: true, veg: false };
  let img = it.img;
  const draw = (err) => {
    const keep = { n: $('#f-name')?.value, p: $('#f-price')?.value, d: $('#f-desc')?.value, c: $('#f-cat')?.value, v: $('#f-veg')?.checked, a: $('#f-av')?.checked };
    openModal(`${mhead(id ? 'Edit item' : 'New item')}<form class="db" data-f="item" id="itemform">
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px"><div class="thumb" style="width:92px;height:92px;font-size:34px">${img ? `<img src="${esc(img)}" alt="">` : esc((keep.n ?? it.name)[0]?.toUpperCase() || '+')}</div>
        <div><label class="btn soft s" style="cursor:pointer">${img ? 'Change photo' : 'Add photo'}<input type="file" id="f-img" accept="image/*" hidden></label>${img ? `<button type="button" class="btn s" style="background:none;color:var(--alert)" data-a="imgdel">Remove</button>` : ''}<p class="hint">Optional. A square photo looks best.</p></div></div>
      <label class="field"><span>Name</span><input class="in" id="f-name" maxlength="60" required value="${esc(keep.n ?? it.name)}"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><label class="field"><span>Price (${esc(cur())})</span><input class="in num" id="f-price" type="number" min="0" step="1" required value="${esc(keep.p ?? it.price)}"></label>
      <label class="field"><span>Category</span><select class="in" id="f-cat">${S.categories.map((c) => `<option value="${c.id}" ${(keep.c ?? it.catId) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
      <label class="field"><span>Description</span><textarea class="in" id="f-desc" maxlength="200">${esc(keep.d ?? it.desc)}</textarea></label>
      <label class="check"><input type="checkbox" id="f-veg" ${(keep.v ?? it.veg) ? 'checked' : ''}> Vegetarian</label><label class="check"><input type="checkbox" id="f-av" ${(keep.a ?? it.available) ? 'checked' : ''}> Available to order</label>
      ${err ? `<p class="err">${esc(err)}</p>` : ''}</form>
      <div class="df">${id ? `<button class="btn danger" data-a="itemdel" data-id="${id}">${I.trash} Delete</button>` : ''}<button class="btn" style="flex:1" type="submit" form="itemform">Save item</button></div>`);
    $('#f-img').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { img = await shrink(f); draw(); } catch (er) { draw(er.message); } };
  };
  draw();
  return { getImg: () => img, setImg: (v) => { img = v; draw(); }, id };
}
let itemCtx = null;
function shrink(file) {
  return new Promise((ok, no) => {
    if (!/^image\//.test(file.type)) return no(new Error('Choose an image file'));
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const s = Math.min(1, 560 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let q = 0.82, d = c.toDataURL('image/jpeg', q);
      while (d.length > 300000 && q > 0.4) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
      ok(d);
    };
    im.onerror = () => no(new Error('That image could not be read'));
    im.src = url;
  });
}
function catModal(id) {
  const c = S.categories.find((x) => x.id === id);
  openModal(`${mhead('Rename category')}<form class="db" data-f="catname" data-id="${id}"><label class="field"><span>Name</span><input class="in" id="cname" value="${esc(c.name)}" maxlength="40" required></label></form>
    <div class="df"><button class="btn soft" data-a="close">Cancel</button><button class="btn" style="flex:1" data-a="catname-go">Save</button></div>`);
}
function guestItemModal(id) {
  const it = S.items.find((i) => i.id === id); if (!it) return;
  let q = 1;
  const draw = () => openModal(`${mhead(esc(it.name))}<div class="db">${it.img ? `<img src="${esc(it.img)}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:16px;margin-bottom:12px">` : ''}
    <p style="margin:0 0 6px">${esc(it.desc)}</p><b class="num" style="font-size:20px">${money(it.price)}</b>
    <label class="field" style="margin-top:14px"><span>Anything we should know?</span><input class="in" id="gnote" maxlength="120" placeholder="For example: no onions, extra spicy"></label></div>
    <div class="df"><div class="step"><button data-a="gm" data-d="-1" aria-label="One less">−</button><b class="num" id="gmq">${q}</b><button data-a="gm" data-d="1" aria-label="One more">+</button></div>
    <button class="btn" style="flex:1" data-a="gadd" data-id="${id}" ${it.available ? '' : 'disabled'}>${it.available ? `Add · <span class="num" id="gmp">${money(it.price * q)}</span>` : 'Sold out'}</button></div>`);
  draw();
  return { inc(d) { q = Math.min(50, Math.max(1, q + d)); $('#gmq').textContent = q; $('#gmp').textContent = money(it.price * q); }, get q() { return q; } };
}
let gItem = null;
function cartModal() {
  const draw = () => {
    const cart = getCart(); if (!cart.length) return closeModal();
    const line = (l, i) => { const it = S.items.find((x) => x.id === l.itemId); return `<div class="itemrow" style="border:0;padding:10px 0;border-bottom:1px solid var(--line);border-radius:0">${thumb(it)}<div class="tx"><b>${esc(it.name)}</b><span>${l.note ? esc(l.note) : money(it.price)}</span></div><div class="step"><button data-a="cq" data-i="${i}" data-d="-1" aria-label="One less">−</button><b class="num">${l.qty}</b><button data-a="cq" data-i="${i}" data-d="1" aria-label="One more">+</button></div></div>`; };
    const sub = cart.reduce((a, l) => a + (S.items.find((i) => i.id === l.itemId)?.price || 0) * l.qty, 0), tax = Math.round(sub * S.settings.taxRate);
    const note = $('#onote')?.value || '';
    openModal(`${mhead('Your order')}<div class="db">${cart.map(line).join('')}
      <label class="field" style="margin-top:14px"><span>Note for the kitchen (optional)</span><input class="in" id="onote" maxlength="200" value="${esc(note)}" placeholder="For example: bring the drinks first"></label>
      <div class="tot"><span>Subtotal</span><span class="num">${money(sub)}</span></div><div class="tot"><span>Tax</span><span class="num">${money(tax)}</span></div><div class="tot b"><span>Total</span><span class="num">${money(sub + tax)}</span></div>
      <p class="hint">You pay at the end of your meal. Ordering more later is fine.</p></div>
      <div class="df"><button class="btn big wide" data-a="place">Place order for Table ${S.table.n}</button></div>`);
  };
  draw();
  return draw;
}
let cartDraw = null;
function printHtml(html) {
  if (!B.canPrint) { toast('Printing works in the full app. In this demo, open the code on screen instead.'); return; }
  $('#print').innerHTML = html; window.print();
}

/* ================= events ================= */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (e.target.id === 'ov' || el.dataset.a === 'close') { closeModal(); return; }
  const a = el.dataset.a, id = el.dataset.id, n = +el.dataset.n;
  if (el.tagName === 'A') e.preventDefault();
  if (el.disabled) return;
  switch (a) {
    case 'sound': LS.set('rt_snd_' + route.view, !soundOn(route.view)); unlock(); render(); break;
    case 'unlock': unlock(); setTimeout(render, 150); break;
    case 'logout': await B.logout(route.view); location.hash = ''; break;
    case 'table': tableModal(n); break;
    case 'confirm': el.disabled = true; await act('confirmOrder', { id }, 'Sent to the kitchen'); break;
    case 'reject': rejectModal(id); break;
    case 'reject-go': { const w = $('input[name=why]:checked')?.value; const reason = w === 'other' ? $('#why-other').value : w; if (await act('rejectOrder', { id, reason })) closeModal(); break; }
    case 'ready': el.disabled = true; await act('markReady', { id }, 'Waiters have been told'); break;
    case 'served': el.disabled = true; await act('markServed', { id }, 'Marked as served'); break;
    case 'ack': el.disabled = true; await act('ackCall', { table: n, id }); break;
    case 'close-table': { el.disabled = true; const r = await act('closeTable', { table: n, method: $('#paym')?.value }); if (r) { closeModal(); toast(r.total ? `Table ${n} paid: ${money(r.total)}` : `Table ${n} is free`); } else el.disabled = false; break; }
    case 'printbill': { const s = tstat(n), served = s.orders.filter((o) => o.status === 'served'), lines = {}; served.forEach((o) => o.items.forEach((i) => { const k = lines[i.name] || (lines[i.name] = { q: 0, v: 0 }); k.q += i.qty; k.v += i.qty * i.price; }));
      const sub = served.reduce((x, o) => x + total(o), 0), tax = Math.round(sub * S.settings.taxRate);
      printHtml(`<div class="bill"><h2 style="text-align:center">${esc(S.settings.name)}</h2><p style="text-align:center">Table ${n} · ${new Date().toLocaleString()}</p><hr>${Object.entries(lines).map(([k, v]) => `<div class="tot"><span>${v.q} × ${esc(k)}</span><span>${money(v.v)}</span></div>`).join('')}<hr><div class="tot"><span>Subtotal</span><span>${money(sub)}</span></div><div class="tot"><span>Tax</span><span>${money(tax)}</span></div><div class="tot b"><span>TOTAL</span><span>${money(sub + tax)}</span></div><p style="text-align:center">Thank you!</p></div>`); break; }
    case 'avail': await act('toggleItem', { id }); break;
    case 'range': ui.ownerRange = el.dataset.k; render(); break;
    case 'ofilter': ui.orderFilter = el.dataset.k; render(); break;
    case 'cat': ui.ownerCat = id; render(); break;
    case 'catmove': await act('moveCategory', { id, dir: +el.dataset.dir }); break;
    case 'catedit': catModal(id); break;
    case 'catname-go': if (await act('saveCategory', { id: $('[data-f=catname]').dataset.id, name: $('#cname').value }, 'Category renamed')) closeModal(); break;
    case 'catdel': if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.lastChild.textContent = ' Tap again to delete'; return; } await act('deleteCategory', { id }, 'Category deleted'); break;
    case 'item': itemCtx = itemModal(id); break;
    case 'imgdel': itemCtx?.setImg(null); break;
    case 'itemdel': if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.lastChild.textContent = ' Tap again'; return; } if (await act('deleteItem', { id }, 'Item deleted')) closeModal(); break;
    case 'printqr': { const list = n ? S.tables.filter((t) => t.n === n) : S.tables; printHtml(`<div class="qrs">${list.map(qrCard).join('')}</div>`); break; }
    case 'newkey': if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Old code stops working. Sure?'; return; } await act('newTableKey', { table: n }, `Table ${n} has a new QR code. Print it again.`); break;
    case 'theme': await act('saveSettings', { theme: el.dataset.k }); break;
    case 'mode': await act('saveSettings', { mode: el.dataset.k }); break;
    case 'rpoint': { if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to restore'; return; } el.disabled = true; el.textContent = 'Restoring…';
      try { await B.restorePoint(id); toast('Restored. A restore point of the data before was saved.'); } catch (er) { toast(er.message, true); }
      ui.storage = undefined; render(); break; }
    case 'backup': B.backup().catch((er) => toast(er.message, true)); break;
    case 'reset': if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again: this deletes all demo changes'; return; } B.reset(); break;
    // guest
    case 'gcall': { const k = el.dataset.k; if (await act('callWaiter', { type: k })) toast(k === 'bill' ? 'The staff will bring your bill' : 'A waiter has been called'); break; }
    case 'gtab': ui.gtab = el.dataset.k; render(); window.scrollTo(0, 0); break;
    case 'gcat': { const s = document.getElementById('g-' + id); if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - $('.ghead').offsetHeight - 4, behavior: 'smooth' }); break; }
    case 'gq': { e.stopPropagation(); const cart = getCart(), d = +el.dataset.d; const l = cart.find((x) => x.itemId === id && !x.note) || cart.find((x) => x.itemId === id);
      if (l) { l.qty += d; if (l.qty < 1) cart.splice(cart.indexOf(l), 1); } else if (d > 0) cart.push({ itemId: id, qty: 1, note: '' }); setCart(cart); break; }
    case 'gitem': if (!e.target.closest('button')) gItem = guestItemModal(id); break;
    case 'gm': gItem?.inc(+el.dataset.d); break;
    case 'gadd': { const cart = getCart(), note = $('#gnote').value.trim().slice(0, 120), l = cart.find((x) => x.itemId === id && x.note === note);
      if (l) l.qty = Math.min(50, l.qty + gItem.q); else cart.push({ itemId: id, qty: gItem.q, note }); closeModal(); setCart(cart); toast('Added to your order'); break; }
    case 'gcart': cartDraw = cartModal(); break;
    case 'cq': { const cart = getCart(), l = cart[+el.dataset.i]; l.qty += +el.dataset.d; if (l.qty < 1) cart.splice(+el.dataset.i, 1); LS.set(cartKey(), cart); render(); cartDraw?.(); break; }
    case 'place': { el.disabled = true; el.textContent = 'Sending…'; const cart = getCart();
      const r = await act('placeOrder', { lines: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, note: l.note })), note: $('#onote')?.value || '' });
      if (r) { LS.set(cartKey(), []); closeModal(); ui.gtab = 'orders'; render(); window.scrollTo(0, 0); toast('Order sent. The restaurant will confirm it shortly.'); } else { el.disabled = false; el.textContent = `Place order for Table ${S.table.n}`; }
      break; }
  }
});
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'restore' || !e.target.files[0]) return;
  const file = e.target.files[0]; e.target.value = '';
  try { await B.restore(await file.text()); toast('Backup restored. A restore point of the data before was saved.'); } catch (er) { toast(er.message, true); }
  ui.storage = undefined; render();
});
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.dish[data-a=gitem]')) { e.preventDefault(); gItem = guestItemModal(e.target.dataset.id); } });
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-f]'); if (!f) return;
  e.preventDefault();
  const k = f.dataset.f, btn = f.querySelector('button:not([type=button])') || $('#ov .df .btn:last-child');
  if (btn) btn.disabled = true;
  let ok = null;
  if (k === 'tables') ok = await act('setTableCount', { count: $('#tcount').value }, 'Tables updated');
  if (k === 'cat') { ok = await act('saveCategory', { name: $('#newcat').value }, 'Category added'); if (ok?.id) ui.ownerCat = ok.id; }
  if (k === 'catname') { $('[data-a=catname-go]')?.click(); return; }
  if (k === 'reject') { $('[data-a=reject-go]')?.click(); return; }
  if (k === 'settings') ok = await act('saveSettings', { name: $('#s-name').value, currency: $('#s-cur').value, taxRate: (+$('#s-tax').value || 0) / 100, siteUrl: $('#s-url').value }, 'Settings saved');
  if (k === 'pins') { const p = {}; E.ROLES.forEach((r) => { p[r] = $('#pin-' + r).value; }); ok = await act('setPins', p, 'PINs saved'); if (ok?.changed?.includes('owner')) { await B.logout('owner'); go(); } }
  if (k === 'item') {
    ok = await act('saveItem', { id: itemCtx?.id, name: $('#f-name').value, price: $('#f-price').value, catId: $('#f-cat').value, desc: $('#f-desc').value, veg: $('#f-veg').checked, available: $('#f-av').checked, img: itemCtx?.getImg() }, 'Item saved');
    if (ok) { ui.ownerCat = $('#f-cat').value; closeModal(); }
  }
  if (ok) { for (const el of f.querySelectorAll('[data-touched]')) delete el.dataset.touched; if (k !== 'item') render(); }
  if (btn && document.contains(btn)) btn.disabled = false;
});

go();
})();
