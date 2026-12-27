/* One exercise: the athlete on his stage, the weight, and three views: how it is done, how it is set up, how it went. */
(() => {
  const { h, icon, svg, star, DAY, weight, lib, muscles, toast, hold, show, tabs, ruler } = UI, S = GymStore, L = GymLogic, { number, edit, done, go, now, aside } = Screens;
  const TOP = 56, still = matchMedia('(prefers-reduced-motion: reduce)');
  const YES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>', NO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  const WALL = { brust: 'BRUST', schulter_v: 'SCHULTER', schulter_s: 'SCHULTER', schulter_h: 'SCHULTER', trizeps: 'TRIZEPS', bizeps: 'BIZEPS', unterarm: 'ARME', lat: 'RÜCKEN', trapez: 'RÜCKEN', rueckenstrecker: 'RÜCKEN', bauch: 'BAUCH', schraege: 'BAUCH' };
  const PHASES = { up: ['Kraft', 'ausatmen'], top: ['Halten', 'Spannung behalten'], down: ['Langsam zurück', 'einatmen'], low: ['Halten', 'in der Dehnung'] };
  let seen = { id: '', tab: '' };        // the open view survives a redraw of the same exercise

  // ---------- the stage with its glass bar, and the tempo below it
  function player(e) {
    const l = lib(e), moves = !!e.motion, t = l?.tempo || [3, 1, 1, 1], order = ['up', 'top', 'down', 'low'], real = { up: Math.max(t[2], .8), top: t[3], down: Math.max(t[0], 1), low: t[1] }, secs = { ...real, top: Math.max(t[3], .3), low: Math.max(t[1], .3) };
    const host = h('div', { class: 'x-host' }), segs = order.map(k => h('i', { style: `flex:${secs[k]} 1 0`, hidden: !real[k] })), word = h('b', {}, PHASES.up[0]), how = h('span', {}, PHASES.up[1]), left = h('span', { class: 'num' }, ' '), lung = h('i', {}); let last = '', digit = 0;
    const key = (a, ...kids) => h('button', { type: 'button', ...a }, ...kids), flip = b => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); return on; };
    const playB = key({ class: 'x-play', 'aria-label': 'Anhalten', onclick: () => toggle() }, icon('pause'));
    const slow = key({ 'aria-pressed': 'false', onclick: () => { const on = flip(slow); if (UI.stage) UI.stage.speed = on ? .4 : 1; } }, 'Zeitlupe');
    const tips = key({ 'aria-pressed': 'true', onclick: () => { const on = flip(tips); if (UI.stage) { UI.stage.labels = on; UI.stage.draw(); } } }, 'Tipps');
    const views = [['Vorn', 0, 6], ['Seite', 90, 6], ['Hinten', 180, 8]].map(([name, a, el]) => { const b = key({ 'aria-pressed': 'false', onclick: () => { const st = UI.stage, on = b.getAttribute('aria-pressed') !== 'true'; free(); if (!st) return; b.setAttribute('aria-pressed', on); if (on) { st.setSway(false); st.view(a, el, 1); } else { st.resetView(); st.setSway(true); } } }, name); return b; });
    const free = () => views.forEach(b => b.setAttribute('aria-pressed', 'false'));
    host.addEventListener('pointermove', ev => { if (ev.buttons) free(); });
    function toggle() { const st = UI.stage; if (!st || !moves) return; if (st.playing) st.pause(); else st.play(); playB.replaceChildren(icon(st.playing ? 'pause' : 'play')); playB.setAttribute('aria-label', st.playing ? 'Anhalten' : 'Abspielen'); }
    // a tap on a muscle opens its card, a tap beside him stops or starts
    const touch = (x, y) => { try { if (window.GymMuscles?.tap?.(x, y)) return; } catch (q) { console.error(q); } toggle(); };
    const box = h('div', { class: 'x-stage' }, host, UI.can ? h('div', { class: 'glass x-tools', role: 'group', 'aria-label': 'Bühne' }, moves ? [playB, slow, tips, h('i', { 'aria-hidden': 'true' })] : null, views) : null);
    const tempo = UI.can && moves ? h('div', { class: 'x-tempo', 'aria-hidden': 'true' }, h('div', { class: 'x-beat' }, h('p', {}, word, how), h('div', { class: 'x-lung' }, lung, left)), h('div', { class: 'x-track' }, segs)) : null;
    const begin = () => { const st = show(host, e.motion, { word: WALL[l?.muscles.primary[0]] || DAY[e.day].toUpperCase(), far: 1.06, red: l ? [l.muscles.primary, l.muscles.secondary] : [[], []], tempo: [secs.down, secs.low, secs.up, secs.top], label: e.name + ' in 3D, mit dem Finger drehbar', onTap: touch, ready: s => s.setSway(true),
      onTime: (x, k, f) => {
        const i = order.indexOf(k); segs.forEach((s, j) => s.style.setProperty('--p', j < i ? 1 : j === i ? f : 0)); lung.style.transform = `scale(${(1 - x * .42).toFixed(3)})`;
        if (!real[k]) return;           // a pause of zero seconds needs no name
        if (k !== last) { last = k; word.textContent = PHASES[k][0]; how.textContent = PHASES[k][1]; } const d = Math.max(1, Math.ceil(real[k] * (1 - f))); if (d !== digit) { digit = d; left.textContent = d; }
      } }); st?.wordAt(.62, .9); };
    return { box, tempo, begin };
  }

  // ---------- the big number, the ruler, and one place below that holds the advice or, once changed, the button to save
  function weigh(e0, tip, after) {
    let e = e0, val = e.kg, max = 0, scale = null, tapped = 0;
    const big = h('button', { class: 'x-big', type: 'button', onclick: () => type() }), before = h('p', { class: 'x-before' }), save = h('button', { class: 'btn', type: 'button', onclick: () => commit(val) }), undo = h('button', { class: 'x-round', type: 'button', onclick: () => { val = e.kg; slide(true); paint(); } }, icon('turn')), tray = h('div', { class: 'x-save' }, undo, save), rail = h('div', { class: 'x-rail' });
    const step = () => e.step || 2.5;
    function build() { max = Math.max(200, Math.ceil((val || 0) * 1.5 / 50) * 50); scale = ruler({ value: val ?? 0, step: step(), max, label: 'Gewicht in Kilogramm', onInput: v => { val = v; paint(); bump(); } }); scale.step = step(); rail.replaceChildren(scale.el); }
    const slide = smooth => { if (scale.step !== step() || (val || 0) > max) build(); else scale.set(val ?? 0, smooth && !still.matches); };
    const bump = () => { if (!still.matches) big.animate?.([{ transform: 'scale(1.035)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); };
    const line = d => { val = Math.max(0, Math.round(((val ?? 0) + d * step()) * 100) / 100); GymSound.tap(); const t = performance.now(); slide(t - tapped > 300); tapped = t; paint(); bump(); };
    const minus = hold(h('button', { class: 'x-round', type: 'button', 'aria-label': 'Weniger' }, icon('minus')), () => line(-1)), plus = hold(h('button', { class: 'x-round', type: 'button', 'aria-label': 'Mehr' }, icon('plus')), () => line(1));
    function paint() {
      const text = L.fmt(val ?? 0), wide = Math.max(2.65, [...text].reduce((s, c) => s + (/\d/.test(c) ? .78 : .34), 0)) + .72 + (e.pair ? .95 : 0), ch = val != null && val !== e.kg;
      big.style.setProperty('--w', wide.toFixed(2)); big.replaceChildren(...(val == null ? [h('span', { class: 'none' }, '0'), h('span', { class: 'unit' }, 'kg')] : weight(e, val).filter(Boolean))); big.setAttribute('aria-label', (val == null ? 'Noch kein Gewicht' : L.kg(e, val)) + ', eintippen');
      const old = [...(e.history || []).map(x => x.kg), ...(ch && e.kg != null ? [e.kg] : [])].slice(-4), d = ch && e.kg != null ? Math.round((val - e.kg) * 100) / 100 : 0;
      before.replaceChildren(...(old.length ? [h('span', {}, 'vorher'), ...old.map(k => h('s', {}, L.fmt(k)))] : [e.kg == null ? 'Noch kein Gewicht. Schieb die Skala oder tipp auf die Zahl.' : 'Dein erstes Gewicht']), ...(d ? [h('b', {}, (d > 0 ? '+' : '−') + L.fmt(Math.abs(d)) + ' kg')] : []));
      tray.classList.toggle('on', ch); tip.classList.toggle('on', !ch); tray.inert = !ch; tip.inert = ch; if (ch) { save.textContent = L.kg(e, val) + ' übernehmen'; undo.setAttribute('aria-label', e.kg == null ? 'Verwerfen' : 'Zurück auf ' + L.kg(e)); }
    }
    async function commit(kg) {
      if (kg == null || kg === e.kg) return; const from = e.kg, was = e; e = L.setWeight(e, kg, now()); S.putExercise(e); val = e.kg; slide(true); paint(); after(e);
      if (from == null || kg > from) await GymParty.record({ name: e.name, from, to: kg, pair: e.pair });
      toast(L.kg(e) + ' gespeichert.', 'Rückgängig', () => { e = was; S.putExercise(was); val = was.kg; slide(true); paint(); after(e); });
    }
    async function type() { const v = await number(e.name, val, e.pair ? 'kg pro Seite' : 'kg'); if (v != null) { if (v === e.kg) { val = v; slide(); paint(); } else commit(v); } }
    build(); paint();
    return { el: h('div', { class: 'x-weight' }, big, before, h('div', { class: 'x-slide' }, minus, rail, plus), h('div', { class: 'x-slot' }, tip, tray)), set: x => { e = x; val = x.kg; slide(); paint(); }, commit, keep: x => { e = x; }, get dirty() { return val !== e.kg; } };
  }

  // ---------- the screen
  function exercise(id) {
    let e = S.exercise(id); if (!e) return { el: h('div', { class: 'empty', style: 'padding-top:30vh' }, h('h1', {}, S.state === 'loading' ? 'Einen Moment' : 'Übung nicht gefunden'), h('a', { class: 'btn line', href: '#plan' }, 'Zum Plan')) };
    const l = lib(e), play = player(e), tip = h('div', { class: 'x-tip' }), title = h('h1', {}), sub = h('p', { class: 'soft' }), small = h('p', { class: 'x-name', 'aria-hidden': 'true' }), warmBox = h('div', {}), climbBox = h('div', { class: 'chart' }), setsBox = h('div', { class: 'chart' });
    let climb = null, sets = null, io = null;
    const part = (name, ...kids) => h('section', { class: 'x-part rise' }, name ? h('h2', {}, name) : null, ...kids), steps = list => h('ol', { class: 'x-steps' }, list.map((t, i) => h('li', {}, h('span', { class: 'num', 'aria-hidden': 'true' }, String(i + 1)), h('p', {}, t))));
    const s1 = v => L.fmt(v), pause = l && (l.rest >= 60 ? [L.fmt(Math.round(l.rest / 6) / 10), 'Min. Pause'] : [String(l.rest), 'Sek. Pause']);

    const setsPart = part('Deine Sätze', setsBox), note = h('textarea', { id: 'note', placeholder: 'Sitzhöhe 4, Griff außen …', 'aria-label': 'Notiz' }); note.value = e.note || '';
    note.addEventListener('change', () => { e = { ...S.exercise(id), note: note.value.trim() }; S.putExercise(e); w.keep(e); toast('Notiz gespeichert.'); });
    const park = h('button', { class: 'btn line', type: 'button', onclick: () => { e = aside(e, !e.off); w.keep(e); state(); toast(e.off ? 'Liegt beiseite. Du findest sie unten im Plan.' : 'Wieder im Plan.'); } }), state = () => { park.textContent = e.off ? 'Wieder in den Plan' : 'Aus dem Plan beiseitelegen'; };

    const panels = {};
    if (l) panels.technik = h('div', {},
      part('Darauf achten', h('ul', { class: 'x-watch' }, l.mistakes.map(m => h('li', {}, h('p', { class: 'yes' }, svg(YES), h('span', {}, h('span', { class: 'x-sr' }, 'Richtig: '), m.right)), h('p', { class: 'no' }, svg(NO), h('span', {}, h('span', { class: 'x-sr' }, 'Falsch: '), m.wrong)))))),
      part('Ausführen', steps(l.steps)),
      part('So fühlt es sich an', h('p', { class: 'x-feel' }, l.feel)),
      part('Atmung und Tempo', h('p', {}, l.breath), h('div', { class: 'x-pace' }, [['Zurück', l.tempo[0]], ['Halten', l.tempo[1]], ['Kraft', l.tempo[2]], ['Halten', l.tempo[3]]].filter(x => x[1]).map(([n, v]) => h('div', {}, h('b', { class: 'num' }, s1(v), h('span', { class: 'unit' }, 's')), h('span', { class: 'soft' }, n))))),
      part(null, h('div', { class: 'tile x-extra' }, star(), h('div', {}, h('h3', {}, 'Extra-Tipp'), h('p', {}, l.tip)))));
    panels.aufbau = h('div', {},
      l ? part(null, h('div', { class: 'x-stats' }, [[String(l.sets), 'Sätze'], [`${l.reps[0]}–${l.reps[1]}`, 'Wdh.'], pause].map(([v, n]) => h('div', { class: 'tile' }, h('b', { class: 'num' }, v), h('span', { class: 'soft' }, n))))) : null,
      l ? part('Einstellen', steps(l.setup)) : null, warmBox,
      l ? part('Gerät besetzt?', h('ul', { class: 'x-swap' }, l.swap.map(t => h('li', { class: 'tile' }, icon('turn'), h('span', {}, t))))) : null);
    panels.verlauf = h('div', {}, part('Dein Aufstieg', climbBox), setsPart, part('Notiz', note), part(null, park));

    const w = weigh(e, tip, x => { e = x; side(); });
    function side() {
      title.textContent = e.name; title.style.setProperty('--n', Math.max(7, ...e.name.split(/[\s-]+/).map(x => x.length))); small.replaceChildren(h('b', {}, e.name), h('span', {}, e.kg == null ? '' : L.kg(e)));
      sub.textContent = l ? muscles(l.muscles.primary) + (l.muscles.secondary.length ? `, dazu ${l.muscles.secondary.map(k => UI.NAMES[k] || k).join(', ')}` : '') : DAY[e.day];
      const s = L.suggest(e, S.workouts(), GymLib); tip.replaceChildren(star(), h('p', {}, s.reason), ...(s.kg != null && s.kg !== e.kg ? [h('button', { type: 'button', onclick: () => w.commit(s.kg) }, `Auf ${L.kg(e, s.kg)}`)] : []));
      const warm = L.warmup(e), per = e.kg ? L.plates(e.kg) : [], disc = (l && /Scheiben|je Seite|pro Seite/.test(l.setup.join(' ')) || e.pair) && e.motion !== 'seitenheben' && per.length;
      warmBox.replaceChildren(...[warm.length ? part('Aufwärmen', h('div', { class: 'x-warm' }, [...warm, { kg: e.kg, on: true }].map(x => h('div', { class: x.on ? 'on' : null, style: `--h:${Math.round(x.kg / e.kg * 100)}%` }, h('i', { 'aria-hidden': 'true' }), h('b', { class: 'num' }, L.fmt(x.kg)), h('span', { class: 'soft' }, x.on ? 'Los' : `${x.reps} Wdh.`)))), h('p', { class: 'soft small' }, e.pair ? 'kg pro Seite' : 'in kg')) : null,
        disc ? part('Scheiben pro Seite', h('div', { class: 'tile x-disc' }, plates(per), h('p', {}, per.map(p => L.fmt(p)).join(' + ') + ' kg' + (per.rest ? `, es fehlen ${L.fmt(per.rest)} kg` : '')))) : null].filter(Boolean));
      if (!warm.length && !disc && !l) warmBox.replaceChildren(part(null, h('p', { class: 'soft' }, 'Ab 20 kg stehen hier deine Aufwärmsätze.')));
      state(); wipe(); if (seg.value === 'verlauf') draw(); if (warmBox.isConnected) UI.rise(warmBox);
    }
    // the drawings need a width, so they are made when their view is open
    const wipe = () => { climb?.destroy?.(); sets?.destroy?.(); climb = sets = null; };
    function draw() { if (climb || !climbBox.isConnected) return; const ws = done(); setsPart.hidden = !ws.some(x => x.sets.some(s => s.ex === id)); climb = GymChart.climb(climbBox, e, { workouts: ws }); if (!setsPart.hidden) sets = GymChart.sets(setsBox, e, ws); }
    const names = [['technik', 'Technik'], ['aufbau', 'Aufbau'], ['verlauf', 'Verlauf']].filter(x => panels[x[0]]), first = seen.id === id && panels[seen.tab] ? seen.tab : names[0][0];
    const mark = h('div', { class: 'x-mark' }), seg = tabs(names, first, v => { open(v); const y = mark.getBoundingClientRect().bottom; if (y < TOP) scrollTo({ top: scrollY + y - TOP + 1, behavior: 'instant' }); }, 'Ansicht der Übung');
    function open(v) { seen = { id, tab: v }; for (const k in panels) panels[k].hidden = k !== v; if (v === 'verlauf') draw(); if (panels[v].isConnected) UI.rise(panels[v]); }
    names.forEach(([k, t]) => { panels[k].setAttribute('role', 'tabpanel'); panels[k].setAttribute('aria-label', t); panels[k].className = 'x-panel'; });
    side(); open(first);

    const bar = h('div', { class: 'x-bar' }, h('button', { class: 'sq', type: 'button', 'aria-label': 'Zurück', onclick: () => history.length > 1 && App.came ? history.back() : go('plan') }, icon('back')), small, h('button', { class: 'sq', type: 'button', 'aria-label': 'Übung bearbeiten', onclick: () => edit(e, e.day) }, icon('more')));
    const onScroll = () => bar.classList.toggle('solid', scrollY > 4), head = h('div', { class: 'x-title' }, title, sub);
    const el = h('div', { class: 'ue' }, bar, h('div', { class: 'x-grid' }, h('div', { class: 'x-left' }, play.box, play.tempo), h('div', { class: 'x-right' }, head, w.el, mark, h('div', { class: 'x-tabs' }, seg.el), Object.values(panels))));
    return { el,
      enter() { try { window.GymFX?.mood?.('exercise'); } catch (x) { console.error(x); } play.begin(); if (seg.value === 'verlauf') draw(); addEventListener('scroll', onScroll, { passive: true }); onScroll(); if ('IntersectionObserver' in window) { io = new IntersectionObserver(x => bar.classList.toggle('named', !x[0].isIntersecting && x[0].boundingClientRect.top < TOP), { rootMargin: `-${TOP}px 0px 0px` }); io.observe(title); } },
      update() { const x = S.exercise(id); if (!x || w.dirty) return; e = x; w.set(x); if (document.activeElement !== note) note.value = x.note || ''; side(); },
      leave() { removeEventListener('scroll', onScroll); io?.disconnect(); wipe(); if (note.value.trim() !== (S.exercise(id)?.note || '') && S.exercise(id)) S.putExercise({ ...S.exercise(id), note: note.value.trim() }); } };
  }
  const plates = list => { const H = { 25: 84, 20: 78, 15: 66, 10: 54, 5: 42, 2.5: 34, 1.25: 28 }; let x = 40, s = '<rect x="0" y="43" width="38" height="6" fill="#aaa7a0"/><rect x="34" y="36" width="5" height="20" fill="#f6f4ef"/>'; for (const p of list) { const g = H[p] || 40, w = p >= 15 ? 13 : 9; s += `<rect x="${x}" y="${46 - g / 2}" width="${w}" height="${g}" rx="2.500" fill="#000" stroke="#f6f4ef" stroke-width="1.5"/>`; for (let i = 3; i < w - 1; i += 2.4) s += `<path d="M${x + i} ${50 - g / 2}V${42 + g / 2}" stroke="#f6f4ef" stroke-width="${i < 6 ? 1.3 : .6}"/>`; x += w + 2; } s += `<rect x="${x + 1}" y="43" width="26" height="6" fill="#aaa7a0"/>`; return svg(`<svg viewBox="0 0 ${x + 30} 92" style="height:104px;max-width:100%" aria-hidden="true">${s}</svg>`); };
  Screens.exercise = exercise;
})();
