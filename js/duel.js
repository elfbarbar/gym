/* GymDuel: the live training against yourself, as you were on the last training of the same day.
   Fair at every moment: per exercise only as many sets count as both sides have. Without an earlier training
   with sets the rival is a goal from the plan: sets x lowest reps x the weight at the start.
   Nothing is stored. Everything is worked out from the workouts, so changed sets count at once. */
window.GymDuel = (() => {
  const S = () => window.GymStore, L = () => window.GymLogic, num = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100;
  const good = sets => (Array.isArray(sets) ? sets : []).filter(s => s && num(s.kg) && num(s.reps) && s.reps > 0);
  const LEAST = 4;                        // a training with fewer sets was broken off: no rival, no duel
  const SHARE = .5;                       // at least half of the rival's sets, or the duel does not count
  const lib = ex => { const l = window.GymLib || {}; return l[ex.motion] || l[ex.id] || null; };

  /* ---------- the rules, without any DOM ---------- */
  // the last training of this day before `before`. One that was broken off early is passed over
  function rivalOf(day, before, all) {
    const w = all.filter(x => x.day === day && x.start < before && good(x.sets).length >= LEAST).sort((a, b) => b.start - a.start).slice(0, 6);
    const most = Math.max(0, ...w.map(x => good(x.sets).length)); return w.find(x => good(x.sets).length * 3 >= most) || null;
  }
  // the weight an exercise had when the training began: a heavier set during it must not lift the goal
  function weightAt(ex, t) {
    let kg = null; for (const h of [...(ex.history || []), { kg: ex.kg, at: ex.since }]) if (h && num(h.kg) && (!num(h.at) || h.at < t)) kg = h.kg; return kg;
  }
  function goalSets(plan, mine, t) {
    return plan.flatMap(ex => { const l = lib(ex), kg = weightAt(ex, t) ?? mine.find(s => s.ex === ex.id)?.kg; return num(kg) ? Array.from({ length: l?.sets || 3 }, () => ({ ex: ex.id, kg, reps: l?.reps?.[0] || 8 })) : []; });
  }
  function compare(mine, his, plan, known) {
    const ids = [...new Set([...plan.map(e => e.id), ...mine.map(s => s.ex)])], rows = ids.map(id => {
      const ex = known.get(id), k = ex?.pair ? 2 : 1, a = mine.filter(s => s.ex === id), b = his.filter(s => s.ex === id), n = Math.min(a.length, b.length), sum = l => r2(l.slice(0, n).reduce((v, s) => v + s.kg * s.reps * k, 0));
      return { id, name: ex?.name || 'Gelöschte Übung', pair: !!ex?.pair, mine: a, his: b, n, you: sum(a), him: sum(b) };
    });
    const you = r2(rows.reduce((v, r) => v + r.you, 0)), him = r2(rows.reduce((v, r) => v + r.him, 0)), diff = r2(you - him);
    // exercises that were deleted or put aside since then are not held against you
    return { rows, you, him, diff, side: Math.abs(diff) < .05 ? 0 : Math.sign(diff), n: rows.reduce((v, r) => v + r.n, 0), of: rows.reduce((v, r) => v + r.his.length, 0) };
  }
  function duel(day, sets, start, { all = S().workouts(), exs = S().exercises(), plan } = {}) {
    const known = new Map([...exs, ...(plan || [])].map(e => [e.id, e])), mine = good(sets); plan ??= exs.filter(e => e.day === day && !e.off);
    const w = rivalOf(day, start, all); return { ...compare(mine, w ? good(w.sets) : goalSets(plan, mine, start), plan, known), goal: !w, date: w?.start ?? null, count: mine.length };
  }
  const kg = v => L().fmt(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
  const miss = d => { const p = d.him > 0 ? Math.abs(d.diff) / d.him * 100 : 100, n = Math.round(p); return p < 1 ? 'weniger als 1 % fehlt' : n === 1 ? '1 % fehlt' : L().fmt(n) + ' % fehlen'; };
  const short = ms => new Date(ms).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const sets = n => n === 1 ? '1 Satz' : n + ' Sätze';

  function result(workout, data) {
    if (!workout || !num(workout.start)) return null; const d = duel(workout.day, workout.sets, workout.start, data); if (!d.n) return null;
    const counted = d.n >= LEAST && d.n >= d.of * SHARE, draw = counted && !d.side, win = counted && d.side > 0, who = d.goal ? 'Ziel' : 'Schatten';
    const text = !counted ? `Zu kurz für ein Duell: ${d.n} von ${d.of} ${d.of === 1 ? 'Satz' : 'Sätzen'}.`
      : draw ? (d.goal ? 'Genau im Ziel.' : 'Gleichstand mit deinem Schatten.') : win ? `${kg(d.diff)} kg ${d.goal ? 'über dem Ziel' : 'mehr als dein Schatten'}.` : `${d.goal ? 'Das Ziel bleibt vorn' : 'Der Schatten bleibt vorn'}, ${miss(d)}.`;
    return { win, you: d.you, him: d.him, text, draw, counted, goal: d.goal, date: d.date, who, n: d.n, of: d.of, diff: d.diff };
  }
  function stats(data) {
    const all = data?.all || S().workouts(), exs = data?.exs || S().exercises(); let siege = 0, serie = 0, niederlagen = 0, gleich = 0;
    for (const w of all.slice().sort((a, b) => a.start - b.start)) { if (!w.end) continue; const r = result(w, { all, exs }); if (!r?.counted) continue; if (r.win) { siege++; serie++; } else if (r.draw) gleich++; else { niederlagen++; serie = 0; } }
    return { siege, serie, niederlagen, gleich };
  }
  function rival(day) {
    const all = S().workouts(), live = S().live?.(), w = rivalOf(day, live?.day === day ? live.start : Date.now(), all.filter(x => x.end || x !== all.at(-1)));
    return w ? { date: w.start, volume: L().volume(w, S().exercises()) } : null;
  }

  /* ---------- the bar in the training ---------- */
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // small leads must be visible, big ones must leave room for the other side
  const push = d => .5 + .34 * Math.tanh((d.him > 0 ? d.diff / d.him : d.you > 0 ? 1 : 0) * 7);

  function bar(day, getSets, exercises) {
    const { h } = UI, live = S().live(), start = live?.day === day ? live.start : Date.now(), list = () => (typeof exercises === 'function' ? exercises() : exercises) || S().exercises(day);
    const now = () => duel(day, getSets?.() || [], start, { plan: list().map(e => S().exercise(e.id) || e) });
    const you = h('b', {}, '0'), him = h('b', {}, '0'), who = h('span', {}), say = h('em', {}), fill = h('i', { class: 'gd-you' }), seam = h('i', { class: 'gd-seam' }), track = h('span', { class: 'gd-track' }, fill, seam, say);
    const el = h('button', { type: 'button', class: 'gd-bar', 'aria-haspopup': 'dialog', onclick: () => details(now()) }, h('span', { class: 'gd-top' }, h('span', { class: 'gd-l' }, 'Du ', you, ' kg'), h('span', { class: 'gd-r' }, who, ' ', him, ' kg')), track);
    let old = null, raf = 0, timer = 0, shown = { a: 0, b: 0 };
    const print = (a, b) => { shown = { a, b }; you.textContent = kg(a); him.textContent = kg(b); };
    function word(d) {
      if (!d.count) return d.goal ? `${sets(d.of)} geplant` : `Er hat ${sets(d.of)} gemacht`; if (!d.n) return d.goal ? 'Ohne Gewicht kein Ziel' : 'Neu, kein Vergleich'; if (!d.side) return d.goal ? 'Genau im Ziel' : 'Gleichauf';
      return d.goal ? `${kg(Math.abs(d.diff))} kg ${d.side > 0 ? 'über Ziel' : 'fehlen'}` : `${kg(Math.abs(d.diff))} kg ${d.side > 0 ? 'vorn' : 'zurück'}`;
    }
    function update() {
      const d = now(), s = push(d), first = !old, was = old, moved = first || was.you !== d.you || was.him !== d.him || was.n !== d.n; old = d;
      if (!moved && was.count === d.count && was.of === d.of && was.date === d.date) return;
      who.textContent = d.goal ? 'Ziel' : 'Schatten vom ' + short(d.date);
      el.style.setProperty('--s', s.toFixed(4)); const side = d.n ? d.side : 0; el.dataset.side = side > 0 ? 'you' : side < 0 ? 'him' : 'even';
      clearTimeout(timer); say.textContent = word(d); el.setAttribute('aria-label', `Du ${kg(d.you)} Kilo, ${who.textContent} ${kg(d.him)} Kilo, ${word(d)}. Vergleich öffnen`);
      cancelAnimationFrame(raf); if (first || calm()) { print(d.you, d.him); return; }
      const f = { ...shown }, t0 = performance.now(), run = t => { const p = Math.min(1, Math.max(0, (t - t0) / 620)), q = 1 - (1 - p) ** 4; if (p === 1) return print(d.you, d.him); print(f.a + (d.you - f.a) * q, f.b + (d.him - f.b) * q); if (el.isConnected) raf = requestAnimationFrame(run); }; raf = requestAnimationFrame(run);
      if (d.count <= was.count) return;                 // a set that was changed or deleted is no attack
      const over = d.side > 0 && was.side <= 0 && was.n > 0; seam.animate([{ opacity: 1, filter: 'brightness(3)' }, { opacity: 1, filter: 'brightness(1)' }], { duration: 500 });
      if (over) {
        say.textContent = d.goal ? 'Über dem Ziel' : 'Überholt'; timer = setTimeout(() => { say.textContent = word(d); }, 1700);
        track.animate([{ transform: 'none' }, { transform: 'translateX(9px) scaleY(1.3)', offset: .18 }, { transform: 'translateX(-5px)', offset: .4 }, { transform: 'translateX(2px)', offset: .65 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
        const wave = h('i', { class: 'gd-wave' }); track.append(wave); wave.animate([{ transform: 'translateX(-60%)', opacity: 1 }, { transform: 'translateX(330%)', opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.catch(() => {}).then(() => wave.remove()); window.GymSound?.buzz?.([20, 40, 90]);
      }
    }
    update(); return { el, update };
  }

  // 40 kg × 10, 10, 9 · 35 kg × 12
  function line(l, pair) { const out = []; for (const s of l) { const o = out.at(-1); if (o && o.kg === s.kg) o.r.push(s.reps); else out.push({ kg: s.kg, r: [s.reps] }); } return out.map(o => `${pair ? '2 × ' : ''}${L().fmt(o.kg)} kg × ${o.r.join(', ')}`).join(' · '); }
  function details(d) {
    const { h } = UI, he = d.goal ? 'Ziel' : 'Schatten', st = stats(), side = (name, l, v, top, r, cls) => h('div', { class: 'gd-side ' + cls }, h('span', {}, name), h('i', {}, h('b', { style: `transform:scaleX(${top > 0 ? Math.max(.02, v / top).toFixed(3) : 0})` })), h('p', {}, l.length ? line(l, r.pair) : '–'));
    const order = r => r.n ? 0 : r.mine.length ? 1 : 2;
    return UI.sheet(d.goal ? 'Du gegen dein Ziel' : 'Du gegen deinen Schatten', () => h('div', { class: 'gd-list' },
      h('p', { class: 'soft' }, d.goal ? 'Geplante Sätze mit der kleinsten Wiederholungszahl und deinem Gewicht. Ab dem nächsten Mal kämpfst du gegen dich selbst.' : `Dein Training vom ${short(d.date)} Verglichen werden je Übung gleich viele Sätze.`),
      h('div', { class: 'gd-sum' }, h('p', {}, h('span', {}, 'Du'), h('b', {}, kg(d.you)), ' kg'), h('p', {}, h('span', {}, he), h('b', {}, kg(d.him)), ' kg')),
      d.rows.filter(r => r.mine.length || r.his.length).sort((a, b) => order(a) - order(b)).map(r => {
        const top = Math.max(r.you, r.him), diff = r2(r.you - r.him), extra = r.mine.length - r.n, state = !r.his.length ? 'ohne Gegner' : !r.n ? 'offen' : Math.abs(diff) < .05 ? 'gleich' : `${diff > 0 ? '+' : '−'}${kg(Math.abs(diff))} kg`;
        return h('section', { class: r.n ? diff > .04 ? 'up' : diff < -.04 ? 'down' : '' : 'todo' }, h('header', {}, h('h3', {}, r.name), h('strong', {}, state)), r.mine.length ? side('Du', r.mine, r.you, top, r, 'me') : null, r.his.length ? side(he, r.his, r.him, top, r, 'he') : null, r.n && (extra || r.his.length > r.n) ? h('small', {}, extra ? `${sets(extra)} extra, ohne Gegner` : `${r.n} von ${r.his.length} Sätzen verglichen`) : null);
      }), st.siege + st.niederlagen + st.gleich ? h('p', { class: 'gd-tally' }, tally(st)) : null));
  }
  const tally = st => `${st.siege === 1 ? '1 Sieg' : st.siege + ' Siege'}, ${st.niederlagen === 1 ? '1 Niederlage' : st.niederlagen + ' Niederlagen'}${st.serie > 1 ? `, ${st.serie} Siege in Folge` : ''}`;

  /* ---------- the end: two halves crash, the numbers run, one side takes the screen ---------- */
  let open = null;
  function show(workout) {
    let r = null; try { r = result(workout); } catch (e) { console.warn('duel', e); } if (!r?.counted) return Promise.resolve();
    open?.(); return new Promise(done => {
      const { h } = UI, still = calm(), st = stats(), man = () => h('img', { src: 'thumbs/statue.webp?v=5', alt: '', onerror: e => e.target.remove() }), a = h('b', {}, '0'), b = h('b', {}, '0');
      const left = h('div', { class: 'gd-half me' }, man()), right = h('div', { class: 'gd-half he' }, man()), cv = h('canvas', { 'aria-hidden': 'true' }), flash = h('i', { class: 'gd-flash' });
      const lose = !r.win && !r.draw, big = r.win ? 'SIEG' : r.draw ? 'Gleichstand' : r.goal ? 'Das Ziel bleibt vorn' : 'Der Schatten bleibt vorn';
      const sub = r.win ? `${kg(r.diff)} kg ${r.goal ? 'über dem Ziel' : 'mehr als dein Schatten'}` : r.draw ? `Beide ${kg(r.you)} kg` : miss(r).replace(/^w/, 'W');
      const small = [r.n < r.of ? `Verglichen: ${r.n} von ${r.of} Sätzen` : '', r.win && st.serie > 1 ? `${st.serie} Siege in Folge` : ''].filter(Boolean).join(' · ');
      const end = h('div', { class: 'gd-end' + (lose ? ' lose' : '') }, h('strong', { class: r.win ? 'win' : '' }, big), h('p', {}, sub), small ? h('small', {}, small) : null);
      const box = h('div', { class: 'gd-box' }, left, right, cv, h('div', { class: 'gd-nums' }, h('p', {}, h('span', {}, 'Du'), a, h('i', {}, 'kg')), h('p', {}, h('span', {}, r.goal ? 'Ziel' : 'Schatten vom ' + short(r.date)), b, h('i', {}, 'kg'))), end, flash);
      const d = h('dialog', { class: 'gd-show', 'aria-label': `${big}. ${sub}`, tabindex: -1 }, box); let raf = 0, timer = 0, over = false, hit = false, told = false, last = 0, bits = [], w = 0, H = 0, k = 1;
      const close = () => { if (over) return; over = true; open = null; cancelAnimationFrame(raf); clearTimeout(timer); removeEventListener('resize', size); removeEventListener('hashchange', close); if (d.open) d.close(); d.remove(); done(); };
      const size = () => { k = Math.min(2, devicePixelRatio || 1); w = box.clientWidth; H = box.clientHeight; cv.width = w * k; cv.height = H * k; };
      const cut = s => { const t = (s * 100 + 9).toFixed(2), u = (s * 100 - 9).toFixed(2); left.style.clipPath = `polygon(0 0,${t}% 0,${u}% 100%,0 100%)`; right.style.clipPath = `polygon(${t}% 0,100% 0,100% 100%,${u}% 100%)`; };
      const print = v => { a.textContent = kg(Math.min(v, r.you)); b.textContent = kg(Math.min(v, r.him)); };
      const final = r.draw ? .5 : r.win ? .8 : .2, lean = push(r), top = Math.max(r.you, r.him), out = x => 1 - (1 - x) ** 3, lim = x => Math.max(0, Math.min(1, x));
      const spark = (n, s) => { for (let i = 0; i < n; i++) { const y = Math.random(), x = s + .09 - .18 * y, f = Math.random() * 6.28, v = 60 + Math.random() * 420; bits.push({ x: x * w, y: y * H, vx: Math.cos(f) * v, vy: Math.sin(f) * v - 90, l: .4 + Math.random() * .7, m: 1.1, red: Math.random() < .6 }); } };
      const verdict = () => { told = true; end.classList.add('on'); left.classList.toggle('dim', lose); right.classList.toggle('dim', r.win); if (!still) { box.animate([{ transform: 'none' }, { transform: 'scale(1.035)', offset: .15 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); if (r.win) spark(70, .5); window.GymSound?.[r.win ? 'record' : 'set']?.(); window.GymSound?.buzz?.(r.win ? [40, 40, 140] : [90]); } };
      function frame(t0, t) {
        const ms = t - t0, dt = Math.min(.05, (t - (last || t)) / 1000); last = t; const inn = lim(ms / 340) ** 3; left.style.transform = `translateX(${(inn - 1) * 100}%)`; right.style.transform = `translateX(${(1 - inn) * 100}%)`;
        if (inn === 1 && !hit) { hit = true; spark(90, .5); flash.animate([{ opacity: .95 }, { opacity: 0 }], { duration: 320 }); box.animate([{ transform: 'none' }, { transform: 'translate(-9px,5px)' }, { transform: 'translate(8px,-4px)' }, { transform: 'translate(-4px,2px)' }, { transform: 'none' }], { duration: 340 }); window.GymSound?.set?.(); window.GymSound?.buzz?.([50]); }
        const run = lim((ms - 420) / 1250), v = top * (1 - (1 - run) ** 2.2); print(run === 1 ? top : v);
        const fight = Math.sin(ms / 95) * .014 * (run > 0 && run < 1 ? 1 : 0), f = out(lim((ms - 1780) / 420)), base = .5 + (lean - .5) * run ** 3 + fight, s = base + (final - base) * f; cut(s); if (ms > 1780 && !told) verdict();
        const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, H);
        if (hit) { const x1 = (s + .09) * w, x2 = (s - .09) * w; g.globalCompositeOperation = 'lighter'; for (const [q, c] of [[16, '#ff3b3026'], [7, '#ff3b3066'], [2.4, '#ffe9e4']]) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); g.moveTo(x1, 0); g.lineTo(x2, H); g.stroke(); } if (run > 0 && run < 1 && Math.random() < .5) spark(2, s); }
        bits = bits.filter(q => (q.l -= dt) > 0); for (const q of bits) { q.vy += 620 * dt; q.x += q.vx * dt; q.y += q.vy * dt; g.globalAlpha = lim(q.l * 2); g.strokeStyle = q.red ? '#ff5a4a' : '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * .03, q.y - q.vy * .03); g.stroke(); } g.globalAlpha = 1;
        if (!over && (ms < 2300 || bits.length)) raf = requestAnimationFrame(x => frame(t0, x));
      }
      d.addEventListener('click', close); d.addEventListener('close', close); d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } });
      document.body.append(d); try { d.showModal(); } catch { d.setAttribute('open', ''); } open = close; addEventListener('resize', size); addEventListener('hashchange', close); size(); cut(.5); timer = setTimeout(close, still ? 3600 : 4400);
      if (still) { print(top); cut(final); verdict(); } else { left.style.transform = 'translateX(-100%)'; right.style.transform = 'translateX(100%)'; raf = requestAnimationFrame(t => frame(t, t)); }
    });
  }
  return { bar, result, rival, stats, show, _: { duel, weightAt, rivalOf } };
})();
