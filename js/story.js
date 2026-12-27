/* A workout as a poster to share: 1080 × 1920, four designs, and a short film of him turning. Everything is drawn on this phone, nothing is sent anywhere.
   GymStory.open(workout) shows them, GymStory.button(workout) is the button for it. */
window.GymStory = (() => {
  const { h, svg, sheet, tabs, toast, lib, DAY, NAMES } = UI, S = GymStore, L = GymLogic, T = window.THREE;
  const W = 1080, H = 1920, INK = '#f6f4ef', RED = '#ff3b30', SOFT = '#aaa7a0', M = 72, SIDE = { push: 16, pull: 196 };
  const plural = (n, a, b) => n === 1 ? a : b, sleep = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
  const paper = (w = W, hh = H) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

  // ---------- what the workout really says
  function facts(w) {
    const exs = S.exercises(), done = S.workouts().filter(x => x.end), start = w.start, before = done.filter(x => x.id !== w.id && x.start < start), last = !done.some(x => x.id !== w.id && x.start > start), sum = L.summary(w, exs, before), sets = w.sets.length;
    const plan = S.exercises(w.day), used = [...new Set(w.sets.map(s => s.ex))].map(id => S.exercise(id)).filter(Boolean), list = used.length ? used : plan;
    const kg = (e, v) => `${e.pair ? '2 × ' : ''}${L.fmt(v)}`;
    // the heaviest weight of today against everything before it
    const best = used.map(e => {
      const to = Math.max(...w.sets.filter(s => s.ex === e.id).map(s => s.kg)), old = [...(e.history || []).filter(x => x.at == null || x.at < start).map(x => x.kg), ...(e.kg != null && (e.since == null || e.since < start) ? [e.kg] : []), ...before.flatMap(x => x.sets.filter(s => s.ex === e.id).map(s => s.kg))].filter(v => v > 0);
      return old.length && to > Math.max(...old) ? { e, from: Math.max(...old), to } : null;
    }).filter(Boolean).sort((a, b) => b.to / b.from - a.to / a.from);
    const gains = plan.map(e => { const from = e.history?.[0]?.kg; return from > 0 && e.kg > from ? { e, from, to: e.kg } : null; }).filter(Boolean).sort((a, b) => b.to / b.from - a.to / a.from);
    const min = sets && w.end ? sum.minutes : 0, t = sum.volume, ton = t >= 1000 ? [L.fmt(Math.round(t / 100) / 10), 't bewegt'] : [L.fmt(Math.round(t)), 'kg bewegt'], no = before.length + 1, all = S.exercises().filter(e => { const f = e.history?.[0]?.kg; return f > 0 && e.kg > f; }).length;
    const stats = sets ? [[String(sets), plural(sets, 'Satz', 'Sätze')], t > 0 && ton, min > 0 && min < 300 && [String(min), plural(min, 'Minute', 'Minuten')], best.length && [String(best.length), plural(best.length, 'Bestwert', 'Bestwerte')]] : [[String(no), plural(no, 'Training', 'Trainings')], last && all && [String(all), plural(all, 'Übung gesteigert', 'Übungen gesteigert')]];
    const d = new Date(start), heat = {}; for (const e of list) { const m = lib(e)?.muscles; m?.secondary.forEach(k => heat[k] ??= .3); m?.primary.forEach(k => heat[k] = 1); }
    const rows = best.length ? best : sets && !last ? [] : gains, old = last || sets ? '' : 'Stand heute', top = sum.best && { e: S.exercise(sum.best.ex), kg: sum.best.kg, reps: sum.best.reps };
    const byReal = [...rows.map(r => r.e), ...(top?.e ? [top.e] : []), ...list].filter((e, i, a) => lib(e) && e.motion && a.findIndex(x => x.motion === e.motion) === i);
    return { w, day: w.day, word: (DAY[w.day] || w.day).toUpperCase(), no, sets, stats: stats.filter(Boolean), rows, isBest: best.length > 0, old, top, ton, volume: t, list, kg, heat, rank: last ? L.rank(exs, done).title : '', hero: byReal[0] || null, strip: byReal[1] || byReal[0] || null,
      long: d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), short: d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }), file: `${w.day}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
  }

  // ---------- type
  const NARROW = 'extra-condensed', WIDE = 'expanded', font = (x, size, wide = NARROW, weight = 900) => { x.font = `${weight} ${wide} ${size}px Archivo, "Arial Narrow", sans-serif`; };
  const fonts = () => Promise.all([[NARROW, 900], [NARROW, 700], [WIDE, 900], ['normal', 600], ['normal', 500]].map(([s, w]) => document.fonts.load(`${w} ${s} 100px Archivo`, 'PUSHä0→×').catch(() => {})));
  // text at x, y (its base line). max shrinks it until it fits. Returns the width
  function say(x, text, px, py, size, { wide = NARROW, weight = 900, fill = INK, align = 'left', max = 0 } = {}) {
    font(x, size, wide, weight); let w = x.measureText(text).width; if (max && w > max) { size *= max / w; font(x, size, wide, weight); w = x.measureText(text).width; } x.fillStyle = fill; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(text, align === 'right' ? px - w : align === 'center' ? px - w / 2 : px, py); return w;
  }
  // a word drawn so that its ink is exactly w wide and starts at px; height is free to stretch a little
  function giant(x, text, px, top, w, { wide = NARROW, fill = INK, tall = 0 } = {}) {
    font(x, 400, wide); const m = x.measureText(text), ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, k = w / ink, up = m.actualBoundingBoxAscent, ky = tall ? tall / up : k; x.save(); x.translate(px + m.actualBoundingBoxLeft * k, top + up * ky); x.scale(k, ky); x.fillStyle = fill; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(text, 0, 0); x.restore(); return up * ky;
  }
  const line = (x, a, b, c, d, col, w = 2) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  function shade(x, y0, y1, stops) { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
  function glow(x, cx, cy, r, c) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  let grainTile = null; function grain(x, a) { if (!grainTile) { grainTile = paper(256, 256); const g = grainTile.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); } x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'overlay'; x.fillStyle = x.createPattern(grainTile, 'repeat'); x.fillRect(0, 0, W, H); x.restore(); }

  // ---------- the stage as a camera. It is borrowed, photographed from an own camera, and given back as it was
  async function borrow(dead) {
    const wait = async ok => { for (let i = 0; i < 120 && !ok() && !dead(); i++) await sleep(60); };
    let made = null; if (!UI.stage) { made = h('div', { style: 'position:fixed;left:0;top:0;width:8px;height:8px;visibility:hidden' }); document.body.append(made); let ready = false; UI.show(made, 'statue', { play: false, labels: false, ready: () => { ready = true; } }); await wait(() => ready); if (made.contains(UI.stage?.canvas)) UI.leave(); made.remove(); }
    const st = UI.stage; if (!st) throw new Error('no stage'); const host = st.canvas.parentElement; if (host) await wait(() => !host.classList.contains('wait')); if (dead()) throw new Error('closed');
    const P = st.parts, geo = P.body.geometry, B = await GymStage.body(), was = { id: st.motion?.id, at: st.at, pulse: P.uni.uPulse.value, playing: st.playing, red: geo.getAttribute('aRed'), aim: P.target.clone(), far: P.cam.position.distanceTo(P.target), show: st.canvas.style.visibility };
    const mine = () => st.canvas.parentElement === host, cam = new T.PerspectiveCamera(28, 1, .1, 40), v = new T.Vector3(); let held = false, redFor = '', cur = null;
    const grab = () => { if (!held) { held = true; st.hold(true); st.canvas.style.visibility = 'hidden'; } };
    async function motion(id) { if (dead() || !mine()) throw new Error('closed'); grab(); if (st.motion?.id !== id) { await st.load(id, { keepView: true }); if (dead() || !mine()) throw new Error('closed'); } return cur = st.motion; }
    function red(map) { const key = JSON.stringify(map); if (key === redFor) return; redFor = key; const a = new Uint8Array(B.v); for (const id in map) { const k = B.names.indexOf(id); if (k < 0) continue; for (let i = 0, o = k * B.v; i < B.v; i++, o++) a[i] = Math.max(a[i], B.mus[o] * map[id]); } geo.setAttribute('aRed', new T.BufferAttribute(a, 1, true)); }
    // one picture without a background. Nothing waits in here, so no other drawing can come between
    function shot({ w, h: hh, az, el, dist, at, heat = {}, pulse = .8, pose = 0, shadow = true, gear = true, into }) {
      const A = az * Math.PI / 180, E = el * Math.PI / 180, keep = []; st.seek(pose); red(heat); P.uni.uPulse.value = pulse; cam.aspect = w / hh; cam.updateProjectionMatrix(); const d = dist * Math.max(1, .80 / cam.aspect * (into?.free || 1)); cam.position.set(at[0] + Math.sin(A) * Math.cos(E) * d, at[1] + Math.sin(E) * d, at[2] + Math.cos(A) * Math.cos(E) * d); cam.lookAt(...at); cam.updateMatrixWorld();
      const only = (o, ok) => { if (!ok && o.visible) { keep.push(o); o.visible = false; } }; P.figure.children.forEach(o => only(o, o === P.body || (o === P.shadow && shadow) || (o === P.gear?.root && gear)));
      const k = w / 400; P.gl.setPixelRatio(1); P.gl.setSize(w, hh, false); P.uni.uRes.value.set(w, hh); P.uni.uLine.value = 1 / (6.4 * k); P.gear?.root.traverse(o => { const u = o.material?.uniforms?.uPx; if (u) u.value = 1.25 * k; });
      try { P.gl.clear(); P.gl.render(P.figure, cam); const c = into?.canvas || paper(w, hh), x = c.getContext('2d'); if (into) x.clearRect(0, 0, w, hh); x.drawImage(P.gl.domElement, 0, 0, w, hh); return c; } finally { keep.forEach(o => { o.visible = true; }); }
    }
    // where a muscle is in the last picture, seen on the left (-1) or right (1) half of him
    function find(id, half, w, hh) {
      const k = B.names.indexOf(id), p = cur.frames[0].p.array, all = []; if (k < 0) return null;
      for (let i = 0, o = k * B.v; i < B.v; i++, o++) if (B.mus[o] > 150) { v.set(p[i * 4] / 32767 * 1.6, p[i * 4 + 1] / 32767 * 1.6 + .9, p[i * 4 + 2] / 32767 * 1.6); const far = v.distanceTo(cam.position); v.project(cam); if (v.x * half > .015) all.push([(v.x + 1) / 2 * w, (1 - v.y) / 2 * hh, far]); }
      if (!all.length) return null; all.sort((a, b) => a[2] - b[2]); const near = all.slice(0, Math.ceil(all.length * .4)); return [0, 1].map(c => near.reduce((s, q) => s + q[c], 0) / near.length);
    }
    async function back() {
      if (!held) return; held = false;
      try {
        if (mine() && was.id) {
          if (st.motion?.id !== was.id) { await st.load(was.id, { keepView: true }); if (mine() && host) { st.draw(); const far = was.far / P.cam.position.distanceTo(P.target); if (Math.abs(far - 1) > .002) await st.load(was.id, { keepView: true, far }); } }
          if (mine()) { P.target.copy(was.aim); if (was.red) geo.setAttribute('aRed', was.red); st.seek(was.at); P.uni.uPulse.value = was.pulse; }
        }
      } catch (e) { console.warn('story', e); } finally { st.canvas.style.visibility = was.show; st.hold(false); if (mine() && host) { st.draw(); if (was.playing) st.play(); } }
    }
    return { st, motion, shot, find, back, get level() { return st.level; } };
  }

  // ---------- 1: the cover
  const COVER = { az: 0, el: 1, dist: 2.70, at: [0, 1.368, 0] };          // hips to hair
  function coverBack(x, f) {
    x.fillStyle = '#050506'; x.fillRect(0, 0, W, H); glow(x, W / 2, 760, 980, 'rgba(92,97,106,.62)'); glow(x, W / 2, 900, 620, 'rgba(255,59,48,.26)');
    giant(x, f.word, -34, 172, W + 68, { tall: 580 });
  }
  function coverFront(x, f, p = 1) {
    shade(x, 1060, 1500, [[0, 'rgba(0,0,0,0)'], [.62, 'rgba(0,0,0,.80)'], [1, 'rgba(0,0,0,.96)']]); x.fillStyle = 'rgba(0,0,0,.96)'; x.fillRect(0, 1500, W, H - 1500);
    say(x, f.long, M, 128, 38, { wide: 'normal', weight: 600 }); if (f.sets) say(x, 'Nr. ' + f.no, W - M, 128, 38, { wide: 'normal', weight: 600, align: 'right' });
    // the numbers of the day, as large as the width allows
    const n = f.stats.length, gap = 54, big = n > 3 ? 168 : 218; font(x, big); const wide = f.stats.map(([v, t]) => { font(x, big); const a = x.measureText(v).width; font(x, 34, 'normal', 600); return Math.max(a, x.measureText(t).width); }), all = wide.reduce((a, b) => a + b, 0) + gap * (n - 1), k = Math.min(1, (W - 2 * M) / all); let px = M;
    f.stats.forEach(([v, t], i) => { const num = Number(v.replace('.', '').replace(',', '.')), now = p >= 1 || !Number.isFinite(num) ? v : L.fmt(v.includes(',') ? Math.round(num * p * 10) / 10 : Math.round(num * p)); say(x, now, px, 1500, big * k); say(x, t, px + 4, 1574, 34 * Math.max(k, .82), { wide: 'normal', weight: 600, fill: SOFT }); px += (wide[i] + gap) * k; });
    // up to three steps as cover lines
    const rows = f.rows.slice(0, 3); line(x, M, 1610, W - M, 1610, 'rgba(246,244,239,.24)', 2);
    if (rows.length) rows.forEach((r, i) => { const y = 1676 + i * 66, w = steps(x, f, r, W - M, y, 50); say(x, r.e.name, M, y, 50, { weight: 700, max: W - 2 * M - w - 40 }); });
    else if (f.top?.e) { const w = say(x, `${f.kg(f.top.e, f.top.kg)} kg × ${f.top.reps}`, W - M, 1680, 58, { align: 'right', fill: RED }); say(x, 'Stärkster Satz: ' + f.top.e.name, M, 1680, 50, { weight: 700, max: W - 2 * M - w - 40 }); }
    const foot = [f.rank && 'Rang ' + f.rank, rows.length && f.old].filter(Boolean).join(', '); if (foot) say(x, foot, M, 1868, 34, { wide: 'normal', weight: 600, fill: SOFT });
  }
  // „59 → 93 kg“, set to the right, the new weight in red
  function steps(x, f, r, right, y, size, a = SOFT, b = RED) { const w = say(x, `${f.kg(r.e, r.to)} kg`, right, y, size, { align: 'right', fill: b }); font(x, size, NARROW, 700); const t = f.kg(r.e, r.from), v = x.measureText(t).width, s = size * .30, ar = size * .82, q = right - w - s; x.save(); x.strokeStyle = a; x.lineWidth = size * .085; const m = y - size * .33; x.beginPath(); x.moveTo(q - ar, m); x.lineTo(q, m); x.moveTo(q - ar * .36, m - ar * .30); x.lineTo(q, m); x.lineTo(q - ar * .36, m + ar * .30); x.stroke(); x.restore(); say(x, t, q - ar - s, y, size, { align: 'right', weight: 700, fill: a }); return w + 2 * s + ar + v; }
  async function cover(f, C) {
    await C.motion('statue'); const c = paper(), x = c.getContext('2d'), man = C.shot({ w: W, h: H, ...COVER, az: SIDE[f.day] ?? 16, into: { canvas: paper(), free: .01 }, heat: f.heat, shadow: false }); coverBack(x, f); x.drawImage(man, 0, 0); coverFront(x, f); grain(x, .07); return c;
  }

  // ---------- 2: one number, as big as the wall, on red
  async function number(f, C) {
    const r = f.rows[0], c = paper(), x = c.getContext('2d'), e = f.hero; let big, unit, head, foot;
    if (f.isBest) { big = L.fmt(r.to); unit = 'Neuer Bestwert in kg' + (r.e.pair ? ', je Seite' : ''); head = r.e.name; foot = [DAY[f.day], r]; }
    else if (f.sets && f.volume > 0) { [big, unit] = f.ton; head = `${f.sets} ${plural(f.sets, 'Satz', 'Sätze')} ${DAY[f.day]}`; foot = f.top?.e ? [f.top.e.name, `${f.kg(f.top.e, f.top.kg)} kg × ${f.top.reps}`] : null; }
    else if (r) { big = '+' + L.fmt(Math.round((r.to - r.from) * 100) / 100); unit = r.e.pair ? 'kg mehr je Seite' : 'kg mehr'; head = r.e.name; foot = [f.old || 'Seit dem Start', r]; }
    else { big = String(f.no); unit = plural(f.no, 'Training', 'Trainings'); head = DAY[f.day] + '-Tag'; foot = null; }
    x.fillStyle = RED; x.fillRect(0, 0, W, H); glow(x, 540, 1080, 900, 'rgba(255,150,120,.30)'); shade(x, 1300, H, [[0, 'rgba(70,0,0,0)'], [1, 'rgba(70,0,0,.55)']]);
    say(x, head, M - 4, 178, 118, { fill: '#0a0000', max: W - 2 * M }); say(x, unit, M, 258, 56, { fill: '#0a0000', weight: 700 }); say(x, f.short, W - M, 258, 56, { fill: '#0a0000', weight: 700, align: 'right' });
    const long = big.length; giant(x, big, long > 2 ? -34 : 40, 316, long > 2 ? W + 68 : W - 80, { tall: long > 4 ? 560 : 760 });
    const id = e ? e.motion : 'statue'; const m = (await C.motion(id)).cam, man = C.shot({ w: W, h: 1150, az: e ? m.az : SIDE[f.day], el: e ? m.el : 4, dist: (e ? m.dist : 4.05) * .96, at: m.at, pose: e ? 1 : 0, pulse: 1, heat: {} });
    x.drawImage(man, 0, 640); shade(x, 1560, H, [[0, 'rgba(10,0,0,0)'], [.45, 'rgba(10,0,0,.78)'], [1, 'rgba(10,0,0,.94)']]);
    if (foot) { if (typeof foot[1] === 'string') { const w = say(x, foot[1], W - M, 1830, 92, { align: 'right' }); say(x, foot[0], M, 1830, 62, { weight: 700, max: W - 2 * M - w - 40 }); } else { const w = steps(x, f, foot[1], W - M, 1830, 92, INK, INK); say(x, foot[0], M, 1830, 62, { weight: 700, max: W - 2 * M - w - 40 }); } }
    else say(x, f.long, M, 1830, 62, { weight: 700 });
    grain(x, .08); return c;
  }

  // ---------- 3: the data sheet, he is printed in dots on paper
  async function raster(f, C) {
    const PAPER = '#efece4', BLACK = '#0b0b0c', GREY = '#5c5953', c = paper(), x = c.getContext('2d'), top = 300, hh = 1010; x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
    await C.motion('statue'); const w0 = W / 2, h0 = hh / 2, view = { az: f.day === 'pull' ? 184 : 4, el: 1, dist: 2.96, at: [0, 1.155, 0], into: { canvas: paper(w0, h0), free: .01 }, shadow: false }, sx = 2, man = C.shot({ w: w0, h: h0, ...view, heat: f.heat, pulse: .55 }), d = man.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w0, h0).data;
    const count = {}; for (const e of f.list) lib(e)?.muscles.primary.forEach(k => count[k] = (count[k] || 0) + 1); const names = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 6);
    const dots = [[], []], G = 9.5; for (let j = 0, y = 0; y < hh; j++, y += G * .866) for (let q = j % 2 ? G / 2 : 0; q < W; q += G) { const o = ((Math.min(h0 - 1, y / sx | 0)) * w0 + (q / sx | 0)) * 4, a = d[o + 3] / 255; if (a < .5) continue; const R = d[o], g = d[o + 1], b = d[o + 2], hot = Math.max(0, R - (g + b) / 2) / 255, l = (hot > .13 ? (g + b) / 2 * 1.25 : R * .3 + g * .59 + b * .11) / 255; dots[hot > .13 && (l > .10 || hot > .22) ? 1 : 0].push(q, y + top, G * (.20 + .46 * Math.pow(1 - Math.min(1, l), 1.25))); }
    dots.forEach((l, k) => { x.fillStyle = k ? RED : BLACK; x.beginPath(); for (let i = 0; i < l.length; i += 3) { x.moveTo(l[i] + l[i + 2], l[i + 1]); x.arc(l[i], l[i + 1], l[i + 2], 0, 7); } x.fill(); });
    // head of the sheet
    giant(x, f.word, M - 2, 84, 470, { tall: 150, fill: BLACK }); say(x, 'Training Nr. ' + f.no, W - M, 122, 40, { fill: BLACK, align: 'right', wide: 'normal', weight: 600 }); say(x, f.short, W - M, 178, 40, { fill: BLACK, align: 'right', wide: 'normal', weight: 500 }); if (f.rank) say(x, 'Rang ' + f.rank, W - M, 234, 40, { fill: BLACK, align: 'right', wide: 'normal', weight: 500 }); line(x, M, 270, W - M, 270, BLACK, 6);
    // a hairline from each worked muscle to its name, left and right in turn
    const side = [[], []]; names.forEach((id, i) => { let k = i % 2; let p = C.find(id, k ? 1 : -1, w0, h0); if (p) side[k].push({ id, x: p[0] * sx, y: p[1] * sx + top }); });
    side.forEach((l, k) => { l.sort((a, b) => a.y - b.y); let y = 380; for (const m of l) { const t = NAMES[m.id] || m.id, words = t.length > 13 && t.includes(' ') ? [t.slice(0, t.indexOf(' ')), t.slice(t.indexOf(' ') + 1)] : [t], ty = Math.max(y, Math.min(1180, m.y - 70)); y = ty + 60 + words.length * 40; const ex = k ? W - M : M, tw = Math.max(...words.map((s, i) => say(x, s.charAt(0).toUpperCase() + s.slice(1), ex, ty + i * 40, 40, { weight: 700, fill: BLACK, align: k ? 'right' : 'left' }))), ly = ty + (words.length - 1) * 40 + 16; line(x, ex, ly, k ? ex - tw : ex + tw, ly, BLACK, 2.5); line(x, k ? ex - tw : ex + tw, ly, m.x, m.y, BLACK, 2.5); x.fillStyle = PAPER; x.strokeStyle = BLACK; x.lineWidth = 4; x.beginPath(); x.arc(m.x, m.y, 9, 0, 7); x.fill(); x.stroke(); } });
    // the table: today's sets, or the weights as they stand
    x.fillStyle = PAPER; x.fillRect(0, top + hh, W, H); line(x, M, top + hh, W - M, top + hh, BLACK, 6);
    const n = f.list.length, room = 1846 - (top + hh), foot = f.sets ? 92 : 0, more = n > 9 ? 9 : n, rh = Math.min(84, (room - foot) / Math.max(1, more)), fs = Math.min(46, rh * .62); let y = top + hh;
    f.list.slice(0, more).forEach(e => { const base = y + rh * .72, mine = f.w.sets.filter(s => s.ex === e.id), from = e.history?.[0]?.kg; let w = 0;
      if (mine.length) { const m = Math.max(...mine.map(s => s.kg)); w = say(x, `${f.kg(e, m)} kg`, W - M, base, fs, { align: 'right', fill: f.rows.some(r => f.isBest && r.e === e) ? '#d3190f' : BLACK }); say(x, `${mine.length} ${plural(mine.length, 'Satz', 'Sätze')}`, 700, base, fs, { weight: 700, fill: GREY }); w = W - M - 700; }
      else if (from > 0 && e.kg > from) w = steps(x, f, { e, from, to: e.kg }, W - M, base, fs, GREY, '#d3190f'); else w = e.kg != null ? say(x, `${f.kg(e, e.kg)} kg`, W - M, base, fs, { align: 'right', fill: BLACK }) : 0;
      say(x, e.name, M, base, fs, { weight: 700, fill: BLACK, max: W - 2 * M - w - 40 }); y += rh; line(x, M, y, W - M, y, 'rgba(11,11,12,.28)', 2); });
    if (f.sets) say(x, f.stats.map(s => s.join(' ')).join(', ') + '.', M, Math.min(1840, y + 66), 44, { fill: BLACK, max: W - 2 * M }); else if (f.old) say(x, f.old, M, 1892, 32, { wide: 'normal', weight: 500, fill: GREY });
    return c;
  }

  // ---------- 4: the contact sheet, one lift in four pictures
  async function film(f, C) {
    const c = paper(), x = c.getContext('2d'), e = f.strip, still = !e; x.fillStyle = '#0c0c0d'; x.fillRect(0, 0, W, H); glow(x, 540, 700, 1000, 'rgba(70,72,78,.45)');
    const m = (await C.motion(e ? e.motion : 'statue')).cam, l = e && lib(e), heat = {}; l?.muscles.secondary.forEach(k => heat[k] = .35); l?.muscles.primary.forEach(k => heat[k] = 1);
    const fw = 412, fh = 560, sw = 520, sh = 1290, pics = []; for (let i = 0; i < 4; i++) { pics.push(C.shot({ w: fw, h: fh, az: still ? [16, 106, 196, 286][i] : m.az, el: m.el, dist: m.dist * .95, at: m.at, pose: still ? 0 : i / 3, pulse: still ? .7 : .25 + i * .25, heat: still ? f.heat : heat })); await frame(); }
    const strip = (px, py, a, first) => { x.save(); x.translate(px, py); x.rotate(a); x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 50; x.fillStyle = '#1b1a1a'; x.fillRect(0, -80, sw, sh + 160); x.shadowBlur = 0;
      for (let y = -66; y < sh + 60; y += 45) for (const q of [13, sw - 13 - 26]) { x.fillStyle = '#d9d6cf'; x.beginPath(); x.roundRect(q, y, 26, 24, 6); x.fill(); }
      for (let i = 0; i < 2; i++) { const y = 34 + i * (fh + 76), n = first + i * 2; x.save(); x.beginPath(); x.rect(54, y, fw, fh); x.clip(); x.fillStyle = '#060607'; x.fillRect(54, y, fw, fh); const g = x.createRadialGradient(54 + fw / 2, y + fh * .45, 0, 54 + fw / 2, y + fh * .45, fh * .7); g.addColorStop(0, '#4a4d54'); g.addColorStop(1, '#0c0c0e'); x.fillStyle = g; x.fillRect(54, y, fw, fh); x.drawImage(pics[n], 54, y, fw, fh); x.restore(); say(x, String(n + 1), 58, y + fh + 50, 42, { fill: INK, weight: 700 }); x.fillStyle = INK; x.beginPath(); x.moveTo(90, y + fh + 24); x.lineTo(112, y + fh + 36); x.lineTo(90, y + fh + 48); x.fill(); }
      x.restore(); };
    strip(10, 6, -.012, 0); strip(552, -34, -.012, 1);
    // the chosen picture, marked with a grease pencil
    x.save(); x.translate(552 + 54 + fw / 2, 34 + fh + 76 + fh / 2 - 46); x.rotate(-.05); x.strokeStyle = RED; x.lineCap = 'round'; x.lineJoin = 'round'; for (const [k, lw, al] of [[1, 13, .92], [1.018, 6, .55]]) { x.globalAlpha = al; x.lineWidth = lw; x.beginPath(); for (let i = 0; i <= 74; i++) { const t = -2.2 + i / 74 * 6.75, r = 1 + .020 * Math.sin(t * 2.3) + i * .0004, p = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** .72 * 214 * r * k, q = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** .72 * 290 * r * k; i ? x.lineTo(p, q) : x.moveTo(p, q); } x.stroke(); } x.restore();
    shade(x, 1240, 1420, [[0, 'rgba(8,8,9,0)'], [1, 'rgba(8,8,9,1)']]); x.fillStyle = '#080809'; x.fillRect(0, 1420, W, H);
    const r = f.rows.find(q => q.e === e), mine = e ? f.w.sets.filter(s => s.ex === e.id) : [], title = e ? e.name : f.word; say(x, title, M - 4, 1560, 150, { max: W - 2 * M });
    if (r) steps0(x, f, r, M, 1672, 92); else if (mine.length) say(x, mine.slice(0, 5).map(s => `${L.fmt(s.kg)} × ${s.reps}`).join('   '), M, 1668, 76, { fill: RED, max: W - 2 * M }); else if (e?.kg != null) say(x, `${f.kg(e, e.kg)} kg`, M, 1672, 92, { fill: RED });
    line(x, M, 1728, W - M, 1728, 'rgba(246,244,239,.24)', 2); say(x, [...f.stats.map(s => s.join(' ')), f.old].filter(Boolean).join(', '), M, 1790, 42, { weight: 700, max: W - 2 * M }); say(x, `${DAY[f.day]}, ${f.long}`, M, 1846, 36, { wide: 'normal', weight: 500, fill: SOFT, max: W - 2 * M });
    grain(x, .09); return c;
  }
  const steps0 = (x, f, r, left, y, size) => { const probe = paper(4, 4).getContext('2d'), w = steps(probe, f, r, 0, 0, size); steps(x, f, r, left + w, y, size); };

  // ---------- the film: six seconds, once around
  const KIND = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const kind = () => { try { return HTMLCanvasElement.prototype.captureStream && window.MediaRecorder ? KIND.find(k => MediaRecorder.isTypeSupported(k)) || '' : ''; } catch { return ''; } };
  async function turn(f, C, out, dead, tell) {
    const vw = 720, vh = 1280, type = kind(), SEC = 6, k = vw / W, bg = paper(vw, vh), man = paper(vw, vh), x = out.getContext('2d'), b = bg.getContext('2d'); out.width = vw; out.height = vh; b.scale(k, k); coverBack(b, f); await C.motion('statue');
    const draw = t => { const p = Math.min(1, t / SEC), q = p * p * (3 - 2 * p), c = Math.min(1, t / 1.8); C.shot({ w: vw, h: vh, ...COVER, az: (SIDE[f.day] ?? 16) + q * 360, into: { canvas: man, free: .01 }, heat: f.heat, shadow: false, pulse: .62 + .38 * Math.sin(t * 3.2) }); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(bg, 0, 0); x.drawImage(man, 0, 0); x.setTransform(k, 0, 0, k, 0, 0); coverFront(x, f, 1 - (1 - c) ** 3); };
    draw(0); const stream = out.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 7e6 }), parts = []; rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    const end = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = e => no(e.error || new Error('recorder')); }); rec.start(500); const t0 = performance.now(); let n = 0;
    try { while (true) { await frame(); if (dead()) throw new Error('closed'); if (document.hidden) throw new Error('hidden'); const t = (performance.now() - t0) / 1000; draw(Math.min(t, SEC)); n++; tell(Math.min(1, t / SEC)); if (t > SEC + .25) break; } } finally { if (rec.state !== 'inactive') rec.stop(); }
    await end; stream.getTracks().forEach(t => t.stop()); if (!parts.length) throw new Error('empty'); const blob = new Blob(parts, { type: type.split(';')[0] }); blob.frames = n; return blob;
  }

  // ---------- the dialog
  const SHARE = '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M12 15V3.500M7.500 7.500L12 3l4.500 4.500M5 12v7.500h14V12"/></svg>';
  const DESIGN = [['cover', 'Cover', cover], ['zahl', 'Zahl', number], ['raster', 'Raster', raster], ['film', 'Film', film]];
  function save(it) { const a = h('a', { href: it.url, download: it.file.name, hidden: true }); document.body.append(a); a.click(); a.remove(); toast(it.file.type.startsWith('video') ? 'Video gespeichert.' : 'Bild gespeichert.'); }
  async function share(it) { try { if (navigator.canShare?.({ files: [it.file] })) { await navigator.share({ files: [it.file] }); return; } } catch (e) { if (e?.name === 'AbortError') return; console.warn('share', e); } save(it); }

  let busy = false;
  async function open(workout) {
    const w = workout && Array.isArray(workout.sets) ? workout : null; if (!w || busy || !UI.can) return; busy = true;
    let closed = false, at = 0, C = null, working = true; const dead = () => closed, f = facts(w), items = [], strip = h('div', { class: 'st-strip', tabindex: 0, 'aria-label': 'Entwürfe, zum Wischen' }), seg = h('div', { class: 'st-seg' });
    const go = h('button', { class: 'btn', disabled: true, onclick: () => items[at]?.file && share(items[at]) }, svg(SHARE), 'Teilen'), keep = h('button', { class: 'btn line', disabled: true, onclick: () => items[at]?.file && save(items[at]) }, 'Speichern'), movie = h('button', { class: 'link st-movie', disabled: true, hidden: !kind(), onclick: record }, 'Als Video, 6 Sekunden');
    const still = matchMedia('(prefers-reduced-motion: reduce)'); let pick = null, quiet = 0;
    const slide = (id, name) => { const box = h('figure', { class: 'st-slide', 'aria-label': name }, h('span', { class: 'st-wait' })), it = { id, name, box, file: null, url: '' }; items.push(it); strip.append(box); return it; };
    const paint = () => { const it = items[at]; go.disabled = keep.disabled = !it?.file || working === 'video'; items.forEach((q, i) => { q.box.classList.toggle('on', i === at); const v = q.box.querySelector('video'); if (v) i === at ? v.play().catch(() => {}) : v.pause(); }); };
    const bar = () => { pick = tabs(items.map(i => [i.id, i.name]), items[at].id, id => show(items.findIndex(i => i.id === id)), 'Entwurf'); seg.replaceChildren(pick.el); };
    function show(i, jump) { at = i; quiet = performance.now() + 600; const b = items[i].box; strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: jump || still.matches ? 'instant' : 'smooth' }); pick?.set(items[i].id); paint(); }
    strip.addEventListener('scroll', () => { if (performance.now() < quiet) return; const mid = strip.scrollLeft + strip.clientWidth / 2; let i = 0, d = 1e9; items.forEach((q, k) => { const e = Math.abs(q.box.offsetLeft + q.box.offsetWidth / 2 - mid); if (e < d) { d = e; i = k; } }); if (i !== at) { at = i; pick?.set(items[i].id); paint(); } }, { passive: true });
    strip.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d && items[at + d]) { e.preventDefault(); show(at + d); } });
    function put(it, blob, ext, el) { it.file = new File([blob], `${f.file}-${it.id}.${ext}`, { type: blob.type }); it.url = URL.createObjectURL(blob); el.src = it.url; it.box.replaceChildren(el); paint(); }
    const fail = it => it.box.replaceChildren(h('p', { class: 'soft' }, 'Dieses Bild hat nicht geklappt.'));
    async function record() {
      if (working) return; working = 'video'; movie.disabled = true; const c = paper(720, 1280); let it = items.find(i => i.id === 'video'); if (it) { URL.revokeObjectURL(it.url); it.file = null; } else { it = slide('video', 'Video'); bar(); } it.box.replaceChildren(c); show(items.indexOf(it)); movie.textContent = 'Video entsteht';
      try { C = await borrow(dead); const blob = await turn(f, C, c, dead, p => { movie.textContent = `Video entsteht, ${Math.round(p * 100)} %`; }); if (!closed) put(it, blob, blob.type.includes('mp4') ? 'mp4' : 'webm', h('video', { muted: true, loop: true, autoplay: true, playsinline: true, 'aria-label': 'Video vom Training' })); }
      catch (e) { if (!closed) { console.warn('story video', e); it.box.replaceChildren(h('p', { class: 'soft' }, e?.message === 'hidden' ? 'Bleib in der App, bis das Video fertig ist.' : 'Das Video hat nicht geklappt.')); } }
      finally { await C?.back(); C = null; working = false; movie.disabled = false; movie.textContent = 'Video neu aufnehmen'; paint(); }
    }
    DESIGN.forEach(([id, name]) => slide(id, name)); bar();
    const over = sheet('Teilen', (close, d) => { d.classList.add('st'); return [strip, seg, h('div', { class: 'row st-go' }, keep, go), movie]; }).then(() => { closed = true; items.forEach(i => { i.box.querySelector('video')?.pause(); if (i.url) setTimeout(() => URL.revokeObjectURL(i.url), 20000); }); });
    paint(); await frame(); show(0, true);
    try {
      await Promise.race([fonts(), sleep(4000)]); C = await borrow(dead);
      for (const [i, [, , make]] of DESIGN.entries()) { if (closed) break; try { const c = await make(f, C), blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .93)); c.width = 0; if (closed) break; if (!blob) throw new Error('no picture'); put(items[i], blob, 'jpg', h('img', { alt: `${items[i].name}: ${DAY[f.day]}, ${f.long}`, draggable: 'false' })); } catch (e) { if (closed || e?.message === 'closed') break; console.warn('story', e); fail(items[i]); } await frame(); }
    } catch (e) { if (!closed) { console.warn('story', e); items.filter(i => !i.file).forEach(fail); } }
    finally { await C?.back(); if (kind() && !closed && !(C?.level >= 3)) movie.disabled = false; else movie.hidden = true; C = null; working = false; paint(); }
    await over; for (let i = 0; i < 100 && working; i++) await sleep(50); busy = false;
  }
  const button = workout => h('button', { class: 'btn line st-btn', type: 'button', hidden: !UI.can, onclick: () => open(workout) }, svg(SHARE), 'Als Bild teilen');
  return { open, button };
})();
