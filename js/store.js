/* GymStore: the plan and the workouts. Shown at once from this phone's copy, kept in the page's database,
   and every change is written there as soon as it can be reached.
   exercises/{id} and workouts/{id}, one document each. Nothing is ever written unless the person changed it. */
window.GymStore = (() => {
  const KEY = 'gym.copy.1', OPEN = 'gym.open.1', kinds = ['exercises', 'workouts'];
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const copy = read(KEY, null), data = { exercises: copy?.exercises || {}, workouts: copy?.workouts || {} };
  const open = read(OPEN, {});            // changes that the database has not confirmed yet: path -> document or null
  const seen = { exercises: false, workouts: false }, busy = new Set(), hear = new Set();
  const solo = !window.claude;            // opened outside of Claude: this browser is the only place that keeps the data
  let db = null, state = copy ? 'copy' : 'loading', timer = 0, tries = 0, saveT = 0;

  const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
  const equal = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  const save = () => { clearTimeout(saveT); saveT = 0; keep(KEY, data); };
  const later = () => { if (!saveT) saveT = setTimeout(save, 150); };
  const tell = why => hear.forEach(f => { try { f(why); } catch (e) { console.error(e); } });
  const setState = s => { if (s !== state) { state = s; tell('state'); } };

  function put(kind, id, value) {
    if (solo) { const c = read(KEY, null); if (c) { data.exercises = c.exercises || {}; data.workouts = c.workouts || {}; } }
    if (value === null) delete data[kind][id]; else data[kind][id] = value;
    if (solo) { const ok = keep(KEY, data); tell('own'); if (!ok) setState('full'); return; }
    open[kind + '/' + id] = value; keep(OPEN, open); later(); tell('own'); flush();
  }
  async function send(path) {
    const value = open[path]; busy.add(path);
    try {
      if (value === null) await db.doc(path).delete(); else await db.doc(path).set(value);
      tries = 0; if (open[path] === value) { delete open[path]; keep(OPEN, open); }
      busy.delete(path); if (path in open) send(path); else if (!Object.keys(open).length) setState('ready');
    } catch (e) {
      busy.delete(path);
      if (e?.code === 'invalid_argument') { console.error(path, e); setState('readonly'); return; }
      setState(e?.code === 'quota_exceeded' ? 'full' : 'waiting'); clearTimeout(timer); timer = setTimeout(flush, Math.min(60000, 2000 * 2 ** tries++) + Math.random() * 800);
    }
  }
  function flush() { if (db) for (const path in open) if (seen[path.split('/')[0]] && !busy.has(path)) send(path); }

  function listen(kind, query) {
    query.onSnapshot(snap => {
      const sure = !snap.metadata?.fromCache; if (!sure && !snap.docs.length) return;
      const next = {}; for (const d of snap.docs) next[d.id] = JSON.parse(JSON.stringify(d.data()));
      for (const path in open) { const [k, id] = path.split('/'); if (k === kind) { if (open[path] === null) delete next[id]; else next[id] = open[path]; } }
      if (sure) { seen[kind] = true; clearTimeout(slow); }
      const same = equal(next, data[kind]);
      data[kind] = next; later(); if (seen.exercises && seen.workouts && state !== 'waiting') state = 'ready';
      if (!same || sure) tell(same ? 'state' : 'remote'); flush();
    }, e => { console.warn('db', kind, e?.code); clearTimeout(slow); setState(state === 'loading' ? 'offline' : 'waiting'); });
  }
  let slow = 0;
  async function start() {
    if (solo) { state = 'local'; navigator.storage?.persist?.().catch(() => {}); tell('remote'); return; }
    slow = setTimeout(() => setState(copy ? 'waiting' : 'offline'), 10000);
    try { db = window.claude?.use ? await claude.use('db') : null; } catch { db = null; }
    if (!db) { clearTimeout(slow); setState('local'); return; }
    listen('exercises', db.collection('exercises')); listen('workouts', db.collection('workouts').orderBy('start', 'desc').limit(600));
  }
  addEventListener('online', () => { tries = 0; flush(); }); if (!solo) addEventListener('pagehide', save);
  // several tabs of the same browser: always show what was saved last, never write an old state over it
  const fresh = () => { const c = read(KEY, null); if (c && !equal(c, data)) { data.exercises = c.exercises || {}; data.workouts = c.workouts || {}; tell('remote'); } };
  if (solo) { addEventListener('storage', e => { if (e.key === KEY) fresh(); }); addEventListener('pageshow', fresh); }
  document.addEventListener('visibilitychange', () => { if (solo) { if (!document.hidden) fresh(); } else if (document.hidden) save(); else flush(); });

  const backup = () => JSON.stringify({ gym: 1, exercises: Object.values(data.exercises), workouts: Object.values(data.workouts) });
  function restore(text) {          // adds or replaces by id, never deletes. Returns how many came in, or null if the text is no backup
    let j; try { j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { return null; }
    const id = v => typeof v === 'string' && /^[\w-]{1,80}$/.test(v), num = v => typeof v === 'number' && Number.isFinite(v), day = v => v === 'push' || v === 'pull';
    if (j?.gym !== 1 || !Array.isArray(j.exercises) || !Array.isArray(j.workouts)) return null;
    const ex = j.exercises.filter(e => id(e?.id) && typeof e.name === 'string' && day(e.day) && Array.isArray(e.history) && (e.kg === null || num(e.kg))), ws = j.workouts.filter(w => id(w?.id) && day(w.day) && num(w.start) && Array.isArray(w.sets));
    ex.forEach(e => put('exercises', e.id, e)); ws.forEach(w => put('workouts', w.id, w)); return { exercises: ex.length, workouts: ws.length };
  }

  const list = kind => Object.values(data[kind]);
  return {
    start, backup, restore, solo, on: f => { hear.add(f); return () => hear.delete(f); }, get state() { return state; }, get open() { return Object.keys(open).length; },
    // with a day: what is in the plan. Exercises put aside (off) come only with all, or without a day
    exercises: (day, all) => list('exercises').filter(e => !day || (e.day === day && (all || !e.off))).sort((a, b) => (a.day === b.day ? a.order - b.order : a.day === 'push' ? -1 : 1)),
    exercise: id => data.exercises[id], workouts: () => list('workouts').sort((a, b) => a.start - b.start), workout: id => data.workouts[id],
    live: () => list('workouts').filter(w => !w.end).sort((a, b) => b.start - a.start)[0] || null,
    putExercise: e => put('exercises', e.id, e), dropExercise: id => put('exercises', id, null), putWorkout: w => put('workouts', w.id, w), dropWorkout: id => put('workouts', id, null)
  };
})();
