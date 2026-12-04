/* In-browser demo backend: the same Engine as the server, but the data lives in this
   browser (localStorage) and tabs/frames stay in sync with BroadcastChannel. */
(() => {
  'use strict';
  const E = window.Engine, KEY = 'rt_demo_state_v1';
  const PINS = { owner: '1111', reception: '2222', kitchen: '3333', waiter: '4444' };
  let mem = null;
  const read = () => { try { const v = localStorage.getItem(KEY); if (v) return JSON.parse(v); } catch { /* storage off */ } return mem; };
  const write = (s) => { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or off */ } };
  function fresh() { const s = E.seed(); E.demoData(s); return s; }
  let state = read();
  if (!state || !state.settings) { state = fresh(); write(state); }

  const subs = new Set();
  let bc = null; try { bc = new BroadcastChannel('rt_demo'); } catch { /* old browser */ }
  const notify = () => { for (const f of subs) f(); };
  if (bc) bc.onmessage = () => { state = read() || state; notify(); };
  window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { state = JSON.parse(e.newValue); notify(); } });
  // tidy answered calls even when nobody acts
  setInterval(() => { if (state.tables.some((t) => t.calls.some((c) => c.ack && Date.now() - c.ack > 120000))) { state.tables.forEach((t) => { t.calls = t.calls.filter((c) => !c.ack || Date.now() - c.ack <= 120000); }); notify(); } }, 15000);

  const mine = {}, sess = (r) => mine[r] || null;
  try { for (const r of E.ROLES) localStorage.removeItem('rt_demo_sess_' + r); } catch { /* storage off */ }
  const delay = (v) => new Promise((ok) => setTimeout(() => ok(v), 60));

  window.LocalBackend = {
    mode: 'local',
    hasSession: (r) => sess(r) === state.pins[r],
    async login(role, pin) {
      await delay();
      if (!E.ROLES.includes(role) || String(pin) !== state.pins[role]) throw new Error('Wrong PIN');
      mine[role] = String(pin);
    },
    async logout(role) { delete mine[role]; },
    async publicInfo() { return { settings: state.settings, links: state.tables.map((t) => ({ n: t.n, key: t.key })) }; },
    connect(actor, onState, onStatus, onAuth) {
      const f = () => {
        if (actor.role !== 'customer' && sess(actor.role) !== state.pins[actor.role]) { subs.delete(f); onAuth(); return; }
        onState(JSON.parse(JSON.stringify(E.view(state, actor))));
      };
      subs.add(f); onStatus(true); setTimeout(f, 0);
      return () => subs.delete(f);
    },
    async act(actor, type, p) {
      await delay();
      if (actor.role !== 'customer' && sess(actor.role) !== state.pins[actor.role]) { const e = new Error('Please log in again'); e.auth = true; throw e; }
      const { state: next, result } = E.run(state, actor, type, p || {});
      state = next; write(state);
      if (type === 'setPins' && result?.changed) for (const r of result.changed) if (r !== actor.role) delete mine[r];
      if (type === 'setPins' && result?.changed?.includes(actor.role)) mine[actor.role] = state.pins[actor.role];
      notify(); bc?.postMessage(1);
      return result;
    },
    guestUrl(t) { return `${state.settings.siteUrl || 'https://your-restaurant.example'}/t/${t.n}?k=${t.key}`; },
    guestLink(t) { return `#table-${t.n}-${t.key}`; },
    canPrint: false,
    reset() { state = fresh(); write(state); for (const r of E.ROLES) delete mine[r]; bc?.postMessage(1); location.hash = ''; location.reload(); }
  };
  void PINS;
})();
