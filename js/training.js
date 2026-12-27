/* The live training: one exercise at a time, set by set. The running workout is a document with end: null, so it survives a reload. */
window.Training = (() => {
  const { h, icon, svg, DAY, weight, lib, sheet, ask, toast, hold, show } = UI, S = GymStore, L = GymLogic;
  let lock = null, timer = null, clock = 0, cur = null, showing = null;
  const awake = async on => { try { if (on && !lock && 'wakeLock' in navigator) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!on) { await lock?.release(); lock = null; } } catch { lock = null; } };
  function start(day) {
    GymSound.unlock(); let w = S.live(); if (w && w.day !== day) w = null;
    if (!w) { const t = Date.now(); w = { id: 'w' + t.toString(36), day, start: t, end: null, sets: [] }; S.putWorkout(w); }
    UI.local.set('spot', null); location.hash = 'training';
  }
  const plan = e => lib(e)?.sets || 3, high = e => lib(e)?.reps?.[1] || 12;

  function screen() {
    const live = S.live(); if (!live) return { el: h('div', { class: 'empty', style: 'padding-top:30vh' }, h('h1', {}, 'Kein Training offen'), h('a', { class: 'btn', href: '#heute' }, 'Zurück')) };
    const id = live.id, W = () => S.workout(id), list = () => S.exercises(live.day), of = ex => (W()?.sets || []).filter(s => s.ex === ex), past = () => S.workouts().filter(w => w.end && w.id !== id);
    if (!list().length) return { el: h('div', { class: 'empty', style: 'padding-top:30vh' }, h('h1', {}, 'Keine Übungen'), h('a', { class: 'btn', href: '#plan' }, 'Zum Plan')) };
    const spot = UI.local.get('spot', null); cur = list().find(e => e.id === spot?.ex)?.id || list().find(e => of(e.id).length < plan(e))?.id || list()[0].id; showing = null;
    let kg = 0, reps = 0;
    const dots = h('div', { class: 'dots' }), pic = h('div', {}), rest = h('div', { class: 'rest' }), media = h('div', { class: 'media' }, pic, rest), name = h('h1', {}), goal = h('p', { class: 'soft' }), why = h('div', {}), sets = h('div', { class: 'sets' }), time = h('b', {}), vk = h('button', { class: 'v', 'aria-label': 'Gewicht eintippen', onclick: typeKg }), vr = h('div', { class: 'v' }), main = h('button', { class: 'btn', onclick: log }), second = h('button', { class: 'btn line', onclick: () => step(1) }, 'Nächste Übung');
    const E = () => S.exercise(cur), step = d => { const l = list(), i = l.findIndex(e => e.id === cur); go(l[(i + d + l.length) % l.length].id); };
    const box = (v, minus, plus, a, b) => h('div', { class: 'k' }, hold(h('button', { 'aria-label': a }, icon('minus')), minus), v, hold(h('button', { 'aria-label': b }, icon('plus')), plus));
    const el = h('div', { class: 'live' }, h('header', {}, h('a', { class: 'sq', href: '#heute', 'aria-label': 'Training verkleinern' }, icon('down')), time, h('button', { class: 'link', style: 'padding:0 12px', onclick: finish }, 'Beenden')), dots, media, h('div', { class: 'now' }, name, goal, why), sets,
      h('div', { class: 'two' }, box(vk, () => { kg = Math.max(0, Math.round((kg - (E().step || 2.5)) * 100) / 100); GymSound.tap(); paint(); }, () => { kg = Math.round((kg + (E().step || 2.5)) * 100) / 100; GymSound.tap(); paint(); }, 'Weniger Gewicht', 'Mehr Gewicht'), box(vr, () => { reps = Math.max(1, reps - 1); GymSound.tap(); paint(); }, () => { reps++; GymSound.tap(); paint(); }, 'Weniger Wiederholungen', 'Mehr Wiederholungen')), h('div', { class: 'go' }, main, second));

    function prefill() { const e = E(), mine = of(cur), last = L.lastSets(cur, past()); kg = mine.length ? mine.at(-1).kg : e.kg ?? 0; const old = last?.sets?.[mine.length] || last?.sets?.at(-1); reps = mine.length && !old ? mine.at(-1).reps : old && old.kg === kg ? old.reps : high(e); }
    function paint() {
      const e = E(); if (!e) return; const mine = of(cur), l = lib(e), n = plan(e), s = L.suggest(e, past(), GymLib);
      const all = list(); dots.replaceChildren(...all.map(x => { const c = of(x.id).length, p = plan(x), on = x.id === cur, share = Math.min(1, c / p), C = 2 * Math.PI * 12; return h('button', { 'aria-label': `${x.name}, ${c} von ${p} Sätzen`, 'aria-current': on ? 'true' : null, onclick: () => go(x.id) }, svg(`<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="12" fill="none" stroke="#2c2c30" stroke-width="2"/><circle cx="15" cy="15" r="12" fill="none" stroke="#f6f4ef" stroke-width="2" stroke-dasharray="${C * share} ${C}" transform="rotate(-90 15 15)"/>${share >= 1 ? '<path fill="#f6f4ef" d="M15 5.500l2 7.500 7.500 2-7.500 2-2 7.500-2-7.500-7.500-2 7.500-2z"/>' : ''}${on ? '<circle cx="15" cy="15" r="4" fill="#ff3b30"/>' : ''}</svg>`)); }));
      name.textContent = e.name; goal.textContent = l ? `${n} Sätze, ${l.reps[0]} bis ${l.reps[1]} Wdh.` : `${n} Sätze`;
      why.replaceChildren(...(mine.length ? [] : [h('p', { class: 'small' }, s.reason, s.kg != null && s.kg !== kg && s.kind !== 'start' ? h('button', { class: 'link', style: 'margin-left:6px', onclick: () => { kg = s.kg; paint(); } }, L.fmt(s.kg) + ' kg nehmen') : null)]));
      sets.replaceChildren(...mine.map((x, i) => h('button', { 'aria-label': `Satz ${i + 1} ändern`, onclick: () => fix(x) }, `${L.fmt(x.kg)} × ${x.reps}`)), ...Array.from({ length: Math.max(0, n - mine.length) }, (_, i) => h('span', { class: i ? '' : 'next' }, `Satz ${mine.length + i + 1}`)));
      const kt = L.fmt(kg); vk.className = 'v' + (kt.length + (e.pair ? 3 : 0) > 5 ? ' long' : ''); vk.replaceChildren((e.pair ? '2×' : '') + kt, h('small', {}, 'kg')); vr.replaceChildren(String(reps), h('small', {}, 'Wdh.'));
      const full = mine.length >= n, end = all.every(x => of(x.id).length >= plan(x)); main.textContent = end ? 'Training beenden' : full ? 'Nächste Übung' : `Satz ${mine.length + 1} fertig`; main.onclick = null; second.textContent = full ? 'Noch einen Satz' : 'Überspringen'; second.style.display = all.length > 1 || full ? '' : 'none'; mode = end ? 'end' : full ? 'next' : 'log';
      if (showing !== cur) { showing = cur; const t = l?.tempo || [3, 1, 1, 1]; show(pic, e.motion, { red: l ? [l.muscles.primary, l.muscles.secondary] : [[], []], tempo: [Math.max(t[0], 1), Math.max(t[1], .3), Math.max(t[2], .8), Math.max(t[3], .3)], label: e.name + ' in 3D' }); dots.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    }
    let mode = 'log';
    function log() { if (mode === 'end') return finish(); if (mode === 'next') return next(); add(); }
    second.onclick = () => { if (mode === 'log') step(1); else add(); };
    function next() { const l = list(), i = l.findIndex(e => e.id === cur), open = [...l.slice(i + 1), ...l.slice(0, i)].find(e => of(e.id).length < plan(e)); if (open) go(open.id); else finish(); }
    function go(x) { cur = x; keep(); prefill(); paint(); }
    const keep = () => UI.local.set('spot', { ex: cur, rest: timer?.endAt || null, total: timer?.total || null, label: timer?.label || '' });
    async function add() {
      const e = E(), w = W(); if (!w || !e) return; if (!kg) { const v = await Screens.number(e.name, e.kg, e.pair ? 'kg pro Seite' : 'kg'); if (v == null) return; kg = v; }
      GymSound.unlock(); GymSound.set(); GymSound.buzz?.(18); S.putWorkout({ ...w, sets: [...w.sets, { ex: cur, kg, reps, at: Date.now() }] });
      const from = e.kg, more = from == null || kg > from; if (more) S.putExercise(L.setWeight(e, kg, Date.now()));           // a heavier set is the new weight
      const mine = of(cur).length, n = plan(e), done = mine >= n; if (done) { const l = list(), i = l.findIndex(x => x.id === cur), nx = [...l.slice(i + 1), ...l.slice(0, i)].find(x => of(x.id).length < plan(x)); if (nx) { pause(lib(e)?.rest || 90, 'Gleich: ' + nx.name); cur = nx.id; } } else pause(lib(e)?.rest || 90, `Danach Satz ${mine + 1} von ${n}`);
      keep(); prefill(); paint(); if (more) await GymParty.record({ name: e.name, from, to: kg, pair: e.pair });
    }
    function pause(sec, label) { timer.label = label; media.classList.add('resting'); UI.stage?.pause(); timer.start(sec, label); }
    const over = () => { media.classList.remove('resting'); UI.stage?.play(); keep(); };
    function fix(x) { sheet('Satz ändern', close => { let k = x.kg, r = x.reps; const a = h('div', { class: 'v' }), b = h('div', { class: 'v' }), f = () => { a.replaceChildren(L.fmt(k), h('small', {}, 'kg')); b.replaceChildren(String(r), h('small', {}, 'Wdh.')); }; f(); const put = fn => { const w = W(); S.putWorkout({ ...w, sets: fn(w.sets) }); close(); prefill(); paint(); }, is = s => s.at === x.at && s.ex === x.ex; return [h('div', { class: 'two', style: 'padding:0 0 18px' }, box(a, () => { k = Math.max(0, k - E().step); f(); }, () => { k += E().step; f(); }, 'Weniger Gewicht', 'Mehr Gewicht'), box(b, () => { r = Math.max(1, r - 1); f(); }, () => { r++; f(); }, 'Weniger', 'Mehr')), h('div', { class: 'stack' }, h('button', { class: 'btn', onclick: () => put(s => s.map(q => is(q) ? { ...q, kg: k, reps: r } : q)) }, 'Speichern'), h('button', { class: 'btn danger', onclick: () => put(s => s.filter(q => !is(q))) }, 'Satz löschen'))]; }); }
    async function typeKg() { const e = E(), v = await Screens.number(e.name, kg, e.pair ? 'kg pro Seite' : 'kg'); if (v != null) { kg = v; paint(); } }
    async function finish() {
      const w = W(); if (!w) return; const missing = list().filter(e => of(e.id).length < plan(e)).length;
      if (!w.sets.length) { if (await ask('Training verwerfen?', 'Du hast noch keinen Satz eingetragen.', 'Verwerfen', true)) { S.dropWorkout(id); location.hash = 'heute'; } return; }
      if (missing && !(await ask('Training beenden?', missing === 1 ? 'Eine Übung ist noch offen. Zählt trotzdem.' : `${missing} Übungen sind noch offen. Zählt trotzdem.`, 'Beenden'))) return;
      const exs = S.exercises(), before = past(), r0 = L.rank(exs, before), b0 = new Set(L.badges(exs, before).filter(b => b.done).map(b => b.id)), end = { ...w, end: Date.now() }, sum = L.summary(end, exs, before), top = Math.max(0, ...before.map(x => L.volume(x, exs)));
      timer?.stop(); media.classList.remove('resting'); S.putWorkout(end); const all = S.workouts().filter(x => x.end), week = L.week(all), ex = k => S.exercise(k);
      const recs = sum.records.filter(r => r.type === 'weight').map(r => ({ name: ex(r.ex)?.name, ex: r.ex, from: r.old, to: r.value, pair: ex(r.ex)?.pair })), best = before.length && sum.volume > top ? true : sum.best ? { name: ex(sum.best.ex)?.name, kg: sum.best.kg, reps: sum.best.reps, pair: ex(sum.best.ex)?.pair } : undefined;
      UI.leave(); await GymParty.finish({ day: end.day, sets: end.sets, volume: sum.volume, minutes: sum.minutes, records: recs, best, weekCount: week.count, goal: week.goal });
      const r1 = L.rank(exs, all); if (r1.level > r0.level) await GymParty.rank(r1); for (const b of L.badges(exs, all).filter(b => b.done && !b0.has(b.id)).slice(0, 3)) await GymParty.badge(b);
      UI.local.set('spot', null); location.hash = 'heute';
    }
    prefill();
    return { el, full: true,
      enter() { timer = GymTimer.mount(rest, { onTick: s => { if (s <= 3) GymSound.tick(); }, onDone: ev => { if (!ev.skipped && ev.late < 5000) { GymSound.done(); GymSound.buzz?.([60, 60, 60]); } over(); } }); paint(); const left = spot?.rest ? (spot.rest - Date.now()) / 1000 : 0; if (left > 2) { timer.label = spot.label; media.classList.add('resting'); timer.start(left, spot.label, spot.total); setTimeout(() => UI.stage?.pause(), 0); }
        const tick = () => { const m = Math.floor((Date.now() - live.start) / 60000); time.textContent = m < 1 ? DAY[live.day] : `${DAY[live.day]}, ${m} min`; }; tick(); clock = setInterval(tick, 10000); awake(true); },
      update() { if (!W()) { location.hash = 'heute'; return; } paint(); }, leave() { keep(); clearInterval(clock); timer?.destroy(); timer = null; awake(false); } };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && location.hash === '#training') awake(true); });
  return { start, screen };
})();
