/* The live training: one exercise at a time, set by set. The running workout is a document with end: null, so it survives a reload. */
window.Training = (() => {
  const { h, icon, DAY, lib, sheet, ask, hold, show } = UI, S = GymStore, L = GymLogic;
  let lock = null, timer = null, clock = 0, cur = null, showing = null;
  const awake = async on => { try { if (on && !lock && 'wakeLock' in navigator) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!on) { await lock?.release(); lock = null; } } catch { lock = null; } };
  function start(day) {
    GymSound.unlock(); let w = S.live(); if (w && w.day !== day) w = null;
    if (!w) { const t = Date.now(); w = { id: 'w' + t.toString(36), day, start: t, end: null, sets: [] }; S.putWorkout(w); }
    UI.local.set('spot', null); location.hash = 'training';
  }
  const plan = e => lib(e)?.sets || 3, high = e => lib(e)?.reps?.[1] || 12;

  const box = (v, minus, plus, a, b) => h('div', { class: 'tr-k' }, hold(h('button', { 'aria-label': a }, icon('minus')), minus), v, hold(h('button', { 'aria-label': b }, icon('plus')), plus));

  function screen() {
    const live = S.live(); if (!live) return { el: h('div', { class: 'empty', style: 'padding-top:30vh' }, h('h1', {}, 'Kein Training offen'), h('a', { class: 'btn', href: '#heute' }, 'Zurück')) };
    const id = live.id, W = () => S.workout(id), list = () => S.exercises(live.day), of = ex => (W()?.sets || []).filter(s => s.ex === ex), past = () => S.workouts().filter(w => w.end && w.id !== id);
    if (!list().length) return { el: h('div', { class: 'empty', style: 'padding-top:30vh' }, h('h1', {}, 'Keine Übungen'), h('a', { class: 'btn', href: '#plan' }, 'Zum Plan')) };
    const spot = UI.local.get('spot', null); cur = list().find(e => e.id === spot?.ex)?.id || list().find(e => of(e.id).length < plan(e))?.id || list()[0].id; showing = null;
    let kg = 0, reps = 0, mode = 'log', closed = false, busy = false, loggedAt = 0, rule = null;
    const E = () => S.exercise(cur), size = e => e.step || 2.5, round = v => Math.round(v * 100) / 100, step = d => { const l = list(), i = l.findIndex(e => e.id === cur); go(l[(i + d + l.length) % l.length].id); };
    const bar = h('nav', { class: 'tr-bar', 'aria-label': 'Übungen' }), pic = h('div', { class: 'tr-stage' }), rest = h('div', { class: 'tr-rest' }), time = h('b', {}), face = h('div', { class: 'tr-face' }), title = h('h1', {}), goal = h('p', {}), why = h('div', { class: 'tr-why' }), sets = h('div', { class: 'tr-sets' }), scale = h('div', { class: 'tr-scale' }), pulse = h('i', { class: 'tr-pulse', 'aria-hidden': 'true' });
    const vk = h('button', { class: 'v', 'aria-label': 'Gewicht eintippen', onclick: typeKg }), vr = h('div', { class: 'v' }), main = h('button', { class: 'btn tr-main', onclick: log }), secondText = h('span', {}), second = h('button', { class: 'btn line tr-skip', onclick: () => { if (mode === 'log') step(1); else add(); } });
    const el = h('div', { class: 'tr tr-screen' }, pulse,
      h('div', { class: 'tr-view' }, pic, rest, h('header', {}, h('a', { class: 'sq', href: '#heute', 'aria-label': 'Training verkleinern' }, icon('down')), time, h('button', { class: 'tr-end', onclick: finish }, 'Beenden')), bar),
      h('div', { class: 'tr-now' }, h('button', { class: 'tr-name', 'aria-haspopup': 'dialog', onclick: choose }, face, h('span', { class: 'tr-text' }, title, goal), h('span', { class: 'tr-all' }, 'Alle')), why), sets,
      h('div', { class: 'tr-dials' }, box(vk, () => dial(-1), () => dial(1), 'Weniger Gewicht', 'Mehr Gewicht'), scale, box(vr, () => { reps = Math.max(1, reps - 1); GymSound.tap(); values(); }, () => { reps++; GymSound.tap(); values(); }, 'Weniger Wiederholungen', 'Mehr Wiederholungen')),
      h('div', { class: 'tr-go' }, main, second));
    const dial = d => { kg = Math.max(0, round(kg + d * size(E()))); GymSound.tap(); values(); };
    const resting = () => el.classList.contains('resting');

    function prefill() { const e = E(), mine = of(cur), last = L.lastSets(e, past()); kg = mine.length ? mine.at(-1).kg : e.kg ?? 0; const old = last?.sets?.[mine.length] || last?.sets?.at(-1); reps = mine.length && !old ? mine.at(-1).reps : old && old.kg === kg ? old.reps : high(e); }
    // only the numbers: cheap enough to run while the ruler moves
    function values(byRuler) {
      const e = E(); if (!e) return; const n = plan(e), c = of(cur).length, l = lib(e);
      vk.replaceChildren(...(e.pair ? [h('i', {}, '2 ×')] : []), L.fmt(kg), h('small', {}, 'kg')); vr.replaceChildren(String(reps), h('small', {}, 'Wdh.')); if (!byRuler) rule?.set(kg);
      goal.textContent = resting() ? `${c ? 'Danach' : 'Nächste Übung,'} Satz ${c + 1}${c < n ? ' von ' + n : ''}: ${e.pair ? '2 × ' : ''}${L.fmt(kg)} kg × ${reps}` : l ? `${n} Sätze, ${l.reps[0]} bis ${l.reps[1]} Wdh.` : `${n} Sätze`;
    }
    function paint() {
      const e = E(); if (!e) return; const all = list(), mine = of(cur), l = lib(e), n = plan(e), s = L.suggest(e, past(), GymLib), fresh = showing !== cur;
      bar.replaceChildren(...all.map(x => { const c = of(x.id).length, p = plan(x); return h('button', { 'aria-label': `${x.name}, ${c} von ${p} Sätzen`, 'aria-current': x.id === cur ? 'true' : null, onclick: () => go(x.id) }, h('i', {}, h('b', { style: `transform:scaleX(${Math.min(1, c / p)})` }))); }));
      title.textContent = e.name; title.className = e.name.length > 17 ? 'long' : '';
      why.replaceChildren(...(mine.length ? [] : [h('p', {}, s.reason), s.kg != null && s.kg !== e.kg && s.kind !== 'start' ? h('button', { class: 'chip', onclick: () => { kg = s.kg; values(); } }, L.fmt(s.kg) + ' kg') : null].filter(Boolean)));
      sets.replaceChildren(...mine.map((x, i) => h('button', { 'aria-label': `Satz ${i + 1}, ${L.fmt(x.kg)} Kilo mal ${x.reps}, ändern`, onclick: () => fix(x) }, h('b', {}, L.fmt(x.kg)), `× ${x.reps}`)), ...Array.from({ length: Math.max(0, n - mine.length) }, (_, i) => h('span', { class: i ? '' : 'next', 'aria-label': `Satz ${mine.length + i + 1} offen` }, h('b', {}, String(mine.length + i + 1)))));
      const full = mine.length >= n, end = all.every(x => of(x.id).length >= plan(x)); mode = end ? 'end' : full ? 'next' : 'log';
      main.textContent = end ? 'Training beenden' : full ? 'Nächste Übung' : `Satz ${mine.length + 1} fertig`; secondText.textContent = full ? 'Noch ein Satz' : 'Überspringen'; second.replaceChildren(icon(full ? 'plus' : 'next'), secondText); second.hidden = !(all.length > 1 || full);
      if (fresh) {
        showing = cur; const t = l?.tempo || [3, 1, 1, 1]; rule = UI.ruler({ value: kg, step: size(e), label: 'Gewicht', onInput: v => { kg = v; values(true); }, onDone: v => rule?.set(v, true) }); scale.replaceChildren(rule.el); scale.style.setProperty('--w', Math.ceil(400 / size(e)) * 14 + 2 + 'px'); face.replaceChildren(UI.pic(e.motion, '_s'));
        const o = { far: 1.12, lift: -.03, red: l ? [l.muscles.primary, l.muscles.secondary] : [[], []], tempo: [Math.max(t[0], 1), Math.max(t[1], .3), Math.max(t[2], .8), Math.max(t[3], .3)], label: e.name + ' in 3D', get play() { return !timer?.running; } }; pic.querySelectorAll('.poster').forEach(p => p.remove()); show(pic, e.motion, o);
        const on = bar.querySelector('[aria-current]'); if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
      }
      values();
    }
    // the moment a set is done: the mark jumps, one red wave
    function hit(i, moved) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      pulse.animate([{ opacity: 0, transform: 'scale(.35)' }, { opacity: 1, transform: 'scale(.8)', offset: .22 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.3,1)' });
      const spring = { duration: 560, easing: 'cubic-bezier(.3,1.5,.5,1)' };
      if (moved) bar.children[i]?.firstChild.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(4)', offset: .3 }, { transform: 'scaleY(1)' }], spring); else sets.children[i]?.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.22)', offset: .4 }, { transform: 'scale(1)' }], spring);
    }
    function choose() { sheet('Übungen', close => h('div', { class: 'tr tr-list' }, list().map(x => { const c = of(x.id).length, p = plan(x); return h('button', { 'aria-current': x.id === cur ? 'true' : null, onclick: () => { close(); go(x.id); } }, UI.pic(x.motion, '_s'), h('b', {}, x.name), h('span', { class: c >= p ? 'ok' : '' }, c >= p ? icon('check') : `${c} von ${p}`)); }))); }
    function log() { if (Date.now() - loggedAt < 700) return; if (mode === 'end') return finish(); if (mode === 'next') return next(); add(); }
    function next() { const l = list(), i = l.findIndex(e => e.id === cur), open = [...l.slice(i + 1), ...l.slice(0, i)].find(e => of(e.id).length < plan(e)); if (open) go(open.id); else finish(); }
    function go(x) { cur = x; keep(); prefill(); paint(); }
    const keep = () => closed || UI.local.set('spot', { ex: cur, rest: timer?.endAt || null, total: timer?.total || null, label: timer?.label || '' });
    async function add() {
      const e = E(); if (!W() || !e || busy) return; if (!kg) { const v = await Screens.number(e.name, e.kg, e.pair ? 'kg pro Seite' : 'kg'); if (v == null || closed) return; kg = v; }
      const w = W(); if (!w) return; loggedAt = Date.now(); const row = list().findIndex(x => x.id === cur);
      GymSound.unlock(); GymSound.set(); GymSound.buzz?.([26, 40, 60]); S.putWorkout({ ...w, sets: [...w.sets, { ex: cur, kg, reps, at: Date.now() }] });
      const from = e.kg, more = from == null || kg > from; if (more) S.putExercise(L.setWeight(e, kg, Date.now()));           // a heavier set is the new weight
      const mine = of(cur).length, n = plan(e), done = mine >= n; if (done) { const l = list(), i = l.findIndex(x => x.id === cur), nx = [...l.slice(i + 1), ...l.slice(0, i)].find(x => of(x.id).length < plan(x)); if (nx) { pause(lib(e)?.rest || 90, 'Gleich: ' + nx.name); cur = nx.id; } else if (timer.running) { timer.stop(); over(); } }          // all done: nothing left to rest for
        else pause(lib(e)?.rest || 90, `Danach Satz ${mine + 1} von ${n}`);
      const moved = cur !== e.id; keep(); prefill(); paint(); hit(moved ? row : mine - 1, moved); if (more) await GymParty.record({ name: e.name, from, to: kg, pair: e.pair });
    }
    function pause(sec, label) { timer.label = label; el.classList.add('resting'); UI.stage?.pause(); timer.start(sec, 'Pause'); }
    const over = () => { el.classList.remove('resting'); UI.stage?.play(); keep(); values(); };
    function fix(x) {
      const e = S.exercise(x.ex), is = q => q.at === x.at && q.ex === x.ex; sheet('Satz ändern', close => {
        let k = x.kg, r = x.reps; const a = h('div', { class: 'v' }), b = h('div', { class: 'v' }), f = () => { a.replaceChildren(...(e?.pair ? [h('i', {}, '2 ×')] : []), L.fmt(k), h('small', {}, 'kg')); b.replaceChildren(String(r), h('small', {}, 'Wdh.')); }; f();
        const put = fn => { const w = W(); if (w) S.putWorkout({ ...w, sets: fn(w.sets) }); close(); prefill(); paint(); };
        return [h('div', { class: 'tr tr-dials tr-fix' }, box(a, () => { k = Math.max(0, round(k - size(e || {}))); f(); }, () => { k = round(k + size(e || {})); f(); }, 'Weniger Gewicht', 'Mehr Gewicht'), box(b, () => { r = Math.max(1, r - 1); f(); }, () => { r++; f(); }, 'Weniger Wiederholungen', 'Mehr Wiederholungen')),
          h('div', { class: 'stack' }, h('button', { class: 'btn', onclick: () => put(l => l.map(q => is(q) ? { ...q, kg: k, reps: r } : q)) }, 'Speichern'), h('button', { class: 'btn danger', onclick: () => put(l => l.filter(q => !is(q))) }, 'Satz löschen'))];
      });
    }
    async function typeKg() { const e = E(), v = await Screens.number(e.name, kg, e.pair ? 'kg pro Seite' : 'kg'); if (v != null) { kg = v; values(); } }
    async function finish() {
      const w = W(); if (!w || w.end || busy) return; const missing = list().filter(e => of(e.id).length < plan(e)).length;
      if (!w.sets.length) { if (await ask('Training verwerfen?', 'Du hast noch keinen Satz eingetragen.', 'Verwerfen', true)) { closed = true; UI.local.set('spot', null); S.dropWorkout(id); location.hash = 'heute'; } return; }
      if (missing && !(await ask('Training beenden?', missing === 1 ? 'Eine Übung ist noch offen. Zählt trotzdem.' : `${missing} Übungen sind noch offen. Zählt trotzdem.`, 'Beenden'))) return;
      if (busy) return; busy = closed = true;
      const exs = S.exercises(), before = past(), r0 = L.rank(exs, before), b0 = new Set(L.badges(exs, before).filter(b => b.done).map(b => b.id)), end = { ...w, end: Date.now() }, sum = L.summary(end, exs, before), top = Math.max(0, ...before.map(x => L.volume(x, exs)));
      timer?.stop(); el.classList.remove('resting'); S.putWorkout(end); const all = S.workouts().filter(x => x.end), week = L.week(all), ex = k => S.exercise(k);
      const recs = sum.records.filter(r => r.type === 'weight').map(r => ({ name: ex(r.ex)?.name, ex: r.ex, from: r.old, to: r.value, pair: ex(r.ex)?.pair })), best = before.length && sum.volume > top ? true : sum.best ? { name: ex(sum.best.ex)?.name, kg: sum.best.kg, reps: sum.best.reps, pair: ex(sum.best.ex)?.pair } : undefined;
      UI.local.set('spot', null); UI.leave();
      try {
        await GymParty.finish({ day: end.day, sets: end.sets, volume: sum.volume, minutes: sum.minutes, records: recs, best, weekCount: week.count, goal: week.goal });
        const r1 = L.rank(exs, all); if (r1.level > r0.level) await GymParty.rank(r1); for (const b of L.badges(exs, all).filter(b => b.done && !b0.has(b.id)).slice(0, 3)) await GymParty.badge(b);
      } catch (e) { console.warn('party', e); }          // the workout is saved, so always go home
      location.hash = 'heute';
    }
    prefill();
    return { el, full: true,
      enter() { timer = GymTimer.mount(rest, { onTick: s => { if (s <= 3) GymSound.tick(); }, onDone: ev => { if (!ev.skipped && ev.late < 5000) { GymSound.done(); GymSound.buzz?.([60, 60, 60]); } over(); } }); paint(); const left = spot?.rest ? (spot.rest - Date.now()) / 1000 : 0; if (left > 2) { timer.label = spot.label; el.classList.add('resting'); values(); timer.start(left, 'Pause', spot.total); setTimeout(() => UI.stage?.pause(), 0); }
        const tick = () => { const m = Math.floor((Date.now() - live.start) / 60000); time.textContent = m < 1 ? DAY[live.day] : `${DAY[live.day]}, ${m} min`; }; tick(); clock = setInterval(tick, 10000); awake(true); },
      update() { if (!W()) { location.hash = 'heute'; return; } paint(); }, leave() { keep(); clearInterval(clock); timer?.destroy(); timer = null; awake(false); } };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && location.hash === '#training') awake(true); });
  return { start, screen };
})();
