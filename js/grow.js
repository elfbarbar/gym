/* The figure is his avatar: its muscles follow the weights.
   GymGrow.map(at) → { muscle: metres }, .apply(stage), .open() = the journey through time.
   Old weights often have no date. They count as "before everything dated", and the journey says that their order is a guess. */
window.GymGrow = (() => {
  const { h, icon, lib } = UI, L = GymLogic, S = GymStore, IDS = Object.keys(UI.NAMES), DAY = 864e5;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), isNum = v => typeof v === 'number' && Number.isFinite(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);

  // a moment as ms, or null. '2026-10-03' is noon of that day here, not midnight in London
  function moment(v) { if (v instanceof Date) v = +v; if (typeof v === 'string') v = Date.parse(/^\d{4}-\d\d-\d\d$/.test(v) ? v + 'T12:00:00' : v); return isNum(v) && v > 0 ? v : null; }
  // all weights of one exercise, oldest first: [{ kg, at }]. A date never lies before the one in front of it
  function track(ex) {
    const all = [...(Array.isArray(ex.history) ? ex.history : []), { kg: ex.kg, at: ex.since }].filter(x => x && isNum(x.kg) && x.kg > 0).map(x => ({ kg: x.kg, at: moment(x.at) })); let last = null;
    for (const x of all) { if (last != null) x.at = Math.max(x.at ?? last, last); last = x.at ?? last; } return all;
  }
  const tracks = () => S.exercises(null, true).map(ex => ({ ex, w: track(ex), m: lib(ex)?.muscles })).filter(t => t.w.length);

  // rises of many exercises → metres for each muscle. A new exercise never makes a muscle smaller
  const curve = p => Math.min(.032, .04 * (1 - Math.exp(-1.03 * p)));
  function metres(list) {          // [{ m, up }] with up = .5 for +50 %
    const sum = {}; for (const { m, up } of list) { if (!m || !(up > 0)) continue; (m.primary || []).forEach(k => sum[k] = (sum[k] || 0) + up ** 3); (m.secondary || []).forEach(k => { if (!m.primary?.includes(k)) sum[k] = (sum[k] || 0) + (up * .4) ** 3; }); }
    const out = {}; for (const k of IDS) out[k] = sum[k] ? curve(Math.cbrt(sum[k])) : 0; return out;
  }
  function map(at = Date.now()) {
    const t = moment(at) ?? 0; return metres(tracks().map(({ w, m }) => { let now = null; if (t) for (const x of w) if (x.at == null || x.at <= t) now = x.kg; return { m, up: now == null ? 0 : now / w[0].kg - 1 }; }));
  }
  function apply(stage) { stage.growth = 1; stage.grow(map()); }

  /* ---------- the journey ---------- */

  // every change of a weight as one step, oldest first, with the state of all muscles after it
  function journey() {
    const T = tracks(), ev = []; let guess = false;
    T.forEach((t, k) => { const n = t.w.length; for (let i = 1; i < n; i++) if (t.w[i].kg !== t.w[i - 1].kg) ev.push({ t, k, from: t.w[i - 1].kg, to: t.w[i].kg, at: t.w[i].at, part: i / n }); });
    ev.sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || (a.at == null ? a.part - b.part : 0) || a.k - b.k); guess = ev.filter(e => e.at == null).length > 1;
    const now = T.map(t => t.w[0].kg), up = () => T.map((t, k) => ({ m: t.m, up: now[k] / t.w[0].kg - 1 })), grew = T.filter(t => t.w.at(-1).kg > t.w[0].kg), count = Math.max(1, grew.length);
    const total = list => list.reduce((s, x, k) => s + (grew.includes(T[k]) ? x.up : 0), 0) / count * 100, states = [], totals = [], push = () => { const u = up(), m = metres(u); states.push(IDS.map(id => m[id])); totals.push(total(u)); };
    push(); for (const e of ev) { now[e.k] = e.to; push(); }
    // what comes next: only with real dates over at least four weeks. 60 % of his own pace, at most a quarter more
    const day0 = Math.min(...ev.filter(e => e.at).map(e => e.at)); let ahead = null;
    if (ev.filter(e => e.at).length >= 3 && Date.now() - day0 > 28 * DAY) { let any = false; const u = T.map((t, k) => { const d = t.w.filter(x => x.at), a = d[0], z = d.at(-1), days = a ? (Date.now() - a.at) / DAY : 0, more = days >= 28 && z.kg > a.kg ? Math.min((z.kg - a.kg) / days * 90 * .6, z.kg * .25) : 0; any ||= more > 0; return { m: t.m, up: (now[k] + more) / t.w[0].kg - 1 }; }); if (any) { const m = metres(u); ahead = { state: IDS.map(id => m[id]), total: total(u) }; } }
    const best = grew.map(t => ({ ex: t.ex, up: t.w.at(-1).kg / t.w[0].kg - 1, e: { t, from: t.w[0].kg, to: t.w.at(-1).kg } })).sort((a, b) => b.up - a.up)[0];
    return { ev, states, totals, guess, count: grew.length, ahead, best, dated: ev.some(e => e.at) };
  }
  const BACK = new Set(['schulter_h', 'lat', 'trapez', 'rueckenstrecker', 'trizeps', 'gluteus', 'beinbeuger', 'waden']);
  const dateText = ms => new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  const kgs = e => `${e.t.ex.pair ? '2 × ' : ''}${L.fmt(e.from)} → ${L.fmt(e.to)} kg`, percent = v => `${v < -.5 ? '−' : '+'}${Math.abs(Math.round(v))}%`;

  // the huge number stands in the room behind him. One small picture, drawn again only when the number changes
  function numeral(room, widest) {
    const T = THREE, c = document.createElement('canvas'), x = c.getContext('2d'), F = "900 230px Archivo,'Arial Black',sans-serif", font = () => { x.font = F; try { x.fontStretch = 'expanded'; } catch { /* normal width */ } }; let said = '';
    font(); c.width = Math.ceil(Math.max(...widest.map(s => x.measureText(s).width))) + 12; c.height = 182; const map = new T.CanvasTexture(c); map.minFilter = T.LinearFilter; map.generateMipmaps = false;
    const mat = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: map }, uBox: { value: new T.Vector4(0, 0, 1, 1) }, uHot: { value: 0 } }, vertexShader: 'varying vec2 q; uniform vec4 uBox; void main(){ q = uv; gl_Position = vec4(uBox.x + position.x * uBox.z, uBox.y + position.y * uBox.w, 1., 1.); }', fragmentShader: 'varying vec2 q; uniform sampler2D map; uniform float uHot; void main(){ float a = texture2D(map, q).a * mix(.55, 1., smoothstep(0., .6, q.y)); gl_FragColor = vec4(mix(vec3(.97,.96,.94), vec3(1.,.23,.19), uHot) * a, a); }', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; mesh.renderOrder = -6; room.add(mesh);
    return {
      asp: c.width / c.height, set hot(v) { mat.uniforms.uHot.value = v; }, box(left, top, w, H, W, HH) { mat.uniforms.uBox.value.set((left + w / 2) / W * 2 - 1, 1 - (top + H / 2) / HH * 2, w / W, H / HH); },
      say(s) { if (s === said) return; said = s; x.clearRect(0, 0, c.width, c.height); font(); x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(s, c.width / 2, c.height - 9); map.needsUpdate = true; }, free() { mesh.removeFromParent(); mesh.geometry.dispose(); mat.dispose(); map.dispose(); }
    };
  }

  let isOpen = false;
  function open() {
    if (isOpen) return; isOpen = true;
    const J = journey(), N = J.ev.length, hash = location.hash, peak = J.states[N];
    let goal = N, p = N, step = -1, said = false, film = 0, before = false, ahead = false, far = 0, off = null, big = null, st = null, free = 0, flash = 0, alive = true, closed = false;

    // ----- the page
    const host = h('div', { class: 'grow-stage' }), number = h('b', { class: 'num grow-n' }), what = h('p', { class: 'soft small grow-what' }), name = h('b', { class: 'grow-ex' }), kg = h('span', { class: 'num grow-kg' }), parts = h('span', { class: 'soft small' }), date = h('span', { class: 'soft small' }), flag = h('div', { class: 'grow-flag num', 'aria-hidden': 'true' });
    const top = Math.max(1, ...J.totals), X = i => N ? i / N * 100 : 0, Y = i => 46 - J.totals[i] / top * 40, line = J.totals.map((_, i) => `${X(i).toFixed(2)} ${Y(i).toFixed(2)}`).join('L');
    const hill = UI.svg(`<svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M0 50L${line}L100 50Z"/><path class="l" d="M${line}"/></svg>`), hot = hill.cloneNode(true); hot.setAttribute('class', 'hot');
    const slider = h('div', { class: 'grow-slide', role: 'slider', tabindex: 0, 'aria-label': 'Zeitpunkt', 'aria-valuemin': 0, 'aria-valuemax': N }, hill, hot, h('i', { 'aria-hidden': 'true' }, h('u')));
    const playText = h('span', {}), playBtn = h('button', { class: 'btn grow-play', onclick: () => film ? stop() : play() }, playText), holdBtn = h('button', { class: 'btn line grow-hold' }, 'Vorher halten');
    const aheadBtn = J.ahead ? h('button', { class: 'chip grow-ahead', 'aria-pressed': 'false', onclick: () => { stop(); ahead = !ahead; aheadBtn.setAttribute('aria-pressed', String(ahead)); if (ahead) goal = N; UI.tick(); wake(); } }, 'In 3 Monaten (Schätzung)') : null;
    const note = h('p', { class: 'soft grow-note' }, 'Zeigt deine Gewichte, nicht deinen echten Körper. Wirkung verstärkt.' + (J.guess ? ' Einträge ohne Datum: Reihenfolge geschätzt.' : ''));
    const d = h('dialog', { class: 'grow' + (N ? '' : ' none'), 'aria-label': 'Zeitreise' }, host, h('div', { class: 'grow-top' }, h('div', {}, h('h2', {}, 'Zeitreise'), what), h('button', { class: 'sq', 'aria-label': 'Schließen', onclick: () => d.close() }, icon('close'))), number, flag,
      N ? h('div', { class: 'grow-panel glass' }, h('div', { class: 'grow-now' }, name, date, kg, parts), slider, h('div', { class: 'grow-ends soft small', 'aria-hidden': 'true' }, h('span', {}, 'Start'), h('span', {}, 'Heute')), aheadBtn, h('div', { class: 'grow-go' }, playBtn, holdBtn), note)
        : h('div', { class: 'grow-panel glass' }, h('b', { class: 'grow-ex' }, 'Noch keine Steigerung'), h('p', { class: 'soft' }, 'Erhöh bei einer Übung das Gewicht. Dann wächst hier deine Figur mit.')));

    // ----- words
    function words(at) {
      const i = Math.round(at); if (i === step && ahead === said) return; said = ahead; const e = i > 0 ? J.ev[i - 1] : null, end = i === N && !film;
      if (step >= 0 && !film && !before) UI.tick(); step = i;
      if (!e) { name.textContent = 'So hast du angefangen'; kg.textContent = '+0%'; parts.textContent = 'Erste gespeicherte Gewichte'; date.textContent = ''; }
      else if (ahead && !before) { name.textContent = 'In 3 Monaten'; kg.textContent = 'etwa ' + percent(J.ahead.total); parts.textContent = 'Wenn du etwas langsamer weitermachst als bisher'; date.textContent = 'geschätzt'; }
      else if (end) { name.textContent = 'Heute'; kg.textContent = kgs(J.best ? J.best.e : e); parts.textContent = J.best ? `Stärkste Übung: ${J.best.ex.name}, +${Math.round(J.best.up * 100)}%` : e.t.ex.name; date.textContent = `${N} ${N === 1 ? 'Schritt' : 'Schritte'}`; }
      else { name.textContent = e.t.ex.name; kg.textContent = kgs(e); parts.textContent = UI.muscles((e.t.m?.primary || []).slice(0, 2)); date.textContent = e.at ? dateText(e.at) : `Schritt ${i} von ${N}`; }
      slider.setAttribute('aria-valuenow', i); slider.setAttribute('aria-valuetext', `${name.textContent}, ${kg.textContent}${date.textContent ? ', ' + date.textContent : ''}, insgesamt ${percent(J.totals[i])}`);
      if (e && !end && !before && !ahead) { flash = 1; for (const k of e.to > e.from ? e.t.m?.primary || [] : []) heat[IDS.indexOf(k)] = 1; for (const k of e.to > e.from ? e.t.m?.secondary || [] : []) { const j = IDS.indexOf(k); heat[j] = Math.max(heat[j] || 0, .4); } }
    }
    const value = at => { const i = Math.min(Math.floor(at), Math.max(0, N - 1)), f = N ? at - i : 0; return mix(J.totals[i], J.totals[Math.min(N, i + 1)], f); };
    function showAt(at) {
      const v = mix(value(at), J.ahead?.total ?? 0, before ? 0 : far); number.textContent = percent(v); big?.say(percent(v)); slider.style.setProperty('--x', X(before ? at : Math.min(N, at)).toFixed(2) + '%'); words(at);
      flag.textContent = before ? 'Vorher' : far > .5 ? 'Schätzung' : ''; flag.classList.toggle('on', before || far > .5);
    }
    what.textContent = N ? `Mehr Gewicht, im Schnitt über ${J.count} ${J.count === 1 ? 'Übung' : 'Übungen'}` : 'Deine Figur wächst mit deinen Gewichten';
    if (N && !J.count) what.textContent = 'Deine Gewichte im Verlauf';
    const label = () => playText.textContent = film ? 'Anhalten' : 'Film abspielen';

    // ----- play, push, hold
    const FILM = 8000; let filmFrom = 0;
    function play() { ahead = false; aheadBtn?.setAttribute('aria-pressed', 'false'); film = 1; filmFrom = performance.now(); goal = p = 0; step = -1; free = 0; heat.fill(0); label(); d.classList.add('film'); wake(); }
    function stop(done) { if (!film) return; film = 0; goal = done ? N : Math.round(p); step = -1; label(); d.classList.remove('film'); if (done && st && !still.matches && st.level < 2) try { window.GymFX?.burst?.('finish'); } catch (e) { console.error(e); } }
    const set = at => { stop(); if (ahead) { ahead = false; aheadBtn.setAttribute('aria-pressed', 'false'); } goal = clamp(at, 0, N); wake(); };
    if (N) {
      const push = e => { const b = slider.getBoundingClientRect(); set((e.clientX - b.left - 14) / Math.max(1, b.width - 28) * N); }; let drag = null; const end = e => { if (drag !== e.pointerId) return; drag = null; goal = Math.round(goal); wake(); };
      slider.addEventListener('pointerdown', e => { if (e.button) return; drag = e.pointerId; try { slider.setPointerCapture(drag); } catch { /* fine without */ } push(e); }); slider.addEventListener('pointermove', e => { if (drag === e.pointerId) push(e); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => slider.addEventListener(k, end));
      slider.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -1e9, End: 1e9 }[e.key]; if (k) { e.preventDefault(); set(Math.round(goal) + k); } });
      const press = v => { if (before === v) return; if (v) stop(); before = v; holdBtn.classList.toggle('down', v); if (v) UI.tick(); wake(); };
      holdBtn.addEventListener('pointerdown', e => { if (!e.button) { try { holdBtn.setPointerCapture(e.pointerId); } catch { /* fine without */ } press(true); } }); ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(k => holdBtn.addEventListener(k, () => press(false)));
      holdBtn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(true); } }); holdBtn.addEventListener('keyup', () => press(false)); holdBtn.addEventListener('contextmenu', e => e.preventDefault());
    }

    // ----- him. Growth and red are written straight into two arrays, in place
    const heat = new Float32Array(IDS.length); let B = null, grow = null, red = null, col = [], lastG = '', lastR = '', frame = 0, view = null, back = 0;
    function flesh() {
      const geo = st.parts.body.geometry, n = B.v, M = B.mus, at = before ? 0 : p, i = Math.min(Math.floor(at), Math.max(0, N - 1)), f = at - i, a = J.states[i], b = J.states[Math.min(N, i + 1)];
      // made stronger to be seen: the start a little slimmer, today a little bigger than on the other screens
      const g = IDS.map((_, k) => { const v = mix(mix(a[k], b[k], f), J.ahead?.state[k] ?? 0, before ? 0 : far); return clamp(v * 1.3 - .3 * Math.max(0, peak[k] - v), -.01, .036); }), kg = g.map(v => v.toFixed(5)).join(), kr = [...heat].map(v => v.toFixed(2)).join();
      if (geo.attributes.aGrow !== grow) { geo.setAttribute('aGrow', grow); lastG = ''; } if (geo.attributes.aRed !== red) { geo.setAttribute('aRed', red); lastR = ''; }
      if (kg !== lastG) { lastG = kg; const A = grow.array; A.fill(0); g.forEach((w, k) => { if (!w || col[k] < 0) return; w /= 255; for (let i = 0, o = col[k] * n; i < n; i++, o++) A[i] += M[o] * w; }); grow.needsUpdate = true; }
      if (kr !== lastR) { lastR = kr; const A = red.array; A.fill(0); heat.forEach((w, k) => { if (w < .01 || col[k] < 0) return; for (let i = 0, o = col[k] * n; i < n; i++, o++) { const v = M[o] * w; if (v > A[i]) A[i] = v; } }); red.needsUpdate = true; }
    }
    // free of extra draws: the turn goes through stage.spin, height and closeness through target and lens
    function camera(dt) {
      const { cam, target } = st.parts, W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; const wide = W > H, room = wide ? Math.min(W * .4, 520) : W - 32, w = big ? Math.min(room, H * .17 * big.asp) : 0, hh = big ? w / big.asp : 0, x = wide ? Math.max(24, (W - 1100) / 2) : (W - w) / 2, y0 = wide ? 92 : 78; big?.box(wide ? x : (W - w) / 2, y0, w, hh, W, H);
      const head = wide ? .1 : (y0 + hh * .86) / H, u = film ? clamp((performance.now() - filmFrom) / FILM, 0, 1) : 1, go = film && !still.matches ? 1 - ease(clamp((u - .05) / .8, 0, 1)) : 0, tall = mix(wide ? 2.25 : 2.6, 1.75, go), y = mix(1.8 - (.5 - head) * tall, 1.12, go * .6); view ||= { tall, y }; const q = film ? 1 - Math.exp(-dt * 6) : 1 - Math.exp(-dt * 4); view.tall = mix(view.tall, tall, q); view.y = mix(view.y, y, q);
      const dx = cam.position.x - target.x, dz = cam.position.z - target.z, dist = cam.position.distanceTo(target) || 6; target.y = view.y; cam.fov = 2 * Math.atan(view.tall / 2 / dist) * 180 / Math.PI; cam.updateProjectionMatrix();
      if (performance.now() < free) { st.spin = 0; return; } const want = film ? 28 + 360 * ease(clamp((u - .04) / .86, 0, 1)) : before ? null : back ? 205 : 28; if (want == null) { st.spin = 0; return; }
      const diff = ((want - Math.atan2(dx, dz) * 180 / Math.PI + 540) % 360 + 360) % 360 - 180; st.spin = Math.abs(diff) < .05 ? 0 : diff * (1 - Math.exp(-dt * (film ? 12 : 3.2))) / Math.max(dt, .001);
    }
    function tick(dt) {
      if (closed) return false; const aim = before ? 0 : goal, quick = still.matches ? 1 : 1 - Math.exp(-dt * 13);
      if (film) { const u = (performance.now() - filmFrom) / FILM; p = N * ease(clamp((u - .07) / .78, 0, 1)); goal = p; if (u >= 1) stop(true); } else if (!before) { p += (aim - p) * quick; if (Math.abs(p - aim) < .004) p = aim; }
      far += ((ahead ? 1 : 0) - far) * (still.matches ? 1 : 1 - Math.exp(-dt * 4)); if (Math.abs(far - (ahead ? 1 : 0)) < .002) far = ahead ? 1 : 0;
      showAt(before ? 0 : p); const lead = step > 0 && !(step === N && !film) ? J.ev[step - 1].t.m?.primary?.[0] : null; back = BACK.has(lead);
      const hold = !film && step > 0 && step < N && !before ? .55 : 0; for (let k = 0; k < heat.length; k++) { const floor = hold && J.ev[step - 1]?.to > J.ev[step - 1]?.from && J.ev[step - 1].t.m?.primary?.includes(IDS[k]) ? hold : 0; heat[k] = Math.max(floor, heat[k] * Math.exp(-dt * 1.9)); if (heat[k] < .01) heat[k] = 0; } flash *= Math.exp(-dt * 5); if (before) heat.fill(0);
      return true;
    }
    // without 3D (or before it is there) the numbers still run
    let raf = 0, t0 = 0; const slow = t => { raf = 0; if (off || closed) return; const dt = clamp((t - t0) / 1000, .001, .05); t0 = t; tick(dt); if (film || before || p !== goal || far !== (ahead ? 1 : 0)) wake(); }, wake = () => { if (off || raf || closed) return; t0 = performance.now(); raf = requestAnimationFrame(slow); };
    async function ready(s) {
      if (closed) return; const b = await GymStage.body(); await document.fonts.load('900 100px Archivo', '+0%').catch(() => {}); if (closed || UI.stage !== s || !host.contains(s.canvas)) return;
      st = s; B = b; col = IDS.map(k => b.names.indexOf(k)); grow = new THREE.BufferAttribute(new Float32Array(b.v), 1).setUsage(THREE.DynamicDrawUsage); red = new THREE.BufferAttribute(new Uint8Array(b.v), 1, true).setUsage(THREE.DynamicDrawUsage); s.growth = 1;
      if (N) { big = numeral(s.parts.room, [percent(J.totals[N]), percent(top), percent(J.ahead?.total ?? 0)]); d.classList.add('three'); }
      const touch = () => { free = performance.now() + 5000; }; s.canvas.addEventListener('pointerdown', touch); s.canvas.addEventListener('pointermove', touch);
      const stopFrames = s.every(dt => { if (!tick(dt)) return; frame++; s.parts.uni.uPulse.value = 1; if (big) big.hot = flash * .85; camera(dt); if (frame % (s.level >= 3 ? 3 : s.level === 2 ? 2 : 1) === 0 || before) flesh(); });
      off = () => { stopFrames(); s.canvas.removeEventListener('pointerdown', touch); s.canvas.removeEventListener('pointermove', touch); big?.free(); big = null; s.parts.cam.fov = 28; s.parts.cam.updateProjectionMatrix(); };
      flesh(); if (N && !still.matches && !film && goal === N && step === N) play();
    }

    d.addEventListener('close', () => {
      closed = true; isOpen = false; cancelAnimationFrame(raf); off?.(); d.remove();
      // the screen behind takes the one stage back. If the page has changed meanwhile, it already has it
      if (location.hash === hash) { if (st) st.spin = 0; UI.leave(); window.App?.draw(); }
    });
    document.body.append(d); d.showModal(); label(); showAt(p); (N ? playBtn : d.querySelector('.sq')).focus({ preventScroll: true });
    UI.show(host, 'statue', { heat: {}, play: false, labels: false, label: 'Deine Figur, mit dem Finger drehbar', ready: s => ready(s).catch(e => console.error(e)) });
  }
  return { map, apply, open };
})();
