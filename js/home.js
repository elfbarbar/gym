/* Today: the main menu. He stands in the dark, the light comes on, the word slides in, the camera closes in. Push and Pull swing the camera round him.
   Round buttons beside him: tired or fresh, and the journey through time. The band above the start button tells what is up today. Below: week, climb, coach, exercises. */
(() => {
  const { h, icon, svg, star, DAY, weight, when, lib, muscles, pic, show, tabs, count } = UI, S = GymStore, L = GymLogic, { tons, done, go, now, empty, past } = Screens;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SIGN = { push: '<path fill="#f6f4ef" d="M15 3l2.200 9.800L27 15l-9.800 2.200L15 27l-2.200-9.800L3 15l9.800-2.200z"/>', pull: '<circle cx="15" cy="15" r="7.500" fill="none" stroke="#f6f4ef" stroke-width="2.200"/><circle cx="15" cy="15" r="2.600" fill="#f6f4ef"/>' };
  const mark = (day, today) => svg(`<svg viewBox="0 0 30 30" aria-hidden="true">${today ? '<circle cx="15" cy="15" r="18" fill="none" stroke="#ff3b30" stroke-width="2"/>' : ''}${SIGN[day] || `<circle cx="15" cy="15" r="2" fill="${today ? '#ff3b30' : '#6d6b66'}"/>`}</svg>`);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  let chosen = null;            // the day picked by hand, kept while this screen is redrawn
  let arrival = 'full';         // the entrance still to be played: the long one at the first opening, a short one on the way back, null once it was shown
  addEventListener('hashchange', () => { if ((location.hash || '#heute') !== '#heute') { chosen = null; arrival ??= 'short'; } });
  const DRAW = {
    time: '<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500M12 7.500V12l3 2"/>',
    body: '<path d="M3 12h4l2.500-6 4.500 12 2.500-6H21"/>'
  };
  const draw = k => svg(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${DRAW[k]}</svg>`);
  const clamp = x => Math.min(1, Math.max(0, x)), out = x => 1 - (1 - x) ** 3, both = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, back = x => 1 + 1.7 * (x - 1) ** 3 + .7 * (x - 1) ** 2;
  const safe = f => { try { return f(); } catch (e) { console.error(e); return null; } };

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
    const orb = (kind, word, label, act) => h('button', { class: 'orb', 'aria-label': label, onclick: act }, h('span', { class: 'glass' }, draw(kind)), h('small', {}, word));
    const legend = has ? orb('body', '', '', () => { tired = !tired; UI.tick(); paint(); }) : null;
    const time = window.GymGrow?.open && orb('time', 'Zeitreise', 'Zeitreise: dein Körper im Lauf der Zeit', () => { UI.tick(); cut(); GymGrow.open(); });
    const left = h('div', { class: 'rail' }, legend), right = h('div', { class: 'rail right' }, time);

    // the band: what is up today. It moves on by itself until a finger touches it
    const band = h('div', { class: 'band', role: 'group', 'aria-label': 'Heute wichtig' }); let bandAt = 0, bandT = 0;
    const news = (small, big, to) => h(typeof to === 'string' ? 'a' : 'button', { class: 'glass', ...(typeof to === 'string' ? { href: to } : { onclick: to }) }, h('span', {}, h('small', {}, small), h('b', {}, big)), icon('next'));
    function facts() {
      const all = [], list = of(day).list, rival = safe(() => window.GymDuel?.rival?.(day)), old = rival?.volume > 0 && ws.find(w => w.end && w.day === day && (w.start === rival.date || w.end === rival.date));
      if (rival?.volume > 0) all.push(news('Dein Gegner heute', `Du ${when(rival.date)}: ${tons(rival.volume)}`, old ? () => past(old) : '#aufstieg'));
      const up = list.map(e => [e, L.suggest(e, ws, GymLib)]).find(x => x[1].kind === 'up');
      if (up) all.push(news('Nächste Steigerung: ' + L.kg(up[0], up[1].kg), up[0].name, '#uebung-' + up[0].id));
      else { const gain = list.map(e => { const a = (e.history || []).filter(x => typeof x.kg === 'number').at(-1); return a && e.since && e.kg > a.kg ? { e, a: a.kg, b: e.kg, at: e.since } : null; }).filter(Boolean).sort((x, y) => y.at - x.at)[0]; if (gain) all.push(news(`Zuletzt gesteigert: ${L.fmt(gain.a)} auf ${L.fmt(gain.b)} kg`, gain.e.name, '#uebung-' + gain.e.id)); }
      all.push(news('Diese Woche', week.count >= week.goal ? `${week.count} Trainings, Ziel erreicht` : `${week.count} von ${week.goal} Trainings`, '#aufstieg'));
      if (row > 0) all.push(news('Deine Serie', plural(row, 'Woche', 'Wochen') + ' in Folge', '#aufstieg'));
      else if (rank.next != null) all.push(news('Nächster Rang', `Noch ${L.fmt(rank.next - rank.points)} Punkte`, '#aufstieg'));
      band.classList.toggle('one', all.length < 2); band.replaceChildren(...all); band.scrollLeft = bandAt = 0;
    }
    const stopBand = () => { clearInterval(bandT); bandT = 0; }; ['pointerdown', 'focusin', 'wheel'].forEach(k => band.addEventListener(k, stopBand, { passive: true }));
    function runBand() { stopBand(); if (still.matches || band.children.length < 2) return; bandT = setInterval(() => { if (document.hidden || scrollY > 300 || document.querySelector('dialog[open]')) return; bandAt = (bandAt + 1) % band.children.length; band.scrollTo({ left: band.children[bandAt].offsetLeft - band.children[0].offsetLeft, behavior: 'smooth' }); }, 4600); }
    const start = h('button', { class: 'btn start', onclick: () => { if (live) Training.start(live.day); else if (of(day).list.length) Training.start(day); else go('plan'); } }, h('span', { class: 'go-dot' }, svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M8.500 5.200v13.600L19 12z"/></svg>')), h('span', {}, bold, sub));
    const name = d => h('span', { class: 'pickname' }, DAY[d], d === due ? h('small', {}, h('i', { 'aria-hidden': 'true' }), live ? 'läuft' : 'dran') : null);
    const pick = tabs([['push', name('push')], ['pull', name('pull')]], day, d => { chosen = day = d; tired = false; turned = 0; touched = -1e9; held = false; swap(); }, 'Trainingstag');
    const head = h('h2', {}), amount = h('span', { class: 'soft small' }), strip = h('div', { class: 'moves' });

    const heat = () => st?.heat(tired ? load : of(day).need);
    function paint(glow = true) {          // words and glowing muscles
      const d = of(day), sore = Object.keys(load).filter(k => load[k] > .25).sort((a, b) => load[b] - load[a]).slice(0, 2);
      title.textContent = live?.day === day ? DAY[day] + ' läuft' : day === due ? DAY[day] + ' ist dran' : 'Heute ' + DAY[day];
      text.textContent = tired ? (sore.length ? 'Noch müde: ' + sore.map(k => UI.NAMES[k] || k).join(', ') : 'Fast alles ist wieder frisch') : d.main || 'Noch keine Übung im Plan';
      if (legend) { legend.lastChild.textContent = tired ? 'Heute' : 'Müde'; legend.setAttribute('aria-label', tired ? 'Zeigen, was heute dran ist' : 'Zeigen, was noch müde ist'); legend.classList.toggle('on', tired); }
      if (live) { bold.textContent = 'Weiter trainieren'; sub.textContent = `${DAY[live.day]}, ${live.sets.length ? plural(live.sets.length, 'Satz', 'Sätze') + ' geschafft' : 'der erste Satz wartet'}`; }
      else if (d.list.length) { bold.textContent = DAY[day] + ' starten'; sub.textContent = `${plural(d.list.length, 'Übung', 'Übungen')}, etwa ${d.min} Minuten`; }
      else { bold.textContent = 'Plan öffnen'; sub.textContent = `Für ${DAY[day]} ist noch nichts eingeplant`; }
      if (glow) heat();
    }
    function fill() { const d = of(day); head.textContent = DAY[day] + '-Tag'; amount.textContent = plural(d.list.length, 'Übung', 'Übungen'); strip.replaceChildren(...(d.cards.length ? d.cards : [h('p', { class: 'soft none' }, 'Noch keine Übung im Plan.')])); strip.scrollLeft = 0; }
    function swap() {
      facts(); fill(); if (bandT) runBand();
      if (still.matches || !st?.motion) { st?.word(DAY[day].toUpperCase()); paint(); st?.view(base()); return; }
      paint(false); [say, strip].forEach(n => n.animate([{ opacity: 0, transform: 'translateX(' + (day === 'pull' ? 22 : -22) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' }));
      // once round him: the old word leaves, the new one comes from the other side, the light moves to the other muscles
      const from = azimuth(), way = ((base() - from) % 360 + 360) % 360, turn = way < 90 ? way + 360 : way, x0 = wordX(), z0 = st.parts.cam.zoom; let changed = false;
      film(1150, (p, dt) => {
        lead(from + turn * both(p), dt); zoom(p < .5 ? z0 + (1.16 - z0) * both(p * 2) : 1.16 - .16 * both(p * 2 - 1));
        if (p < .45) wordX(x0 + (-2.1 - x0) * (p / .45) ** 2); else { if (!changed) { changed = true; st.word(DAY[day].toUpperCase()); heat(); } wordX(2.1 * (1 - back(clamp((p - .48) / .52)))); }
      }, () => { if (!changed) { st.word(DAY[day].toUpperCase()); heat(); } });
    }

    // ---------- the camera. A film runs along with the pictures of the stage, a finger on him takes over at once
    let off = null, free = false; const azimuth = () => { const p = st.parts.cam.position; return Math.atan2(p.x, p.z) * 180 / Math.PI; }, zoom = z => { const c = st.parts.cam; c.zoom = z; c.updateProjectionMatrix(); };
    const wordX = v => { const b = st.parts.W.material.uniforms.uBox.value; if (v != null) b.x = v; return b.x; };
    const lead = (to, dt) => { if (held) free = true; if (free) { st.spin = 0; return; } const d = ((to - azimuth()) % 360 + 540) % 360 - 180; st.spin = d / Math.max(dt, .001) || .001; };
    function cut() { off?.(); off = null; if (st) { st.spin = 0; zoom(1); wordX(0); } }
    function film(ms, step, end) { off?.(); free = false; let t = 0, last = 0; off = st.every(dt => { const n = performance.now(); t += last ? Math.min(140, n - last) : 0; last = n; const p = Math.min(1, t / ms); step(p, dt); if (p >= 1) { cut(); end?.(); } }); }

    const dark = h('div', { class: 'dark', 'aria-hidden': 'true' }), hint = h('p', { class: 'hintpill glass', role: 'status', hidden: true }); let wait = 0, hintT = 0, lit = false;
    function light(kind) { if (lit) return; lit = true; clearTimeout(wait); el.classList.remove('off'); if (kind) el.classList.add('lit', kind); }
    function entrance() {
      const kind = arrival; if (!kind || still.matches) { arrival = null; light(); offer(); return; }
      if (document.body.lastElementChild?.style.zIndex === '80' && !document.body.lastElementChild.style.opacity) { wait = setTimeout(entrance, 120); return; }          // the overture of the day is still running
      const ms = kind === 'full' ? 1400 : 800, far = kind === 'full' ? .70 : .88, a = kind === 'full' ? 52 : 24, dir = day === 'pull' ? -1 : 1;
      st.view(base() - a * dir); zoom(far); wordX(2.1 * dir); light(kind); safe(() => window.GymFX?.burst?.('start'));
      film(ms, (p, dt) => { lead(base() - a * dir * (1 - out(p)), dt); zoom(far + (1 - far) * out(p)); wordX(2.1 * dir * (1 - back(clamp((p - .12) / .72)))); if (p > .5) arrival = null; }, () => { arrival = null; offer(); });
    }
    // said once: he can be touched
    const told = () => { clearTimeout(hintT); hint.hidden = true; UI.local.set('home', { ...UI.local.get('home', {}), hint: 1 }); };
    function offer() { if (!window.GymMuscles?.tap || UI.local.get('home', {})?.hint) return; hintT = setTimeout(() => { hint.textContent = 'Tipp auf einen Muskel'; hint.hidden = false; hintT = setTimeout(told, 6500); }, 500); }
    const tap = (x, y) => { held = false; if (safe(() => window.GymMuscles?.tap?.(x, y))) { told(); return; } turned = turned ? 0 : 180; touched = -1e9; if (still.matches) st?.view(base()); };

    // he shows the side that works today: chest for Push, back for Pull. A tap turns him round, a finger on him has priority
    const base = () => (day === 'pull' ? 204 : 20) + turned;
    function steer() {
      if (off) return; const t = performance.now(); if (!st || held || t - touched < 2300) { if (st) st.spin = 0; return; }
      const diff = ((base() + Math.sin(t / 3400) * 15 - azimuth()) % 360 + 540) % 360 - 180; st.spin = Math.max(-300, Math.min(300, diff * 3.2)) || .001;
    }
    host.addEventListener('pointerdown', () => { held = true; }); ['pointerup', 'pointercancel'].forEach(k => host.addEventListener(k, () => { held = false; touched = performance.now(); }));
    const place = () => { if (!st || !host.clientHeight) return; const w = host.clientWidth, H = host.clientHeight; st.wordAt(1 - 2 * (H < 620 ? 116 : 138) / H, Math.min(.95, 520 / w)); };
    const near = () => { const w = host.clientWidth || 400, H = host.clientHeight || 700; return (1 + 60 / H) / Math.max(1, .8 * H / w); };          // as large as fits under the switch
    let wide = 0; const resize = () => { cancelAnimationFrame(wide); wide = requestAnimationFrame(place); };

    const say = h('div', { class: 'say' }, title, line), last = done().slice(-3).reverse();
    const weekText = week.count >= week.goal ? 'Ziel erreicht' : `Noch ${plural(week.goal - week.count, 'Training', 'Trainings')} bis zum Ziel`;
    const el = h('div', { class: 'home' + (arrival && !still.matches ? ' off' : '') },
      h('section', { class: 'cover' }, host, dark, h('div', { class: 'switch' }, pick.el), left, right, h('div', { class: 'foot' }, hint, say, band, start)),
      h('div', { class: 'pad blocks' },
        h('section', { class: 'tile weekcard rise', role: 'button', tabindex: 0, style: 'cursor:pointer', 'aria-label': 'Alle Wochen ansehen', onclick: () => GymHistory.open('weeks'), onkeydown: e => { if (e.key === 'Enter') GymHistory.open('weeks'); } },
          h('div', { class: 'sum' }, ring(week.count, week.goal), h('div', {}, h('h2', {}, 'Diese Woche'), h('p', { class: 'soft small' }, weekText))),
          h('ol', { class: 'seven' }, week.days.map(d => h('li', { class: d.today ? 'today' : '', 'aria-label': `${d.label}${d.today ? ', heute' : ''}: ${d.day ? DAY[d.day] : 'kein Training'}` }, mark(d.day, d.today), h('span', { 'aria-hidden': 'true' }, d.label))))),
        h('div', { class: 'duo rise' },
          h('button', { class: 'tile', style: 'text-align:left', onclick: () => GymHistory.open('streak') }, h('span', { class: 'soft small' }, 'Serie'), h('b', { class: 'num big' }, count(row)), h('span', { class: 'small' }, row === 1 ? 'Woche in Folge' : 'Wochen in Folge')),
          h('a', { class: 'tile', href: '#aufstieg' }, h('span', { class: 'soft small' }, 'Rang'), h('b', { class: 'num' + (rank.title.length > 8 ? ' long' : '') }, rank.title), h('span', { class: 'track', 'aria-hidden': 'true' }, h('i', { style: `--p:${rank.share}` })), h('span', { class: 'small' }, rank.next == null ? L.fmt(rank.points) + ' Punkte' : `Noch ${L.fmt(rank.next - rank.points)} Punkte`))),
        h('div', { class: 'coach rise' }, star(), h('p', {}, h('b', {}, coach.title), h('span', { class: 'soft' }, coach.text)))),
      h('div', { class: 'pad head' }, head, amount), strip,
      last.length ? h('div', { class: 'pad' }, h('div', { class: 'head' }, h('h2', {}, 'Zuletzt')), h('div', { class: 'tile past rise' }, last.map(w => h('button', { onclick: () => past(w) }, mark(w.day), h('span', {}, h('b', {}, DAY[w.day]), h('span', { class: 'soft small' }, when(w.start))), h('span', { class: 'sumup small' }, w.sets.length ? [h('b', {}, tons(L.volume(w, exs))), h('span', { class: 'soft' }, plural(w.sets.length, 'Satz', 'Sätze'))] : h('span', { class: 'soft' }, 'Check-in')), icon('next'))))) : null);
    paint(); fill(); facts();
    return {
      el,
      enter() {
        st = show(host, 'statue', { word: DAY[day].toUpperCase(), heat: of(day).need, far: near(), lift: -.1, tempo: [2, 1, 2, 1], label: 'Athlet, die Muskeln für den gewählten Tag leuchten rot', onTime: steer, onTap: tap, ready: s => { st = s; s.setSway(true); s.view(base()); place(); paint(); safe(() => window.GymFX?.mood?.('home')); entrance(); } });
        if (st) wait = setTimeout(light, 6000); else { arrival = null; light(); } place(); runBand(); addEventListener('resize', resize);
      },
      leave() { removeEventListener('resize', resize); cancelAnimationFrame(wide); [wait, hintT].forEach(clearTimeout); stopBand(); if (st) { cut(); st.wordAt(.40, .94); } st = null; }
    };
  }
  Screens.today = today;
})();
