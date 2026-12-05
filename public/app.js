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
const ROLE = { owner: 'Admin', reception: 'Reception', kitchen: 'Kitchen', waiter: 'Waiter' }; // the restaurant's Admin portal is the role 'owner' inside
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
  report: P('<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9.5 17v-3M12.5 17v-6M15.5 17v-2"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  list: P('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'),
  down2: P('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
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
const mark = (st, cls = 'mark') => (st?.logo ? `<div class="${cls} logo"><img src="${esc(st.logo)}" alt=""></div>` : `<div class="${cls}">${esc((st?.name || 'R').trim()[0]?.toUpperCase() || 'R')}</div>`);
const thumb = (it, cls = 'thumb') => `<div class="${cls}">${it.img ? `<img src="${esc(it.img)}" alt="">` : esc((it.name || '?').trim()[0]?.toUpperCase() || '?')}</div>`;

/* ================= backend: server or in-browser demo ================= */
function ServerBackend() {
  const toks = {}, tok = (r) => toks[r] || '';
  for (const r of Object.keys(ROLE)) LS.del('rt_tok_' + r); // drop logins remembered by older versions
  // the restaurant's sign-in is remembered on this device; the super admin's only until the tab is closed
  // "keep me signed in" keeps the restaurant's sign-in on this device; otherwise it ends when the browser closes
  const SS = { get() { try { return JSON.parse(sessionStorage.getItem('rt_account') || 'null'); } catch { return null; } }, set(v) { try { if (v) sessionStorage.setItem('rt_account', JSON.stringify(v)); else sessionStorage.removeItem('rt_account'); } catch { /* storage off */ } } };
  let acct = LS.get('rt_account', null) || SS.get();
  let admin = ''; try { admin = sessionStorage.getItem('rt_admin') || ''; } catch { /* storage off */ }
  const setAdmin = (t) => { admin = t || ''; try { if (t) sessionStorage.setItem('rt_admin', t); else sessionStorage.removeItem('rt_admin'); } catch { /* storage off */ } };
  const setAcct = (a) => { acct = a; LS.del('rt_account'); SS.set(null); if (a?.remember) LS.set('rt_account', a); else if (a) SS.set(a); };
  async function call(method, url, body, token) {
    const r = await fetch(url, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Something went wrong. Check the connection and try again.'); e.auth = r.status === 401; e.code = j.code; e.status = r.status; throw e; }
    return j;
  }
  const post = (url, body, token) => call('POST', url, body, token);
  const adminCall = async (method, url, body) => {
    try { return await call(method, url, body, admin); }
    catch (e) { if (e.auth) { setAdmin(''); e.signin = true; } throw e; }
  };
  const ownerGet = async (url) => {
    const r = await fetch(url, { headers: { Authorization: 'Bearer ' + tok('owner') } });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not load');
    return r;
  };
  return {
    mode: 'server',
    async session() {
      try {
        if (admin) { const j = await call('GET', '/api/session', undefined, admin); if (j.kind === 'admin') return j; setAdmin(''); }
        if (acct) { const j = await call('GET', '/api/session', undefined, acct.token); if (j.kind === 'account') { setAcct({ ...acct, ...j }); return { ...acct }; } setAcct(null); }
        return null;
      } catch { return admin ? { kind: 'admin' } : acct ? { kind: 'account', ...acct } : null; } // offline: keep what this device remembers
    },
    async setup(code, username, password) { const j = await post('/api/setup', { code, username, password }); setAcct(null); setAdmin(j.token); },
    async signin(username, password, remember, code) {
      const j = await post('/api/signin', { username, password, remember, code });
      if (j.kind === '2fa') return '2fa';
      if (j.kind === 'admin') { setAcct(null); setAdmin(j.token); } else { setAdmin(''); setAcct({ kind: 'account', token: j.token, tenant: j.tenant, name: j.name, logo: j.logo, guestPath: j.guestPath, remember: !!j.remember }); }
      return j.kind;
    },
    signout() { setAdmin(''); setAcct(null); for (const r of Object.keys(toks)) delete toks[r]; },
    hasSession: (r) => !!tok(r),
    async login(role, pin) {
      try { const j = await post('/api/login', { role, pin }, acct?.token); toks[role] = j.token; }
      catch (e) { if (e.code === 'signin') { setAcct(null); e.signin = true; } throw e; }
    },
    async logout(role) { delete toks[role]; },
    async publicInfo(tenant) { const r = await fetch('/api/public' + (tenant ? '?r=' + encodeURIComponent(tenant) : '')); return r.json(); },
    connect(actor, onState, onStatus, onAuth) {
      const staff = actor.role !== 'customer';
      const q = staff ? `token=${encodeURIComponent(tok(actor.role))}&fetch=1` : `r=${encodeURIComponent(actor.r || '')}&table=${actor.table}&key=${encodeURIComponent(actor.key)}`;
      let es, cur = null, closed = false, waiting = null;
      // after the full view, the server sends only what changed; apply it to a copy
      const apply = (base, p) => {
        const next = { ...base, ...p.set, v: p.v };
        for (const k of ['orders', 'sales']) if (p[k]) {
          const m = new Map(base[k].map((x) => [x.id, x]));
          for (const id of p[k].rm) m.delete(id);
          for (const x of p[k].up) m.set(x.id, x);
          next[k] = [...m.values()];
        }
        if (p.logAdd) { const all = (base.log || []).concat(p.logAdd); next.log = all.slice(Math.max(0, all.length - p.logLen)); }
        return next;
      };
      const signedOut = () => { closed = true; es.close(); delete toks[actor.role]; onAuth(); };
      // a staff screen's full view comes compressed from /api/view; changes that arrive meanwhile wait, then apply on top
      const load = async () => {
        if (waiting) return;
        waiting = [];
        for (;;) {
          try {
            const r = await fetch('/api/view', { headers: { Authorization: 'Bearer ' + tok(actor.role) }, cache: 'no-store' });
            if (closed) return;
            if (r.status === 401) { waiting = null; return signedOut(); }
            if (!r.ok) throw new Error('view');
            let v = await r.json(), gap = false;
            if (closed) return;
            for (const p of waiting) { if (p.v <= v.v) continue; if (p.from !== v.v) { gap = true; break; } v = apply(v, p); }
            waiting = null; cur = v; onState(cur);
            if (gap) return load(); // missed a step: load again
            return;
          } catch { if (closed) return; onStatus(false); await new Promise((ok) => setTimeout(ok, 3000)); }
        }
      };
      const open = () => {
        es = new EventSource('/api/stream?' + q);
        es.onopen = () => onStatus(true);
        es.onmessage = (e) => {
          onStatus(true);
          const d = JSON.parse(e.data);
          if (d.reload) return void load();
          if (d.patch) {
            if (waiting) return void waiting.push(d.patch);
            if (!cur || d.patch.v <= cur.v) return;
            if (cur.v !== d.patch.from) { load(); waiting.push(d.patch); return; } // out of step: load the full view again
            cur = apply(cur, d.patch);
          } else cur = d;
          onState(cur);
        };
        es.onerror = onErr;
      };
      const onErr = async () => {
        onStatus(false);
        const ac = new AbortController();
        try {
          const r = await fetch('/api/stream?' + q, { signal: ac.signal });
          if (r.status === 401 && staff) signedOut();
          else if (r.status === 404 && !staff) { es.close(); onState({ error: (await r.json().catch(() => ({}))).error || 'This restaurant was not found.', settings: S?.settings }); }
          else ac.abort();
        } catch { /* offline: EventSource retries */ }
      };
      open();
      return () => { closed = true; es.close(); };
    },
    act(actor, type, p) {
      const body = { type, p };
      if (actor.role === 'customer') { body.r = actor.r || ''; body.table = actor.table; body.key = actor.key; }
      return post('/api/act', body, actor.role === 'customer' ? '' : tok(actor.role)).then((j) => j.result);
    },
    async backup() {
      const r = await ownerGet('/api/backup');
      const url = URL.createObjectURL(await r.blob()), a = document.createElement('a');
      a.href = url; a.download = `restaurant-backup-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    },
    async storageInfo() { return (await ownerGet('/api/storage')).json(); },
    async report(r) { return (await ownerGet('/api/report?' + new URLSearchParams(r))).json(); },
    adminReport(r) { return adminCall('GET', '/api/admin/report?' + new URLSearchParams(r)); },
    async restorePoint(id) { await post('/api/restore-point', { id }, tok('owner')); },
    async restore(text) { await post('/api/restore', text, tok('owner')); },
    async signoutAll() { await post('/api/owner/signout-all', {}, tok('owner')); },
    guestUrl(t) { return `${S.settings.siteUrl || location.origin}${acct?.guestPath || '/t/'}${t.n}?k=${t.key}`; },
    guestLink(t) { return `${acct?.guestPath || '/t/'}${t.n}?k=${t.key}`; },
    canPrint: true,
    // super admin
    overview() { return adminCall('GET', '/api/admin/overview?tz=' + new Date().getTimezoneOffset()); },
    createRestaurant(p) { return adminCall('POST', '/api/admin/restaurant', p); },
    updateRestaurant(p) { return adminCall('POST', '/api/admin/restaurant/update', p); },
    async adminAccount(p) { const j = await adminCall('POST', '/api/admin/account', p); setAdmin(j.token); },
    purgeRestaurant(p) { return adminCall('POST', '/api/admin/restaurant/purge', p); },
    twofaStart() { return adminCall('POST', '/api/admin/2fa/start', {}); },
    async twofaSet(p) { const j = await adminCall('POST', '/api/admin/2fa', p); setAdmin(j.token); },
    has2fa: true,
    adminGuestLink(r) { return r.firstTable ? `${r.guestPath}${r.firstTable.n}?k=${r.firstTable.key}` : ''; },
    signinUrl() { return location.origin; }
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
let route = null, actor = null, stop = null, online = true, fresh = new Set(), sess = null, navN = 0;
const ui = { ownerRange: 'today', ownerCat: null, orderFilter: 'all', gtab: 'menu', rfilter: 'all' };
function parseRoute() {
  const h = decodeURIComponent(location.hash.slice(1));
  let m = h.match(/^table-(\d+)-([a-z0-9]+)$/);
  if (m) return { view: 'guest', r: '', table: +m[1], key: m[2] };
  m = h.match(/^g\/([a-z0-9-]+)\/(\d+)\/([a-z0-9]+)$/);
  if (m) return { view: 'guest', r: m[1], table: +m[2], key: m[3] };
  m = location.pathname.match(/^(?:\/r\/([a-z0-9-]+))?\/t\/(\d+)$/);
  if (m) { const k = new URLSearchParams(location.search).get('k'); if (k) return { view: 'guest', r: m[1] || '', table: +m[2], key: k }; }
  m = h.match(/^(owner|reception|kitchen|waiter|admin)(?:-(\w+))?$/);
  if (m) return { view: m[1], tab: m[2] || '' };
  return { view: 'home' };
}
function theme(st) {
  document.documentElement.dataset.theme = st?.theme || 'ember';
  document.documentElement.dataset.mode = st?.mode || 'light';
}
async function go() {
  const prev = route, my = ++navN;
  route = parseRoute();
  const sameConn = prev && actor && ((route.view === 'guest' && actor.role === 'customer' && actor.table === route.table && actor.key === route.key && actor.r === route.r) || (route.view === actor.role));
  if (sameConn && S) { render(); window.scrollTo(0, 0); return; }
  if (stop) { stop(); stop = null; }
  if (loginOff) loginOff();
  // leaving a staff portal logs it out, so entering it again always asks for the PIN
  if (prev && ROLE[prev.view] && prev.view !== route.view) B.logout(prev.view);
  S = null; actor = null; AD = null; closeModal();
  document.body.classList.remove('has-cart');
  if (route.view === 'guest') { actor = { role: 'customer', r: route.r, table: route.table, key: route.key }; return connectNow(); }
  if (!(prev && prev.view === route.view)) $('#app').innerHTML = '<p class="empty" style="margin:60px auto;max-width:300px;border:0">Loading…</p>';
  sess = await B.session();
  if (my !== navN) return;
  if (route.view === 'admin') {
    if (sess?.kind !== 'admin') { location.replace('#'); return; }
    theme(null); return loadAdmin();
  }
  if (route.view === 'home') {
    if (sess?.kind === 'admin') { location.replace('#admin'); return; }
    let info = null; try { info = await B.publicInfo(sess?.kind === 'account' ? sess.tenant : ''); } catch { /* offline */ }
    if (my !== navN) return;
    if (sess?.kind === 'account') { theme(info?.settings); S = { settings: info?.settings || { name: sess.name, logo: sess.logo } }; return renderChooser(); }
    theme(null); return info?.setup ? renderSetup() : renderSignin();
  }
  // a staff portal: the restaurant signs in first, then each portal asks for its PIN
  if (sess?.kind !== 'account') { location.replace('#'); return; }
  if (!B.hasSession(route.view)) {
    try { const info = await B.publicInfo(sess.tenant); theme(info.settings); S = { settings: info.settings }; } catch { S = { settings: { name: sess.name, logo: sess.logo } }; }
    if (my !== navN) return;
    renderLogin(route.view); return;
  }
  actor = { role: route.view };
  connectNow();
}
function connectNow() {
  $('#app').innerHTML = '<p class="empty" style="margin:60px auto;max-width:300px;border:0">Connecting…</p>';
  const mine = actor;
  stop = B.connect(actor, (st) => { if (actor !== mine) return; const old = S; S = st; theme(S.settings); alerts(old, S); render(); },
    (ok) => { if (online !== ok) { online = ok; const l = $('.live'); if (l) { l.className = 'live' + (ok ? '' : ' off'); l.textContent = ok ? 'Live' : 'Reconnecting'; } } },
    () => { if (actor !== mine) return; actor = null; toast('Please log in again'); go(); });
}
window.addEventListener('hashchange', go);

/* ================= alerts ================= */
function alerts(a, b) {
  if (!a?.orders || !b?.orders || !route) return;
  const before = new Map(a.orders.map((o) => [o.id, o.status]));
  const changed = (st) => b.orders.filter((o) => o.status === st && before.get(o.id) !== st);
  const v = route.view;
  // changed and cancelled orders: someone else changed them (each screen only hears about the orders it shows)
  const prev = new Map(a.orders.map((o) => [o.id, o]));
  const edits = b.orders.filter((o) => { const p0 = prev.get(o.id); return p0 && (o.changes?.length || 0) > (p0.changes?.length || 0); }).map((o) => ({ o, by: o.changes[o.changes.length - 1].by }));
  const cancels = b.orders.filter((o) => o.cancelled && prev.get(o.id) && prev.get(o.id).status !== 'rejected').map((o) => ({ o, was: prev.get(o.id).status }));
  const mineNot = (by) => by !== (actor?.role || v);
  if (v === 'reception' || v === 'owner') {
    const n = changed('placed'); n.forEach((o) => fresh.add(o.id));
    if (n.length) { play('order'); toast(n.length > 1 ? `${n.length} new orders` : `New order from Table ${n[0].table}`); }
    for (const { o, by } of edits) if (mineNot(by)) { fresh.add(o.id); toast(`Order #${o.id} for Table ${o.table} was changed by ${byWho(by)}`); }
    for (const { o } of cancels) if (mineNot(o.cancelled)) toast(`Order #${o.id} for Table ${o.table} was cancelled by ${byWho(o.cancelled)}`, true);
  }
  if (v === 'kitchen') {
    const n = changed('cooking'); n.forEach((o) => fresh.add(o.id)); if (n.length) { play('ticket'); toast(`New ticket: Table ${n[0].table}`); }
    const ch = edits.filter(({ o }) => o.status === 'cooking'); ch.forEach(({ o }) => fresh.add(o.id));
    if (ch.length) { play('ticket'); toast(`Ticket #${ch[0].o.id} for Table ${ch[0].o.table} was changed`); }
    for (const { o, was } of cancels) if (was === 'cooking' || was === 'ready') { play('ticket'); toast(`Order #${o.id} for Table ${o.table} was cancelled. Stop making it.`, true); }
  }
  if (v === 'waiter') {
    const n = changed('ready'); n.forEach((o) => fresh.add(o.id)); if (n.length) { play('ready'); toast(`Food ready for Table ${n[0].table}`); }
    for (const { o } of edits) if (o.status === 'ready') { fresh.add(o.id); toast(`Order #${o.id} for Table ${o.table} was changed`); }
    for (const { o, was } of cancels) if (was === 'ready') toast(`Order #${o.id} for Table ${o.table} was cancelled. Do not serve it.`, true);
  }
  if (b.tables && (v === 'waiter' || v === 'reception')) {
    const old = new Set(a.tables.flatMap((t) => t.calls.map((c) => c.id)));
    for (const t of b.tables) for (const c of t.calls) if (!old.has(c.id)) {
      if (c.type === 'waiter' && v === 'waiter') toast(`Table ${t.n} needs a waiter`);
      if (c.type === 'bill') { toast(`Table ${t.n} asks for the bill`); play('bill'); }
    }
  }
  if (v === 'guest') {
    const msg = { cooking: 'Your order is confirmed and cooking', ready: 'Your food is ready and on its way', served: 'Enjoy your meal', rejected: 'Sorry, an order could not be accepted' };
    for (const o of b.orders) {
      const was = before.get(o.id); if (!was || was === o.status || !msg[o.status]) continue;
      if (o.cancelled === 'customer') continue; // the guest cancelled it here
      toast(o.cancelled ? `The restaurant cancelled order #${o.id}` : msg[o.status], o.status === 'rejected');
    }
    for (const { o, by } of edits) if (by !== 'customer') toast(`The restaurant changed order #${o.id}`);
    const acked = (st) => new Set(st.table.calls.filter((c) => c.ack).map((c) => c.id));
    const na = acked(b), oa = acked(a);
    for (const id of na) if (!oa.has(id)) toast('A waiter is on the way');
  }
  setTimeout(() => fresh.clear(), 4000);
}
const seen = new Set(LS.get('rt_seen_tickets', []));
const tkey = (o) => { const n = kchanges(o).length; return n ? `${o.id}:${n}` : o.id; };
const unseen = () => (S?.orders || []).filter((o) => o.status === 'cooking' && !seen.has(tkey(o)));
function markSeen() { const u = unseen(); if (!u.length) return; u.forEach((o) => { seen.add(o.id); seen.add(tkey(o)); }); LS.set('rt_seen_tickets', [...seen].slice(-300)); render(); }
document.addEventListener('pointerdown', () => { if (route?.view === 'kitchen' && S?.orders) setTimeout(markSeen, 0); });
function ringing() {
  if (!S?.orders || !route) return '';
  const v = route.view;
  if (v === 'waiter' && S.tables.some((t) => t.calls.some((c) => !c.ack))) return 'waiter';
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
  catch (e) { toast(e.message, true); if (e.auth && actor?.role !== 'customer') { B.logout(route.view); actor = null; go(); } return null; }
}

/* ================= rendering ================= */
function render() {
  if (!route) return;
  if (route.view === 'home') return;
  if (route.view === 'admin') return renderAdmin();
  if (!S) return;
  if (S.error) { $('#app').innerHTML = `<div class="login">${S.settings?.name ? `<div class="brand" style="justify-content:center;margin-bottom:18px">${mark(S.settings)}<b>${esc(S.settings.name)}</b></div>` : `<div class="pi">${I.qr}</div>`}<h1>Please scan again</h1><p class="mute">${esc(S.error)}</p></div>`; return; }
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

/* ---------- sign in, first-time setup, portal chooser ---------- */
const demoHint = () => (B.mode === 'local' ? `<div class="demo-cred"><b>Demo sign-ins</b><span>Super admin: <code>admin</code> / <code>admin123</code></span><span>Restaurant: <code>crunch</code> / <code>crunch123</code></span><span>Portal PINs: Admin 1111 · reception 2222 · kitchen 3333 · waiter 4444</span></div>` : '');
function renderSignin(err) {
  document.title = 'Sign in';
  $('#app').innerHTML = `<div class="auth"><div class="authcard"><div class="pi">${I.owner}</div><h1>Sign in</h1>
    <p class="mute" style="margin:6px 0 20px">Restaurants sign in with the username and password they were given. The super admin signs in here too.</p>
    <form data-f="signin" autocomplete="on"><label class="field"><span>Username</span><input class="in" id="si-user" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
    <label class="field"><span>Password</span><input class="in" id="si-pass" type="password" autocomplete="current-password" required></label>
    <div class="field" id="si-2fa" hidden><span>Code from your authenticator app</span><input class="in num" id="si-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></div>
    <label class="check"><input type="checkbox" id="si-keep"> Keep me signed in on this device</label>
    <p class="hint" style="margin:-4px 0 10px">Only on the restaurant's own phones, tablets and computers. Otherwise the sign-in ends when the browser is closed.</p>
    <p class="err" id="si-err" role="alert">${esc(err || '')}</p><button class="btn big wide">Sign in</button></form></div>
    ${demoHint()}<p class="hint" style="text-align:center;margin-top:18px">Guests: scan the QR code on your table to see the menu and order.</p></div>`;
  $('#si-user').focus();
}
function renderSetup() {
  document.title = 'First-time setup';
  $('#app').innerHTML = `<div class="auth"><div class="authcard"><div class="pi">${I.gear}</div><h1>First-time setup</h1>
    <p class="mute" style="margin:6px 0 20px">Create the super admin account. It registers restaurants and sees all of them. The setup code is printed in the server log (on Render: the Logs tab).</p>
    <form data-f="setup"><label class="field"><span>Setup code</span><input class="in" id="su-code" autocapitalize="characters" autocomplete="off" spellcheck="false" required></label>
    <label class="field"><span>Super admin username</span><input class="in" id="su-user" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="30"></label>
    <label class="field"><span>Password (at least 10 characters)</span><input class="in" id="su-pass" type="password" autocomplete="new-password" required minlength="10"></label>
    <label class="field"><span>Type the password again</span><input class="in" id="su-pass2" type="password" autocomplete="new-password" required></label>
    <p class="err" id="su-err" role="alert"></p><button class="btn big wide">Create super admin</button></form></div></div>`;
  $('#su-code').focus();
}
function renderChooser() {
  const st = S.settings;
  document.title = st.name;
  const card = (r, d) => `<a class="portal" href="#${r}"><div class="pi">${I[r]}</div><b>${ROLE[r]}</b><span>${d}</span></a>`;
  $('#app').innerHTML = `<div class="land"><div class="landtop"><div class="brand">${mark(st)}<b style="font-size:18px">${esc(st.name)}</b></div><button class="btn soft s" data-a="signout">${I.out} Sign out</button></div>
    <h1>Choose a portal</h1>
    <p class="lead">Each portal asks for its own PIN every time it is opened.</p>
    <div class="portals">${card('owner', 'Menu, tables and QR codes, theme, sales, reports and best sellers')}${card('reception', 'Confirm new orders, watch tables, take payment')}${card('kitchen', 'Cooking tickets with timers, mark food ready')}${card('waiter', 'Calls and bill requests from tables, food ready to serve')}</div>
    ${B.mode === 'local' ? `<div class="guests"><h2 style="font-size:20px">Try it as a guest</h2><p class="mute" style="margin:4px 0 0">Each button opens what a guest sees after scanning that table's QR code.</p><div class="row">${B.links().map((t) => `<a class="btn soft" href="${esc(B.guestLink(t))}">Table ${t.n}</a>`).join('')}</div>
      <p class="hint" style="margin-top:14px">Demo PINs: Admin 1111 · Reception 2222 · Kitchen 3333 · Waiter 4444</p></div>` : ''}</div>`;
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
    catch (e) { if (e.signin) { off(); toast(e.message, true); go(); return; } pin = ''; dots(); say(e.message); }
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
  return `<header class="bar"><div class="in2"><div class="brand">${mark(st)}<div><b>${esc(st.name)}</b><small>${ROLE[r]} portal</small></div></div>
    <nav class="nav">${nav.map(([h, label, icon, n]) => `<a href="#${h}" class="${('#' + h) === (location.hash || '#' + r) ? 'on' : ''}">${I[icon]}${SHORT[label] ? `<span class="tl long">${label}</span><span class="tl short">${SHORT[label]}</span>` : label}${n ? `<span class="n">${n}</span>` : ''}</a>`).join('')}</nav>
    <div class="tools"><span class="live${online ? '' : ' off'}">${online ? 'Live' : 'Reconnecting'}</span>
    <button class="ib" data-a="sound" title="${soundOn(r) ? 'Mute alerts' : 'Turn alerts on'}" aria-label="${soundOn(r) ? 'Mute alerts' : 'Turn alerts on'}">${soundOn(r) ? I.sndOn : I.sndOff}</button>
    <button class="ib" data-a="logout" title="Log out" aria-label="Log out">${I.out}</button></div></div></header>
    <main class="main" id="main">${lockBar}${body}</main>`;
}
const tstat = (n) => E.tableStatus(S, n);
function tableGrid() {
  return `<div class="tables">${S.tables.map((t) => {
    const s = tstat(t.n), call = s.calls.find((c) => c.type === 'waiter' && !c.ack), bill = s.calls.find((c) => c.type === 'bill' && !c.ack);
    return `<button class="tbl ${s.code}" data-a="table" data-n="${t.n}">${call ? `<span class="callb">${I.bell}Call</span>` : bill ? `<span class="callb">${I.bill}Bill</span>` : ''}<b>Table ${t.n}</b><span class="chip ${s.code}">${E.LABEL[s.code]}</span>
      <span class="meta">${s.since ? `${since(s.since)} · ${money(s.total)}` : 'Ready for guests'}</span></button>`;
  }).join('')}</div>`;
}
// order changes: who made them, whether an order can still be changed, and the notes every screen shows
const byWho = (by) => (by === 'customer' ? 'the guest' : ROLE[by] || by);
const liveOrder = (o) => o.status !== 'rejected' && o.session === S.tables?.find((t) => t.n === o.table)?.session;
const canChange = (o, role) => ['reception', 'owner'].includes(role) && liveOrder(o);
const kchanges = (o) => { const t0 = when(o, 'cooking'); return t0 ? (o.changes || []).filter((x) => x.at >= t0) : []; }; // what the kitchen needs to know
const changeNotes = (o) => (o.changes?.length ? `<div class="chg">${o.changes.map((x) => `<div><b>Changed ${clock(x.at)} by ${esc(byWho(x.by))}:</b> ${esc(x.text)}${x.reason ? ` <span class="mute">(${esc(x.reason)})</span>` : ''}</div>`).join('')}</div>` : '');
const statusName = (o) => (o.cancelled ? 'Cancelled' : { placed: 'Waiting for confirmation', cooking: 'Cooking', ready: 'Ready to serve', served: 'Served', rejected: 'Rejected' }[o.status]);
function orderCard(o, role) {
  const acts = [];
  if (o.status === 'placed' && ['reception', 'owner'].includes(role)) acts.push(`<button class="btn ok" data-a="confirm" data-id="${o.id}">${I.check} Confirm, send to kitchen</button>`, `<button class="btn danger" data-a="reject" data-id="${o.id}">Reject</button>`);
  if (o.status === 'cooking' && ['kitchen', 'owner'].includes(role)) acts.push(`<button class="btn ok" data-a="ready" data-id="${o.id}">${I.check} Food is ready</button>`);
  if (o.status === 'ready' && ['waiter', 'owner'].includes(role)) acts.push(`<button class="btn ok" data-a="served" data-id="${o.id}">${I.check} Served to table</button>`);
  if (canChange(o, role)) acts.push(`<button class="btn soft" data-a="ochange" data-id="${o.id}">${I.edit} Change</button>`);
  const label = statusName(o);
  return `<article class="ord${fresh.has(o.id) ? ' fresh' : ''}"><div class="top"><span class="t">T${o.table}</span><b>#${o.id}</b><span class="chip ${o.status}">${label}</span><span class="mute sm" style="margin-left:auto">${since(o.at)}</span></div>
    <ul>${o.items.map((i) => `<li><span class="q">${i.qty}×</span><span class="nm">${esc(i.name)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span><span class="num mute">${money(i.price * i.qty)}</span></li>`).join('')}</ul>
    ${changeNotes(o)}${o.note ? `<div class="note">Note: ${esc(o.note)}</div>` : ''}${o.reason ? `<div class="hint">Reason: ${esc(o.reason)}</div>` : ''}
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
      <section class="panel"><h2 class="sect">In progress <span class="c">${cooking.length + ready.length}</span></h2>${listOr([...cooking, ...ready], (o) => `<div class="itemrow"><span class="ord" style="padding:0;border:0;box-shadow:none;background:none"><span class="t">T${o.table}</span></span><div class="tx"><b>#${o.id} · ${o.items.reduce((a, i) => a + i.qty, 0)} items</b><span>${esc(o.items.map((i) => i.name).join(', '))}</span></div><span class="chip ${o.status}">${o.status === 'cooking' ? 'Cooking' : 'Ready'}</span><button class="btn soft s" data-a="ochange" data-id="${o.id}">Change</button></div>`, 'Nothing cooking right now.')}</section>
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
  const un = unseen(), nu = un.length, nch = un.filter((o) => seen.has(o.id)).length;
  return shell(nav, `${nu ? `<div class="ringbar">${I.bell}<b>${nu > 1 ? (nch ? `${nu} new or changed tickets` : `${nu} new tickets`) : nch ? 'A ticket was changed' : 'New ticket'}! Tap anywhere to stop the ring.</b></div>` : ''}<div class="head"><h1>Kitchen</h1><span class="chip cooking">${cooking.length} cooking</span><span class="chip ready">${ready.length} waiting for a waiter</span></div>
    ${cooking.length ? `<div class="tickets">${cooking.map((o) => { const t0 = when(o, 'cooking') || o.at; return `<article class="tk${fresh.has(o.id) ? ' fresh' : ''}${Date.now() - t0 > 20 * 60000 ? ' late' : ''}" data-late="${t0}"><div class="th"><b>Table ${o.table}</b><span class="mute sm" style="color:inherit">#${o.id}</span><span class="tm num">${since(t0, 'clock')}</span></div>
      <ul>${o.items.map((i) => `<li><span class="q">${i.qty}×</span><span>${esc(i.name)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span></li>`).join('')}</ul>${kchanges(o).length ? `<div class="tf"><div class="tchg">${kchanges(o).map((x) => `<div>Changed ${clock(x.at)}: ${esc(x.text)}</div>`).join('')}</div></div>` : ''}${o.note ? `<div class="tf"><div class="note">${esc(o.note)}</div></div>` : ''}
      <div class="tf"><button class="btn ok big wide" data-a="ready" data-id="${o.id}">${I.check} Food is ready</button></div></article>`; }).join('')}</div>` : '<p class="empty" style="padding:60px 12px">No tickets. Confirmed orders appear here with a timer.</p>'}
    ${ready.length ? `<h2 class="sect" style="margin-top:26px">Waiting for a waiter <span class="c">${ready.length}</span></h2><div class="tables">${ready.map((o) => `<div class="tbl ready"><b>Table ${o.table}</b><span class="chip ready">Ready ${since(when(o, 'ready') || o.at)}</span><span class="meta">#${o.id} · ${o.items.reduce((a, i) => a + i.qty, 0)} items</span></div>`).join('')}</div>` : ''}`);
}

/* ---------- waiter ---------- */
function waiterView() {
  const ready = openOrders('ready');
  const calls = S.tables.flatMap((t) => t.calls.map((c) => ({ t, c }))).sort((a, b) => (!!a.c.ack - !!b.c.ack) || a.c.at - b.c.at);
  const open = calls.filter((x) => !x.c.ack).length, bills = calls.filter((x) => !x.c.ack && x.c.type === 'bill').length;
  const ringMsg = !open ? '' : bills === open ? (bills > 1 ? `${bills} tables ask for the bill.` : 'A table asks for the bill.') : bills ? `${open} calls from tables, ${bills} asking for the bill.` : open > 1 ? `${open} tables need a waiter.` : 'A table needs a waiter.';
  return shell([['waiter', 'Floor', 'waiter', open + ready.length]], `${open ? `<div class="ringbar">${I.bell}<b>${ringMsg} The bell rings until someone answers.</b></div>` : ''}<div class="head"><h1>Floor</h1></div>
    <div class="grid2"><div class="stack">
      <section class="panel"><h2 class="sect">Calls from tables <span class="c">${open}</span></h2>${calls.length ? `<div class="stack">${calls.map(({ t, c }) => `<div class="callrow${c.ack ? ' acked' : c.type === 'bill' ? ' bill' : ''}"><div class="bell">${c.ack ? I.check : c.type === 'bill' ? I.bill : I.bell}</div><div class="tx"><b>${c.type === 'bill' ? `Table ${t.n} asks for the bill` : `Waiter needed at Table ${t.n}`}</b><span class="mute">${c.ack ? `Answered ${since(c.ack, 'agos')}` : `Waiting ${since(c.at, 'clock')}`}</span></div>${c.ack ? '' : `<button class="btn${c.type === 'bill' ? '' : ' ok'}" data-a="ack" data-n="${t.n}" data-id="${c.id}">${c.type === 'bill' ? 'Bringing the bill' : 'On my way'}</button>`}</div>`).join('')}</div>` : '<p class="empty">No calls. When a guest taps Call waiter or asks for the bill, it rings here.</p>'}</section>
      <section class="panel"><h2 class="sect">Ready to serve <span class="c">${ready.length}</span></h2>${listOr(ready, (o) => orderCard(o, 'waiter'), 'Nothing to carry right now.')}</section>
    </div><section class="panel"><h2 class="sect">Tables</h2>${tableGrid()}</section></div>`);
}

/* ---------- owner ---------- */
// shorter names for the phone tab bar, where seven tabs share a narrow screen
const SHORT = { Dashboard: 'Home', 'Tables & QR': 'Tables' };
function ownerView() {
  const placed = openOrders('placed').length;
  const nav = [['owner', 'Dashboard', 'chart'], ['owner-tables', 'Tables & QR', 'qr'], ['owner-menu', 'Menu', 'menu'], ['owner-orders', 'Orders', 'list', placed], ['owner-reports', 'Reports', 'report'], ['owner-activity', 'Activity', 'refresh'], ['owner-settings', 'Settings', 'gear']];
  const t = route.tab;
  if (t !== 'settings') ui.storage = undefined;
  return shell(nav, t === 'tables' ? ownerTables() : t === 'menu' ? ownerMenu() : t === 'orders' ? ownerOrders() : t === 'reports' ? ownerReports() : t === 'activity' ? `<div class="head"><h1>Activity</h1></div><p class="mute" style="margin-top:-8px">Sign-ins, wrong PINs and passwords, and every change made in the portals, newest first.</p>${logList(S.log)}` : t === 'settings' ? ownerSettings() : ownerDash());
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
      <div class="kpi"><small>Orders ${label}</small><b class="num">${orders.length}</b><em>${S.orders.filter((o) => o.at >= from && o.status === 'rejected').length} rejected or cancelled</em></div>
      <div class="kpi"><small>Average bill</small><b class="num">${money(sales.length ? revenue / sales.length : 0)}</b></div>
      <div class="kpi"><small>Tables in use now</small><b>${busy}<em> / ${S.tables.length}</em></b><em>${money(open)} on open tables</em></div>
      <div class="kpi"><small>Average cooking time</small><b>${avgCook ? avgCook.toFixed(0) + ' min' : 'No data'}</b></div></div>
    <div class="grid2" style="margin-bottom:18px"><section class="panel"><h2>Top selling products <span class="mute sm" style="font-weight:600">${label}</span></h2>
      ${tops.length ? `<div class="bars">${tops.map((x, i) => `<div class="row"><span><b>${i + 1}.</b> ${esc(x.name)}</span><span class="track"><i style="width:${(x.qty / tmx * 100).toFixed(1)}%"></i></span><span class="num nowrap"><b>${x.qty}</b> sold · ${money(x.rev)}</span></div>`).join('')}</div>` : '<p class="empty">No orders in this period yet.</p>'}</section>
      <section class="panel"><h2>Sales, last 7 days</h2><div class="cols">${days.map((d, i) => `<div><span class="v num">${d.v ? (d.v >= 1000 ? (d.v / 1000).toFixed(1) + 'k' : d.v) : ''}</span><i class="${i === 6 ? 'today' : ''}" style="height:${(d.v / mx * 100).toFixed(1)}%"></i>${new Date(d.a).toLocaleDateString([], { weekday: 'short' })}</div>`).join('')}</div>
      <div class="bars" style="margin-top:14px">${methods.map(([m, v]) => `<div class="row"><span>${m[0].toUpperCase() + m.slice(1)}</span><span class="track"><i style="width:${revenue ? (v / revenue * 100).toFixed(1) : 0}%"></i></span><span class="num nowrap">${money(v)}</span></div>`).join('')}</div></section></div>
    <section class="panel"><h2>Tables right now</h2>${tableGrid()}</section>`;
}
/* ---------- reports: any period over the whole history (restaurant Admin portal and super admin) ---------- */
const PERIODS = [['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year'], ['lastyear', 'Last year'], ['all', 'All time'], ['custom', 'Choose dates']];
const rep = { owner: { k: 'month', a: '', b: '' }, admin: { k: 'month', a: '', b: '' } }; // the chosen period and the loaded report of each
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function periodRange(p) { // local midnights; the end is not included
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), D = (a, b = 0, c = 1) => new Date(a, b, c);
  let a = D(y, m), b = D(y, m + 1);
  if (p.k === 'lastmonth') { a = D(y, m - 1); b = D(y, m); }
  else if (p.k === 'year') { a = D(y); b = D(y + 1); }
  else if (p.k === 'lastyear') { a = D(y - 1); b = D(y); }
  else if (p.k === 'all') { a = D(2000); b = D(y + 1); }
  else if (p.k === 'custom' && p.a && p.b && p.b >= p.a) { a = new Date(p.a + 'T00:00'); const t = new Date(p.b + 'T00:00'); b = D(t.getFullYear(), t.getMonth(), t.getDate() + 1); }
  return { from: a.getTime(), to: b.getTime() };
}
function periodName(p, r) {
  const f = new Date(r.from), t = new Date(r.to - 1), dm = { day: 'numeric', month: 'short', year: 'numeric' };
  if (p.k === 'all') return 'all time';
  if (p.k === 'year' || p.k === 'lastyear') return String(f.getFullYear());
  if (p.k === 'month' || p.k === 'lastmonth') return f.toLocaleDateString([], { month: 'long', year: 'numeric' });
  return `${f.toLocaleDateString([], dm)} to ${t.toLocaleDateString([], dm)}`;
}
// the report for the chosen period; loads it when the period changed or it is more than 2 minutes old
function reportFor(who) {
  const p = rep[who], r = periodRange(p), key = `${r.from}-${r.to}`;
  if (!p.loading && (p.dataKey !== key || Date.now() - p.at > 120000)) loadReport(who, key, r);
  return p.dataKey === key ? p.data : null;
}
async function loadReport(who, key, r) {
  const p = rep[who];
  p.loading = true; p.err = '';
  try { const d = await (who === 'owner' ? B.report(r_(r)) : B.adminReport(r_(r))); p.data = d; p.dataKey = key; p.at = Date.now(); }
  catch (e) { p.err = e.message; p.at = Date.now(); p.dataKey = p.dataKey === key ? key : null; if (e.signin) { toast('Please sign in again', true); location.replace('#'); } }
  p.loading = false;
  if (who === 'owner' && route?.view === 'owner' && route.tab === 'reports' && S && !S.error) render();
  if (who === 'admin' && route?.view === 'admin' && route.tab === 'reports') renderAdmin();
}
const r_ = (r) => ({ from: r.from, to: r.to, tz: new Date().getTimezoneOffset() });
function periodPicker(who) {
  const p = rep[who];
  return `<div class="rpick"><div class="nav">${PERIODS.map(([k, l]) => `<a href="#" data-a="rper" data-w="${who}" data-k="${k}" class="${p.k === k ? 'on' : ''}">${l}</a>`).join('')}</div>
    ${p.k === 'custom' ? `<form class="rdates" data-f="rdates" data-w="${who}"><label><span class="mute sm">From</span><input class="in" type="date" id="rp-a" value="${esc(p.da ?? p.a)}" required></label><label><span class="mute sm">To</span><input class="in" type="date" id="rp-b" value="${esc(p.db ?? p.b)}" required></label><button class="btn s">Show</button></form>` : ''}</div>`;
}
const nf = (n) => Math.round(n || 0).toLocaleString('en-US');
const short = (v) => (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : String(Math.round(v)));
function colChart(points) { // points: [{ label, v, title, hi }]
  const mx = Math.max(1, ...points.map((x) => x.v)), many = points.length > 14, step = Math.ceil(points.length / 12);
  return `<div class="cols${many ? ' many' : ''}">${points.map((x, i) => `<div title="${esc(x.title)}">${many ? '' : `<span class="v num">${x.v ? short(x.v) : ''}</span>`}<i class="${x.hi ? 'today' : ''}" style="height:${(x.v / mx * 100).toFixed(1)}%"></i><span class="lb">${!many || i % step === 0 ? esc(x.label) : ''}</span></div>`).join('')}</div>`;
}
// sales over the period as bars: by day (up to 62 days), by month (up to 3 years) or by year
function salesSeries(periods, r, fmt, monthsOnly) {
  const first = periods[0]?.k, now = new Date();
  let a = new Date(r.from), b = new Date(Math.min(r.to, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()));
  if (first && a.getFullYear() <= 2000) a = new Date(+first.slice(0, 4), (+first.slice(5, 7) || 1) - 1, +first.slice(8, 10) || 1); // all time: from the first order
  if (b <= a) b = new Date(r.to);
  const days = (b - a) / 864e5, months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1;
  const unit = days <= 62 && !monthsOnly ? 'day' : months <= 36 ? 'month' : 'year', len = { day: 10, month: 7, year: 4 }[unit];
  const sum = new Map();
  for (const x of periods) { const k = x.k.slice(0, len), v = sum.get(k) || { total: 0, bills: 0, orders: 0 }; v.total += x.total; v.bills += x.bills; v.orders += x.orders; sum.set(k, v); }
  const out = [], today = ymd(now);
  for (let d = new Date(a.getFullYear(), unit === 'year' ? 0 : a.getMonth(), unit === 'day' ? a.getDate() : 1); d < b; unit === 'day' ? d.setDate(d.getDate() + 1) : unit === 'month' ? d.setMonth(d.getMonth() + 1) : d.setFullYear(d.getFullYear() + 1)) {
    const k = ymd(d).slice(0, len), v = sum.get(k) || { total: 0, bills: 0, orders: 0 };
    const label = unit === 'day' ? String(d.getDate()) : unit === 'month' ? d.toLocaleDateString([], months > 12 ? { month: 'short', year: '2-digit' } : { month: 'short' }) : String(d.getFullYear());
    const name = unit === 'day' ? d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : unit === 'month' ? d.toLocaleDateString([], { month: 'long', year: 'numeric' }) : String(d.getFullYear());
    out.push({ k, label, name, v: v.total, bills: v.bills, orders: v.orders, title: `${name}: ${fmt(v.total)} · ${nf(v.bills)} bills · ${nf(v.orders)} orders`, hi: today.startsWith(k) });
  }
  return { unit, points: out };
}
function saveBlob(name, blob) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function downloadCsv(name, rows) {
  const cell = (v) => { if (typeof v === 'number') return String(Math.round(v * 100) / 100); let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  saveBlob(name, new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
}
const csvName = (what, r, p, ext = 'csv') => (p.k === 'all' ? `${what}-all-time.${ext}` : `${what}-${ymd(new Date(r.from))}-to-${ymd(new Date(r.to - 1))}.${ext}`);

/* PDF of the report on screen. The PDF maker is a separate file, loaded the first time it is needed. */
let pdfLib = null;
const loadPdf = () => pdfLib || (pdfLib = new Promise((ok, no) => {
  if (window.ReportPDF) return ok(window.ReportPDF);
  const sc = document.createElement('script'); sc.src = (B.mode === 'local' ? '' : '/') + 'report-pdf.js';
  sc.onload = () => (window.ReportPDF ? ok(window.ReportPDF) : no(new Error('Could not load the PDF maker')));
  sc.onerror = () => { pdfLib = null; sc.remove(); no(new Error('Could not load the PDF maker. Check the connection and try again.')); };
  document.head.append(sc);
}));
const pdfBtn = (who, cls = 'btn') => `<button class="${cls}" data-a="rpdf" data-w="${who}">${I.down2} Download PDF</button>`;
async function reportPdf(who) {
  const p = rep[who], d = p.data, r = periodRange(p); if (!d) return;
  const lib = await loadPdf(), name = periodName(p, r), period = name[0].toUpperCase() + name.slice(1);
  const made = 'Made ' + new Date().toLocaleString([], { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#E4572E';
  const bars = (pts, fmt) => pts.map((x) => ({ label: x.label, v: x.v, value: fmt(x.v), hi: x.hi }));
  let doc;
  if (who === 'owner') {
    const ser = salesSeries(d.periods, r, money), top = d.items.slice(0, 30), unit = ser.unit;
    const wk = [1, 2, 3, 4, 5, 6, 0].map((i) => ({ label: new Date(2024, 0, 7 + i).toLocaleDateString([], { weekday: 'short' }), v: d.weekdays[i].total }));
    doc = { org: S.settings.name, logo: S.settings.logo, title: 'Sales report', period, made, accent, note: `Every order and bill, archived ones included. Amounts in ${cur()}.`, blocks: [
      { kpis: [{ label: 'Sales', value: money(d.total), sub: `${nf(d.bills)} bills paid` }, { label: 'Average bill', value: money(d.avg), sub: `Tax ${money(d.tax)}` },
        { label: 'Orders', value: nf(d.orders), sub: `${nf(d.rejected)} rejected or cancelled` }, { label: 'Items sold', value: nf(d.qty), sub: `${d.items.length} different` }] },
      { chart: { title: `Sales by ${unit}`, points: bars(ser.points, short) } },
      { table: { title: `Sales by ${unit}`, cols: [{ h: unit === 'day' ? 'Day' : unit === 'month' ? 'Month' : 'Year', w: 3 }, { h: 'Orders', right: true }, { h: 'Bills paid', right: true }, { h: 'Sales', w: 1.6, right: true }],
        rows: ser.points.map((x) => [x.name, nf(x.orders), nf(x.bills), money(x.v)]), foot: ['Total', nf(d.orders), nf(d.bills), money(d.total)] } },
      { table: { title: 'Top selling items', cols: [{ h: '#', w: 0.45 }, { h: 'Item', w: 4 }, { h: 'Sold', right: true }, { h: 'Value', w: 1.6, right: true }],
        rows: top.map((x, i) => [String(i + 1), x.name, nf(x.qty), money(x.value)]), more: d.items.length > top.length ? `${d.items.length - top.length} more items are in the items CSV.` : '' } },
      { table: { title: 'How guests paid', cols: [{ h: 'Method', w: 2 }, { h: 'Bills', right: true }, { h: 'Sales', w: 1.6, right: true }, { h: 'Share', right: true }],
        rows: ['cash', 'card', 'online'].map((m) => { const v = d.methods[m]; return [m[0].toUpperCase() + m.slice(1), nf(v.n), money(v.total), d.total ? Math.round(v.total / d.total * 100) + '%' : '0%']; }) } },
      { chart: { title: 'Sales by day of the week', points: bars(wk, short) } },
      { chart: { title: 'Busiest hours', sub: 'orders placed, by hour of the day', points: d.hours.map((v, h) => ({ label: String(h), v, value: nf(v) })) } }] };
  } else {
    const list = [...d.restaurants].sort((a, b) => b.total - a.total || b.orders - a.orders), curs = [...new Set(list.map((x) => x.currency))], one = curs.length <= 1;
    const fm = (v, c) => fmtMoney(v, c || curs[0]), sum = (k) => list.reduce((a, x) => a + x[k], 0), total = sum('total'), bills = sum('bills');
    const periods = []; for (const x of list) periods.push(...x.periods);
    const ser = salesSeries(periods, r, (v) => fm(v), true), label = { active: 'Active', suspended: 'Paused', deleted: 'Removed' };
    doc = { org: 'Restaurant platform', logo: null, title: 'All restaurants', period, made, accent, note: 'Every order and bill of every restaurant, archived ones included.', blocks: [
      { kpis: [{ label: 'Sales', value: one ? fm(total) : 'Mixed currencies', sub: `${nf(bills)} bills paid` }, { label: 'Average bill', value: one ? fm(bills ? total / bills : 0) : '–' },
        { label: 'Orders', value: nf(sum('orders')), sub: `${nf(sum('rejected'))} rejected or cancelled` }, { label: 'Restaurants with sales', value: `${list.filter((x) => x.bills).length} / ${list.length}` }] },
      ...(one && total ? [{ chart: { title: `Sales of all restaurants by ${ser.unit}`, points: bars(ser.points, short) } }] : []),
      { table: { title: 'Restaurants side by side', cols: [{ h: 'Restaurant', w: 2.4 }, { h: 'Status', w: 1 }, { h: 'Sales', w: 1.7, right: true }, { h: 'Bills', w: 0.9, right: true }, { h: 'Average bill', w: 1.5, right: true }, { h: 'Orders', right: true }, { h: 'Rejected or cancelled', w: 2.3, right: true }],
        rows: list.map((x) => [x.name, label[x.status] || x.status, fm(x.total, x.currency), nf(x.bills), fm(x.avg, x.currency), nf(x.orders), nf(x.rejected)]),
        foot: list.length > 1 && one ? ['All restaurants', '', fm(total), nf(bills), fm(bills ? total / bills : 0), nf(sum('orders')), nf(sum('rejected'))] : null } }] };
  }
  saveBlob(csvName(who === 'owner' ? 'sales-report' : 'all-restaurants-report', r, p, 'pdf'), await lib.make(doc));
}
function reportWait(who) {
  const p = rep[who];
  return p.err ? `<p class="empty">${esc(p.err)} <button class="btn s" data-a="rreload" data-w="${who}" style="margin-left:6px">Try again</button></p>` : '<p class="empty">Loading the report…</p>';
}
function ownerReports() {
  const p = rep.owner, d = reportFor('owner'), r = periodRange(p), name = periodName(p, r);
  const head = `<div class="head"><h1>Reports</h1>${d && (d.bills || d.orders || d.rejected) ? pdfBtn('owner', 'btn soft') : ''}</div>${periodPicker('owner')}`;
  if (!d) return head + reportWait('owner');
  if (!d.bills && !d.orders && !d.rejected) return head + `<p class="empty">No orders or bills ${p.k === 'all' ? 'yet' : 'in ' + esc(name)}.</p>`;
  const ser = salesSeries(d.periods, r, money), unitName = { day: 'day', month: 'month', year: 'year' }[ser.unit];
  const top = d.items.slice(0, 10), tmx = Math.max(1, ...top.map((x) => x.qty));
  const hours = d.hours.map((v, h) => ({ label: String(h), v, title: `${String(h).padStart(2, '0')}:00 to ${String((h + 1) % 24).padStart(2, '0')}:00: ${nf(v)} orders` }));
  const wk = [1, 2, 3, 4, 5, 6, 0].map((i) => { const w = d.weekdays[i], nm = new Date(2024, 0, 7 + i).toLocaleDateString([], { weekday: 'long' }); return { label: nm.slice(0, 3), v: w.total, title: `${nm}s: ${money(w.total)} · ${nf(w.orders)} orders` }; });
  return `${head}<p class="mute rnote">${esc(name[0].toUpperCase() + name.slice(1))} · every order and bill, archived ones included${p.loading ? ' · updating…' : ''}</p>
    <div class="kpis"><div class="kpi"><small>Sales</small><b class="num">${money(d.total)}</b><em>${nf(d.bills)} bills paid</em></div>
      <div class="kpi"><small>Average bill</small><b class="num">${money(d.avg)}</b><em>Tax ${money(d.tax)}</em></div>
      <div class="kpi"><small>Orders</small><b class="num">${nf(d.orders)}</b><em>${nf(d.rejected)} rejected or cancelled</em></div>
      <div class="kpi"><small>Items sold</small><b class="num">${nf(d.qty)}</b><em>${d.items.length} different</em></div></div>
    <section class="panel" style="margin-bottom:18px"><h2>Sales by ${unitName}</h2>${colChart(ser.points)}</section>
    <div class="grid2" style="margin-bottom:18px"><section class="panel"><h2>Top selling items</h2>
      ${top.length ? `<div class="bars rbars">${top.map((x, i) => `<div class="row"><span><b>${i + 1}.</b> ${esc(x.name)}</span><span class="track"><i style="width:${(x.qty / tmx * 100).toFixed(1)}%"></i></span><span class="num nowrap"><b>${nf(x.qty)}</b> sold · ${money(x.value)}</span></div>`).join('')}</div>` : '<p class="empty">No items sold.</p>'}</section>
      <section class="panel"><h2>How guests paid</h2><div class="bars rbars">${['cash', 'card', 'online'].map((m) => { const v = d.methods[m]; return `<div class="row"><span>${m[0].toUpperCase() + m.slice(1)} <span class="mute sm">${nf(v.n)} bills</span></span><span class="track"><i style="width:${d.total ? (v.total / d.total * 100).toFixed(1) : 0}%"></i></span><span class="num nowrap">${money(v.total)}</span></div>`; }).join('')}</div>
      <h2 style="margin-top:22px">Sales by day of the week</h2>${colChart(wk)}</section></div>
    <section class="panel" style="margin-bottom:18px"><h2>Busiest hours <span class="mute sm" style="font-weight:600">orders placed, by hour of the day</span></h2>${colChart(hours)}</section>
    <div class="rdl-btns">${pdfBtn('owner')}<button class="btn soft" data-a="rcsv" data-k="days">${I.list} Download sales by day (CSV)</button><button class="btn soft" data-a="rcsv" data-k="items">${I.list} Download all items (CSV)</button></div>`;
}
function ownerCsv(k) {
  const d = rep.owner.data, r = periodRange(rep.owner); if (!d) return;
  if (k === 'items') return downloadCsv(csvName('items', r, rep.owner), [['Item', 'Quantity sold', `Value (${cur()})`], ...d.items.map((x) => [x.name, x.qty, x.value])]);
  downloadCsv(csvName('sales-by-day', r, rep.owner), [['Date', 'Orders', 'Bills paid', `Sales (${cur()})`], ...d.periods.map((x) => [x.k, x.orders, x.bills, x.total]), [], ['Total', d.orders, d.bills, d.total]]);
}
function adminReports() {
  const p = rep.admin, d = reportFor('admin'), r = periodRange(p), name = periodName(p, r);
  const head = `<div class="head"><h1>Reports</h1>${d?.restaurants?.length ? pdfBtn('admin', 'btn soft') : ''}</div>${periodPicker('admin')}`;
  if (!d) return head + reportWait('admin');
  const list = [...d.restaurants].sort((a, b) => b.total - a.total || b.orders - a.orders), curs = [...new Set(list.map((x) => x.currency))], one = curs.length <= 1;
  const fm = (v, c) => fmtMoney(v, c || curs[0]), sum = (k) => list.reduce((a, x) => a + x[k], 0), total = sum('total'), bills = sum('bills');
  const periods = []; for (const x of list) periods.push(...x.periods);
  const ser = salesSeries(periods, r, (v) => fm(v), true), smx = Math.max(1, ...list.map((x) => x.total));
  const status = (x) => (x.status === 'active' ? '' : ` <span class="chip ${x.status === 'suspended' ? 'cooking' : 'rejected'}">${x.status === 'suspended' ? 'Paused' : 'Removed'}</span>`);
  return `${head}<p class="mute rnote">${esc(name[0].toUpperCase() + name.slice(1))} · all restaurants, every order and bill, archived ones included${p.loading ? ' · updating…' : ''}</p>
    <div class="kpis"><div class="kpi"><small>Sales</small><b class="num">${one ? fm(total) : 'Mixed currencies'}</b><em>${nf(bills)} bills paid</em></div>
      <div class="kpi"><small>Average bill</small><b class="num">${one ? fm(bills ? total / bills : 0) : '–'}</b></div>
      <div class="kpi"><small>Orders</small><b class="num">${nf(sum('orders'))}</b><em>${nf(sum('rejected'))} rejected or cancelled</em></div>
      <div class="kpi"><small>Restaurants with sales</small><b>${list.filter((x) => x.bills).length}<em> / ${list.length}</em></b></div></div>
    ${one && total ? `<section class="panel" style="margin-bottom:18px"><h2>Sales of all restaurants by ${ser.unit}</h2>${colChart(ser.points)}</section>` : ''}
    <section class="panel" style="margin-bottom:18px"><h2>Restaurants side by side</h2>${list.length ? `<div class="tscroll"><table class="rtable"><thead><tr><th>Restaurant</th><th class="n">Sales</th><th class="share"></th><th class="n">Bills</th><th class="n">Average bill</th><th class="n">Orders</th><th class="n">Rejected</th></tr></thead><tbody>
      ${list.map((x) => `<tr><td><b>${esc(x.name)}</b>${status(x)}</td><td class="n num nowrap">${fm(x.total, x.currency)}</td><td class="share"><span class="track"><i style="width:${(x.total / smx * 100).toFixed(1)}%"></i></span></td><td class="n num">${x.bills.toLocaleString('en-US')}</td><td class="n num nowrap">${fm(x.avg, x.currency)}</td><td class="n num">${x.orders.toLocaleString('en-US')}</td><td class="n num">${nf(x.rejected)}</td></tr>`).join('')}
      </tbody>${list.length > 1 && one ? `<tfoot><tr><td>All restaurants</td><td class="n num nowrap">${fm(total)}</td><td class="share"></td><td class="n num">${bills.toLocaleString('en-US')}</td><td class="n num nowrap">${fm(bills ? total / bills : 0)}</td><td class="n num">${sum('orders').toLocaleString('en-US')}</td><td class="n num">${nf(sum('rejected'))}</td></tr></tfoot>` : ''}</table></div>` : '<p class="empty">No restaurants yet.</p>'}</section>
    <div class="rdl-btns">${pdfBtn('admin')}<button class="btn soft" data-a="rcsv" data-k="restaurants">${I.list} Download this table (CSV)</button><button class="btn soft" data-a="rcsv" data-k="months">${I.list} Download each restaurant by month (CSV)</button></div>`;
}
function adminCsv(k) {
  const d = rep.admin.data, r = periodRange(rep.admin); if (!d) return;
  const label = { active: 'Active', suspended: 'Paused', deleted: 'Removed' };
  if (k === 'months') return downloadCsv(csvName('restaurants-by-month', r, rep.admin), [['Restaurant', 'Month', 'Orders', 'Bills paid', 'Sales', 'Currency'], ...d.restaurants.flatMap((x) => x.periods.map((m) => [x.name, m.k, m.orders, m.bills, m.total, x.currency]))]);
  downloadCsv(csvName('restaurants', r, rep.admin), [['Restaurant', 'Status', 'Sales', 'Bills paid', 'Average bill', 'Orders', 'Rejected or cancelled orders', 'Currency'], ...[...d.restaurants].sort((a, b) => b.total - a.total).map((x) => [x.name, label[x.status] || x.status, x.total, x.bills, x.avg, x.orders, x.rejected, x.currency])]);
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
    <div class="grid2 menu-grid"><section class="panel"><h2>Categories</h2>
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
  const lbl = { all: 'All', placed: 'New', cooking: 'Cooking', ready: 'Ready', served: 'Served', rejected: 'Rejected or cancelled' };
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
    <h3 style="margin:14px 0 6px;font-size:16px">Restore points</h3><p class="mute" style="margin:0 0 8px">One is made every day. The last 7 days are all kept, then one per week up to 30 days. One is also made just before any restore, so a restore can be undone.</p>
    ${pts.length ? `<div class="stack" style="gap:6px">${pts.slice(0, 12).map((p) => `<div class="itemrow" style="padding:8px 12px"><div class="tx"><b>${new Date(p.at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</b><span>${esc(p.reason)}</span></div><button class="btn soft s" data-a="rpoint" data-id="${esc(p.id)}">Restore</button></div>`).join('')}</div>` : '<p class="empty">No restore points yet.</p>'}
    <h3 style="margin:16px 0 6px;font-size:16px">Backup file</h3><p class="mute" style="margin:0 0 8px">Everything in one file: menu with photos, tables and all orders and sales. PINs are not included, so the file is safer to keep; restoring it keeps the PINs in use. Keep a copy somewhere else, for example once a week.</p>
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
      <label class="check"><input type="checkbox" id="s-lock" ${st.lockTables ? 'checked' : ''}> Staff open each table before guests can order</label>
      <p class="hint" style="margin:-4px 0 12px">Stops orders from someone who photographed a QR code earlier. Reception or a waiter taps the table, then "Open for guests". The table closes again when it is paid.</p>
      <label class="field"><span>Web address for QR codes</span><input class="in" id="s-url" value="${esc(st.siteUrl)}" placeholder="${B.mode === 'local' ? 'https://your-restaurant.com' : esc(location.origin)}"></label>
      <p class="hint" style="margin-top:-8px">Leave empty to use ${B.mode === 'local' ? 'a placeholder address' : 'this address'}. Changing it changes every QR code: print them again.</p>
      <button class="btn" style="margin-top:10px">Save</button></form></section></div>
    <div class="stack"><section class="panel"><h2>Portal PINs</h2><p class="mute" style="margin-top:-6px">Each portal has its own PIN. Changing a PIN logs that portal out everywhere.</p><form data-f="pins">
      ${E.ROLES.map((r) => `<label class="field"><span>${ROLE[r]}</span><input class="in num" id="pin-${r}" inputmode="numeric" pattern="[0-9]{4,8}" value="${esc(S.pins[r])}" maxlength="8" required></label>`).join('')}
      <button class="btn">Save PINs</button></form></section>
      <section class="panel"><h2>Signed-in devices</h2><p class="mute" style="margin-top:-6px">If a phone was lost or someone who left still has access, sign out every device. Each one then needs the restaurant's username and password again.</p><button class="btn soft" data-a="signoutall">${I.out} Sign out every device</button></section>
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
  const head = `<div class="ghead"><div class="r1">${mark(st)}<div><h1>${esc(st.name)}</h1><span class="tno">Table ${S.table.n}</span></div>
    <button class="callbtn${call && !call.ack ? ' on' : ''}" data-a="gcall" data-k="waiter">${I.bell}${call && !call.ack ? 'Waiter called' : 'Call waiter'}</button></div>
    ${ui.gtab === 'menu' ? `<div class="gtabs">${S.categories.filter((c) => S.items.some((i) => i.catId === c.id)).map((c) => `<a href="#${esc(location.hash.slice(1))}" data-a="gcat" data-id="${c.id}">${esc(c.name)}</a>`).join('')}</div>` : '<div style="height:12px"></div>'}</div>`;
  const locked = st.lockTables && !S.table.open && !S.orders.some((o) => o.status !== 'rejected');
  const banner = (locked ? `<div class="banner wait">${I.bell}Please ask a staff member to open your table for ordering. You can look at the menu meanwhile.</div>` : '') + (call ? `<div class="banner ${call.ack ? 'ok' : 'wait'}">${I.bell}${call.ack ? 'A waiter is on the way to your table.' : 'We have let the waiters know. Someone will be with you shortly.'}</div>` : '');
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
      const big = o.cancelled ? 'This order was cancelled' : { placed: 'Waiting for the restaurant to confirm', cooking: 'Your food is being cooked', ready: 'Ready, on its way to you', served: 'Served. Enjoy!', rejected: 'This order could not be accepted' }[o.status];
      const why = o.cancelled === 'customer' ? 'You cancelled this order' : esc(o.reason || '');
      const notes = (o.changes || []).map((x) => `<div><b>${x.by === 'customer' ? 'You changed it' : 'Changed by the restaurant'} at ${clock(x.at)}:</b> ${esc(x.text)}</div>`).join('');
      return `<article class="gord"><div style="display:flex;justify-content:space-between;gap:8px"><span class="mute sm">Order #${o.id} · ${clock(o.at)}</span><span class="chip ${o.status}">${o.cancelled ? 'Cancelled' : { placed: 'Sent', cooking: 'Cooking', ready: 'Ready', served: 'Served', rejected: 'Not accepted' }[o.status]}</span></div>
        <div class="big-status">${big}</div>${o.status === 'rejected' ? `<p class="mute" style="margin:4px 0">${why}. Nothing will be charged for it.</p>` : `<div class="prog">${steps.map((s, i) => `<div class="${i < idx || o.status === 'served' ? 'done' : i === idx ? 'now' : ''}"><i></i>${s[1]}</div>`).join('')}</div>`}
        <div style="margin-top:8px">${o.items.map((i) => `<div class="tot"><span>${i.qty} × ${esc(i.name)}${i.note ? ` <span class="mute sm">(${esc(i.note)})</span>` : ''}</span><span class="num nowrap">${money(i.qty * i.price)}</span></div>`).join('')}</div>
        ${notes ? `<div class="chg">${notes}</div>` : ''}
        ${o.status === 'placed' ? `<div class="gacts"><button class="btn soft" data-a="ochange" data-id="${o.id}">${I.edit} Change</button><button class="btn danger" data-a="gcancel" data-id="${o.id}">Cancel order</button></div><p class="hint">You can change or cancel this order until the restaurant confirms it.</p>`
          : ['cooking', 'ready'].includes(o.status) ? '<p class="hint">Want to change something? Tap Call waiter.</p>' : ''}</article>`;
    }).join('') + `<div class="gord"><div class="tot"><span>Your table so far</span><span class="num">${money(subT)}</span></div><div class="tot"><span>Tax ${+(st.taxRate * 100).toFixed(2)}%</span><span class="num">${money(tax)}</span></div><div class="tot b"><span>Total</span><span class="num">${money(subT + tax)}</span></div>
        <button class="btn ${bill ? 'soft' : ''} wide big" style="margin-top:12px" data-a="gcall" data-k="bill" ${bill ? 'disabled' : ''}>${I.bill}${bill ? (bill.ack ? 'The bill is on its way' : 'Bill requested') : 'Ask for the bill'}</button></div>`
      : `<div class="gord" style="text-align:center"><p class="big-status" style="margin:0">No orders yet</p><p class="mute">Choose something from the menu and it will show up here with live updates.</p><button class="btn" data-a="gtab" data-k="menu">See the menu</button></div>`;
  }
  return `<div class="g">${head}${banner}${body}</div>
    ${n && ui.gtab === 'menu' ? `<div class="cartbar"><button class="btn" data-a="gcart"><span>${I.cart} ${n} item${n > 1 ? 's' : ''} · Review order</span><span class="num">${money(sub)}</span></button></div>` : ''}
    <nav class="gnav"><a href="#${esc(location.hash.slice(1))}" data-a="gtab" data-k="menu" class="${ui.gtab === 'menu' ? 'on' : ''}">${I.menu}Menu</a><a href="#${esc(location.hash.slice(1))}" data-a="gtab" data-k="orders" class="${ui.gtab === 'orders' ? 'on' : ''}">${I.list}Your orders${active ? `<span class="n">${active}</span>` : ''}</a></nav>`;
}

/* ---------- super admin ---------- */
let AD = null, adTimer = 0;
async function loadAdmin(quiet) {
  clearTimeout(adTimer);
  try { AD = await B.overview(); }
  catch (e) { if (e.signin) { toast('Please sign in again', true); location.replace('#'); return; } if (!quiet) toast(e.message, true); }
  if (route?.view !== 'admin') return;
  if (AD) renderAdmin();
  adTimer = setTimeout(() => { if (route?.view === 'admin') loadAdmin(true); }, 20000);
}
const fmtMoney = (n, c) => `${c || 'Rs'} ${Math.round(n || 0).toLocaleString('en-US')}`;
function adminShell(body) {
  const tab = route.tab;
  return `<header class="bar"><div class="in2"><div class="brand"><div class="mark">${I.gear}</div><div><b>Restaurant platform</b><small>Super admin${AD?.admin ? ' · ' + esc(AD.admin.username) : ''}</small></div></div>
    <nav class="nav"><a href="#admin" class="${tab ? '' : 'on'}">${I.chart}Restaurants</a><a href="#admin-reports" class="${tab === 'reports' ? 'on' : ''}">${I.report}Reports</a><a href="#admin-activity" class="${tab === 'activity' ? 'on' : ''}">${I.list}Activity</a><a href="#admin-account" class="${tab === 'account' ? 'on' : ''}">${I.gear}Account</a></nav>
    <div class="tools"><button class="ib" data-a="signout" title="Sign out" aria-label="Sign out">${I.out}</button></div></div></header>
    <main class="main" id="main">${body}</main>`;
}
function renderAdmin() {
  if (!AD) return;
  document.title = 'Super admin';
  if (route.tab === 'reports') { const y = window.scrollY; $('#app').innerHTML = adminShell(adminReports()); window.scrollTo(0, y); return; }
  if (route.tab === 'activity') {
    $('#app').innerHTML = adminShell(`<div class="head"><h1>Activity</h1></div><p class="mute" style="margin-top:-8px">Sign-ins and every change made in the super admin portal, newest first.</p>${logList(AD.log)}`);
    return;
  }
  if (route.tab === 'account') {
    if ($('#aa-cur') || $('#tf-code')) return; // keep what is being typed
    $('#app').innerHTML = adminShell(`<div class="head"><h1>Super admin account</h1></div><section class="panel" style="max-width:520px"><form data-f="adminacct">
      <label class="field"><span>Username</span><input class="in" id="aa-user" value="${esc(AD.admin.username)}" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="30"></label>
      <label class="field"><span>New password (leave empty to keep it)</span><input class="in" id="aa-pass" type="password" autocomplete="new-password" minlength="10"></label>
      <label class="field"><span>Current password</span><input class="in" id="aa-cur" type="password" autocomplete="current-password" required></label>
      <p class="hint" style="margin-top:-6px">Changing the password signs the super admin out on every other device.</p><button class="btn">Save</button></form></section>
      <section class="panel" style="max-width:520px;margin-top:16px" id="tfbox">${twofaPanel()}</section>`);
    return;
  }
  const list = AD.restaurants, live = list.filter((r) => r.status !== 'deleted');
  const counts = { all: live.length, active: live.filter((r) => r.status === 'active').length, suspended: live.filter((r) => r.status === 'suspended').length, deleted: list.length - live.length };
  const sum = (k) => live.reduce((a, r) => a + r.stats[k], 0);
  const curs = [...new Set(live.map((r) => r.stats.currency))];
  const money1 = (k) => (curs.length <= 1 ? fmtMoney(sum(k), curs[0]) : 'Mixed');
  const f = ui.rfilter, shown = list.filter((r) => (f === 'all' ? r.status !== 'deleted' : r.status === f)).sort((a, b) => b.stats.salesToday - a.stats.salesToday || b.createdAt - a.createdAt);
  const y = window.scrollY, search = $('#rsearch')?.value || '';
  $('#app').innerHTML = adminShell(`<div class="head"><h1>Restaurants</h1><button class="btn" data-a="radd">${I.plus} Register restaurant</button></div>
    <div class="kpis"><div class="kpi"><small>Restaurants</small><b>${counts.all}</b><em>${counts.active} active · ${counts.suspended} paused</em></div>
      <div class="kpi"><small>Sales today</small><b class="num">${money1('salesToday')}</b><em>${sum('billsToday')} bills paid</em></div>
      <div class="kpi"><small>Orders today</small><b class="num">${sum('ordersToday')}</b><em>${sum('liveOrders')} in progress now</em></div>
      <div class="kpi"><small>Tables in use now</small><b>${sum('busy')}<em> / ${sum('tables')}</em></b></div>
      <div class="kpi"><small>Sales, last 30 days</small><b class="num">${money1('sales30')}</b><em>${money1('sales7')} in 7 days</em></div></div>
    <div class="rtools"><div class="nav" style="flex:none">${[['all', 'All'], ['active', 'Active'], ['suspended', 'Paused'], ['deleted', 'Removed']].map(([k, l]) => `<a href="#admin" data-a="rfilter" data-k="${k}" class="${f === k ? 'on' : ''}">${l} <span class="mute sm">${counts[k]}</span></a>`).join('')}</div>
      <input class="in" id="rsearch" type="search" placeholder="Search name, owner, city, username" value="${esc(search)}" aria-label="Search restaurants"></div>
    ${shown.length ? `<div class="rcards">${shown.map(rcard).join('')}</div>` : `<p class="empty">${f === 'all' ? `No restaurants yet. <button class="btn s" data-a="radd" style="margin-left:6px">${I.plus} Register the first one</button>` : 'None here.'}</p>`}`);
  filterCards();
  window.scrollTo(0, y);
}
const fmtWhen = (t) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
function logList(log) {
  const list = [...(log || [])].reverse().slice(0, 300);
  return list.length ? `<section class="panel"><div class="loglist">${list.map((x) => `<div class="logrow${/^Wrong/.test(x.what) ? ' bad' : ''}"><span class="mute sm nowrap">${fmtWhen(x.at)}</span><b>${esc((window.Platform?.ROLE || {})[x.who] || x.who)}</b><span>${esc(x.what)}</span></div>`).join('')}</div></section>`
    : '<p class="empty">Nothing yet.</p>';
}
let tf = null; // two-step sign-in being set up
function twofaPanel() {
  if (!B.has2fa) return `<h2>Two-step sign-in</h2><p class="mute">Available in the full app: the super admin also enters a code from an authenticator app on their phone.</p>`;
  if (AD.admin.twofa) return `<h2>Two-step sign-in <span class="chip served" style="vertical-align:3px">On</span></h2><p class="mute" style="margin-top:-6px">Signing in as super admin also needs the 6-digit code from your authenticator app.</p>
    <form data-f="twofa" data-on="0"><div class="f2"><label class="field"><span>Current password</span><input class="in" id="tf-cur" type="password" autocomplete="current-password" required></label><label class="field"><span>Code from the app</span><input class="in num" id="tf-code" inputmode="numeric" maxlength="6" required></label></div><button class="btn danger">Turn off</button></form>`;
  if (!tf) return `<h2>Two-step sign-in <span class="chip" style="vertical-align:3px">Off</span></h2><p class="mute" style="margin-top:-6px">Recommended. Even someone who learns the password cannot sign in without the code from your phone. Use any authenticator app, such as Google Authenticator or Microsoft Authenticator.</p><button class="btn" data-a="tfstart">Turn on</button>`;
  return `<h2>Turn on two-step sign-in</h2><ol class="steps"><li>In your authenticator app, add an account and scan this code.</li></ol>
    <div class="tfqr">${qrSvg(tf.uri)}</div><p class="hint" style="text-align:center">Can't scan? Enter this key: <code style="user-select:all">${esc(tf.secret.replace(/(.{4})/g, '$1 ').trim())}</code></p>
    <ol class="steps" start="2"><li>Enter the 6-digit code the app shows, and your password.</li></ol>
    <form data-f="twofa" data-on="1"><div class="f2"><label class="field"><span>Code from the app</span><input class="in num" id="tf-code" inputmode="numeric" maxlength="6" required></label><label class="field"><span>Current password</span><input class="in" id="tf-cur" type="password" autocomplete="current-password" required></label></div>
    <div style="display:flex;gap:8px"><button class="btn">Turn on</button><button type="button" class="btn soft" data-a="tfcancel">Cancel</button></div></form>
    <p class="hint">If the phone is ever lost, the server settings can reset the super admin (see the README).</p>`;
}
function purgeModal(id) {
  const r = AD.restaurants.find((x) => x.id === id); if (!r) return;
  openModal(`${mhead('Delete forever')}<form class="db" data-f="purge" data-id="${esc(id)}" id="pgform"><div class="banner wait" style="margin:0 0 12px">${I.trash}This deletes ${esc(r.name)}'s menu, tables, orders, sales, restore points and archive. It cannot be undone.</div>
    <p class="mute" style="margin-top:0">If the data might be needed later, ask the restaurant to download a backup first (Admin → Settings).</p>
    <label class="field"><span>Type <b>${esc(r.name)}</b> to confirm</span><input class="in" id="pg-name" autocomplete="off" required></label><p class="err" id="pg-err"></p></form>
    <div class="df"><button class="btn soft" data-a="close">Cancel</button><button class="btn danger" style="flex:1" type="submit" form="pgform">Delete forever</button></div>`);
}
function rcard(r) {
  const st = r.stats, c = st.currency, d = r.details || {}, mx = Math.max(1, ...r.week);
  const chip = { active: ['served', 'Active'], suspended: ['placed', 'Paused'], deleted: ['rejected', 'Removed'] }[r.status];
  const hay = [r.name, d.owner, d.city, d.address, d.phone, d.email, r.username, r.id].join(' ').toLowerCase();
  const row = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
  const glink = B.adminGuestLink(r);
  return `<article class="rcard${r.status !== 'active' ? ' dim' : ''}" data-hay="${esc(hay)}">
    <div class="rtop">${mark({ name: r.name, logo: r.logo }, 'mark big')}<div class="tx"><b>${esc(r.name)}</b><span class="mute sm">Since ${new Date(r.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span></div><span class="chip ${chip[0]}">${chip[1]}</span></div>
    ${r.username ? '' : '<div class="banner wait" style="margin:10px 0 0">No sign-in yet. Edit it to give it a username and password.</div>'}
    <dl class="rdl">${row('Owner', esc(d.owner))}${row('Phone', d.phone ? `<a href="tel:${esc(d.phone.replace(/[^\d+]/g, ''))}">${esc(d.phone)}</a>` : '')}${row('Email', d.email ? `<a href="mailto:${esc(d.email)}">${esc(d.email)}</a>` : '')}${row('Address', esc([d.address, d.city].filter(Boolean).join(', ')))}${row('Username', r.username ? `<code>${esc(r.username)}</code>` : '')}${row('Notes', esc(d.notes))}</dl>
    <div class="rstats"><div><small>Sales today</small><b class="num">${fmtMoney(st.salesToday, c)}</b></div><div><small>Orders today</small><b class="num">${st.ordersToday}</b></div><div><small>Live orders</small><b class="num">${st.liveOrders}</b></div>
      <div><small>Tables in use</small><b class="num">${st.busy} / ${st.tables}</b></div><div><small>7 days</small><b class="num">${fmtMoney(st.sales7, c)}</b></div><div><small>30 days</small><b class="num">${fmtMoney(st.sales30, c)}</b></div></div>
    <div class="spark" aria-label="Sales in the last 7 days">${r.week.map((v, i) => `<i class="${i === 6 ? 'today' : ''}" style="height:${Math.max(4, v / mx * 100).toFixed(1)}%" title="${fmtMoney(v, c)}"></i>`).join('')}</div>
    <p class="mute sm" style="margin:8px 0 0">${st.items} menu items in ${st.categories} categories${st.topItem ? ` · Best seller: <b>${esc(st.topItem.name)}</b> (${st.topItem.qty})` : ''}${st.lastOrderAt ? ` · Last order ${agoS(st.lastOrderAt)}` : ' · No orders yet'}</p>
    <div class="acts">${r.status === 'deleted'
      ? `<button class="btn soft s" data-a="rstatus" data-id="${esc(r.id)}" data-k="active">Restore</button><button class="btn soft s dangerT" data-a="rpurge" data-id="${esc(r.id)}">${I.trash} Delete forever</button>`
      : `<button class="btn soft s" data-a="redit" data-id="${esc(r.id)}">${I.edit} Edit</button>${glink && r.status === 'active' ? `<a class="btn soft s" href="${esc(glink)}" target="${B.mode === 'local' ? '_self' : '_blank'}" rel="noopener">Guest menu</a>` : ''}
        <button class="btn soft s" data-a="rstatus" data-id="${esc(r.id)}" data-k="${r.status === 'active' ? 'suspended' : 'active'}">${r.status === 'active' ? 'Pause access' : 'Activate'}</button>
        <button class="btn soft s dangerT" data-a="rstatus" data-id="${esc(r.id)}" data-k="deleted">${I.trash} Remove</button>`}</div></article>`;
}
function filterCards() {
  const q = ($('#rsearch')?.value || '').trim().toLowerCase();
  for (const c of $$('.rcard')) c.hidden = !!q && !q.split(/\s+/).every((w) => c.dataset.hay.includes(w));
}
document.addEventListener('input', (e) => { if (e.target.id === 'rsearch') filterCards(); });
// dates being typed for a report stay when the screen updates; they apply when Show is pressed
document.addEventListener('input', (e) => { const f = e.target.closest('[data-f=rdates]'); if (f) { const p = rep[f.dataset.w]; p.da = $('#rp-a').value; p.db = $('#rp-b').value; } });
const pwGen = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = new Uint32Array(12); crypto.getRandomValues(b); return [...b].map((x) => a[x % a.length]).join(''); };
let restCtx = null;
function restModal(id) {
  const r = id ? AD.restaurants.find((x) => x.id === id) : null, d = r?.details || {};
  let logo = r?.logo || null, logoChanged = false;
  const v = (k, dv) => esc($('#r-' + k)?.value ?? dv ?? '');
  const draw = (err) => {
    const sample = $('#r-sample') ? $('#r-sample').checked : true;
    openModal(`${mhead(r ? 'Edit restaurant' : 'Register a restaurant')}<form class="db" data-f="rest" id="restform" autocomplete="off">
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px">${mark({ name: $('#r-name')?.value || r?.name || '+', logo }, 'mark xl')}
        <div><label class="btn soft s" style="cursor:pointer">${logo ? 'Change logo' : 'Upload logo'}<input type="file" id="r-logo" accept="image/*" hidden></label>${logo ? '<button type="button" class="btn s" style="background:none;color:var(--alert)" data-a="rlogodel">Remove</button>' : ''}<p class="hint">Shown in every portal and on the guest menu. A square picture looks best.</p></div></div>
      <h3 class="fsec">Restaurant details</h3>
      <label class="field"><span>Restaurant name</span><input class="in" id="r-name" maxlength="50" required value="${v('name', r?.name)}"></label>
      <div class="f2"><label class="field"><span>Owner or contact person</span><input class="in" id="r-owner" maxlength="60" value="${v('owner', d.owner)}"></label>
      <label class="field"><span>Phone</span><input class="in" id="r-phone" type="tel" maxlength="30" value="${v('phone', d.phone)}"></label></div>
      <div class="f2"><label class="field"><span>Email</span><input class="in" id="r-email" type="email" maxlength="80" value="${v('email', d.email)}"></label>
      <label class="field"><span>City</span><input class="in" id="r-city" maxlength="60" value="${v('city', d.city)}"></label></div>
      <label class="field"><span>Address</span><input class="in" id="r-address" maxlength="200" value="${v('address', d.address)}"></label>
      <label class="field"><span>Notes (only the super admin sees these)</span><textarea class="in" id="r-notes" maxlength="300">${v('notes', d.notes)}</textarea></label>
      <h3 class="fsec">Sign-in for the restaurant</h3>
      <div class="f2"><label class="field"><span>Username</span><input class="in" id="r-user" maxlength="30" autocapitalize="none" spellcheck="false" required value="${v('user', r?.username)}"></label>
      <label class="field"><span>${r?.username ? 'New password (leave empty to keep)' : 'Password (at least 8 characters)'}</span><div style="display:flex;gap:6px"><input class="in" id="r-pass" type="text" autocomplete="new-password" spellcheck="false" ${r?.username ? '' : 'required'} minlength="8" value="${v('pass', '')}"><button type="button" class="btn soft s" data-a="pwgen" title="Make a strong password">Make one</button></div></label></div>
      ${r ? '' : `<h3 class="fsec">Start</h3><div class="f2"><label class="field"><span>Number of tables</span><input class="in num" id="r-tables" type="number" min="1" max="200" required value="${v('tables', 10)}"></label>
      <label class="check" style="align-self:end;margin-bottom:14px"><input type="checkbox" id="r-sample" ${sample ? 'checked' : ''}> Start with a sample menu</label></div>`}
      ${err ? `<p class="err">${esc(err)}</p>` : ''}</form>
      <div class="df"><button class="btn soft" data-a="close">Cancel</button><button class="btn" style="flex:1" type="submit" form="restform">${r ? 'Save changes' : 'Register restaurant'}</button></div>`, () => {});
    $('#r-logo').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { logo = await shrink(f, 400, true); logoChanged = true; draw(); } catch (er) { draw(er.message); } };
  };
  draw();
  if (!r) $('#r-name').focus();
  return { id, draw, getLogo: () => (logoChanged ? logo : undefined), clearLogo() { logo = null; logoChanged = true; draw(); } };
}
function createdModal(p, r) {
  const url = B.signinUrl();
  openModal(`${mhead('Restaurant registered')}<div class="db"><div class="banner ok" style="margin:0 0 14px">${I.check}${esc(p.name)} has its own portals, menu, tables and data.</div>
    <p style="margin:0 0 10px">Give these to the restaurant. The password is shown only now.</p>
    <dl class="rdl" style="margin:0"><div><dt>Address</dt><dd>${esc(url)}</dd></div><div><dt>Username</dt><dd><code>${esc(p.username)}</code></dd></div><div><dt>Password</dt><dd><code>${esc(p.password)}</code></dd></div>
    <div><dt>Portal PINs</dt><dd>Admin 1111 · Reception 2222 · Kitchen 3333 · Waiter 4444</dd></div></dl>
    <p class="hint">The restaurant should change the PINs right away in Admin → Settings, and print the table QR codes from Admin → Tables &amp; QR.</p></div>
    <div class="df"><button class="btn soft" data-a="copycreds" data-t="${esc(`${p.name}\nAddress: ${url}\nUsername: ${p.username}\nPassword: ${p.password}\nPortal PINs: Admin 1111, Reception 2222, Kitchen 3333, Waiter 4444 (change them in Admin > Settings)`)}">Copy</button><button class="btn" style="flex:1" data-a="close">Done</button></div>`);
  void r;
}

/* ================= modals ================= */
let modalLive = null;
function openModal(html, live) {
  const open = $('#ov .dlg'); // already open: change what it shows without opening it again (no flicker)
  if (open) open.innerHTML = html; else $('#modal').innerHTML = `<div class="ov" id="ov"><div class="dlg" role="dialog" aria-modal="true">${html}</div></div>`;
  modalLive = live || null;
  const f = $('#ov input:not([type=file]), #ov textarea'); if (f && !live && !open) f.focus({ preventScroll: true });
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
    openModal(`${mhead(`Table ${n} <span class="chip ${s.code}" style="vertical-align:4px">${E.LABEL[s.code]}</span>`)}<div class="db">
      ${s.calls.map((c) => `<div class="callrow${c.ack ? ' acked' : c.type === 'bill' ? ' bill' : ''}" style="margin-bottom:10px"><div class="bell">${c.type === 'bill' ? I.bill : I.bell}</div><div class="tx"><b>${c.type === 'bill' ? 'Asked for the bill' : 'Called a waiter'}</b><span class="mute">${since(c.at, 'agos')}${c.ack ? ' · answered' : ''}</span></div>${c.ack ? '' : `<button class="btn s" data-a="ack" data-n="${n}" data-id="${c.id}">Answer</button>`}</div>`).join('')}
      ${S.settings.lockTables && !t.open && !live.length && r !== 'kitchen' ? `<div class="callrow" style="margin-bottom:10px"><div class="bell">${I.qr}</div><div class="tx"><b>Closed for ordering</b><span class="mute">Guests at this table can order once it is opened.</span></div><button class="btn ok" data-a="opentable" data-n="${n}">Open for guests</button></div>` : ''}
      ${s.orders.length ? `<div class="stack">${s.orders.map((o) => orderCard(o, r)).join('')}</div>` : '<p class="empty">No orders at this table.</p>'}
      ${served.length ? `<div class="panel" style="margin-top:14px;box-shadow:none"><div class="tot"><span>Served items</span><span class="num">${money(sub)}</span></div><div class="tot"><span>Tax</span><span class="num">${money(tax)}</span></div><div class="tot b"><span>Bill total</span><span class="num">${money(sub + tax)}</span></div></div>` : ''}
      </div>${canClose && s.orders.length ? `<div class="df" style="flex-wrap:wrap">${pending ? '<p class="hint" style="margin:0;flex-basis:100%">Serve or reject every order before closing this table.</p>' : ''}
        ${served.length ? `<select class="in" id="paym" style="flex:1;min-width:130px"><option value="cash">Paid in cash</option><option value="card">Paid by card</option><option value="online">Paid online</option></select>${B.canPrint ? `<button class="btn soft" data-a="printbill" data-n="${n}">${I.print} Bill</button>` : ''}` : ''}
        <button class="btn" data-a="close-table" data-n="${n}" ${pending ? 'disabled' : ''} style="flex:1">${served.length ? 'Paid, close table' : 'Clear table'}</button></div>` : ''}`, draw);
    $('#ov .db').scrollTop = y;
  };
  draw(); modalLive = draw;
}
/* Change an order: the guest until the restaurant confirms it (quantities only: anything new is a new order),
   Reception and the Admin until the table pays (quantities, add items, a reason for the Activity log). */
function changeModal(id) {
  const guest = route.view === 'guest', o0 = S.orders.find((o) => o.id === id); if (!o0) return null;
  const st = { n: (o0.changes || []).length, qty: o0.items.map((i) => i.qty), add: [], why: '', pick: '', seen: '' };
  const okNow = (o) => o && o.status !== 'rejected' && (guest ? o.status === 'placed' : liveOrder(o));
  const draw = (fromLive) => {
    const o = S.orders.find((x) => x.id === id);
    if (!okNow(o)) { closeModal(); if (fromLive) toast(guest ? 'The restaurant has just confirmed this order. To change it now, call a waiter.' : `Order #${id} can no longer be changed`, true); return; }
    const sig = `${o.status}|${(o.changes || []).length}`;
    if (fromLive && sig === st.seen) return; // nothing changed for this order: keep what is being typed
    if ((o.changes || []).length !== st.n) { st.n = o.changes.length; st.qty = o.items.map((i) => i.qty); st.add = []; if (fromLive) toast('Someone else just changed this order. Please check it again.', true); }
    st.seen = sig;
    if ($('#oc-why')) st.why = $('#oc-why').value;
    if ($('#oc-item')) st.pick = $('#oc-item').value;
    const lines = o.items.map((it, i) => ({ name: it.name, note: it.note, price: it.price, q: st.qty[i], was: it.qty, k: 'q', i }))
      .concat(st.add.map((l, i) => { const it = S.items.find((x) => x.id === l.itemId) || {}; return { name: it.name || 'Item', price: it.price || 0, q: l.qty, added: true, k: 'a', i }; }));
    const sub = lines.reduce((a, l) => a + l.q * l.price, 0);
    const row = (l) => `<div class="ocl${l.q ? '' : ' gone'}"><div class="tx"><b>${esc(l.name)}</b><span>${l.note ? esc(l.note) + ' · ' : ''}${money(l.price)}${l.added ? ' · <em class="add">new</em>' : !l.q ? ' · removed' : l.q !== l.was ? ` · was ${l.was}` : ''}</span></div>
      <div class="step"><button data-a="ocq" data-k="${l.k}" data-i="${l.i}" data-d="-1" aria-label="One less">−</button><b class="num">${l.q}</b><button data-a="ocq" data-k="${l.k}" data-i="${l.i}" data-d="1" aria-label="One more">+</button></div></div>`;
    const hint = guest ? 'You can change this order until the restaurant confirms it. To add something, choose it from the menu and send it as a new order.'
      : { placed: 'The guest is waiting for you to confirm this order.', cooking: 'The kitchen is making this order: their screen rings and shows what changed.', ready: 'The food is ready: the waiters see what changed.', served: 'Already served: the bill changes with it.' }[o.status];
    const avail = S.items.filter((i) => i.available), y = $('#ov .db')?.scrollTop || 0;
    openModal(`${mhead(`Change order #${esc(id)}${guest ? '' : ` · Table ${o.table}`}`)}<div class="db"><p class="hint" style="margin-top:0">${hint}</p>${lines.map(row).join('')}
      ${guest ? '' : `<div class="ocadd"><select class="in" id="oc-item" aria-label="Add an item"><option value="">Add an item…</option>${S.categories.map((c) => { const its = avail.filter((i) => i.catId === c.id); return its.length ? `<optgroup label="${esc(c.name)}">${its.map((i) => `<option value="${i.id}" ${st.pick === i.id ? 'selected' : ''}>${esc(i.name)} · ${money(i.price)}</option>`).join('')}</optgroup>` : ''; }).join('')}</select><button class="btn soft" data-a="ocadd">${I.plus} Add</button></div>
      <label class="field" style="margin-top:12px"><span>Reason (optional, kept in Activity)</span><input class="in" id="oc-why" maxlength="120" value="${esc(st.why)}" placeholder="For example: the guest changed their mind"></label>`}
      <div class="tot b" style="margin-top:12px"><span>Order total now</span><span class="num">${money(sub)}</span></div></div>
      <div class="df"><button class="btn danger" data-a="occancel">Cancel order</button><button class="btn" style="flex:1" data-a="ocsave">Save changes</button></div>`, () => draw(true));
    $('#ov .db').scrollTop = y;
  };
  draw();
  return {
    q(k, i, d) { if (k === 'a') { const l = st.add[i]; if (!l) return; l.qty = Math.min(50, l.qty + d); if (l.qty < 1) st.add.splice(i, 1); } else st.qty[i] = Math.max(0, Math.min(50, (st.qty[i] || 0) + d)); st.seen = ''; draw(); },
    add() { const v = $('#oc-item')?.value; if (!v) { toast('Choose an item first', true); return; } const l = st.add.find((x) => x.itemId === v); if (l) l.qty = Math.min(50, l.qty + 1); else st.add.push({ itemId: v, qty: 1 }); st.pick = ''; $('#oc-item').value = ''; st.seen = ''; draw(); },
    async save(el) {
      if (!st.qty.some(Boolean) && !st.add.length) { toast('To take everything off, cancel the order instead', true); return; }
      el.disabled = true;
      const r = await act('editOrder', { id, n: st.n, qty: st.qty, ...(guest ? {} : { add: st.add, reason: $('#oc-why')?.value || '' }) });
      if (r) { closeModal(); toast(guest ? 'Your order was changed' : `Order #${id} was changed`); } else el.disabled = false;
    },
    async cancel(el) {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to cancel it'; return; }
      el.disabled = true;
      const r = await act('cancelOrder', { id, ...(guest ? {} : { reason: $('#oc-why')?.value || '' }) });
      if (r) { closeModal(); toast(guest ? 'Your order was cancelled' : `Order #${id} was cancelled`); } else el.disabled = false;
    }
  };
}
let oc = null;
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
function shrink(file, max = 560, alpha = false) {
  return new Promise((ok, no) => {
    if (!/^image\//.test(file.type)) return no(new Error('Choose an image file'));
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      const g = c.getContext('2d');
      if (alpha) { // logos: keep a transparent background when the file is small enough
        g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        const png = c.toDataURL('image/png'); if (png.length <= 300000) return ok(png);
        const webp = c.toDataURL('image/webp', 0.9); if (webp.startsWith('data:image/webp') && webp.length <= 300000) return ok(webp);
        g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      } else { g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); }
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
    case 'signout': B.signout(); clearTimeout(adTimer); if (location.hash && location.hash !== '#') location.hash = ''; else go(); break;
    case 'rfilter': ui.rfilter = el.dataset.k; renderAdmin(); break;
    case 'radd': restCtx = restModal(); break;
    case 'redit': restCtx = restModal(id); break;
    case 'rlogodel': restCtx?.clearLogo(); break;
    case 'rpurge': purgeModal(id); break;
    case 'tfstart': try { tf = await B.twofaStart(); $('#tfbox').innerHTML = twofaPanel(); $('#tf-code').focus(); } catch (er) { toast(er.message, true); if (er.signin) location.replace('#'); } break;
    case 'tfcancel': tf = null; $('#tfbox').innerHTML = twofaPanel(); break;
    case 'signoutall': if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again: every phone and computer must sign in again'; return; }
      el.disabled = true; try { await B.signoutAll(); toast('Every device was signed out'); } catch (er) { toast(er.message, true); } break;
    case 'opentable': el.disabled = true; await act('openTable', { table: n }, `Table ${n} is open for guests`); break;
    case 'pwgen': $('#r-pass').value = pwGen(); $('#r-pass').dataset.touched = '1'; break;
    case 'copycreds': try { await navigator.clipboard.writeText(el.dataset.t); toast('Copied'); } catch { toast('Copy did not work here. Select the text instead.', true); } break;
    case 'rstatus': {
      const k = el.dataset.k, r = AD?.restaurants.find((x) => x.id === id); if (!r) break;
      const ask = { suspended: 'Tap again: staff are signed out and guests cannot order', deleted: 'Tap again to remove it' }[k];
      if (ask && el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = ask; return; }
      el.disabled = true;
      try { await B.updateRestaurant({ id, status: k }); toast({ active: `${r.name} is active`, suspended: `${r.name} is paused`, deleted: `${r.name} was removed. It can be restored from Removed.` }[k]); }
      catch (er) { toast(er.message, true); if (er.signin) { location.replace('#'); break; } }
      loadAdmin(); break; }
    case 'table': tableModal(n); break;
    case 'confirm': el.disabled = true; await act('confirmOrder', { id }, 'Sent to the kitchen'); break;
    case 'reject': rejectModal(id); break;
    case 'ochange': oc = changeModal(id); break;
    case 'ocq': oc?.q(el.dataset.k, +el.dataset.i, +el.dataset.d); break;
    case 'ocadd': oc?.add(); break;
    case 'ocsave': await oc?.save(el); break;
    case 'occancel': await oc?.cancel(el); break;
    case 'gcancel': { if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to cancel'; return; }
      el.disabled = true; if (await act('cancelOrder', { id })) toast('Your order was cancelled'); else el.disabled = false; break; }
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
    case 'rper': { const p = rep[el.dataset.w]; p.k = el.dataset.k; if (p.k === 'custom' && !p.a) { const r = periodRange({ k: 'month' }); p.a = ymd(new Date(r.from)); p.b = ymd(new Date()); } (el.dataset.w === 'owner' ? render : renderAdmin)(); break; }
    case 'rreload': { const p = rep[el.dataset.w]; p.dataKey = null; p.err = ''; (el.dataset.w === 'owner' ? render : renderAdmin)(); break; }
    case 'rcsv': if (route.view === 'admin') adminCsv(el.dataset.k); else ownerCsv(el.dataset.k); break;
    case 'rpdf': { const html = el.innerHTML; el.disabled = true; el.textContent = 'Making the PDF…';
      try { await reportPdf(el.dataset.w); } catch (er) { toast(er.message || 'Could not make the PDF', true); }
      el.disabled = false; el.innerHTML = html; break; }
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
  if (k === 'rdates') {
    const p = rep[f.dataset.w], a = $('#rp-a').value, b = $('#rp-b').value;
    if (btn) btn.disabled = false;
    if (!a || !b || b < a) { toast('Choose a start date and an end date on or after it', true); return; }
    p.a = a; p.b = b; p.da = p.db = undefined; (f.dataset.w === 'owner' ? render : renderAdmin)();
    return;
  }
  if (k === 'signin') {
    const need2 = !$('#si-2fa').hidden;
    try {
      const kind = await B.signin($('#si-user').value.trim(), $('#si-pass').value, $('#si-keep').checked, need2 ? $('#si-code').value.trim() : undefined);
      if (kind === '2fa') { $('#si-2fa').hidden = false; $('#si-err').textContent = ''; $('#si-code').focus(); if (btn) btn.disabled = false; return; }
      unlock(); if (kind === 'admin') location.hash = '#admin'; else go();
    } catch (er) { $('#si-err').textContent = er.message; if (need2) { $('#si-code').value = ''; $('#si-code').focus(); } else { $('#si-pass').value = ''; $('#si-pass').focus(); } if (btn) btn.disabled = false; }
    return;
  }
  if (k === 'setup') {
    const say = (m) => { $('#su-err').textContent = m; if (btn) btn.disabled = false; };
    if ($('#su-pass').value !== $('#su-pass2').value) return say('The two passwords are not the same');
    try { await B.setup($('#su-code').value.trim(), $('#su-user').value.trim(), $('#su-pass').value); location.hash = '#admin'; }
    catch (er) { say(er.message); }
    return;
  }
  if (k === 'rest') {
    const id = restCtx?.id, d = { name: $('#r-name').value, owner: $('#r-owner').value, phone: $('#r-phone').value, email: $('#r-email').value, city: $('#r-city').value, address: $('#r-address').value, notes: $('#r-notes').value, username: $('#r-user').value.trim(), password: $('#r-pass').value };
    try {
      if (id) { await B.updateRestaurant({ id, details: d, logo: restCtx.getLogo() }); closeModal(); toast('Saved'); }
      else {
        const p = { ...d, tables: +$('#r-tables').value, sample: $('#r-sample').checked }; const lg = restCtx.getLogo(); if (lg) p.logo = lg;
        const res = await B.createRestaurant(p); createdModal(p, res);
      }
      loadAdmin();
    } catch (er) { if (er.signin) { closeModal(); location.replace('#'); return; } restCtx?.draw(er.message); }
    return;
  }
  if (k === 'purge') {
    try { await B.purgeRestaurant({ id: f.dataset.id, confirm: $('#pg-name').value }); closeModal(); toast('Deleted forever'); loadAdmin(); }
    catch (er) { $('#pg-err').textContent = er.message; if (btn) btn.disabled = false; if (er.signin) { closeModal(); location.replace('#'); } }
    return;
  }
  if (k === 'twofa') {
    try { await B.twofaSet({ on: f.dataset.on === '1', code: $('#tf-code').value.trim(), current: $('#tf-cur').value }); tf = null; toast(f.dataset.on === '1' ? 'Two-step sign-in is on' : 'Two-step sign-in is off'); AD = await B.overview(); $('#tfbox').innerHTML = twofaPanel(); }
    catch (er) { toast(er.message, true); if (er.signin) { location.replace('#'); return; } if (btn) btn.disabled = false; }
    return;
  }
  if (k === 'adminacct') {
    try { await B.adminAccount({ username: $('#aa-user').value.trim(), password: $('#aa-pass').value, current: $('#aa-cur').value }); toast('Saved'); $('#aa-cur').value = ''; $('#aa-pass').value = ''; AD = null; loadAdmin(); }
    catch (er) { toast(er.message, true); if (er.signin) location.replace('#'); }
    if (btn && document.contains(btn)) btn.disabled = false;
    return;
  }
  if (k === 'tables') ok = await act('setTableCount', { count: $('#tcount').value }, 'Tables updated');
  if (k === 'cat') { ok = await act('saveCategory', { name: $('#newcat').value }, 'Category added'); if (ok?.id) ui.ownerCat = ok.id; }
  if (k === 'catname') { $('[data-a=catname-go]')?.click(); return; }
  if (k === 'reject') { $('[data-a=reject-go]')?.click(); return; }
  if (k === 'settings') ok = await act('saveSettings', { name: $('#s-name').value, currency: $('#s-cur').value, taxRate: (+$('#s-tax').value || 0) / 100, siteUrl: $('#s-url').value, lockTables: $('#s-lock').checked }, 'Settings saved');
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
