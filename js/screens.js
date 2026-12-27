/* The four screens beside the training: today, plan, one exercise, climb. Each returns { el, update?, leave? }. */
window.Screens = (() => {
  const { h, icon, svg, star, DAY, weight, when, lib, muscles, pic, sheet, ask, toast, hold, show, id: slug, local } = UI, S = GymStore, L = GymLogic, now = () => Date.now();
  const done = () => S.workouts().filter(w => w.end);
  const App_visits = S.solo ? (local.set('visits', local.get('visits', 0) + 1), local.get('visits', 1)) : 0;
  const go = hash => { location.hash = hash; };

  // ---------- today
  const mark = d => { const c = d.today ? 'var(--red)' : 'none'; const ring = `<circle cx="15" cy="15" r="14" fill="none" stroke="${c}" stroke-width="1.600"/>`; return svg(`<svg viewBox="0 0 30 30" aria-hidden="true">${ring}${d.day === 'push' ? '<path fill="#f6f4ef" d="M15 3l2.200 9.800L27 15l-9.800 2.200L15 27l-2.200-9.800L3 15l9.800-2.200z"/>' : d.day === 'pull' ? '<circle cx="15" cy="15" r="7.500" fill="none" stroke="#f6f4ef" stroke-width="2.200"/><circle cx="15" cy="15" r="2.600" fill="#f6f4ef"/>' : '<circle cx="15" cy="15" r="1.800" fill="#6d6b66"/>'}</svg>`); };
  function today() {
    const el = h('div', {}), exs = S.exercises(), ws = S.workouts(), live = S.live();
    if (!exs.length) return { el: h('div', {}, empty()) };
    const day = live?.day || L.nextDay(ws), other = day === 'push' ? 'pull' : 'push', coach = L.coach(exs.filter(e => !e.off), ws, GymLib, now()), week = L.week(ws, now()), rank = L.rank(exs, ws), list = S.exercises(day);
    const host = h('div', {}), need = {}; for (const e of list) { const m = lib(e)?.muscles; m?.secondary.forEach(k => need[k] ??= .3); m?.primary.forEach(k => need[k] = 1); }
    let tired = false; const load = L.muscles(ws, exs, GymLib, now()), has = Object.values(load).some(v => v > .05);
    const legend = h('button', { class: 'chip', 'aria-label': 'Ansicht der Figur wechseln', onclick: () => { tired = !tired; legend.textContent = tired ? 'Rot: noch müde' : 'Rot: heute dran'; UI.stage?.heat(tired ? load : need); } }, 'Rot: heute dran');
    const text = coach.title.startsWith(DAY[day]) && !live ? DAY[day] : live ? DAY[day] : coach.title;
    const rows = h('div', { class: 'strip' }, list.map(e => h('a', { class: 'card', href: '#uebung-' + e.id }, pic(e.motion, '_s'), h('b', {}, e.name), h('div', { class: 'num' }, weight(e)))));
    el.append(
      h('div', { class: 'hero' }, host, h('div', { class: 'top' }, has ? legend : h('span', { class: 'chip' }, 'Rot: heute dran'), h('a', { class: 'rank', href: '#aufstieg' }, rank.title, h('small', {}, L.fmt(rank.points) + ' Punkte'))),
        h('div', { class: 'say' }, h('h1', { style: text === DAY[day] ? '' : 'font-size:40px' }, text === DAY[day] ? (live ? DAY[day] + ' läuft' : DAY[day] + ' ist dran') : text), h('p', {}, coach.text))),
      h('div', { class: 'pad' },
        h('div', { class: 'week', role: 'img', 'aria-label': `${week.count} von ${week.goal} Trainings diese Woche` }, week.days.map(d => h('div', { class: d.today ? 'today' : '' }, mark(d), d.label))),
        h('div', { class: 'stack' }, h('button', { class: 'btn', onclick: () => Training.start(day) }, live ? 'Weiter trainieren' : DAY[day] + ' starten'), !live && S.exercises(other).length ? h('button', { class: 'link', onclick: () => Training.start(other) }, 'Lieber ' + DAY[other] + ' machen') : null)),
      h('div', { class: 'pad head' }, h('h2', {}, DAY[day] + '-Tag'), h('span', { class: 'soft small' }, `${list.length} Übungen`)), rows);
    const last = done().slice(-3).reverse();
    if (last.length) el.append(h('div', { class: 'pad' }, h('div', { class: 'head' }, h('h2', {}, 'Zuletzt')), last.map(w => h('button', { class: 'last row', style: 'width:100%;justify-content:space-between;text-align:left', onclick: () => past(w) }, h('span', {}, h('b', { style: 'font-weight:600' }, DAY[w.day]), ' ', when(w.start)), h('span', { class: 'soft small' }, w.sets.length ? `${w.sets.length} Sätze, ${tons(L.volume(w, exs))}` : 'Check-in')))));
    show(host, 'statue', { heat: need, spin: 9, tempo: [2, 1, 2, 1], label: 'Athlet, die Muskeln für heute leuchten rot' });
    return { el };
  }
  const tons = v => v >= 1000 ? L.fmt(Math.round(v / 100) / 10) + ' t' : L.fmt(Math.round(v)) + ' kg';
  function empty() {
    const s = S.state, wait = s === 'loading';
    return h('div', { class: 'empty', style: 'padding-top:32vh' }, h('h1', {}, wait ? 'Lade deinen Plan' : s === 'offline' ? 'Keine Verbindung' : 'Dein Plan ist leer'), h('p', { class: 'soft' }, wait ? 'Einen Moment.' : s === 'offline' ? 'Dein Plan erscheint hier von selbst, sobald du wieder Netz hast.' : 'Leg deine erste Übung an. Zu 19 Übungen gibt es eine 3D-Anleitung.'), wait || s === 'offline' ? null : h('button', { class: 'btn', onclick: () => edit(null, 'push') }, 'Übung anlegen'), wait || s === 'offline' ? null : h('button', { class: 'btn line', onclick: load }, 'Daten einfügen'), S.solo && s === 'local' ? h('p', { class: 'soft small' }, `In diesem Browser ${App_visits === 1 ? 'zum ersten Mal' : App_visits + '-mal'} geöffnet`) : null);
  }

  // one finished workout, to look at or delete
  function past(w) {
    const exs = S.exercises(), by = new Map(); w.sets.forEach(s => by.set(s.ex, [...(by.get(s.ex) || []), s]));
    sheet(`${DAY[w.day]} ${when(w.start)}`, close => [
      h('p', { class: 'soft', style: 'margin-bottom:14px' }, w.sets.length ? `${L.minutes(w)} Minuten, ${tons(L.volume(w, exs))} bewegt` : `Check-in um ${new Date(w.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr, ohne eingetragene Sätze`),
      [...by].map(([id, sets]) => h('div', { class: 'sets-line' }, h('span', {}, S.exercise(id)?.name || id), h('span', { class: 'soft', style: 'text-align:right' }, sets.map(s => `${L.fmt(s.kg)} × ${s.reps}`).join(', ')))),
      w.sets.length ? null : h('button', { class: 'btn line', onclick: () => { close(); S.putWorkout({ ...w, day: w.day === 'push' ? 'pull' : 'push' }); App.draw(); } }, 'War ' + (w.day === 'push' ? 'Pull' : 'Push')),
      h('button', { class: 'btn danger', style: 'margin-top:20px', onclick: async () => { close(); S.dropWorkout(w.id); toast('Training gelöscht.', 'Rückgängig', () => S.putWorkout(w)); App.draw(); } }, 'Training löschen')]);
  }

  // ---------- plan
  // An exercise can be put aside: it leaves the plan and the training, and keeps its weights and history
  function aside(e, off) { const x = { ...S.exercise(e.id) }; if (off) x.off = true; else { delete x.off; x.order = Math.max(0, ...S.exercises(x.day).map(k => k.order)) + 1; } S.putExercise(x); return x; }
  function plan() {
    const el = h('div', {}); if (!S.exercises().length) return { el: h('div', {}, empty()) };
    let day = local.get('day', 'push'), change = false; const ws = done(), tabs = h('div', { class: 'days', role: 'tablist' }), list = h('ul', { class: 'list' }), rest = h('div', {}), tool = h('button', { class: 'btn line', onclick: () => { change = !change; fill(); } });
    const row = e => {
      const l = L.lastSets(e.id, ws), sp = h('span', { class: 'spark' }); sp.append(...parse(GymChart.spark(e)));
      const swap = h('button', { class: 'sq ring', 'aria-label': e.name + (e.off ? ' in den Plan holen' : ' beiseitelegen'), onclick: () => { const was = S.exercise(e.id); aside(e, !e.off); fill(); toast(e.off ? `${e.name} ist wieder im Plan.` : `${e.name} liegt beiseite.`, 'Rückgängig', () => { S.putExercise(was); fill(); }); } }, icon(e.off ? 'plus' : 'minus'));
      const grip = change && !e.off ? h('button', { class: 'sq grip', 'aria-label': `${e.name} verschieben, mit Pfeiltasten oder ziehen` }, svg('<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>')) : null, li = h('li', { class: e.off ? 'off' : '', 'data-id': e.id }); if (grip) drag(li, grip);
      li.append(...[grip, h('a', { class: 'ex', href: '#uebung-' + e.id }, pic(e.motion, '_s'), h('div', {}, h('h3', {}, e.name), h('p', { class: 'soft small' }, l ? `Zuletzt ${l.sets.map(s => s.reps).join(', ')} Wdh.` : muscles(lib(e)?.muscles.primary))), h('div', { class: 'val' }, weight(e), change ? null : sp)), change ? swap : null].filter(Boolean)); return li;
    };
    // the order: hold the three lines and pull. What is on the screen when the finger lifts is saved
    const store = () => { [...list.children].forEach((li, i) => { const e = S.exercise(li.dataset.id); if (e && e.order !== i + 1) S.putExercise({ ...e, order: i + 1 }); }); S.exercises(day, true).filter(e => e.off).forEach((e, i) => { const n = list.children.length + 1 + i; if (e.order !== n) S.putExercise({ ...e, order: n }); }); };
    function drag(li, grip) {
      let y0 = 0, y = 0, on = false, raf = 0;
      const place = () => { li.style.transform = 'none'; const top = li.getBoundingClientRect().top; li.style.transform = `translateY(${y - y0 - top}px)`; };
      const step = () => { if (!on) return; const edge = y < 130 ? -9 : y > innerHeight - 150 ? 9 : 0; if (edge) scrollBy(0, edge); place(); const mid = li.getBoundingClientRect().top + li.offsetHeight / 2, up = li.previousElementSibling, down = li.nextElementSibling, half = k => { const r = k.getBoundingClientRect(); return r.top + r.height / 2; }; if (up && mid < half(up)) { up.before(li); GymSound.tap(); place(); } else if (down && mid > half(down)) { down.after(li); GymSound.tap(); place(); } raf = requestAnimationFrame(step); };
      grip.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); on = true; y = ev.clientY; y0 = y - li.getBoundingClientRect().top; li.classList.add('lift'); const move = e => { y = e.clientY; }, end = () => { if (!on) return; on = false; cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); li.style.transform = ''; li.classList.remove('lift'); store(); }; addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); raf = requestAnimationFrame(step); });
      grip.addEventListener('keydown', ev => { const k = ev.key === 'ArrowUp' ? li.previousElementSibling : ev.key === 'ArrowDown' ? li.nextElementSibling : null; if (!k) return; ev.preventDefault(); ev.key === 'ArrowUp' ? k.before(li) : k.after(li); grip.focus(); store(); });
      li.addEventListener('contextmenu', ev => ev.preventDefault());
    }
    const hint = h('p', { class: 'pad soft small hintline' }, 'Halte die drei Striche und zieh die Übung an ihren Platz. Minus legt sie beiseite.');
    const fill = () => {
      hint.hidden = !change;
      tabs.replaceChildren(...['push', 'pull'].map(d => h('button', { role: 'tab', 'aria-selected': String(d === day), onclick: () => { day = d; local.set('day', d); fill(); scrollTo(0, 0); } }, DAY[d], h('sup', {}, String(S.exercises(d).length)))));
      const all = S.exercises(day, true), off = all.filter(e => e.off), on = all.filter(e => !e.off); el.classList.toggle('change', change);
      list.replaceChildren(...on.map(row)); if (!on.length) list.append(h('li', { class: 'pad soft', style: 'padding-block:20px' }, 'Gerade liegen alle Übungen beiseite.'));
      rest.replaceChildren(...(off.length ? [h('div', { class: 'pad head' }, h('h2', {}, 'Beiseite'), h('span', { class: 'soft small' }, `${off.length} ${off.length === 1 ? 'Übung' : 'Übungen'}`)), h('ul', { class: 'list' }, off.map(row))] : []));
      tool.replaceChildren(change ? 'Fertig' : 'Plan bearbeiten'); tool.className = change ? 'btn' : 'btn line';
    };
    fill(); el.append(tabs, h('div', { class: 'pad' }, tool), hint, list, h('div', { class: 'pad stack', style: 'padding-top:22px' }, h('button', { class: 'btn line', onclick: () => edit(null, day) }, icon('plus'), 'Übung hinzufügen')), rest); return { el, update: fill };
  }
  const parse = html => { const t = document.createElement('template'); t.innerHTML = html; return [...t.content.childNodes]; };       // spark() returns a drawing made of numbers only

  // ---------- one exercise
  const PHASES = { up: ['Kraft', 'ausatmen'], top: ['Halten', 'Spannung'], down: ['Langsam zurück', 'einatmen'], low: ['Dehnung', 'kurz'] };
  function player(e, o = {}) {          // stage + tempo line + tools
    const l = lib(e), host = h('div', { class: 'show' }), t = l?.tempo || [3, 1, 1, 1], order = ['up', 'top', 'down', 'low'], secs = { up: Math.max(t[2], .8), top: Math.max(t[3], .3), down: Math.max(t[0], 1), low: Math.max(t[1], .3) };
    const segs = order.map(k => h('i', { style: `flex:${secs[k]} 1 0` })), word = h('b', {}, ' '), how = h('span', { class: 'soft' }, ' '); let last = '';
    const playB = h('button', { class: 'chip', 'aria-label': 'Anhalten', onclick: () => toggle() }, icon('pause')), slow = h('button', { class: 'chip', 'aria-pressed': 'false', onclick: () => { const on = slow.getAttribute('aria-pressed') !== 'true'; slow.setAttribute('aria-pressed', on); if (UI.stage) UI.stage.speed = on ? .4 : 1; } }, 'Zeitlupe');
    const tips = h('button', { class: 'chip', 'aria-pressed': 'true', onclick: () => { const on = tips.getAttribute('aria-pressed') !== 'true'; tips.setAttribute('aria-pressed', on); if (UI.stage) { UI.stage.labels = on; UI.stage.draw(); } } }, 'Tipps');
    const view = (name, a, el) => h('button', { class: 'chip', onclick: () => { UI.stage?.setSway(false); UI.stage?.view(a, el, 1); } }, name);
    function toggle() { const st = UI.stage; if (!st) return; if (st.playing) st.pause(); else st.play(); playB.replaceChildren(icon(st.playing ? 'pause' : 'play')); playB.setAttribute('aria-label', st.playing ? 'Anhalten' : 'Abspielen'); }
    const box = h('div', {}, host, UI.can ? h('div', { class: 'tempo', 'aria-hidden': 'true' }, h('div', { class: 'track' }, segs), h('p', {}, word, how)) : null, UI.can ? h('div', { class: 'tools' }, playB, slow, tips, view('Vorn', 0, 6), view('Seite', 90, 6), view('Hinten', 180, 8)) : null);
    const begin = () => show(host, e.motion, { red: l ? [l.muscles.primary, l.muscles.secondary] : [[], []], tempo: [secs.down, secs.low, secs.up, secs.top], label: e.name + ' in 3D, mit dem Finger drehbar', onTap: toggle, ready: st => st.setSway(true),
      onTime: (x, k, f) => { const i = order.indexOf(k); segs.forEach((s, j) => s.style.setProperty('--p', j < i ? 1 : j === i ? f : 0)); if (k !== last) { last = k; word.textContent = PHASES[k][0]; how.textContent = PHASES[k][1] + ', ' + L.fmt(Math.round(secs[k] * 10) / 10) + ' s'; } } });
    return { box, begin, host };
  }
  function weigh(e0, after) {          // the big number with its two buttons; saving moves the old weight into the history
    let e = e0, val = e.kg; const big = h('button', { class: 'big', 'aria-label': 'Gewicht eintippen', onclick: () => type() }), before = h('p', { class: 'before' }), save = h('button', { class: 'btn', onclick: () => commit(val) }), tray = h('div', { class: 'save' }, h('div', {}, save));
    const line = d => { const n = Math.max(0, Math.round(((val ?? 0) + d * (e.step || 2.5)) * 100) / 100); val = n; GymSound.tap(); paint(); };
    const minus = hold(h('button', { class: 'step', 'aria-label': 'Weniger' }, icon('minus')), () => line(-1)), plus = hold(h('button', { class: 'step', 'aria-label': 'Mehr' }, icon('plus')), () => line(1));
    function paint() { big.className = 'big' + (e.pair ? ' pair' : ''); big.replaceChildren(...[weight(e, val)].flat().filter(Boolean)); const old = (e.history || []).slice(-4); before.replaceChildren(...(old.length ? ['vorher', ...old.map(x => h('s', {}, L.fmt(x.kg)))] : [e.kg == null ? 'Noch kein Gewicht. Tipp auf die Zahl.' : 'Dein erstes Gewicht'])); const ch = val != null && val !== e.kg; tray.classList.toggle('on', ch); tray.inert = !ch; if (ch) save.textContent = L.kg(e, val) + ' übernehmen'; }
    async function commit(kg) { if (kg == null || kg === e.kg) return; const from = e.kg, was = e; e = L.setWeight(e, kg, now()); S.putExercise(e); val = e.kg; paint(); after?.(e); if (from == null || kg > from) await GymParty.record({ name: e.name, from, to: kg, pair: e.pair }); toast(L.kg(e) + ' gespeichert.', 'Rückgängig', () => { e = was; S.putExercise(was); val = was.kg; paint(); after?.(e); }); }
    async function type() { const v = await number(e.name, val, e.pair ? 'kg pro Seite' : 'kg'); if (v != null) commit(v); }
    paint(); return { el: h('div', {}, h('div', { class: 'weight' }, minus, big, plus), before, tray), set: x => { e = x; val = x.kg; paint(); }, commit, get dirty() { return val !== e.kg; } };
  }
  const number = (title, value, unit) => sheet(title, close => { const inp = h('input', { type: 'text', inputmode: 'decimal', id: 'kg', value: value == null ? '' : L.fmt(value), 'aria-label': unit, autocomplete: 'off', style: 'font:700 44px var(--serif);text-align:center;padding:18px' }), bad = h('p', { class: 'red small', role: 'alert' }), ok = () => { const v = L.parseKg(inp.value); if (v == null) { bad.textContent = 'Bitte eine Zahl eingeben, zum Beispiel 42,5.'; inp.focus(); } else close(v); }; setTimeout(() => { inp.focus(); inp.select(); }, 60); return h('form', { class: 'stack', onsubmit: ev => { ev.preventDefault(); ok(); } }, h('p', { class: 'soft' }, unit), inp, bad, h('button', { class: 'btn', type: 'submit' }, 'Speichern')); });

  function exercise(id) {
    let e = S.exercise(id); if (!e) return { el: h('div', { class: 'empty', style: 'padding-top:30vh' }, h('h1', {}, S.state === 'loading' ? 'Einen Moment' : 'Übung nicht gefunden'), h('a', { class: 'btn line', href: '#plan' }, 'Zum Plan')) };
    const l = lib(e), ws = done(), play = player(e), X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', V = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.500l5.500 5.500L20 6.500"/></svg>';
    const tip = h('div', {}), charts = h('div', {}), extra = h('div', {}), title = h('h1', {}, e.name), sub = h('p', { class: 'soft', style: 'margin-top:8px' });
    const w = weigh(e, x => { e = x; side(); }); let climb = null, sets = null;
    function side() {
      sub.textContent = l ? muscles(l.muscles.primary) + (l.muscles.secondary.length ? `, dazu ${l.muscles.secondary.map(k => UI.NAMES[k]).join(', ')}` : '') : DAY[e.day];
      const s = L.suggest(e, S.workouts(), GymLib); tip.replaceChildren(h('div', { class: 'hint' }, star(), h('div', {}, h('p', {}, s.reason), s.kg != null && s.kg !== e.kg ? h('button', { class: 'link', style: 'padding:0', onclick: () => w.commit(s.kg) }, `Auf ${L.kg(e, s.kg)} gehen`) : null)));
      const warm = L.warmup(e), per = e.kg ? L.plates(e.kg) : [], scheiben = l && /Scheiben|je Seite|pro Seite/.test(l.setup.join(' ')) || e.pair;
      extra.replaceChildren(...[warm.length ? h('section', { class: 'b' }, h('h2', {}, 'Aufwärmen'), h('div', { class: 'warm' }, warm.map(x => h('div', {}, h('div', { class: 'num' }, weight(e, x.kg)), h('p', { class: 'soft small', style: 'margin-top:5px' }, `${x.reps} Wdh.`))))) : null,
        scheiben && e.motion !== 'seitenheben' && per.length ? h('section', { class: 'b' }, h('h2', {}, 'Scheiben pro Seite'), h('p', {}, per.map(p => L.fmt(p)).join(' + ') + ' kg' + (per.rest ? `, es fehlen ${L.fmt(per.rest)} kg` : '')), plates(per)) : null].filter(Boolean));
      climb?.update(e, { workouts: ws }); 
    }
    const note = h('textarea', { id: 'note', placeholder: 'Sitzhöhe 4, Griff außen …', 'aria-label': 'Notiz' }); note.value = e.note || ''; note.addEventListener('change', () => { e = { ...S.exercise(id), note: note.value.trim() }; S.putExercise(e); toast('Notiz gespeichert.'); });
    const park = h('button', { class: 'btn line', onclick: () => { e = aside(e, !e.off); state(); toast(e.off ? 'Liegt beiseite. Du findest sie unten im Plan.' : 'Wieder im Plan.'); } }), state = () => { park.textContent = e.off ? 'Wieder in den Plan' : 'Aus dem Plan beiseitelegen'; }; state();
    const guide = l ? [
      h('section', { class: 'b' }, h('h2', {}, 'Darauf achten'), h('ul', { class: 'mist' }, l.mistakes.map(m => h('li', {}, h('p', { class: 'yes' }, svg(V), h('span', {}, m.right)), h('p', { class: 'no' }, svg(X), h('span', {}, m.wrong)))))),
      h('section', { class: 'b' }, h('h2', {}, 'Einstellen'), h('ul', { class: 'steps' }, l.setup.map((t, i) => h('li', {}, h('span', { class: 'num' }, String(i + 1)), h('span', {}, t))))),
      h('section', { class: 'b' }, h('h2', {}, 'Ausführen'), h('ul', { class: 'steps' }, l.steps.map((t, i) => h('li', {}, h('span', { class: 'num' }, String(i + 1)), h('span', {}, t))))),
      h('section', { class: 'b' }, h('h2', {}, 'So fühlt es sich an'), h('p', {}, l.feel)),
      h('section', { class: 'b' }, h('dl', { class: 'facts' }, [['Sätze', `${l.sets} mit ${l.reps[0]} bis ${l.reps[1]} Wiederholungen`], ['Pause', l.rest >= 60 ? `${L.fmt(Math.round(l.rest / 6) / 10)} Minuten` : `${l.rest} Sekunden`], ['Atmung', l.breath], ['Tempo', `${L.fmt(l.tempo[0])} s zurück, ${l.tempo[1] ? L.fmt(l.tempo[1]) + ' s halten, ' : ''}${L.fmt(l.tempo[2])} s Kraft${l.tempo[3] ? ', ' + L.fmt(l.tempo[3]) + ' s halten' : ''}`], ['Extra-Tipp', l.tip], ['Gerät besetzt?', l.swap.join(' oder ')]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))))] : [];
    side();
    const climbBox = h('div', { class: 'chart' }), setsBox = h('div', { class: 'chart' });
    const el = h('div', {}, h('div', { class: 'bar' }, h('button', { class: 'sq', 'aria-label': 'Zurück', onclick: () => history.length > 1 && App.came ? history.back() : go('plan') }, icon('back')), h('button', { class: 'sq', 'aria-label': 'Übung bearbeiten', onclick: () => edit(e, e.day) }, icon('more'))),
      h('div', { class: 'detail' }, h('div', { class: 'left' }, play.box), h('div', { class: 'right' }, h('div', { class: 'title' }, title, sub), w.el, tip, guide,
        h('section', { class: 'b' }, h('h2', {}, 'Dein Aufstieg'), climbBox), ws.some(x => x.sets.some(s => s.ex === id)) ? h('section', { class: 'b' }, h('h2', {}, 'Deine Sätze'), setsBox) : null, extra,
        h('section', { class: 'b' }, h('h2', {}, 'Notiz'), note), h('section', { class: 'b' }, park))));
    return { el, enter() { play.begin(); climb = GymChart.climb(climbBox, e, { workouts: ws }); if (setsBox.isConnected) sets = GymChart.sets(setsBox, e, ws); }, update() { const x = S.exercise(id); if (!x || w.dirty) return; e = x; title.textContent = x.name; w.set(x); state(); if (document.activeElement !== note) note.value = x.note || ''; side(); }, leave() { climb?.destroy?.(); sets?.destroy?.(); if (note.value.trim() !== (S.exercise(id)?.note || '') && S.exercise(id)) S.putExercise({ ...S.exercise(id), note: note.value.trim() }); } };
  }
  const plates = list => { const H = { 25: 84, 20: 78, 15: 66, 10: 54, 5: 42, 2.5: 34, 1.25: 28 }; let x = 40, s = '<rect x="0" y="43" width="38" height="6" fill="#aaa7a0"/><rect x="34" y="36" width="5" height="20" fill="#f6f4ef"/>'; for (const p of list) { const g = H[p] || 40, w = p >= 15 ? 13 : 9; s += `<rect x="${x}" y="${46 - g / 2}" width="${w}" height="${g}" rx="2.500" fill="#000" stroke="#f6f4ef" stroke-width="1.500"/>`; for (let i = 3; i < w - 1; i += 2.4) s += `<path d="M${x + i} ${50 - g / 2}V${42 + g / 2}" stroke="#f6f4ef" stroke-width="${i < 6 ? 1.3 : .6}"/>`; x += w + 2; } s += `<rect x="${x + 1}" y="43" width="26" height="6" fill="#aaa7a0"/>`; return svg(`<svg viewBox="0 0 ${x + 30} 92" style="height:92px;max-width:100%;margin-top:8px" aria-hidden="true">${s}</svg>`); };

  // add or change an exercise
  function edit(e, day) {
    const fresh = !e, x = e ? { ...e } : { id: '', name: '', day, order: Math.max(0, ...S.exercises(day, true).map(k => k.order)) + 1, pair: false, kg: null, since: null, step: 2.5, motion: null, note: '', history: [] };
    return sheet(fresh ? 'Neue Übung' : 'Übung bearbeiten', close => {
      const name = h('input', { type: 'text', id: 'ename', value: x.name, maxlength: 60, autocomplete: 'off' }), bad = h('p', { class: 'red small', role: 'alert' });
      const opts = (list, get, set) => { const r = h('div', { class: 'row', role: 'radiogroup' }); const f = () => r.replaceChildren(...list.map(([v, t]) => h('button', { class: 'chip', type: 'button', role: 'radio', 'aria-checked': String(get() === v), onclick: () => { set(v); f(); } }, t))); f(); return r; };
      const motions = Object.keys(GymLib), pick = h('div', { class: 'pick' }), drawP = () => pick.replaceChildren(...[...motions, null].map(m => h('button', { type: 'button', 'aria-pressed': String(x.motion === m), onclick: () => { x.motion = m; if (!name.value && m) name.value = NAMES[m] || ''; drawP(); } }, m ? pic(m, '_s') : h('div', { style: 'aspect-ratio:5/6;display:grid;place-items:center' }, 'keine'), m ? NAMES[m] : 'Ohne Bild'))); drawP();
      const hist = h('ul', { class: 'hist' }), drawH = () => hist.replaceChildren(...x.history.map((k, i) => h('li', {}, h('s', {}, L.kg(x, k.kg)), h('span', { class: 'row' }, k.at ? h('span', { class: 'soft small', style: 'font-family:var(--sans);font-weight:400' }, 'seit ' + new Date(k.at).toLocaleDateString('de-DE')) : null, h('button', { type: 'button', class: 'sq', 'aria-label': L.kg(x, k.kg) + ' entfernen', onclick: () => { x.history = x.history.filter((_, j) => j !== i); drawH(); } }, icon('close')))))); drawH();
      const move = d => { const all = S.exercises(x.day), i = all.findIndex(k => k.id === x.id), j = i + d; if (i < 0 || j < 0 || j >= all.length) return; [all[i], all[j]] = [all[j], all[i]]; all.forEach((k, n) => { if (k.order !== n + 1) S.putExercise({ ...k, order: n + 1 }); }); x.order = j + 1; toast(`Jetzt an Stelle ${j + 1}.`); };
      const save = () => { x.name = name.value.trim(); if (!x.name) { bad.textContent = 'Gib der Übung einen Namen.'; name.focus(); return; } if (fresh) { let b = slug(x.name), n = 2, i = b; while (S.exercise(i)) i = b + '_' + n++; x.id = i; } else if (x.day !== e.day) x.order = Math.max(0, ...S.exercises(x.day, true).map(k => k.order)) + 1; S.putExercise(x); close(); if (fresh) go('uebung-' + x.id); else App.draw(); };
      return h('form', { class: 'stack', style: 'gap:20px', onsubmit: ev => { ev.preventDefault(); save(); } }, h('label', { class: 'f' }, 'Name', name), bad, h('label', { class: 'f' }, 'Tag', opts([['push', 'Push'], ['pull', 'Pull']], () => x.day, v => x.day = v)), h('label', { class: 'f' }, 'Gewicht zählt', opts([[false, 'Gesamt'], [true, 'Pro Seite (2 ×)']], () => !!x.pair, v => x.pair = v)), h('label', { class: 'f' }, 'Schritt', opts([1, 1.25, 2.5, 5, 7].map(v => [v, L.fmt(v)]), () => x.step, v => x.step = v)),
        fresh ? null : h('div', { class: 'row' }, h('button', { class: 'btn line', type: 'button', onclick: () => move(-1) }, icon('up'), 'Früher'), h('button', { class: 'btn line', type: 'button', onclick: () => move(1) }, icon('down'), 'Später')),
        x.history.length ? h('div', { class: 'f' }, h('p', { class: 'soft small', style: 'margin-bottom:4px' }, 'Frühere Gewichte'), hist) : null, h('div', {}, h('p', { class: 'soft small', style: 'margin-bottom:8px' }, '3D-Anleitung'), pick), h('div', { class: 'stack', style: 'position:sticky;bottom:-28px;background:linear-gradient(#0000,var(--panel) 22%);padding:20px 0 24px' }, h('button', { class: 'btn', type: 'submit' }, 'Speichern')),
        fresh ? null : h('button', { class: 'btn danger', type: 'button', onclick: async () => { close(); if (await ask(e.name + ' löschen?', 'Die Übung und ihre Gewichte verschwinden aus dem Plan. Deine Trainings bleiben.', 'Löschen', true)) { S.dropExercise(e.id); go('plan'); toast(e.name + ' gelöscht.', 'Rückgängig', () => S.putExercise(e)); } } }, 'Übung löschen'));
    });
  }
  const NAMES = { brustpresse_vertikal: 'Brustpresse vertikal', brustpresse_liegend: 'Brustpresse liegend', brustpresse: 'Brustpresse', butterfly: 'Butterfly', schulterpresse: 'Schulterpresse', seitenheben: 'Seitenheben', trizeps_oben: 'Trizeps oben', trizeps_unten: 'Trizeps unten', trizeps_ueberkopf: 'Trizeps Überkopf', butterfly_reverse: 'Butterfly reverse', latzug: 'Latzug', trow: 'T-Bar-Rudern', rudern_eng: 'Rudern eng', rueckenstrecker: 'Rückenstrecker', kettlebell_seite: 'Seitbeuge', ab_crunch: 'Ab Crunch', curls_seil: 'Curls Seil', curls_stange: 'Curls Stange', curls_maschine: 'Curls Maschine' };

  // take the data along: copy it here, paste it there
  const save = () => sheet('Daten sichern', () => [h('p', { style: 'margin-bottom:14px' }, 'Kopier deine Daten und heb sie zum Beispiel in deinen Notizen auf. Mit „Daten einfügen“ holst du sie zurück.'), h('button', { class: 'btn', onclick: async ev => { const b = ev.currentTarget; try { await navigator.clipboard.writeText(S.backup()); b.textContent = 'Kopiert'; } catch { b.textContent = 'Bitte unten markieren und kopieren'; } } }, 'Alles kopieren'), h('p', { class: 'soft small', style: 'margin:18px 0 8px' }, 'Zum Nachsehen'), h('pre', { tabindex: 0 }, S.backup())]);
  const load = () => sheet('Daten einfügen', close => { const t = h('textarea', { id: 'paste', placeholder: 'Hier lange drücken und einfügen', 'aria-label': 'Kopierte Daten' }), bad = h('p', { class: 'red small', role: 'alert' }); return h('div', { class: 'stack' }, h('p', {}, 'Füg hier ein, was du mit „Alles kopieren“ kopiert hast. Gleiche Übungen werden ersetzt.'), t, bad, h('button', { class: 'btn', onclick: () => { const r = S.restore(t.value); if (!r) { bad.textContent = 'Das sind keine vollständigen Gym-Daten. Kopier sie bitte noch einmal ganz.'; return; } close(); App.draw(); toast(`${r.exercises} Übungen und ${r.workouts} Trainings übernommen.`); } }, 'Übernehmen')); });

  // ---------- climb
  function climb() {
    const exs = S.exercises(); if (!exs.length) return { el: h('div', {}, empty()) };
    const ws = done(), rank = L.rank(exs, ws), all = L.badges(exs, ws, now()), got = all.filter(b => b.done).length, streak = L.streak(ws, now()), sky = h('div', { class: 'sky' }), year = h('div', { class: 'chart' }), vol = h('div', { class: 'chart' }), kept = []; let snd = null;
    const ring = (s, on) => { const c = 2 * Math.PI * 27; return svg(`<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" stroke="#2c2c30" stroke-width="2.500"/><circle cx="32" cy="32" r="27" fill="none" stroke="${on ? '#f6f4ef' : '#aaa7a0'}" stroke-width="2.500" stroke-dasharray="${c * s} ${c}" transform="rotate(-90 32 32)"/>${on ? '<path fill="#f6f4ef" d="M32 12l4.200 15.800L52 32l-15.800 4.200L32 52l-4.200-15.800L12 32l15.800-4.200z"/>' : '<circle cx="32" cy="32" r="3" fill="#6d6b66"/>'}</svg>`); };
    const el = h('div', {}, sky,
      h('section', { class: 'b' }, h('div', { class: 'lvl' }, medal(rank), h('div', {}, h('div', { class: 'num' }, rank.title), h('p', { class: 'soft', style: 'margin-top:6px' }, rank.next ? `${L.fmt(rank.points)} Punkte, noch ${L.fmt(rank.next - rank.points)} bis Rang ${rank.level + 1}` : `${L.fmt(rank.points)} Punkte, höchster Rang`), streak ? h('p', { style: 'margin-top:4px' }, streak === 1 ? '1 Woche mit 4 Trainings' : `${streak} Wochen in Folge mit 4 Trainings`) : null))),
      h('section', { class: 'b' }, h('h2', {}, 'Deine Trainings'), year), h('section', { class: 'b' }, h('h2', {}, 'Bewegtes Gewicht'), vol),
      h('section', { class: 'b' }, h('div', { class: 'head', style: 'margin:0 0 20px' }, h('h2', {}, 'Auszeichnungen'), h('span', { class: 'soft' }, `${got} von ${all.length}`)), h('div', { class: 'badges' }, all.map(b => h('button', { class: b.done ? 'on' : '', onclick: () => b.done ? GymParty.badge(b) : toast(b.how) }, ring(b.done ? 1 : b.share || 0, b.done), b.name)))),
      h('section', { class: 'b' }, h('h2', {}, 'Einstellungen'), h('div', { class: 'stack' }, snd = h('button', { class: 'btn line', onclick: () => { GymSound.mute(!GymSound.muted); GymSound.tap(); snd.textContent = GymSound.muted ? 'Ton einschalten' : 'Ton ausschalten'; } }, GymSound.muted ? 'Ton einschalten' : 'Ton ausschalten'), h('button', { class: 'btn line', onclick: save }, 'Daten sichern'), h('button', { class: 'btn line', onclick: load }, 'Daten einfügen'))), h('p', { class: 'pad soft small', style: 'padding-top:18px' }, stateText()));
    return { el, enter() { kept.push(GymSky.mount(sky, { exercises: exs, workouts: ws, onPick: x => go('uebung-' + (x?.id || x)) }), GymChart.year(year, ws, { now: now() }), GymChart.volume(vol, ws, exs, { now: now() })); }, leave() { kept.forEach(k => k?.destroy?.()); } };
  }
  const medal = r => { let s = ''; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.2832, on = i / 72 < r.share, R = i % 6 ? 45 : 49; s += `<path d="M${52 + Math.sin(a) * 38} ${52 - Math.cos(a) * 38}L${52 + Math.sin(a) * R} ${52 - Math.cos(a) * R}" stroke="${on ? '#ff3b30' : '#6d6b66'}" stroke-width="${on ? 2.2 : 1.1}"/>`; } for (let k = 1; k < 13; k++) s += `<circle cx="${52 - k * .5}" cy="${52 - k * .5}" r="${34 - k * 2.600}" fill="none" stroke="#f6f4ef" stroke-width="${.5 + k * .1}"/>`; return svg(`<svg viewBox="0 0 104 104" aria-hidden="true">${s}<circle cx="52" cy="52" r="19" fill="#000"/><text x="52" y="61" text-anchor="middle" font-family="Lora,serif" font-weight="700" font-size="26" fill="#f6f4ef">${+r.level}</text></svg>`); };
  const stateText = () => ({ ready: 'Alles gespeichert.', copy: 'Verbinde …', loading: 'Verbinde …', waiting: `Keine Verbindung. ${S.open ? 'Deine letzten Änderungen liegen auf dem Handy und werden nachgereicht.' : 'Du siehst den letzten Stand.'}`, offline: 'Keine Verbindung.', local: 'Nur in diesem Browser gespeichert. Mach ab und zu „Daten sichern“.', full: 'Der Speicher ist voll. Lösche alte Trainings.', readonly: 'Du kannst hier nur ansehen, nicht speichern.' })[S.state] || '';
  return { today, plan, exercise, climb, player, number, edit, stateText, tons, when };
})();
