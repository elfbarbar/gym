/* GymCoach: a German voice for the training, and voice commands for sweaty hands. Off until it is switched on.
   Contract   on, toggle(), button(), phase(name, sec), rep(n, of), set(i, n, kg, reps), rest(sec, nextText), tick(restSec), done(), listen(cb), stop()
   Also       settings(), exercise(ex, {kg, set, sets}) names the exercise with weight and goal, record(ex, kg), finish()
   set        i = the set just done, 1 based. Call it with the workout saved or not: it looks 120 ms later and finds a new best by itself
   phase      'up' | 'top' | 'down' | 'low' as the stage reports them. phase and rep are called only when he trains along, and stay silent when counting is switched off
   listen     cb('fertig' | 'weiter' | 'pause'), returns a function that ends it. The microphone runs only while a cb is there,
              the coach and the commands are on, and the page is visible. Leaving #training stops everything */
window.GymCoach = (() => {
  const synth = window.speechSynthesis, Rec = window.SpeechRecognition || window.webkitSpeechRecognition, can = !!(synth && window.SpeechSynthesisUtterance);
  const cfg = { on: false, count: true, cmd: false, rate: 1.05, told: false };
  try { const c = JSON.parse(localStorage.getItem('gym.coach')); for (const k in cfg) if (typeof c?.[k] === typeof cfg[k]) cfg[k] = c[k]; } catch { /* private window */ }
  const keep = () => { try { localStorage.setItem('gym.coach', JSON.stringify(cfg)); } catch { /* private window */ } paint(); };
  const isOn = () => can && cfg.on, now = () => Date.now();

  /* ---------- numbers as one says them ---------- */
  const ONE = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'], TEN = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
  function int(n) {
    if (n < 20) return ONE[n];
    if (n < 100) return (n % 10 ? (n % 10 === 1 ? 'ein' : ONE[n % 10]) + 'und' : '') + TEN[n / 10 | 0];
    if (n < 1000) return (n < 200 ? 'ein' : ONE[n / 100 | 0]) + 'hundert' + (n % 100 ? int(n % 100) : '');
    if (n < 1e6) { const k = n / 1000 | 0; return (k === 1 ? 'ein' : int(k).replace(/eins$/, 'ein')) + 'tausend' + (n % 1000 ? int(n % 1000) : ''); }
    return String(n);
  }
  function number(v) {
    v = Math.round(Math.abs(+v || 0) * 100) / 100; const w = Math.floor(v), c = Math.round((v - w) * 100);
    if (!c) return int(w);
    if (c === 50) return w ? int(w).replace(/eins$/, 'ein') + 'einhalb' : 'einhalb';
    return int(w) + ' Komma ' + (c % 10 ? [c / 10 | 0, c % 10] : [c / 10]).map(int).join(' ');
  }
  const kilo = (v, pair) => (pair ? 'zweimal ' : '') + (v === 1 ? 'ein' : v === .5 ? 'ein halbes' : number(v)) + ' Kilo';
  const times = n => n === 1 ? 'eine Wiederholung' : int(n) + ' Wiederholungen';
  function span(sec) {
    sec = Math.max(1, Math.round(sec)); const m = sec / 60 | 0, s = sec % 60, min = m === 1 ? 'eine Minute' : int(m) + ' Minuten';
    if (sec === 1) return 'eine Sekunde'; if (sec < 60 || (sec < 120 && s)) return int(sec) + ' Sekunden';
    return !s ? min : s === 30 ? number(m + .5) + ' Minuten' : min + ' ' + int(s);
  }
  const big = s => s.charAt(0).toUpperCase() + s.slice(1);
  const clean = name => String(name || '').replace(/\bAb Crunch\b/i, 'Äb Kransch').replace(/\bMachine\b/i, 'Maschine').replace(/\s*[/|]\s*/g, ', ').replace(/\s+/g, ' ').trim().slice(0, 60);
  // free text: '2 × 22,5 kg' becomes 'zweimal zweiundzwanzigeinhalb Kilo'
  const speakable = t => String(t || '').replace(/(\d+)(?:[.,](\d{1,2}))?(\s*[×x](?=\s|\d))?(\s*kg\b)?/g, (_, a, b, x, k) => { const v = +(a + (b ? '.' + b : '')), n = v === 1 && (x || k) ? 'ein' : number(v); return n + (x ? 'mal' : '') + (k ? ' Kilo' : ''); }).replace(/[×/|]/g, ', ').replace(/\s+/g, ' ').trim().slice(0, 140);

  /* ---------- what he says. Never the same line twice in a row, and not one of the last three ---------- */
  const SAY = {
    sample: ['Ich bin dabei.', 'Alles klar, ich sage an.', 'Bereit, wenn du es bist.', 'Ich zähle auf dich.', 'So klinge ich.', 'Gut, dann los.'],
    exercise: [o => `${o.name}. ${o.load}${o.goal}.`, o => `Jetzt ${o.name}. ${o.load}${o.goal}.`, o => `Weiter mit ${o.name}. ${o.load}${o.goal}.`, o => `Es geht an ${o.name}. ${o.load}${o.goal}.`, o => `Als Nächstes ${o.name}. ${o.load}${o.goal}.`, o => `${o.name} ist dran. ${o.load}${o.goal}.`],
    set: [o => `Satz ${o.i} steht.`, o => `${o.reps}. Gut gemacht.`, o => `Satz ${o.i} ist drin.`, o => `Stark. Satz ${o.i} von ${o.n}.`, o => `${o.reps} mit ${o.kg}.`, o => `Gut. ${o.left}.`, o => `Satz ${o.i} geschafft. ${o.left}.`, o => `Passt. ${o.reps}.`],
    last: ['Das war der letzte Satz. Stark.', 'Übung geschafft.', o => `Alle ${o.n} Sätze stehen.`, o => `${o.reps} zum Schluss. Gut gemacht.`, 'Fertig mit der Übung. Gut so.', 'Letzter Satz ist drin.', 'Durch. Das zählt.'],
    extra: ['Noch einen draufgelegt. Stark.', 'Extrasatz ist drin.', 'Einer mehr als geplant.', o => `Satz ${o.i}. Mehr als der Plan wollte.`, 'Zusatzsatz geschafft.', o => `Das war Satz ${o.i}. Respekt.`],
    record: [o => `Neuer Bestwert. ${o.kg}.`, o => `${o.kg}. So schwer war es noch nie.`, o => `Das ist dein Bestwert. ${o.kg}.`, o => `Rekord. ${o.kg}.`, o => `${o.kg}. Neue Bestmarke.`, o => `Stark, neuer Bestwert mit ${o.kg}.`],
    rest: [o => `Pause, ${o.t}. ${o.next}`, o => `${o.T} Pause. ${o.next}`, o => `Durchatmen, ${o.t}. ${o.next}`, o => `Jetzt ${o.t} Pause. ${o.next}`, o => `Kurz erholen, ${o.t}. ${o.next}`, o => `Stell ab. ${o.T} Pause. ${o.next}`],
    half: [o => `Halbzeit. Noch ${o.t}.`, o => `Die Hälfte ist um. Noch ${o.t}.`, o => `Noch ${o.t}.`, o => `Halbe Pause ist rum. Noch ${o.t}.`, o => `Halbzeit, ${o.t} bleiben.`, o => `Du hast noch ${o.t}.`],
    ten: ['Noch zehn Sekunden.', 'Zehn Sekunden. Mach dich bereit.', 'Gleich geht es weiter.', 'Zehn Sekunden, geh in Position.', 'Zehn noch.', 'Mach dich fertig, zehn Sekunden.'],
    go: [o => `Los. ${o.what}`, o => `Weiter geht's. ${o.what}`, o => `Auf geht's. ${o.what}`, o => `Pause vorbei. ${o.what}`, o => `Und los. ${o.what}`, o => `Du bist dran. ${o.what}`],
    begin: ['Los.', 'Und los.', 'Ab geht\'s.', 'Jetzt du.', 'Auf geht\'s.', 'Du bist dran.'],
    finish: ['Training geschafft. Gut gemacht.', 'Das war dein Training. Stark.', 'Feierabend. Gute Arbeit.', 'Fertig für heute. Gut gemacht.', 'Alles drin. Erhol dich gut.', 'Das war es für heute. Stark.'],
    up: ['Kraft.', 'Und anspannen.', 'Jetzt.', 'Ausatmen.', 'Mit Kraft.', 'Komm.'], top: ['Halten.', 'Kurz halten.', 'Fest.', 'Spannung.', 'Bleib da.', 'Halt fest.'],
    down: ['Langsam.', 'Langsam zurück.', 'Kontrolliert.', 'Einatmen.', 'Ruhig zurück.', 'Schön langsam.'], low: ['Halten.', 'Spannung halten.', 'Kurz bleiben.', 'Ruhig.', 'Nicht ablegen.', 'Bereit.']
  };
  const said = {};
  function line(kind, o) { const l = SAY[kind], old = said[kind] ||= [], free = l.map((_, i) => i).filter(i => !old.includes(i)), i = free[Math.random() * free.length | 0]; old.push(i); if (old.length > 3) old.shift(); const t = typeof l[i] === 'function' ? l[i](o || {}) : l[i]; return t.replace(/\s+/g, ' ').replace(/(^|[.!?] )([a-zäöü])/g, (_, a, b) => a + b.toUpperCase()).trim(); }

  /* ---------- one mouth: one line at a time, the rest waits or is dropped when it is old ---------- */
  let voice = null, broken = new Set(), cur = null, queue = [], pump = 0, guard = 0, gone = 0, asleep = 0, primed = false;
  function choose() {
    let l = []; try { l = synth.getVoices() || []; } catch { /* none */ }
    const score = v => { const lang = (v.lang || '').replace('_', '-').toLowerCase(); if (!/^de(-|$)/.test(lang) || broken.has(v.voiceURI)) return -1; return 10 + (lang === 'de-de' ? 20 : 0) + (v.localService ? 12 : 0) + (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 4 : 0) + (v.default ? 1 : 0) - (/espeak|compact|eloquence/i.test(v.name) ? 11 : 0); };     // a voice on the phone also works without a net
    voice = l.map(v => [score(v), v]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0])[0]?.[1] || null; return l.length;
  }
  if (can) { choose(); try { synth.addEventListener('voiceschanged', choose); } catch { synth.onvoiceschanged = choose; } }

  // it: { kind, prio, text: string or function, life: ms, urgent: cuts off lines of lower prio, loose: only if nobody speaks }
  function say(it) {
    if (!isOn()) return; it.at ??= now(); if (it.loose && (cur || queue.length)) return;
    queue = queue.filter(q => q.kind !== it.kind); queue.push(it); queue.sort((a, b) => b.prio - a.prio || a.at - b.at);
    if (it.urgent && cur && cur.prio < it.prio) hush(); if (it.now && !cur && now() >= asleep) return next(); wake();
  }
  const wake = () => { clearTimeout(pump); if (!queue.length) return; const t = now(), wait = Math.max(0, asleep - t, Math.min(...queue.map(q => (q.from || 0) - t))); pump = setTimeout(next, wait); };
  function next() {
    clearTimeout(pump); if (cur) return; if (!isOn()) { queue = []; return; } const t = now(); queue = queue.filter(q => t - q.at <= q.life);
    const i = queue.findIndex(q => (q.from || 0) <= t); if (i < 0) { if (queue.length) wake(); return; }
    const it = queue.splice(i, 1)[0]; let text = it.text; if (typeof text === 'function') try { text = text(); } catch (e) { console.warn('coach', e); text = ''; } if (!text) return next(); utter(it, text);
  }
  function utter(it, text) {
    if (!voice) choose(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; if (voice) u.voice = voice; u.rate = Math.min(1.6, cfg.rate * (it.fast || 1)); u.volume = it.volume ?? 1;
    const end = () => { if (cur !== me) return; clearTimeout(guard); cur = null; gone = now(); still(); wake(); resume(300); }, me = cur = { u, text, prio: it.prio, kind: it.kind, started: false };       // cur keeps u alive, or Chrome may forget its end
    u.onstart = () => { if (cur === me) { me.started = true; kick = 1; move(); } }; u.onboundary = () => { kick = 1; }; u.onend = end;
    u.onerror = e => { if (cur !== me) return; const why = e?.error; if (voice && /network|synthesis|voice|language/.test(why || '')) { broken.add(voice.voiceURI); choose(); if (it.sample) hint(); } end(); };
    guard = setTimeout(() => { if (cur !== me) return; const mute = !me.started; try { synth.cancel(); } catch { /* gone */ } end(); if (mute && it.sample) hint(); }, 2600 + text.length * 110 / cfg.rate);        // some phones never report the end
    try { if (synth.paused) synth.resume(); synth.speak(u); } catch { end(); }
  }
  const hint = () => tell('Ich höre keine Stimme. Prüfe die Sprachausgabe in den Handy-Einstellungen.');
  function hush() { if (!cur) return; clearTimeout(guard); cur = null; gone = now(); asleep = now() + 60; try { synth.cancel(); } catch { /* gone */ } still(); resume(300); }        // Android swallows a line that follows a cancel at once
  const drop = (...kinds) => { queue = queue.filter(q => !kinds.includes(q.kind)); if (cur && kinds.includes(cur.kind)) hush(); };
  const quiet = () => { queue = []; clearTimeout(pump); clearTimeout(beat); hush(); };
  // after a reload the coach is still on, but Android wants a tap before the first sound
  const prime = () => { if (primed) return; primed = true; removeEventListener('pointerup', prime, true); if (isOn() && !cur && !synth.speaking) try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'de-DE'; synth.speak(u); } catch { /* no voice */ } };
  if (can) addEventListener('pointerup', prime, true);

  // a note lies behind an open dialog, so there the settings show it themselves
  let note = null;
  const tell = text => { if (note?.isConnected) note.textContent = text; else UI.toast(text); };

  /* ---------- the training ---------- */
  let total = 0, last = 0, half = false, ten = false, then = null, beat = 0, cycle = 0, phaseAt = 0, repAt = 0;
  const S = () => window.GymStore, info = ex => window.UI?.lib(ex) || null;
  const goal = ex => { const r = info(ex)?.reps; return r ? `${int(r[0])} bis ${times(r[1])}` : ''; };
  const intro = (ex, kg = ex.kg) => { const g = goal(ex), load = kg ? kilo(kg, ex.pair) : ''; return { name: clean(ex.name), load: load && load + (g ? ', ' : ''), goal: g }; };
  const tidy = s => s.replace(/\s+\./g, '').replace(/\.\s*\./g, '.');
  const newest = () => { const w = S()?.live?.(); return w?.sets?.length ? { w, s: w.sets.at(-1), ex: S().exercise(w.sets.at(-1).ex) } : null; };
  // heavier than everything that was ever written down for this exercise. Without earlier numbers there is nothing to beat
  function best(kg) {
    const x = newest(); if (!x?.ex || x.s.kg !== kg || now() - x.s.at > 8000) return null; const { ex, s } = x, old = (ex.history || []).map(h => h.kg);
    if (ex.kg !== kg) old.push(ex.kg); else if (!(now() - (ex.since || 0) < 8000)) return null;          // the weight did not change just now
    for (const w of S().workouts()) for (const q of w.sets || []) if (q.ex === ex.id && q.at !== s.at) old.push(q.kg);
    const l = old.filter(v => typeof v === 'number' && v > 0); return l.length && kg > Math.max(...l) ? ex : null;
  }
  function exercise(ex, o = {}) { if (typeof ex === 'string') ex = S()?.exercise(ex); if (!ex || !isOn()) return; cycle = 0; drop('exercise', 'go', 'phase', 'rep'); say({ kind: 'exercise', prio: 3, life: 6000, text: () => tidy(line('exercise', intro(ex, o.kg ?? ex.kg)) + (o.set ? ` Satz ${int(o.set)}${o.sets && o.set <= o.sets ? ' von ' + int(o.sets) : ''}.` : '')) }); }
  function set(i, n, kg, reps) {
    cycle = 0; clearTimeout(beat); drop('phase', 'rep', 'exercise', 'go'); const at = now();
    say({ kind: 'set', prio: 5, life: 4000, from: at + 120, at, text: () => { const x = newest(), pair = x?.s.kg === kg && x.ex?.pair, ex = best(kg), o = { i: int(i), n: int(n), reps: times(reps), kg: kilo(kg, pair), left: n - i === 1 ? 'Einer noch' : `Noch ${int(Math.max(0, n - i))}` }; if (ex) { bestAt = now(); return line('record', o); } return line(i > n ? 'extra' : i === n ? 'last' : 'set', o); } });
  }
  let bestAt = 0;
  const record = (ex, kg) => { if (now() - bestAt < 6000) return; bestAt = now(); say({ kind: 'record', prio: 4.5, life: 7000, text: line('record', { kg: kilo(kg, typeof ex === 'object' ? ex?.pair : S()?.exercise(ex)?.pair) }) }); };
  // the label of the timer says what comes next: 'Danach Satz 2 von 3' or 'Gleich: Latzug'
  function after(text) {
    text = String(text || '').trim(); let m = /^(?:Danach|Dann)?\s*Satz (\d+)(?: von (\d+))?/i.exec(text); if (m) { const a = +m[1], b = +m[2] || 0, t = a === b ? 'der letzte Satz' : `Satz ${int(a)}${b && a < b ? ' von ' + int(b) : ''}`; return { say: `Dann ${a === b ? 'kommt ' : ''}${t}.`, go: big(a === b ? 'letzter Satz' : t) + '.' }; }
    m = /^(?:Gleich|Danach|Dann|Nächste Übung)\s*:?\s*(.+)$/i.exec(text); const name = m ? m[1] : '', live = S()?.live?.(), ex = name && live && S().exercises(live.day).find(e => e.name === name);
    if (ex) { const o = intro(ex); return { say: `Dann ${o.name}.`, go: tidy(`${o.name}. ${o.load}${o.goal}.`) }; } const free = speakable(name || text); return free ? { say: name ? `Dann ${free}.` : free + '.', go: name ? free + '.' : '' } : { say: '', go: '' };
  }
  function rest(sec, nextText) { total = last = Math.round(sec) || 0; half = total < 60; ten = total <= 15; then = after(nextText); cycle = 0; clearTimeout(beat); drop('phase', 'rep', 'go', 'count', 'ten', 'half', 'rest', 'exercise'); if (total > 0) say({ kind: 'rest', prio: 4, life: 9000, from: now() + 120, text: () => line('rest', { t: span(sec - last > 12 ? last : sec), T: big(span(sec - last > 12 ? last : sec)), next: then?.say || '' }) }); }
  function tick(s) {
    s = Math.ceil(s); if (!(s > 0)) return; const from = last || s + 1; last = s; if (s > from) { total = Math.max(total, s); if (s > 10) ten = false; return; }          // time was added
    if (s <= 3) { drop('rest', 'half', 'ten', 'set', 'record'); say({ kind: 'count', prio: 7, life: 450, urgent: true, now: true, fast: 1.1, text: big(int(s)) + '.' }); return; }
    if (!ten && s <= 10) { ten = half = true; if (s >= 8) { drop('rest', 'half'); say({ kind: 'ten', prio: 6, life: 1500, text: line('ten') }); } return; }
    if (!half && s <= total / 2) { half = true; if (s > 15 && s > total / 2 - 3) say({ kind: 'half', prio: 3, life: 2500, text: () => line('half', { t: span(last) }) }); }
  }
  function done() { const paused = total > 0; last = total = 0; drop('rest', 'half', 'ten', 'set', 'record'); queue = queue.filter(q => q.kind !== 'count'); const what = then?.go || ''; then = null; say({ kind: 'go', prio: 6.5, life: 3500, from: now() + (paused ? 350 : 0), text: () => line(paused ? 'go' : 'begin', { what }) }); }          // the bell first, then he
  const finish = () => { drop('rest', 'half', 'ten', 'go', 'exercise', 'phase', 'rep'); say({ kind: 'finish', prio: 5, life: 6000, text: line('finish') }); };
  // counting, only on request. The cues lead the first two repetitions and then every fourth, between them only numbers
  function phase(name, sec) {
    if (!isOn() || !cfg.count || !SAY[name]) return; const t = now(); clearTimeout(beat); if (t - phaseAt > 9000) cycle = 0; phaseAt = t; if (name === 'up') cycle++;
    if ((cycle > 2 && cycle % 4) || sec < .9 || t - repAt < 500) return; say({ kind: 'phase', prio: 1, life: 300, from: t + 40, loose: true, fast: 1.1, text: line(name) });
    if (name === 'down' && sec >= 2) { let n = 2; const go = () => { if (n > sec + .01 || n > 6) return; say({ kind: 'phase', prio: 1, life: 250, loose: true, now: true, fast: 1.1, text: big(int(n++)) + '.' }); beat = setTimeout(go, 1000); }; beat = setTimeout(go, 1000); }
  }
  function rep(n, of) { if (!isOn() || !cfg.count || !(n > 0)) return; repAt = now(); clearTimeout(beat); if (cur && cur.kind !== 'phase' && cur.kind !== 'rep') return; drop('phase', 'rep'); const l = of - n; say({ kind: 'rep', prio: 2, life: 500, now: true, fast: 1.1, text: big(int(n)) + (l === 2 ? ', noch zwei.' : l === 1 ? ', eine noch.' : l === 0 ? ', geschafft.' : '.') }); }

  /* ---------- voice commands ---------- */
  let rec = null, live = false, cb = null, again = 0, fails = 0, began = 0, heardAt = 0, trial = null, net = 0;
  const want = () => !!(Rec && cfg.on && cfg.cmd && (cb || trial) && !document.hidden);
  function command(text) {
    const l = String(text || '').toLowerCase().replace(/[^a-zäöüß ]/g, ' ').trim().split(/\s+/); if (l.length > 4 || l.some(w => /^(nicht|noch|kein|keine|nie)$/.test(w))) return null;
    for (const w of l.reverse()) { if (/^(fertig|geschafft|erledigt)$/.test(w)) return 'fertig'; if (/^(weiter|weitermachen|nächste|nächster|nächstes)$/.test(w)) return 'weiter'; if (/^(pause|pausieren|stopp?)$/.test(w)) return 'pause'; } return null;
  }
  function refuse(text) { cfg.cmd = false; endRec(); keep(); const t = trial; trial = null; t?.(false); tell(text); }
  function startRec() {
    clearTimeout(again); if (!want() || rec) return; if (cur) return;          // while he speaks the microphone would only hear him
    const r = rec = new Rec(); r.lang = 'de-DE'; r.continuous = false; r.interimResults = false; r.maxAlternatives = 3; began = now();
    r.onstart = () => { if (rec !== r) return; live = true; paint(); if (trial) { const t = trial; trial = null; t(true); if (!cb) endRec(); } };
    r.onresult = e => { if (rec !== r || cur || now() - gone < 900) return; fails = net = 0; for (let i = e.resultIndex || 0; i < e.results.length; i++) { const a = e.results[i]; if (a.isFinal === false) continue; for (let k = 0; k < a.length; k++) { const c = command(a[k].transcript); if (!c) continue; if (now() - heardAt < 1500) return; heardAt = now(); heard(); try { cb?.(c); } catch (x) { console.error(x); } return; } } };
    r.onerror = e => {
      if (rec !== r) return; const why = e?.error;
      if (why === 'not-allowed' || why === 'service-not-allowed') refuse('Das Mikrofon ist gesperrt. Erlaube es in Chrome für diese Seite.'); else if (why === 'audio-capture') refuse('Kein Mikrofon gefunden. Sprachbefehle sind aus.'); else if (why === 'language-not-supported') refuse('Dieses Gerät versteht hier kein Deutsch. Sprachbefehle sind aus.');
      else if (why === 'network' && ++net >= 3) { net = 0; refuse('Sprachbefehle brauchen Internet. Sie sind jetzt aus.'); }
    };
    r.onend = () => { if (rec !== r) return; rec = null; live = false; paint(); fails = now() - began < 1200 ? fails + 1 : 0; resume(Math.min(8000, 250 * 2 ** fails)); };
    try { r.start(); } catch { rec = null; fails++; resume(Math.min(8000, 250 * 2 ** fails)); }
  }
  const resume = ms => { clearTimeout(again); if (want() && !rec) again = setTimeout(startRec, ms); };
  function endRec() { clearTimeout(again); const r = rec; rec = null; live = false; if (r) { r.onstart = r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch { /* not running */ } } paint(); }
  function listen(f) { cb = typeof f === 'function' ? f : null; fails = net = 0; if (cb) resume(0); else endRec(); return () => { if (cb === f) { cb = null; endRec(); } }; }
  function stop() { cb = null; then = null; total = last = 0; quiet(); endRec(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) endRec(); else { fails = 0; resume(300); } });
  addEventListener('pagehide', () => { quiet(); endRec(); });
  addEventListener('hashchange', () => { if (location.hash !== '#training') stop(); });

  /* ---------- the button: a speech bubble whose wave lives while he speaks ---------- */
  let kick = 0, raf = 0, lastT = 0; const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)'), REST = [.3, .55, .85, .5, .3], all = () => document.querySelectorAll('.gc-btn');
  function move() { if (raf || calm?.matches) { paint(); return; } paint(); lastT = 0; raf = requestAnimationFrame(wave); }
  function wave(t) {
    raf = 0; const l = all(), dt = lastT ? Math.min(.05, (t - lastT) / 1000) : .016; lastT = t; if (!cur?.started || !l.length) { still(); return; }
    kick *= Math.exp(-dt * 5); const s = t / 1000, syl = .5 + .5 * Math.sin(s * 15 + Math.sin(s * 4.1) * 2), a = .3 + .45 * syl + .3 * kick;          // many Android voices report no words, so the wave has its own syllables
    for (const b of l) { b.style.setProperty('--gc', a.toFixed(3)); const p = b.querySelectorAll('.gc-w path'); for (let i = 0; i < p.length; i++) p[i].style.transform = `scaleY(${Math.min(1.15, .22 + a * (.55 + .45 * Math.sin(s * (9 + i * 1.7) + i * 2.1)) * (1.15 - Math.abs(i - 2) * .16)).toFixed(3)})`; }
    raf = requestAnimationFrame(wave);
  }
  function still() { cancelAnimationFrame(raf); raf = 0; for (const b of all()) { b.style.setProperty('--gc', 0); b.querySelectorAll('.gc-w path').forEach((p, i) => { p.style.transform = `scaleY(${REST[i]})`; }); } paint(); }
  function dress(b) { b.classList.toggle('on', isOn()); b.classList.toggle('talk', !!cur?.started); b.classList.toggle('mic', live); b.setAttribute('aria-pressed', String(isOn())); b.setAttribute('aria-label', live ? 'Coach, hört zu' : 'Coach'); }
  function paint() { all().forEach(dress); }
  function heard() { UI.tick(); if (!calm?.matches) all().forEach(b => b.animate?.([{ boxShadow: '0 0 0 0 #ff3b30cc' }, { boxShadow: '0 0 0 22px #ff3b3000' }], { duration: 600, easing: 'ease-out' })); }
  function button() {
    const w = [4, 8, 12, 16, 20].map((x, i) => `<path d="M${x + 2} 9v8" style="transform:scaleY(${REST[i]})"/>`).join('');
    const b = UI.h('button', { class: 'gc-btn', type: 'button', title: 'Coach' }, UI.svg(`<svg viewBox="0 0 28 28" aria-hidden="true"><path class="gc-b" d="M8 3h12a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-5.500L9 27v-4H8a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6z"/><g class="gc-w">${w}</g><path class="gc-x" d="M4 25L24 2"/></svg>`), UI.h('i', { 'aria-hidden': 'true' }));
    let t = 0, long = false; const off = () => clearTimeout(t);          // a tap switches, holding opens the settings
    b.addEventListener('pointerdown', () => { long = false; off(); t = setTimeout(() => { long = true; UI.tick(); settings(); }, 520); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => b.addEventListener(k, off)); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('click', e => { off(); if (long && e.detail) { long = false; return; } if (toggle() || can) UI.toast(cfg.on ? 'Coach ist an' : 'Coach ist aus', 'Einstellen', settings); }); dress(b); return b;
  }

  /* ---------- switching and settings ---------- */
  const sample = () => { if (!isOn()) return; primed = true; queue = []; if (cur) { hush(); say({ kind: 'sample', prio: 9, life: 2000, sample: true, text: line('sample') }); } else utter({ kind: 'sample', prio: 9, sample: true }, line('sample')); };       // inside the tap, not a moment later
  function toggle(v) { v = typeof v === 'boolean' ? v : !cfg.on; if (v && !can) { UI.toast('Dieser Browser kann nicht sprechen.'); return false; } if (v === cfg.on) return v; cfg.on = v; if (!v) { quiet(); endRec(); } keep(); if (v) { sample(); fails = 0; } return v; }
  async function commands(v) {
    if (!v) { cfg.cmd = false; endRec(); keep(); return false; }
    if (!Rec) { UI.toast('Dieser Browser versteht keine Sprachbefehle. In Chrome geht es.'); return false; }
    if (!cfg.told) { if (!(await UI.ask('Mikrofon benutzen?', 'Du sagst „fertig“, „weiter“ oder „Pause“. Chrome kann das, was das Mikrofon hört, zur Erkennung an Google schicken. Es läuft nur im Training, solange die App offen ist.', 'Einschalten'))) return false; cfg.told = true; }
    cfg.cmd = true; keep(); fails = net = 0; if (cur) hush(); endRec(); return new Promise(ok => { trial?.(false); trial = ok; startRec(); setTimeout(() => { if (trial === ok) { trial = null; ok(cfg.cmd); if (!cb) endRec(); } }, 20000); });          // asks for the microphone now, not in the middle of a set
  }
  let sheetOpen = false;
  function settings() {
    if (sheetOpen) return; sheetOpen = true; const { h, tabs } = UI, rows = []; note = h('p', { class: 'gc-note', role: 'status' });
    const row = (name, note, get, put) => { const b = h('button', { class: 'gc-row', type: 'button', role: 'switch', onclick: async () => { UI.tick(); note.textContent = ''; await put(!get()); fresh(); } }, h('span', {}, h('b', {}, name), h('span', { class: 'soft small' }, note)), h('i', { 'aria-hidden': 'true' })); rows.push([b, get]); return b; };
    const voiceRow = row('Stimme', can ? 'Sagt Sätze, Pausen und Übungen an' : 'Dieser Browser kann nicht sprechen', isOn, v => toggle(v)), count = row('Mitzählen', 'Zählt bei „Mitmachen“ laut mit. Musik kann dabei leiser werden', () => cfg.count, v => { cfg.count = v; keep(); }), cmd = row('Sprachbefehle', Rec ? '„Fertig“, „weiter“ oder „Pause“ sagen' : 'Geht in diesem Browser nicht', () => !!Rec && cfg.cmd, commands);
    const speeds = [['0.9', 'Ruhig'], ['1.05', 'Normal'], ['1.25', 'Flott']], near = speeds.reduce((a, b) => Math.abs(b[0] - cfg.rate) < Math.abs(a[0] - cfg.rate) ? b : a)[0], pace = tabs(speeds, near, v => { cfg.rate = +v; keep(); sample(); }, 'Tempo der Stimme'), more = h('div', { class: 'gc-more' }, count, cmd, h('div', { class: 'gc-pace' }, h('b', {}, 'Tempo der Stimme'), pace.el));
    const fresh = () => { rows.forEach(([b, get]) => b.setAttribute('aria-checked', String(get()))); more.inert = !isOn(); voiceRow.disabled = !can; cmd.disabled = !Rec; }; fresh();
    return UI.sheet('Coach', () => h('div', { class: 'gc-set' }, voiceRow, more, note)).finally(() => { sheetOpen = false; note = null; });
  }

  return { get on() { return isOn(); }, get listening() { return live; }, toggle, button, settings, exercise, phase, rep, set, record, rest, tick, done, finish, listen, stop, words: { number, kilo, span, speakable, command, lines: SAY } };
})();
