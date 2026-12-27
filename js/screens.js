/* What the screens share: the 3D player, the weight control, sheets for numbers, exercises, workouts and backups.
   The screens themselves: home.js, plan.js, exercise.js, training.js, climb.js. Each returns { el, enter?, update?, leave?, full? }. */
window.Screens = (() => {
  const { h, icon, svg, star, DAY, weight, when, lib, muscles, pic, sheet, ask, toast, hold, show, id: slug, local } = UI, S = GymStore, L = GymLogic, now = () => Date.now();
  const done = () => S.workouts().filter(w => w.end);
  const App_visits = S.solo ? (local.set('visits', local.get('visits', 0) + 1), local.get('visits', 1)) : 0;
  const go = hash => { location.hash = hash; };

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
      window.GymStory ? h('button', { class: 'btn line', onclick: () => { close(); GymStory.open(w); } }, 'Bild zum Teilen') : null,
      w.sets.length ? null : h('button', { class: 'btn line', onclick: () => { close(); S.putWorkout({ ...w, day: w.day === 'push' ? 'pull' : 'push' }); App.draw(); } }, 'War ' + (w.day === 'push' ? 'Pull' : 'Push')),
      h('button', { class: 'btn danger', style: 'margin-top:20px', onclick: async () => { close(); S.dropWorkout(w.id); toast('Training gelöscht.', 'Rückgängig', () => S.putWorkout(w)); App.draw(); } }, 'Training löschen')]);
  }

  // An exercise can be put aside: it leaves the plan and the training, and keeps its weights and history
  function aside(e, off) { const x = { ...S.exercise(e.id) }; if (off) x.off = true; else { delete x.off; x.order = Math.max(0, ...S.exercises(x.day).map(k => k.order)) + 1; } S.putExercise(x); return x; }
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
      return h('form', { class: 'stack', style: 'gap:20px', onsubmit: ev => { ev.preventDefault(); save(); } }, h('label', { class: 'f' }, 'Name', name), bad, h('div', { class: 'f' }, 'Tag', opts([['push', 'Push'], ['pull', 'Pull']], () => x.day, v => x.day = v)), h('div', { class: 'f' }, 'Gewicht zählt', opts([[false, 'Gesamt'], [true, 'Pro Seite (2 ×)']], () => !!x.pair, v => x.pair = v)), h('div', { class: 'f' }, 'Schritt', opts([1, 1.25, 2.5, 5, 7].map(v => [v, L.fmt(v)]), () => x.step, v => x.step = v)),
        fresh ? null : h('div', { class: 'row' }, h('button', { class: 'btn line', type: 'button', onclick: () => move(-1) }, icon('up'), 'Früher'), h('button', { class: 'btn line', type: 'button', onclick: () => move(1) }, icon('down'), 'Später')),
        x.history.length ? h('div', { class: 'f' }, h('p', { class: 'soft small', style: 'margin-bottom:4px' }, 'Frühere Gewichte'), hist) : null, h('div', {}, h('p', { class: 'soft small', style: 'margin-bottom:8px' }, '3D-Anleitung'), pick), h('div', { class: 'stack', style: 'position:sticky;bottom:-28px;background:linear-gradient(#0000,var(--panel) 22%);padding:20px 0 24px' }, h('button', { class: 'btn', type: 'submit' }, 'Speichern')),
        fresh ? null : h('button', { class: 'btn danger', type: 'button', onclick: async () => { close(); if (await ask(e.name + ' löschen?', 'Die Übung und ihre Gewichte verschwinden aus dem Plan. Deine Trainings bleiben.', 'Löschen', true)) { S.dropExercise(e.id); go('plan'); toast(e.name + ' gelöscht.', 'Rückgängig', () => S.putExercise(e)); } } }, 'Übung löschen'));
    });
  }
  const NAMES = { brustpresse_vertikal: 'Brustpresse vertikal', brustpresse_liegend: 'Brustpresse liegend', brustpresse: 'Brustpresse', butterfly: 'Butterfly', schulterpresse: 'Schulterpresse', seitenheben: 'Seitenheben', trizeps_oben: 'Trizeps oben', trizeps_unten: 'Trizeps unten', trizeps_ueberkopf: 'Trizeps Überkopf', butterfly_reverse: 'Butterfly reverse', latzug: 'Latzug', trow: 'T-Bar-Rudern', rudern_eng: 'Rudern eng', rueckenstrecker: 'Rückenstrecker', kettlebell_seite: 'Seitbeuge', ab_crunch: 'Ab Crunch', curls_seil: 'Curls Seil', curls_stange: 'Curls Stange', curls_maschine: 'Curls Maschine' };

  // take the data along: copy it here, paste it there
  const save = () => sheet('Daten sichern', () => [h('p', { style: 'margin-bottom:14px' }, 'Kopier deine Daten und heb sie zum Beispiel in deinen Notizen auf. Mit „Daten einfügen“ holst du sie zurück.'), h('button', { class: 'btn', onclick: async ev => { const b = ev.currentTarget; try { await navigator.clipboard.writeText(S.backup()); b.textContent = 'Kopiert'; } catch { b.textContent = 'Bitte unten markieren und kopieren'; } } }, 'Alles kopieren'), h('p', { class: 'soft small', style: 'margin:18px 0 8px' }, 'Zum Nachsehen'), h('pre', { tabindex: 0 }, S.backup())]);
  const load = () => sheet('Daten einfügen', close => { const t = h('textarea', { id: 'paste', placeholder: 'Hier lange drücken und einfügen', 'aria-label': 'Kopierte Daten' }), bad = h('p', { class: 'red small', role: 'alert' }); return h('div', { class: 'stack' }, h('p', {}, 'Füg hier ein, was du mit „Alles kopieren“ kopiert hast. Gleiche Übungen werden ersetzt.'), t, bad, h('button', { class: 'btn', onclick: () => { const r = S.restore(t.value); if (!r) { bad.textContent = 'Das sind keine vollständigen Gym-Daten. Kopier sie bitte noch einmal ganz.'; return; } close(); App.draw(); toast(`${r.exercises} Übungen und ${r.workouts} Trainings übernommen.`); } }, 'Übernehmen')); });

  const stateText = () => ({ ready: 'Alles gespeichert.', copy: 'Verbinde …', loading: 'Verbinde …', waiting: `Keine Verbindung. ${S.open ? 'Deine letzten Änderungen liegen auf dem Handy und werden nachgereicht.' : 'Du siehst den letzten Stand.'}`, offline: 'Keine Verbindung.', local: 'Nur in diesem Browser gespeichert. Mach ab und zu „Daten sichern“.', full: 'Der Speicher ist voll. Lösche alte Trainings.', readonly: 'Du kannst hier nur ansehen, nicht speichern.' })[S.state] || '';
  return { player, weigh, number, edit, stateText, tons, when, done, go, now, empty, past, aside, parse, save, load };
})();
