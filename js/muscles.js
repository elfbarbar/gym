/* GymMuscles: tap a muscle on the figure. It lights up, the camera flies there, and a small glass card tells how rested it is.
   tap(x, y) → true when the tap was used; open(muscle, side); close(); fresh() → { muscle: 0..1 rested } */
window.GymMuscles = (() => {
  const { h, icon, star, weight, when, lib, pic, count } = UI, L = GymLogic, S = GymStore, NS = 'http://www.w3.org/2000/svg', HOUR = 36e5, FADE = 72;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), rad = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // in the order of a walk around the body. az, el: where the camera stands on his left side; m: metres in view; mid: aim at the middle of the body; side: which half on the walk
  const VIEW = {
    brust: { az: 14, el: 5, m: .58, mid: 1, side: 1 }, schulter_v: { az: 34, el: 8, m: .5, side: 1 }, schulter_s: { az: 78, el: 9, m: .5, side: 1 }, bizeps: { az: 34, el: 3, m: .52, side: 1 }, unterarm: { az: 50, el: 3, m: .5, side: 1 },
    bauch: { az: 12, el: 3, m: .56, mid: 1, side: 1 }, schraege: { az: 48, el: 3, m: .54, side: 1 }, quadrizeps: { az: 24, el: 2, m: .72, mid: 1, side: 1 }, waden: { az: 140, el: 2, m: .62, mid: 1, side: 1 }, beinbeuger: { az: 164, el: 2, m: .7, mid: 1, side: 1 },
    gluteus: { az: 168, el: 4, m: .62, mid: 1, side: -1 }, rueckenstrecker: { az: 170, el: 4, m: .62, mid: 1, side: -1 }, lat: { az: 146, el: 5, m: .66, mid: 1, side: -1 }, trapez: { az: 164, el: 12, m: .58, mid: 1, side: -1 }, schulter_h: { az: 138, el: 10, m: .5, side: -1 }, trizeps: { az: 118, el: 4, m: .54, side: -1 }
  }, ORDER = Object.keys(VIEW);
  const TIP = {
    brust: 'Schulterblätter nach hinten unten ziehen und dort lassen, während du drückst.',
    schulter_v: 'Beim Drücken kein Hohlkreuz machen: Bauch fest, Rippen unten.',
    schulter_s: 'Mit dem Ellbogen anheben, nicht mit der Hand. Schultern bleiben tief.',
    schulter_h: 'Arme weit nach außen führen, die Schulterblätter kaum bewegen.',
    trizeps: 'Oberarm still halten und den Arm am Ende ganz strecken.',
    bizeps: 'Ellbogen am Körper lassen und zwei bis drei Sekunden ablassen.',
    unterarm: 'Griff fest umfassen, Handgelenk gerade halten.',
    lat: 'Ellbogen Richtung Hüfte ziehen, oben ganz lang werden.',
    trapez: 'Am Ende des Zugs die Schulterblätter kurz zusammenziehen.',
    rueckenstrecker: 'Langsam aufrichten, nur bis der Körper gerade ist.',
    bauch: 'Rippen Richtung Becken einrollen. Die Hüfte bleibt ruhig.',
    schraege: 'Langsam zur Seite neigen, ohne den Rumpf zu drehen.',
    gluteus: 'Hüfte bis zur geraden Linie strecken und oben kurz anspannen.',
    quadrizeps: 'Knie in Richtung der Fußspitzen führen, langsam ablassen.',
    beinbeuger: 'Langsam in die Dehnung gehen, der Rücken bleibt gerade.',
    waden: 'Ganz tief absenken, kurz halten, dann hoch auf die Ballen.'
  };

  // ---------- what the training says
  const parts = e => { const m = lib(e)?.muscles || {}; return { primary: m.primary || [], secondary: m.secondary || [] }; };
  const role = (e, id) => { const m = parts(e); return m.primary.includes(id) ? 2 : m.secondary.includes(id) ? 1 : 0; };
  // finished trainings. One without sets counts as if the plan of its day had been done: an estimate, and it is called so on the card
  function past() {
    const now = Date.now();
    return S.workouts().filter(w => w.start <= now && (w.end || w.sets?.length)).map(w => w.sets?.length ? { w, est: false } : { est: true, w: { ...w, sets: S.exercises(w.day).flatMap(e => Array.from({ length: lib(e)?.sets || 3 }, () => ({ ex: e.id, at: w.end || w.start }))) } });
  }
  const rested = list => { const load = L.muscles(list.map(x => x.w), S.exercises(), window.GymLib, Date.now()), out = {}; for (const id of ORDER) out[id] = clamp(1 - (load[id] || 0), 0, 1); return out; };
  const fresh = () => rested(past());
  function facts(id) {
    const list = past(), exs = S.exercises(), by = new Map(exs.map(e => [e.id, e])), used = list.map(x => ({ ...x, role: Math.max(0, ...x.w.sets.map(s => by.has(s.ex) ? role(by.get(s.ex), id) : 0)) })).filter(x => x.role), last = used[used.length - 1] || null;
    const est = used.some(x => x.est && Date.now() - (x.w.end || x.w.start) < FADE * HOUR) || !!last?.est;
    const kg = e => (e.kg ?? -1) * (e.pair ? 2 : 1), plan = exs.filter(e => !e.off && role(e, id)).sort((a, b) => role(b, id) - role(a, id) || kg(b) - kg(a));
    const at = last && Math.max(last.w.end || last.w.start, ...last.w.sets.map(s => s.at || 0)), left = last ? Math.ceil((at + FADE * HOUR - Date.now()) / HOUR) : 0;
    return { p: rested(list)[id], last, est, plan, top: plan.find(e => role(e, id) === 2 && e.kg != null) || plan.find(e => e.kg != null) || null, left };
  }

  // ---------- the stage remembers what glowed before, also when another screen repaints it
  let glow = null, mine = false;
  if (window.GymStage?.create) { const make = GymStage.create; GymStage.create = (...a) => { const st = make(...a), wrap = (k, f) => { const old = st[k]; st[k] = (...x) => { f(x); return old.apply(st, x); }; };
    for (const k of ['heat', 'red']) wrap(k, x => { if (mine) return; glow = [k, x]; if (now) close(); });
    wrap('attach', x => { if (now && x[0] !== now.host) drop(); }); wrap('load', () => { if (now) drop(); }); return st; }; }
  const paint = (st, k, x) => { mine = true; try { st[k](...x); } finally { mine = false; } };
  // move the camera without an extra picture: the running loop draws right after
  const quiet = (st, f) => { const gl = st.parts.gl, r = gl.render; gl.render = () => {}; try { f(); } finally { gl.render = r; } };

  // ---------- camera
  let now = null, B = null;             // now: { id, side, st, host, home, anchor, flight, … } while the card is open
  const eye = st => { const p = st.parts.cam.position, t = st.parts.target, x = p.x - t.x, y = p.y - t.y, z = p.z - t.z, d = Math.hypot(x, y, z) || 1; return { az: Math.atan2(x, z) / rad, el: Math.asin(y / d) / rad, d, t: t.clone() }; };
  function base(st) { const e = eye(st); quiet(st, () => st.view(null, null, 1)); const one = eye(st).d; e.zoom = one / e.d; e.one = one; quiet(st, () => st.view(null, null, e.zoom)); return e; }
  // the two poses on screen and how far he is between them, straight from the picture
  const frames = st => { const g = st.parts.body.geometry.attributes; return [{ p: g.aP0, n: g.aN0 }, { p: g.aP1, n: g.aN1 }, st.parts.uni.uT.value]; };
  const point = ([a, b, k], i, v) => { const p = a.p.array, q = b.p.array, o = i * 4, g = c => (p[o + c] + (q[o + c] - p[o + c]) * k) / 32767 * 1.6; return v.set(g(0), g(1) + .9, g(2)); };
  const normal = ([a, b, k], i, v) => { const p = (k < .5 ? a : b).n.array, x = p[i * 4] / 127, y = p[i * 4 + 1] / 127, z = 1 - Math.abs(x) - Math.abs(y); return (z < 0 ? v.set((1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1), z) : v.set(x, y, z)).normalize(); };
  // the middle of a muscle on one side, and the point of the skin there that looks at the camera
  function find(st, id, side, az) {
    const k = B.names.indexOf(id), n = B.v, F = frames(st), v = new THREE.Vector3(), q = new THREE.Vector3(), mid = new THREE.Vector3(), dir = new THREE.Vector3(Math.sin(az * rad), 0, Math.cos(az * rad)), set = []; if (k < 0) return null; let sum = 0;
    for (let i = 0; i < n; i++) { const w = B.mus[k * n + i]; if (w < 110) continue; point(F, i, v); if (v.x * side < 0) continue; mid.addScaledVector(v, w); sum += w; set.push(i); }
    if (!sum) return null; mid.divideScalar(sum); let best = -1e9, at = set[0];
    for (const i of set) { const s = B.mus[k * n + i] / 255 + .8 * normal(F, i, q).dot(dir) - 9 * point(F, i, v).distanceTo(mid); if (s > best) { best = s; at = i; } }
    return { mid, at };
  }
  function fly(fast) {
    const o = now, { st, id, side } = o, c = VIEW[id], az = c.az * side, spot = find(st, id, side, az); if (!spot) return; o.anchor = spot.at;
    const a = base(st), r = st.canvas.getBoundingClientRect(), top = Math.max(r.top, 0) + (o.host.closest('.home') ? 30 : 64), end = Math.min(r.bottom, innerHeight - o.bottom - o.card.offsetHeight - 26), free = Math.max(150, end - top), tan = Math.tan(st.parts.cam.fov * rad / 2);
    const z1 = clamp(a.one * 2 * tan / Math.max(c.m * r.height / free, c.m * 1.04 / st.parts.cam.aspect), .8, 2.4), d = a.one / z1, y = 1 - 2 * (top + free / 2 - r.top) / r.height, A = az * rad, E = c.el * rad, P = spot.mid; if (c.mid) P.x *= .15;
    const off = y * tan * d, to = P.clone().sub(new THREE.Vector3(-Math.sin(A) * Math.sin(E), Math.cos(E), -Math.cos(A) * Math.sin(E)).multiplyScalar(off));
    go({ az, el: c.el, zoom: z1, t: to }, fast, a);
  }
  function go(to, fast, a = base(now.st)) {
    const da = ((to.az - a.az) % 360 + 540) % 360 - 180, ms = fast || still.matches ? 0 : 720 + Math.abs(da) * 3.4;
    now.flight = { a, to, da, ms, t0: performance.now() }; if (!ms) step(performance.now());
  }
  function step(t) {
    const o = now, f = o.flight; if (!f) return; const p = f.ms ? clamp((t - f.t0) / f.ms, 0, 1) : 1, k = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, arc = Math.sin(Math.PI * k) * Math.min(1, Math.abs(f.da) / 100);
    const back = 1 - .24 * arc; o.st.parts.target.lerpVectors(f.a.t, f.to.t, k);
    quiet(o.st, () => o.st.view(f.a.az + f.da * k, f.a.el + (f.to.el - f.a.el) * k + 5 * arc, (f.a.zoom + (f.to.zoom - f.a.zoom) * k) * back));
    if (p === 1) { o.flight = null; if (o.closing) end(); }
  }

  // ---------- the mark on the skin, with a hairline down to the name
  const s = (tag, a) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); return n; };
  function mark() {
    const line = s('path', { class: 'gm-line' }), foot = s('circle', { class: 'gm-foot', r: 2.5 }), spot = s('g', { class: 'gm-spot' }), inner = s('g', { class: 'gm-lock' });
    inner.append(s('circle', { class: 'gm-ringlet', r: 15 }), s('path', { class: 'gm-ticks', d: 'M0-21v8M0 21v-8M-21 0h8M21 0h-8' })); spot.append(inner, s('circle', { class: 'gm-dot', r: 3.5 }));
    const svg = s('svg', { class: 'gm-mark', 'aria-hidden': 'true' }); svg.append(line, foot, spot); return { svg, line, foot, spot, inner };
  }
  const v = window.THREE && new THREE.Vector3(), q = window.THREE && new THREE.Vector3();
  function follow() {
    const o = now, { st, m, card } = o; if (o.anchor == null || o.closing) return; const cam = st.parts.cam, F = frames(st), r = st.canvas.getBoundingClientRect(); cam.updateMatrixWorld();
    point(F, o.anchor, v); normal(F, o.anchor, q); const see = q.dot(v.clone().sub(cam.position).normalize()) < .12; v.project(cam);
    const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height, c = card.getBoundingClientRect(), fx = c.left + 34, fy = c.top - 5, dx = Math.abs(x - fx), R = 21, turn = Math.max(y + R + 8, fy - Math.min(46, dx * .5));
    const show = see && y < fy - 24 && y > 0; m.svg.classList.toggle('far', !show); m.spot.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    // from the rim of the mark, slanted, then straight down to the name
    const lx = turn - y, len = Math.hypot(fx - x, lx) || 1; m.line.setAttribute('d', `M${(x + (fx - x) / len * R).toFixed(1)} ${(y + lx / len * R).toFixed(1)}L${fx.toFixed(1)} ${turn.toFixed(1)}V${fy.toFixed(1)}`); m.foot.setAttribute('cx', fx); m.foot.setAttribute('cy', fy);
  }
  function frame() {
    const o = now; if (!o) return; const t = performance.now(), u = o.st.parts.uni.uPulse; step(t); if (!now) return;
    if (!o.closing) { const q = (t - o.lit) / 1000; u.value = still.matches ? .6 : .55 + .35 * Math.sin(q * 2.4) + 3.2 * Math.exp(-q * 3.4); }      // a flash, then calm breathing
    follow();
  }

  // ---------- the card
  const plus = d => (d > 0 ? '+' : '−') + L.fmt(Math.abs(d)) + ' kg';
  function spark(e) {
    const k = [...(e.history || []).map(x => x.kg), e.kg].filter(Number.isFinite).slice(-12); if (k.length < 2) return null; const lo = Math.min(...k), span = Math.max(...k) - lo || 1, xy = k.map((y, i) => [3 + i / (k.length - 1) * 50, 23 - (y - lo) / span * 18]), svg = s('svg', { viewBox: '0 0 56 26', class: 'gm-spark', 'aria-hidden': 'true' }), end = xy[xy.length - 1];
    svg.append(s('polyline', { points: xy.map(p => p.map(n => n.toFixed(1)).join()).join(' ') }), s('circle', { cx: end[0], cy: end[1], r: 3 })); return svg;
  }
  function ring(f) {
    const pct = Math.round(f.p * 100), svg = s('svg', { viewBox: '0 0 72 72', 'aria-hidden': 'true' }), C = 2 * Math.PI * 31, arc = s('circle', { cx: 36, cy: 36, r: 31, class: 'on', 'stroke-dasharray': `${f.p * C} ${C}` }); svg.append(s('circle', { cx: 36, cy: 36, r: 31 })); if (f.last) svg.append(arc);
    if (f.last && !still.matches) arc.animate([{ strokeDasharray: `0 ${C}` }, { strokeDasharray: `${f.p * C} ${C}` }], { duration: 1000, easing: 'cubic-bezier(.2,.8,.2,1)' });
    return h('div', { class: 'gm-ring' + (f.p < .5 ? ' tired' : ''), role: 'img', 'aria-label': f.last ? pct + ' Prozent erholt' : 'Noch kein Training dafür' }, svg, h('b', { class: 'num' }, f.last ? [count(pct, { ms: 800, fmt: x => String(Math.round(x)) }), h('small', {}, '%')] : '–'));
  }
  function fill() {
    const { id, card, inner } = now, f = facts(id), name = UI.muscles([id]), top = f.top, g = top && L.gain(top), at = f.last?.w.start, help = f.last?.role === 1;
    const state = !f.last ? 'Noch kein Training dafür' : f.p >= .95 ? 'Voll erholt' : f.p >= .7 ? 'Fast erholt' : f.p >= .4 ? 'Erholt sich noch' : 'Gerade erst trainiert';
    const left = f.last && f.p < .95 && f.left > 0 ? (f.left > 36 ? `Voll erholt in etwa ${Math.round(f.left / 24)} Tagen` : `Voll erholt in etwa ${f.left} Std.`) : '';
    card.setAttribute('aria-label', name);
    inner.replaceChildren(...[
      h('div', { class: 'gm-head' }, ring(f), h('div', {}, h('h2', { 'aria-live': 'polite' }, name), h('p', {}, h('b', {}, state)), left ? h('p', {}, left) : null,
        f.last ? h('p', { class: 'soft' }, `Zuletzt ${when(at)}${help ? ', nur mitgeholfen' : ''}${f.est ? '. Erholung geschätzt.' : ''}`) : null)),
      top ? h('a', { class: 'gm-top', href: '#uebung-' + top.id }, h('span', {}, h('small', { class: 'soft' }, role(top, id) === 2 ? 'Deine stärkste Übung' : 'Hilft mit bei'), h('b', {}, top.name)), spark(top), h('span', { class: 'gm-kg' }, h('b', { class: 'num' }, weight(top)), g && g.diff ? h('small', { class: g.diff > 0 ? 'up' : 'soft' }, plus(g.diff) + ' seit Start') : null)) : null,
      f.plan.length === 1 && top ? null : f.plan.length ? h('div', { class: 'gm-list', role: 'group', 'aria-label': 'Übungen im Plan' }, f.plan.map(e => h('a', { href: '#uebung-' + e.id }, pic(e.motion), h('span', {}, e.name, role(e, id) === 1 ? h('small', { class: 'soft' }, 'hilft mit') : null)))) : h('p', { class: 'gm-none soft' }, 'Im Plan ist noch keine Übung dafür.'),
      h('p', { class: 'gm-tip' }, star(), h('span', {}, TIP[id]))].filter(Boolean));
  }
  function swipe(card, inner) {        // sideways to the next muscle, down to close
    let from = null, axis = ''; const reset = () => { from = null; inner.style.transform = card.style.translate = ''; card.classList.remove('drag'); };
    card.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.gm-list,button')) return; from = [e.clientX, e.clientY]; axis = ''; });
    card.addEventListener('pointermove', e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!axis) { if (Math.hypot(dx, dy) < 9) return; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; card.classList.add('drag'); try { card.setPointerCapture(e.pointerId); } catch { /* gone */ } } if (axis === 'x') inner.style.transform = `translateX(${dx * .7}px)`; else card.style.translate = `0 ${Math.max(0, dy)}px`; });
    card.addEventListener('pointerup', e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], a = axis; reset(); if (a) { card.dataset.moved = '1'; setTimeout(() => { delete card.dataset.moved; }, 60); } if (a === 'x' && Math.abs(dx) > 44) walk(dx < 0 ? 1 : -1); else if (a === 'y' && dy > 60) close(); });
    card.addEventListener('pointercancel', reset); card.addEventListener('dragstart', e => e.preventDefault());
    card.addEventListener('click', e => { if (card.dataset.moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  }
  const key = e => { if (!now || now.closing || document.querySelector('dialog[open]') || e.target.closest?.('input,textarea,[role=slider]')) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') walk(1); else if (e.key === 'ArrowLeft') walk(-1); };
  const gone = () => { const r = now?.host.getBoundingClientRect(); if (r && !now.closing && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) < innerHeight * .45) close(); };
  let wide = 0; const resize = () => { clearTimeout(wide); wide = setTimeout(() => { if (now && !now.closing) { room(); fly(true); } }, 160); };
  let tapT = 0, tries = 0; const hand = e => { if (!now || now.closing) return; if (e.type === 'pointerdown') now.flight = null; else { if (e.timeStamp - tapT < 320) fly(); tapT = e.timeStamp; } };      // a double tap resets the stage: fly back to the muscle
  const room = () => { const t = document.getElementById('tabs'); now.bottom = t && !t.hidden ? innerHeight - t.getBoundingClientRect().top + 10 : 12; now.card.style.bottom = now.bottom + 'px'; now.nav.style.bottom = now.bottom + now.card.offsetHeight + 10 + 'px'; };

  function open(id, side) {
    const st = UI.stage, host = st?.canvas.parentElement; if (!VIEW[id] || !host || !st.parts.body.geometry.attributes.aP0) return false;
    if (!B) { if (tries++ < 3) GymStage.body().then(b => { B = b; open(id, side); }).catch(() => {}); return true; } tries = 0;
    if (now?.closing) { now.closing = false; now.card.classList.add('on'); now.nav.classList.add('on'); now.m.svg.classList.add('on'); document.documentElement.classList.add('gm-on'); }
    if (!now) {
      const inner = h('div', { class: 'gm-in' }), card = h('section', { class: 'gm-card glass', tabindex: -1 }, inner, h('button', { class: 'gm-x', type: 'button', 'aria-label': 'Schließen', onclick: () => close() }, icon('close'))), arrow = (d, name, i) => h('button', { type: 'button', class: 'glass', 'aria-label': name, onclick: () => walk(d) }, icon(i));
      const nav = h('div', { class: 'gm-nav' }, arrow(-1, 'Voriger Muskel', 'back'), arrow(1, 'Nächster Muskel', 'next')), m = mark();
      now = { st, host, card, inner, nav, m, id, side: 1, home: base(st), word: st.parts.W.material.uniforms.uOn.value, labels: st.labels }; st.labels = false; swipe(card, inner); if (st.level >= 2) [card, nav].forEach(n => n.classList.add('lite'));
      document.body.append(m.svg, nav, card); st.setSway(false); st.parts.W.material.uniforms.uOn.value = 0; now.off = st.every(frame);
      addEventListener('keydown', key); addEventListener('scroll', gone, { passive: true }); addEventListener('resize', resize); ['pointerdown', 'pointerup'].forEach(k => st.canvas.addEventListener(k, hand));
      void card.offsetWidth; [card, nav, m.svg].forEach(n => n.classList.add('on')); document.documentElement.classList.add('gm-on');
    }
    now.id = id; now.side = side || VIEW[id].side; now.lit = performance.now(); fill(); room(); paint(st, 'heat', [{ [id]: 1 }]); fly(); follow(); UI.tick(); try { GymSound.tap(); } catch { /* silent */ }
    if (!still.matches) now.m.inner.animate([{ transform: 'scale(3.4) rotate(-90deg)', opacity: 0 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.2,1.1,.3,1)' });
    return true;
  }
  function walk(d) { if (!now || now.closing) return; const inner = now.inner; open(ORDER[(ORDER.indexOf(now.id) + d + ORDER.length) % ORDER.length]); if (!still.matches) inner.animate([{ transform: `translateX(${d * 70}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.9,.2,1)' }); }
  function close() {
    const o = now; if (!o || o.closing) return; o.closing = true; document.documentElement.classList.remove('gm-on'); [o.card, o.nav, o.m.svg].forEach(n => n.classList.remove('on')); if (glow) paint(o.st, ...glow); else paint(o.st, 'heat', [{}]); go(o.home);
  }
  function end() { const { st } = now; drop(); st.setSway(true); st.draw(); }
  function drop() {          // take everything away at once, also when the stage has moved on
    const o = now; if (!o) return; now = null; o.off(); document.documentElement.classList.remove('gm-on'); o.st.parts.W.material.uniforms.uOn.value = o.word || 1; o.st.labels = o.labels; o.st.setSway(true); removeEventListener('keydown', key); removeEventListener('scroll', gone); removeEventListener('resize', resize); clearTimeout(wide); ['pointerdown', 'pointerup'].forEach(k => o.st.canvas.removeEventListener(k, hand));
    [o.card, o.nav, o.m.svg].forEach(n => { n.classList.remove('on'); setTimeout(() => n.remove(), 420); });
  }
  addEventListener('hashchange', () => drop());
  function tap(x, y) {
    const st = UI.stage; if (!st) return false; const hit = st.pick(x, y);
    if (!hit?.muscle || !VIEW[hit.muscle]) { if (!now || now.closing) return false; close(); return true; }
    return open(hit.muscle, hit.rest[0] < 0 ? -1 : 1);
  }
  return { tap, open, close, fresh, get now() { return now && !now.closing ? now.id : null; } };
})();
