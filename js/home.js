/* Today: the cover. A switch for Push and Pull, the statue in front of the huge word, one start button. Below it the week, the climb, the coach, the exercises. */
(() => {
  const { h, icon, svg, star, DAY, weight, when, lib, muscles, pic, show, tabs, count } = UI, S = GymStore, L = GymLogic, { tons, done, go, now, empty, past } = Screens;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SIGN = { push: '<path fill="#f6f4ef" d="M15 3l2.200 9.800L27 15l-9.800 2.200L15 27l-2.200-9.800L3 15l9.800-2.200z"/>', pull: '<circle cx="15" cy="15" r="7.500" fill="none" stroke="#f6f4ef" stroke-width="2.200"/><circle cx="15" cy="15" r="2.600" fill="#f6f4ef"/>' };
  const mark = (day, today) => svg(`<svg viewBox="0 0 30 30" aria-hidden="true">${today ? '<circle cx="15" cy="15" r="18" fill="none" stroke="#ff3b30" stroke-width="2"/>' : ''}${SIGN[day] || `<circle cx="15" cy="15" r="2" fill="${today ? '#ff3b30' : '#6d6b66'}"/>`}</svg>`);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  let chosen = null;            // the day picked by hand, kept while this screen is redrawn
  addEventListener('hashchange', () => { if ((location.hash || '#heute') !== '#heute') chosen = null; });

  // how long a day takes: every set with its repetitions at the given tempo, plus the rest after it
  function minutes(list) {
    let sec = 0; for (const e of list) { const l = lib(e) || {}, r = l.reps || [8, 12], t = l.tempo || [3, 1, 1, 1]; sec += (l.sets || 3) * ((r[0] + r[1]) / 2 * t.reduce((a, b) => a + b, 0) + (l.rest ?? 120)); }
    const m = sec / 60, grid = m < 60 ? 5 : 10; return Math.max(5, Math.round(m / grid) * grid);
  }
  const goalText = l => l?.reps ? `${plural(l.sets || 3, 'Satz', 'Sätze')}, ${l.reps[0]} bis ${l.reps[1]} Wdh.` : '';

  // the week as a ring with one arc for each training; the next one is red
  function ring(n, goal) {
    const R = 42, gap = 15, arc = i => { const a = (i * 360 / goal + gap / 2 - 90) * Math.PI / 180, b = ((i + 1) * 360 / goal - gap / 2 - 90) * Math.PI / 180, p = x => `${(50 + R * Math.cos(x)).toFixed(2)} ${(50 + R * Math.sin(x)).toFixed(2)}`; return `M${p(a)}A${R} ${R} 0 0 1 ${p(b)}`; };
    const all = Array.from({ length: goal }, (_, i) => i);
    return h('div', { class: 'ring' }, svg(`<svg viewBox="0 0 100 100" aria-hidden="true">${all.map(i => `<path class="bed" d="${arc(i)}"/>`).join('')}${all.filter(i => i <= n).map(i => `<path class="${i < n ? 'full' : 'next'}" style="--k:${i}" d="${arc(i)}"/>`).join('')}</svg>`), h('div', {}, h('b', { class: 'num' }, count(n)), h('small', {}, 'von ' + goal)));
  }

  function today() {
    const exs = S.exercises(), ws = S.workouts(), live = S.live();
    if (!exs.length) return { el: h('div', {}, empty()) };
    const due = live?.day || L.nextDay(ws), t0 = now(), coach = L.coach(exs.filter(e => !e.off), ws, GymLib, t0), week = L.week(ws, t0), rank = L.rank(exs, ws), row = L.streak(ws, t0);
    const load = L.muscles(ws, exs, GymLib, t0), has = Object.values(load).some(v => v > .05);
    let day = chosen || due, tired = false, st = null, turned = 0, touched = -1e9, held = false;

    // what belongs to one day, worked out once
    const kept = {}, of = d => kept[d] ??= (() => {
      const list = S.exercises(d), need = {}, often = {}; for (const e of list) { const m = lib(e)?.muscles; m?.secondary.forEach(k => need[k] ??= .3); m?.primary.forEach(k => { need[k] = 1; often[k] = (often[k] || 0) + 1; }); }
      const cards = list.map(e => h('a', { class: 'move', href: '#uebung-' + e.id }, pic(e.motion), h('b', {}, e.name), h('span', { class: 'soft small' }, goalText(lib(e))), h('span', { class: 'num' }, weight(e))));
      return { list, need, main: muscles(Object.keys(often).sort((a, b) => often[b] - often[a]).slice(0, 3)), cards, min: minutes(list) };
    })();

    const host = h('div', { class: 'scene' }), title = h('h1', {}), line = h('p', { class: 'parts' }), text = h('span', {}), bold = h('b', {}), sub = h('small', {});
    line.append(h('i', { 'aria-hidden': 'true' }), text);
    const legend = has ? h('button', { class: 'chip', 'aria-label': 'Ansicht der Figur wechseln', onclick: () => { tired = !tired; UI.tick(); paint(); } }) : null;
    const start = h('button', { class: 'btn start', onclick: () => { if (live) Training.start(live.day); else if (of(day).list.length) Training.start(day); else go('plan'); } }, h('span', { class: 'go-dot' }, svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M8.500 5.200v13.600L19 12z"/></svg>')), h('span', {}, bold, sub));
    const name = d => h('span', { class: 'pickname' }, DAY[d], d === due ? h('small', {}, h('i', { 'aria-hidden': 'true' }), live ? 'läuft' : 'dran') : null);
    const pick = tabs([['push', name('push')], ['pull', name('pull')]], day, d => { chosen = day = d; tired = false; turned = 0; touched = -1e9; swap(); }, 'Trainingstag');
    const head = h('h2', {}), amount = h('span', { class: 'soft small' }), strip = h('div', { class: 'moves' });

    function paint() {          // words and glowing muscles
      const d = of(day), sore = Object.keys(load).filter(k => load[k] > .25).sort((a, b) => load[b] - load[a]).slice(0, 2);
      title.textContent = live?.day === day ? DAY[day] + ' läuft' : day === due ? DAY[day] + ' ist dran' : 'Heute ' + DAY[day];
      text.textContent = tired ? (sore.length ? 'Noch müde: ' + sore.map(k => UI.NAMES[k] || k).join(', ') : 'Fast alles ist wieder frisch') : d.main || 'Noch keine Übung im Plan';
      if (legend) legend.textContent = tired ? 'Rot: noch müde' : 'Rot: heute dran';
      if (live) { bold.textContent = 'Weiter trainieren'; sub.textContent = `${DAY[live.day]}, ${live.sets.length ? plural(live.sets.length, 'Satz', 'Sätze') + ' geschafft' : 'der erste Satz wartet'}`; }
      else if (d.list.length) { bold.textContent = DAY[day] + ' starten'; sub.textContent = `${plural(d.list.length, 'Übung', 'Übungen')}, etwa ${d.min} Minuten`; }
      else { bold.textContent = 'Plan öffnen'; sub.textContent = `Für ${DAY[day]} ist noch nichts eingeplant`; }
      st?.heat(tired ? load : d.need);
    }
    function fill() { const d = of(day); head.textContent = DAY[day] + '-Tag'; amount.textContent = plural(d.list.length, 'Übung', 'Übungen'); strip.replaceChildren(...(d.cards.length ? d.cards : [h('p', { class: 'soft none' }, 'Noch keine Übung im Plan.')])); strip.scrollLeft = 0; }
    function swap() {
      st?.word(DAY[day].toUpperCase()); paint(); fill(); if (still.matches) st?.view(base());
      else [say, strip].forEach(n => n.animate([{ opacity: 0, transform: 'translateX(' + (day === 'pull' ? 22 : -22) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' }));
    }

    // he shows the side that works today: chest for Push, back for Pull. A tap turns him round, a finger on him has priority
    const base = () => (day === 'pull' ? 204 : 20) + turned;
    function steer() {
      const t = performance.now(); if (!st || held || t - touched < 2300) { if (st) st.spin = 0; return; }
      const p = st.parts.cam.position, at = Math.atan2(p.x, p.z) * 180 / Math.PI, diff = ((base() + Math.sin(t / 3400) * 15 - at) % 360 + 540) % 360 - 180; st.spin = Math.max(-300, Math.min(300, diff * 3.2)) || .001;
    }
    host.addEventListener('pointerdown', () => { held = true; }); ['pointerup', 'pointercancel'].forEach(k => host.addEventListener(k, () => { held = false; touched = performance.now(); }));
    const place = () => { if (!st || !host.clientHeight) return; const w = host.clientWidth, H = host.clientHeight; st.wordAt(1 - 2 * (H < 620 ? 116 : 138) / H, Math.min(.95, 520 / w)); };
    const near = () => { const w = host.clientWidth || 400, H = host.clientHeight || 700; return (1 + 60 / H) / Math.max(1, .8 * H / w); };          // as large as fits under the switch
    let wide = 0; const resize = () => { cancelAnimationFrame(wide); wide = requestAnimationFrame(place); };

    const say = h('div', { class: 'say' }, title, line), last = done().slice(-3).reverse();
    const weekText = week.count >= week.goal ? 'Ziel erreicht' : `Noch ${plural(week.goal - week.count, 'Training', 'Trainings')} bis zum Ziel`;
    const el = h('div', { class: 'home' },
      h('section', { class: 'cover' }, host, h('div', { class: 'switch' }, pick.el), h('div', { class: 'foot' }, legend, say, start)),
      h('div', { class: 'pad blocks' },
        h('section', { class: 'tile weekcard rise' },
          h('div', { class: 'sum' }, ring(week.count, week.goal), h('div', {}, h('h2', {}, 'Diese Woche'), h('p', { class: 'soft small' }, weekText))),
          h('ol', { class: 'seven' }, week.days.map(d => h('li', { class: d.today ? 'today' : '', 'aria-label': `${d.label}${d.today ? ', heute' : ''}: ${d.day ? DAY[d.day] : 'kein Training'}` }, mark(d.day, d.today), h('span', { 'aria-hidden': 'true' }, d.label))))),
        h('div', { class: 'duo rise' },
          h('a', { class: 'tile', href: '#aufstieg' }, h('span', { class: 'soft small' }, 'Serie'), h('b', { class: 'num big' }, count(row)), h('span', { class: 'small' }, row === 1 ? 'Woche in Folge' : 'Wochen in Folge')),
          h('a', { class: 'tile', href: '#aufstieg' }, h('span', { class: 'soft small' }, 'Rang'), h('b', { class: 'num' + (rank.title.length > 8 ? ' long' : '') }, rank.title), h('span', { class: 'track', 'aria-hidden': 'true' }, h('i', { style: `--p:${rank.share}` })), h('span', { class: 'small' }, rank.next == null ? L.fmt(rank.points) + ' Punkte' : `Noch ${L.fmt(rank.next - rank.points)} Punkte`))),
        h('div', { class: 'coach rise' }, star(), h('p', {}, h('b', {}, coach.title), h('span', { class: 'soft' }, coach.text)))),
      h('div', { class: 'pad head' }, head, amount), strip,
      last.length ? h('div', { class: 'pad' }, h('div', { class: 'head' }, h('h2', {}, 'Zuletzt')), h('div', { class: 'tile past rise' }, last.map(w => h('button', { onclick: () => past(w) }, mark(w.day), h('span', {}, h('b', {}, DAY[w.day]), h('span', { class: 'soft small' }, when(w.start))), h('span', { class: 'sumup small' }, w.sets.length ? [h('b', {}, tons(L.volume(w, exs))), h('span', { class: 'soft' }, plural(w.sets.length, 'Satz', 'Sätze'))] : h('span', { class: 'soft' }, 'Check-in')), icon('next'))))) : null);
    paint(); fill();
    return {
      el,
      enter() {
        st = show(host, 'statue', { word: DAY[day].toUpperCase(), heat: of(day).need, far: near(), lift: -.1, tempo: [2, 1, 2, 1], label: 'Athlet, die Muskeln für den gewählten Tag leuchten rot', onTime: steer, onTap: () => { turned = turned ? 0 : 180; touched = -1e9; held = false; if (still.matches) st?.view(base()); }, ready: s => { s.setSway(true); s.view(base()); place(); paint(); } });
        place(); addEventListener('resize', resize);
      },
      leave() { removeEventListener('resize', resize); cancelAnimationFrame(wide); st?.wordAt(.40, .94); st = null; }
    };
  }
  Screens.today = today;
})();
