/* In-browser demo backend: the same Engine and Platform code as the server, but the data lives in this
   browser (localStorage) and tabs/frames stay in sync with BroadcastChannel. */
(() => {
  'use strict';
  const E = window.Engine, P = window.Platform, PK = 'rt_demo_platform_v3', RK = (id) => 'rt_demo_r_' + id;
  const mem = {};
  const read = (k) => { try { const v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch { /* storage off */ } return mem[k] || null; };
  const write = (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or off */ } };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const fail = (msg, extra) => { throw Object.assign(new Error(msg), extra || {}); };

  function seedRestaurant(name, theme, shift) {
    const s = E.seed(); E.demoData(s); history(s);
    s.settings.name = name; s.settings.logo = null; if (theme) s.settings.theme = theme;
    if (shift) { s.sales.forEach((x) => { x.total = Math.round(x.total * shift); }); }
    return s;
  }
  // about 13 months of quieter past days, growing over time, so the Reports screen has history to show
  function history(s, now = Date.now()) {
    const orders = [], sales = [], tax = s.settings.taxRate;
    let i = 0;
    for (let d = 400; d >= 9; d--) {
      const n = 1 + Math.floor((400 - d) / 130) + (d % 3 === 0 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const at = now - d * 864e5 - (now % 864e5) + (12 + ((k * 3 + d) % 10)) * 3600e3 + ((d * 7 + k * 13) % 60) * 60000, id = 'h' + (++i), t = 1 + ((d + k) % 6);
        const items = [0, 1, 2].slice(0, 1 + ((d + k) % 3)).map((j) => { const it = s.items[(d * 3 + k * 5 + j * 7) % s.items.length]; return { itemId: it.id, name: it.name, price: it.price, qty: 1 + ((d + j) % 2), note: '' }; });
        const sub = items.reduce((a, x) => a + x.qty * x.price, 0), rejected = (d + k) % 23 === 0;
        orders.push({ id, table: t, session: -i, items, note: '', status: rejected ? 'rejected' : 'served', at, history: [{ s: 'placed', at, by: 'customer' }, { s: rejected ? 'rejected' : 'served', at: at + 1500000, by: rejected ? 'reception' : 'waiter' }], ...(rejected ? { reason: 'Not available right now' } : {}) });
        if (!rejected) sales.push({ id: 's' + id, table: t, session: -i, at: at + 3000000, subtotal: sub, tax: Math.round(sub * tax), total: sub + Math.round(sub * tax), method: ['cash', 'card', 'cash', 'online'][(d + k) % 4], orders: [id] });
      }
    }
    s.orders = orders.concat(s.orders); s.sales = sales.concat(s.sales);
  }
  function fresh() {
    const plat = { admin: { username: 'admin', password: 'admin123', pv: 1 }, defaultTenant: 'crunch-corner', restaurants: [
      { id: 'crunch-corner', username: 'crunch', password: 'crunch123', pv: 1, status: 'active', createdAt: Date.now() - 40 * 864e5,
        details: { name: 'Crunch Corner', owner: 'Sara Malik', phone: '+92 300 1234567', email: 'sara@example.com', address: '12 Food Street', city: 'Lahore', notes: '' } },
      { id: 'saffron-house', username: 'saffron', password: 'saffron123', pv: 1, status: 'active', createdAt: Date.now() - 12 * 864e5,
        details: { name: 'Saffron House', owner: 'Omar Khan', phone: '+92 321 7654321', email: 'omar@example.com', address: '5 Canal View', city: 'Karachi', notes: 'Second branch opening in spring.' } }
    ] };
    write(PK, plat);
    write(RK('crunch-corner'), seedRestaurant('Crunch Corner', 'ember'));
    write(RK('saffron-house'), seedRestaurant('Saffron House', 'saffron', 0.7));
    return plat;
  }
  let plat = read(PK);
  if (!plat || !plat.restaurants) plat = fresh();
  const states = {};
  const st = (id) => states[id] || (states[id] = read(RK(id)));
  const rest = (id) => plat.restaurants.find((r) => r.id === id);
  const saveState = (id) => write(RK(id), states[id]);
  const savePlat = () => write(PK, plat);

  const subs = new Set();
  let bc = null; try { bc = new BroadcastChannel('rt_demo'); } catch { /* old browser */ }
  const notify = () => { for (const f of subs) f(); };
  const reloadAll = () => { plat = read(PK) || plat; for (const k of Object.keys(states)) states[k] = read(RK(k)) || states[k]; };
  const broadcast = () => { notify(); bc?.postMessage(1); };
  if (bc) bc.onmessage = () => { reloadAll(); notify(); };
  window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('rt_demo_')) { reloadAll(); notify(); } });
  // tidy answered calls even when nobody acts
  setInterval(() => {
    for (const r of plat.restaurants) { const s = st(r.id); if (s && s.tables.some((t) => t.calls.some((c) => c.ack && Date.now() - c.ack > 120000))) { s.tables.forEach((t) => { t.calls = t.calls.filter((c) => !c.ack || Date.now() - c.ack <= 120000); }); notify(); } }
  }, 15000);

  // who is signed in on this device
  let acct = null; try { acct = JSON.parse(localStorage.getItem('rt_demo_acct') || 'null'); } catch { /* storage off */ }
  let admin = false; try { admin = sessionStorage.getItem('rt_demo_admin') === String(plat.admin.pv); } catch { /* storage off */ }
  const setAcct = (a) => { acct = a; try { if (a) localStorage.setItem('rt_demo_acct', JSON.stringify(a)); else localStorage.removeItem('rt_demo_acct'); } catch { /* storage off */ } };
  const setAdmin = (on) => { admin = on; try { if (on) sessionStorage.setItem('rt_demo_admin', String(plat.admin.pv)); else sessionStorage.removeItem('rt_demo_admin'); } catch { /* storage off */ } };
  const acctOk = () => { const r = acct && rest(acct.tenant); return !!(r && r.status === 'active' && r.pv === acct.pv); };
  const mine = {}; // portal PINs entered in this tab, per role
  const pinOk = (role) => acctOk() && mine[role] === st(acct.tenant).pins[role] && mine.tenant === acct.tenant;
  const delay = (v) => new Promise((ok) => setTimeout(() => ok(v), 60));
  const guestPath = (id) => `#g/${id}/`;
  const link = (id, t) => `#g/${id}/${t.n}/${t.key}`;

  function overview() {
    const tz = new Date().getTimezoneOffset();
    return { log: (plat.log || []).slice(-300), admin: { username: plat.admin.username, twofa: !!plat.admin.totp }, restaurants: plat.restaurants.map((r) => {
      const s = st(r.id);
      return { id: r.id, name: s.settings.name, logo: s.settings.logo || null, username: r.username, details: r.details, status: r.status, createdAt: r.createdAt, theme: s.settings.theme,
        stats: P.stats(s, tz), week: P.week(s, tz), guestPath: guestPath(r.id), firstTable: s.tables[0] ? { n: s.tables[0].n, key: s.tables[0].key } : null };
    }) };
  }
  const logT = (id, who, what) => { P.addLog(st(id), who, what); saveState(id); };
  const logA = (what) => { P.addLog(plat, 'admin', what); savePlat(); };
  // two-step sign-in codes (the same standard authenticator apps use), worked out in the browser
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const b32enc = (buf) => { let bits = 0, val = 0, out = ''; for (const b of buf) { val = ((val << 8) | b) & 0xffff; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(val << (5 - bits)) & 31]; return out; };
  const b32dec = (str) => { let bits = 0, val = 0; const out = []; for (const c of str) { const i = B32.indexOf(c); if (i < 0) continue; val = ((val << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); };
  async function totpAt(secret, step) {
    const key = await crypto.subtle.importKey('raw', b32dec(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const msg = new DataView(new ArrayBuffer(8)); msg.setUint32(0, Math.floor(step / 2 ** 32)); msg.setUint32(4, step >>> 0);
    const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg.buffer)), o = h[19] & 15;
    return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
  }
  let lastStep = 0, pending2fa = null;
  async function totpOk(secret, code) {
    code = String(code || '').replace(/\D/g, ''); if (code.length !== 6) return false;
    const now = Math.floor(Date.now() / 30000);
    for (const d of [-1, 0, 1]) if (now + d > lastStep && (await totpAt(secret, now + d)) === code) { lastStep = now + d; return true; }
    return false;
  }
  const needAdmin = () => { if (!admin) fail('Please sign in again', { signin: true, auth: true }); };

  window.LocalBackend = {
    mode: 'local',
    async session() {
      if (admin) return { kind: 'admin', username: plat.admin.username };
      if (acct && acctOk()) { const s = st(acct.tenant).settings; return { kind: 'account', tenant: acct.tenant, name: s.name, logo: s.logo }; }
      if (acct) setAcct(null);
      return null;
    },
    async setup() { fail('Setup is already done in the demo'); },
    async signin(username, password, remember, code) { // demo: "keep me signed in" is how the demo always works
      await delay();
      const u = String(username).trim().toLowerCase();
      if (u === plat.admin.username && password === plat.admin.password) {
        if (plat.admin.totp) {
          if (!code) return '2fa';
          if (!(await totpOk(plat.admin.totp, code))) { logA('Wrong two-step code when signing in as super admin'); fail('Wrong code'); }
        }
        setAcct(null); setAdmin(true); logA('Super admin signed in'); return 'admin';
      }
      const r = plat.restaurants.find((x) => x.username === u && x.status !== 'deleted');
      if (!r || r.password !== password) fail('Wrong username or password');
      if (r.status !== 'active') fail("This restaurant's access is paused. Please contact the administrator.");
      setAdmin(false); setAcct({ tenant: r.id, pv: r.pv });
      return 'account';
    },
    signout() { setAdmin(false); setAcct(null); for (const k of Object.keys(mine)) delete mine[k]; },
    hasSession: (r) => pinOk(r),
    async login(role, pin) {
      await delay();
      if (!acctOk()) { setAcct(null); fail("Please sign in with the restaurant's username and password again", { signin: true }); }
      if (!E.ROLES.includes(role) || String(pin) !== st(acct.tenant).pins[role]) { logT(acct.tenant, 'system', `Wrong PIN for the ${P.ROLE[role] || role} portal`); fail('Wrong PIN'); }
      logT(acct.tenant, role, `Opened the ${P.ROLE[role]} portal`);
      if (mine.tenant !== acct.tenant) { for (const k of Object.keys(mine)) delete mine[k]; mine.tenant = acct.tenant; }
      mine[role] = String(pin);
    },
    async logout(role) { delete mine[role]; },
    async publicInfo(tenant) {
      const id = tenant || plat.defaultTenant, r = rest(id);
      return { setup: false, settings: r && r.status !== 'deleted' ? st(id).settings : null };
    },
    links() { return acct ? st(acct.tenant).tables.map((t) => ({ n: t.n, key: t.key })) : []; },
    connect(actor, onState, onStatus, onAuth) {
      const f = () => {
        if (actor.role === 'customer') {
          const id = actor.r || plat.defaultTenant, r = rest(id);
          if (!r || r.status === 'deleted') return onState({ error: 'This restaurant was not found. Please scan the QR code on your table again.' });
          if (r.status !== 'active') return onState({ error: 'This restaurant is not taking orders online right now. Please ask the staff.', settings: { ...st(id).settings } });
          return onState(clone(E.view(st(id), actor)));
        }
        if (!pinOk(actor.role)) { subs.delete(f); onAuth(); return; }
        onState(clone(E.view(st(acct.tenant), actor)));
      };
      subs.add(f); onStatus(true); setTimeout(f, 0);
      return () => subs.delete(f);
    },
    async act(actor, type, p) {
      await delay();
      let id;
      if (actor.role === 'customer') {
        id = actor.r || plat.defaultTenant;
        if (rest(id)?.status !== 'active') fail('This restaurant is not taking orders online right now. Please ask the staff.');
      } else {
        if (!pinOk(actor.role)) fail('Please log in again', { auth: true });
        id = acct.tenant;
      }
      const { state: next, result } = E.run(st(id), actor, type, p || {});
      if (actor.role !== 'customer') P.addLog(next, actor.role, P.describe(type, p, result, st(id), next));
      states[id] = next; saveState(id);
      if (type === 'setPins' && result?.changed) for (const r of result.changed) if (r !== actor.role) delete mine[r];
      if (type === 'setPins' && result?.changed?.includes(actor.role)) mine[actor.role] = next.pins[actor.role];
      broadcast();
      return result;
    },
    guestUrl(t) { return `${st(acct.tenant).settings.siteUrl || 'https://your-restaurant.example'}/r/${acct.tenant}/t/${t.n}?k=${t.key}`; },
    guestLink(t) { return link(acct.tenant, t); },
    canPrint: false,
    reset() { localStorage.removeItem('rt_demo_acct'); for (const r of plat.restaurants) localStorage.removeItem(RK(r.id)); localStorage.removeItem(PK); try { sessionStorage.clear(); } catch { /* storage off */ } bc?.postMessage(1); location.hash = ''; location.reload(); },
    // super admin
    async overview() { await delay(); needAdmin(); return overview(); },
    async report(r) {
      await delay(); if (!pinOk('owner')) fail('Please log in again', { auth: true });
      const s = st(acct.tenant), o = P.reportOpts(r, 'day', true);
      return { ...P.report(P.tally(s.orders, s.sales, o), o), currency: s.settings.currency };
    },
    async adminReport(r) {
      await delay(); needAdmin();
      const o = P.reportOpts(r, 'month', false);
      return { from: o.from, to: o.to, restaurants: plat.restaurants.filter((x) => x.status !== 'deleted').map((x) => { const s = st(x.id);
        return { id: x.id, name: s.settings.name, logo: s.settings.logo || null, status: x.status, currency: s.settings.currency, ...P.report(P.tally(s.orders, s.sales, o), o) }; }) };
    },
    async createRestaurant(p) {
      await delay(); needAdmin();
      const d = P.checkDetails(p, true, plat.restaurants.filter((r) => r.status !== 'deleted'));
      if (d.username === plat.admin.username) fail('That username is already taken');
      const id = P.slug(d.details.name, new Set(plat.restaurants.map((r) => r.id)));
      const s = P.newRestaurantState(d.details.name, d.tables, d.sample);
      if (p.logo) s.settings.logo = p.logo;
      states[id] = s; saveState(id);
      plat.restaurants.push({ id, username: d.username, password: d.password, pv: 1, status: 'active', createdAt: Date.now(), details: d.details });
      P.addLog(plat, 'admin', `Registered ${d.details.name} (username ${d.username})`);
      savePlat(); broadcast();
      return { id };
    },
    async updateRestaurant(p) {
      await delay(); needAdmin();
      const r = rest(p.id); if (!r) fail('Restaurant not found');
      let signOut = false;
      if (p.details) {
        const d = P.checkDetails({ ...p.details }, false, plat.restaurants.filter((x) => x.id !== r.id && x.status !== 'deleted'));
        if (d.username === plat.admin.username) fail('That username is already taken');
        r.details = d.details;
        if (d.username !== r.username) { r.username = d.username; signOut = true; }
        if (d.password) { r.password = d.password; signOut = true; }
        const s = st(r.id); s.settings.name = d.details.name;
        if (p.logo !== undefined) s.settings.logo = p.logo;
        s.v += 1; saveState(r.id);
      }
      if (p.status) {
        if (p.status === 'active' && r.status === 'deleted' && plat.restaurants.some((x) => x.id !== r.id && x.status !== 'deleted' && x.username === r.username)) fail('Another restaurant now uses this username. Change it first.');
        r.status = p.status; signOut = signOut || p.status !== 'active';
      }
      if (signOut) r.pv += 1;
      P.addLog(plat, 'admin', `${r.details.name}: ${[p.details && 'details', p.details?.password && 'password', p.status && { active: 'activated', suspended: 'paused access', deleted: 'removed' }[p.status]].filter(Boolean).join(', ')}`);
      savePlat(); broadcast();
      return { ok: true };
    },
    async purgeRestaurant(p) {
      await delay(); needAdmin();
      const r = rest(p.id); if (!r) fail('Restaurant not found');
      if (r.status !== 'deleted') fail('Remove the restaurant first. Only removed restaurants can be deleted forever.');
      const name = st(r.id).settings.name;
      if (String(p.confirm || '').trim().toLowerCase() !== name.toLowerCase()) fail('Type the restaurant name exactly to confirm');
      plat.restaurants = plat.restaurants.filter((x) => x.id !== r.id);
      if (plat.defaultTenant === r.id) plat.defaultTenant = null;
      delete states[r.id]; delete mem[RK(r.id)]; try { localStorage.removeItem(RK(r.id)); } catch { /* storage off */ }
      P.addLog(plat, 'admin', `Deleted ${name} forever, with all its data`); savePlat(); broadcast();
      return { ok: true };
    },
    async signoutAll() { await delay(); if (!pinOk('owner')) fail('Please log in again', { auth: true }); const r = rest(acct.tenant); r.pv += 1; logT(r.id, 'owner', 'Signed out every device'); savePlat(); broadcast(); },
    has2fa: !!(window.crypto && crypto.subtle),
    async twofaStart() {
      await delay(); needAdmin();
      const secret = b32enc(crypto.getRandomValues(new Uint8Array(20)));
      pending2fa = secret;
      return { secret, uri: `otpauth://totp/${encodeURIComponent('Restaurant platform demo:' + plat.admin.username)}?secret=${secret}&issuer=${encodeURIComponent('Restaurant platform demo')}` };
    },
    async twofaSet(p) {
      await delay(); needAdmin();
      if (p.current !== plat.admin.password) fail('Wrong current password');
      if (p.on) { if (!pending2fa) fail('Start again'); if (!(await totpOk(pending2fa, p.code))) fail('Wrong code. Check the time on the phone and try the newest code'); plat.admin.totp = pending2fa; pending2fa = null; logA('Turned on two-step sign-in'); }
      else { if (!(await totpOk(plat.admin.totp, p.code))) fail('Wrong code'); plat.admin.totp = null; logA('Turned off two-step sign-in'); }
      savePlat();
    },
    async adminAccount(p) {
      await delay(); needAdmin();
      if (p.current !== plat.admin.password) fail('The current password is wrong');
      const u = String(p.username || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(u)) fail('Username: 3 to 30 characters, using letters, numbers, dot, dash or underscore');
      if (plat.restaurants.some((r) => r.username === u && r.status !== 'deleted')) fail('A restaurant already uses that username');
      if (p.password && p.password.length < 10) fail('The super admin password needs at least 10 characters');
      plat.admin.username = u; if (p.password) plat.admin.password = p.password; plat.admin.pv += 1;
      savePlat(); setAdmin(true);
    },
    adminGuestLink(r) { return r.firstTable ? `#g/${r.id}/${r.firstTable.n}/${r.firstTable.key}` : ''; },
    signinUrl() { return 'https://your-restaurant-platform.example'; }
  };
})();
