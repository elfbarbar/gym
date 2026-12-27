/* GymParty: the big moments, drawn like plates of an old star atlas.
   record(o) · finish(o) · rank(o) · badge(o) · intro(el)   Each returns a Promise that resolves when it is over.
   Every picture is a pure function of its time, so GymParty.freeze = 1.2 holds it at 1.2 s (for tests). */
(function () {
  'use strict';

  const INK = '#f6f4ef', SOFT = '#aaa7a0', RED = '#ff3b30', BLACK = '#000', TAU = Math.PI * 2;
  const SERIF = 'Archivo, "Arial Black", sans-serif';

  // ---------- small tools ----------
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (t, a, d) => clamp((t - a) / d);
  const mix = (a, b, k) => a + (b - a) * k;
  const out3 = k => 1 - Math.pow(1 - k, 3);
  const out5 = k => 1 - Math.pow(1 - k, 5);
  const in3 = k => k * k * k;
  const both = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const over = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
  const num = v => (v === null || v === undefined || v === '' || typeof v === 'boolean' || !Number.isFinite(+v)) ? null : +v;
  const de = (n, d = 2) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: d });
  const weight = (kg, pair) => (pair ? '2 × ' : '') + de(kg) + ' kg';
  function chance(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const frozen = () => typeof api.freeze === 'number' && api.freeze >= 0;
  const sound = name => { try { const s = window.GymSound; if (s && typeof s[name] === 'function') s[name](); } catch (e) { /* silent phone */ } };
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = String(text); return n; }
  // Archivo must be there before a numeral is cut into a sprite, but nobody waits long for it
  function fontReady() {
    try {
      if (!document.fonts || document.fonts.check('700 40px Archivo')) return Promise.resolve();
      return Promise.race([document.fonts.load('700 40px Archivo', '0123456789,GYM'), new Promise(r => setTimeout(r, 350))]).catch(() => {});
    } catch (e) { return Promise.resolve(); }
  }

  // ---------- canvas ----------
  function surface(canvas, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3.4e6 / Math.max(1, w * h)));
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
    const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c, dpr, w, h };
  }
  function sprite(w, h, dpr, draw) {
    const img = document.createElement('canvas'); img.width = Math.max(1, Math.ceil(w * dpr)); img.height = Math.max(1, Math.ceil(h * dpr));
    const c = img.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); if (draw) draw(c); return { img, c, w: img.width / dpr, h: img.height / dpr };
  }
  const put = (c, s, x, y) => c.drawImage(s.img, x, y, s.w, s.h);

  // A line whose width changes on its way, the mark of the burin: points [x, y, half width]
  function ribbon(c, pts) {
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const back = [];
        for (let i = 0; i < run.length; i++) {
          const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / l * run[i][2], ny = (b[0] - a[0]) / l * run[i][2];
          c[i ? 'lineTo' : 'moveTo'](run[i][0] + nx, run[i][1] + ny); back.push(run[i][0] - nx, run[i][1] - ny);
        }
        for (let i = back.length - 2; i >= 0; i -= 2) c.lineTo(back[i], back[i + 1]);
        c.closePath();
      }
      run = [];
    };
    for (const p of pts) p[2] > 0.06 ? run.push(p) : flush();
    flush();
  }
  function engrave(c, lines, alpha = 1, color = INK) { c.save(); c.globalAlpha *= alpha; c.fillStyle = color; c.beginPath(); for (const l of lines) ribbon(c, l); c.fill(); c.restore(); }

  // The four-pointed star of the atlas
  function starPath(c, x, y, r, waist = 0.11) {
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + r * waist, y - r * waist, x + r, y); c.quadraticCurveTo(x + r * waist, y + r * waist, x, y + r);
    c.quadraticCurveTo(x - r * waist, y + r * waist, x - r, y); c.quadraticCurveTo(x - r * waist, y - r * waist, x, y - r);
  }
  function star(c, x, y, r, color = INK, waist) { if (r <= 0.05) return; c.fillStyle = color; c.beginPath(); starPath(c, x, y, r, waist); c.fill(); }
  // A star with eight arms, half of them short
  function bigStar(c, x, y, r, color, turn = 0) {
    if (r <= 0.1) return;
    c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = color; c.beginPath(); starPath(c, 0, 0, r, 0.13); c.fill();
    c.rotate(Math.PI / 4); c.beginPath(); starPath(c, 0, 0, r * 0.46, 0.2); c.fill(); c.restore();
  }

  // The circles of the celestial map and its small stars. open 0..1 draws the circles, turn rotates the sky
  function makeHeavens(w, h, cx, cy, R, seed, density = 1) {
    const rnd = chance(seed), far = Math.hypot(w, h), dots = [[], [], []], glints = [];
    const n = Math.min(420, Math.round(w * h / 1300 * density));
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * far * 0.62, s = 0.45 + Math.pow(rnd(), 4) * 1.15;
      dots[i % 3].push([Math.cos(a) * r, Math.sin(a) * r, s]);
      if (glints.length < 9 && s > 0.75) glints.push([Math.cos(a) * r, Math.sin(a) * r, 3 + rnd() * 3]);
    }
    const free = R * 1.12;
    return (c, open, turn, strength = 1, floor = 0) => {
      if (open <= 0) return;
      c.save(); c.translate(cx, cy); c.rotate(turn); c.strokeStyle = INK; c.lineWidth = 0.6;
      for (let i = 0; i < 8; i++) {
        const k = out3(clamp(open * 1.7 - i * 0.1)); if (k <= 0) continue;
        c.globalAlpha = Math.max(0.05, 0.22 - i * 0.022) * strength; c.beginPath(); c.arc(0, 0, R * (1.62 + i * 0.5), i * 0.9, i * 0.9 + TAU * k * (i % 2 ? -1 : 1), i % 2 === 1); c.stroke();
      }
      c.globalAlpha = 0.12 * strength * open; c.beginPath();
      for (let i = 0; i < 24; i++) { const a = i * TAU / 24 + 0.06, x = Math.cos(a), y = Math.sin(a), l = mix(R * 1.62, far * 0.62, out3(open)); c.moveTo(x * R * 1.62, y * R * 1.62); c.lineTo(x * l, y * l); }
      c.stroke(); c.restore(); c.save(); if (floor) { c.beginPath(); c.rect(0, 0, w, floor); c.clip(); } c.translate(cx, cy); c.rotate(turn); c.fillStyle = INK;
      dots.forEach((set, i) => {
        c.globalAlpha = [0.75, 0.5, 0.32][i] * strength * open; c.beginPath();
        for (const [x, y, s] of set) if (x * x + y * y > free * free) { c.moveTo(x + s, y); c.arc(x, y, s, 0, TAU); }
        c.fill();
      });
      c.globalAlpha = 0.8 * strength * open; c.beginPath();
      for (const [x, y, s] of glints) if (x * x + y * y > R * R * 2.6) starPath(c, x, y, s * out3(open), 0.12);
      c.fill(); c.restore();
    };
  }

  // The graduated ring of an instrument. from..: angle where the burin starts, k 0..1: how far it came
  function graduated(c, x, y, r1, r2, k, { from = -Math.PI / 2, n = 120, alpha = 0.75, big = 10, back = false } = {}) {
    if (k <= 0) return;
    const dir = back ? -1 : 1;
    c.save(); c.translate(x, y); c.strokeStyle = INK; c.globalAlpha *= alpha;
    c.lineWidth = 0.9; c.beginPath(); c.arc(0, 0, r2, from, from + dir * TAU * k, back); c.stroke();
    c.lineWidth = 0.6; c.beginPath(); c.arc(0, 0, r1, from, from + dir * TAU * k, back); c.stroke();
    for (const heavy of [false, true]) {
      c.lineWidth = heavy ? 1.3 : 0.7; c.beginPath();
      for (let i = 0; i < n; i++) {
        const isBig = i % big === 0; if (isBig !== heavy) continue;
        const grow = k >= 1 ? 1 : out3(clamp((k - i / n) * 9)); if (grow <= 0) continue;
        const a = from + dir * i * TAU / n, len = (r2 - r1) * (isBig ? 1 : i % (big / 2) === 0 ? 0.72 : 0.42) * grow;
        c.moveTo(Math.cos(a) * r2, Math.sin(a) * r2); c.lineTo(Math.cos(a) * (r2 - len), Math.sin(a) * (r2 - len));
      }
      c.stroke();
    }
    c.restore();
  }

  // ---------- numerals ----------
  // "2 × 37,5 kg": the figure as large as the room allows, the words around it small, all on one line
  function fitNumeral(text, pair, room, most) {
    const m = document.createElement('canvas').getContext('2d');
    const width = (s, size) => { m.font = `700 ${size}px ${SERIF}`; return m.measureText(s).width; };
    const small = 27, main = width(text, 100), unit = width('kg', small), pre = pair ? width('2 ×', small + 5) : 0, gap = 9;
    const total = main + gap + unit + (pair ? pre + gap : 0), s = Math.min(most, room / total * 100), k = s / 100;
    const parts = []; let x = 0;
    if (pair) { parts.push({ text: '2 ×', size: (small + 5) * k, x }); x += (pre + gap) * k; }
    parts.push({ text, size: s, x, main: true }); x += (main + gap) * k;
    parts.push({ text: 'kg', size: small * k, x }); x += unit * k;
    return { s, w: x, up: s * 0.76, down: s * 0.24, parts };
  }
  function cut(c, L, x, y, how, mainOnly) { c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; for (const p of L.parts) { if (mainOnly && !p.main) continue; c.font = `700 ${p.size}px ${SERIF}`; c[how + 'Text'](p.text, x + p.x, y); } }
  const PAD = 26;
  const sheet = (L, dpr, draw) => { const s = sprite(L.w + 2 * PAD, L.up + L.down + 2 * PAD, dpr); if (draw) draw(s.c, PAD, PAD + L.up, s); return s; };

  // Lines inside the figure, their swelling makes the tone: light falls from the upper left
  function hatched(L, dpr) {
    const pitch = clamp(L.s / 42, 2.6, 4);
    return sheet(L, dpr, (c, x, y, s) => {
      const lines = [];
      for (let v = PAD * 0.5; v < s.h; v += pitch) {
        const l = [], n = Math.ceil(s.w / 7);
        for (let i = 0; i <= n; i++) { const u = s.w * i / n, tone = 0.62 - 0.3 * (u / s.w) - 0.34 * ((v - PAD) / (s.h - 2 * PAD)) + 0.16 * Math.sin(u * 0.09 + v * 0.045); l.push([u, v, pitch * 0.5 * clamp(tone + 0.18, 0.2, 0.86)]); }
        lines.push(l);
      }
      engrave(c, lines); c.globalCompositeOperation = 'destination-in'; put(c, solid(L, dpr), 0, 0);
      c.globalCompositeOperation = 'source-over'; c.strokeStyle = INK; c.lineWidth = 1.3; cut(c, L, x, y, 'stroke');
    });
  }
  const solid = (L, dpr) => sheet(L, dpr, (c, x, y) => { c.fillStyle = INK; cut(c, L, x, y, 'fill'); });
  const halo = (L, dpr) => sheet(L, dpr, (c, x, y) => { c.strokeStyle = BLACK; c.fillStyle = BLACK; const o = L.s * 0.05; c.lineWidth = 15; cut(c, L, x, y, 'stroke'); cut(c, L, x + o, y + o, 'stroke', true); cut(c, L, x + o, y + o, 'fill', true); });
  // The hatched shade at the lower right of the figure
  const shade = (L, dpr) => sheet(L, dpr, (c, x, y, s) => {
    const off = L.s * 0.078, pitch = clamp(L.s / 48, 2, 3.2); c.fillStyle = INK;
    for (let k = 1; k <= 5; k++) cut(c, L, x + off * k / 5, y + off * k / 5, 'fill', true);
    c.globalCompositeOperation = 'destination-in'; c.beginPath(); for (let v = 0; v < s.h; v += pitch) c.rect(0, v, s.w, pitch * 0.42); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.lineWidth = clamp(L.s * 0.026, 2, 4.4); cut(c, L, x, y, 'stroke'); cut(c, L, x, y, 'fill');
  });

  // The short lines a figure is made of, as pieces that can fly: relative to the start of its baseline
  function piecesOf(L, rnd, most) {
    const s = sprite(L.w + 4, L.up + L.down, 1), list = []; s.c.fillStyle = '#fff'; cut(s.c, L, 2, L.up, 'fill');
    let px; const W = s.img.width, H = s.img.height; try { px = s.c.getImageData(0, 0, W, H).data; } catch (e) { return list; }
    for (let v = 2; v < H; v += 3) for (let u = 0; u < W;) {
      if (px[(v * W + u) * 4 + 3] < 128) { u++; continue; }
      const want = 5 + rnd() * 11; let e = u; while (e < W && e - u < want && px[(v * W + e) * 4 + 3] >= 128) e++;
      if (e - u > 2) list.push({ x: (u + e) / 2 - 2, y: v - L.up, l: e - u }); u = e + 1;
    }
    while (list.length > most) list.splice(Math.floor(rnd() * list.length), 1);
    return list;
  }
  // Shards: the cells around scattered points, each with its piece of the figure
  function shardsOf(L, src, dpr, rnd, count) {
    const pts = [], box = [[0, -L.up], [L.w, -L.up], [L.w, L.down], [0, L.down]], cells = [];
    for (let i = 0; i < count; i++) { const u = (i + 0.5) / count; pts.push([L.w * clamp(u + (rnd() - 0.5) * 0.16), mix(-L.up, L.down * 0.4, clamp(0.5 + (rnd() - 0.5) * 1.15))]); }
    for (const p of pts) {
      let poly = box;
      for (const q of pts) {
        if (q === p || !poly.length) continue;
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = q[0] - p[0], dy = q[1] - p[1], side = v => (v[0] - mx) * dx + (v[1] - my) * dy, next = [];
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b); if (sa <= 0) next.push(a); if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) { const k = sa / (sa - sb); next.push([mix(a[0], b[0], k), mix(a[1], b[1], k)]); } }
        poly = next;
      }
      if (poly.length < 3) continue;
      const xs = poly.map(v => v[0]), ys = poly.map(v => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      if (x1 - x0 < 2 || y1 - y0 < 2) continue;
      cells.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, pic: sprite(x1 - x0, y1 - y0, dpr, c => {
        c.translate(-x0, -y0); c.beginPath(); poly.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](v[0], v[1])); c.closePath(); c.clip(); put(c, src, -PAD, -PAD - L.up);
      }) });
    }
    return cells;
  }

  // ---------- the stage: a full-screen plate ----------
  const CSS = `
.gp,.gp-badge{--gp-ink:${INK};--gp-soft:${SOFT};--gp-red:${RED};box-sizing:border-box;color:var(--gp-ink);font:400 16px/1.4 "Instrument Sans",system-ui,sans-serif;font-variant-numeric:lining-nums tabular-nums;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;text-align:left;letter-spacing:normal}
.gp *,.gp-badge *{box-sizing:border-box}
.gp{position:fixed;inset:0;z-index:2147483000;background:#000;overflow:hidden;outline:none;cursor:pointer;touch-action:none;color-scheme:dark}
.gp canvas,.gp-badge canvas{display:block}
.gp-sky{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
.gp h2,.gp p,.gp ul,.gp dl,.gp dd,.gp dt{margin:0;padding:0;font-weight:inherit}
.gp-in{animation:gp-in .2s linear both}.gp-out{opacity:0;transition:opacity .18s linear}
@keyframes gp-in{from{opacity:0}}
.gp-hide{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.gp-head,.gp-delta,.gp-below{position:absolute;left:16px;right:16px;text-align:center}
.gp-head{display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
.gp-head,.gp-below,.gp .gp-delta,.gp .gp-title{-webkit-text-stroke:7px #000;paint-order:stroke fill;stroke-linejoin:round}
.gp-kind{color:var(--gp-soft);font-size:16px;font-weight:500}
.gp .gp-name{font:700 28px/1.16 ${SERIF};max-width:20em;text-wrap:balance;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;padding-bottom:.08em}
.gp .gp-delta{font:700 30px/1.1 ${SERIF};color:var(--gp-red);text-shadow:0 0 5px #000,0 0 5px #000,0 0 9px #000}
.gp-below{color:var(--gp-soft);font-size:16px}
.gp-foot{position:absolute;left:0;right:0;bottom:0;padding:14px 16px calc(20px + env(safe-area-inset-bottom,0px));display:flex;justify-content:center}
.gp-go{appearance:none;width:100%;max-width:448px;min-height:56px;border-radius:16px;border:1.5px solid #6d6b66;background:#000;color:var(--gp-ink);font:600 18px/1 "Instrument Sans",system-ui,sans-serif;cursor:pointer;transition:background-color .3s,color .3s,border-color .3s;touch-action:manipulation}
.gp-rest .gp-go{background:var(--gp-ink);border-color:var(--gp-ink);color:#000}
.gp-go:active{transform:scale(.985)}
.gp-go:focus-visible{outline:2px solid var(--gp-ink);outline-offset:3px}
.gp-roll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:none}
.gp-roll::-webkit-scrollbar{display:none}
.gp-finish .gp-foot{background:#000}
.gp-body{position:relative;max-width:480px;margin:0 auto;padding:0 16px calc(104px + env(safe-area-inset-bottom,0px))}
.gp .gp-title{font:700 32px/1.12 ${SERIF};text-shadow:0 0 4px #000,0 0 4px #000,0 0 8px #000}
.gp-figs{display:flex;gap:12px;margin-top:14px!important}
.gp-figs>div{flex:1 1 0;min-width:0;display:flex;flex-direction:column-reverse}
.gp-figs>div:nth-child(2){flex-grow:1.25}
.gp .gp-figs dd{font:700 42px/1.05 ${SERIF};white-space:nowrap}
.gp .gp-figs dd small{font-size:20px;margin-left:4px}
.gp-figs dt{color:var(--gp-soft);font-size:15px}
.gp-top{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:4px 12px}
.gp-like{margin-top:16px;display:flex;align-items:center;gap:14px}
.gp-like canvas{flex:none}
.gp .gp-like p{font-size:17px;font-weight:600;line-height:1.25;min-width:0;text-wrap:balance}
.gp .gp-like p span{display:block;color:var(--gp-soft);font-size:14px;font-weight:400;margin-top:1px}
.gp ul{list-style:none;margin-top:14px}
.gp li:first-child{border-top:1px solid #2c2c30}
.gp li{display:flex;align-items:center;gap:10px;min-height:46px;padding:8px 0;border-bottom:1px solid #2c2c30}
.gp li svg{flex:none}
.gp li b{flex:1;min-width:0;font-weight:600;font-size:17px;line-height:1.25;overflow-wrap:anywhere}
.gp li span{flex:none;text-align:right;font:700 18px/1.2 ${SERIF}}
.gp li i{display:block;font:400 14px/1.2 "Instrument Sans",system-ui,sans-serif;color:var(--gp-soft)}
.gp .gp-best{margin-top:10px;font-size:16px}
.gp-week{color:var(--gp-soft);font-size:14px;line-height:1.3;text-align:right}
.gp-week>div{display:flex;gap:2px;justify-content:flex-end}
.gp-week svg{display:block;overflow:visible}
.gp .gp-rank{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;font:700 38px/1.1 ${SERIF};text-wrap:balance}
.gp .gp-break{overflow-wrap:anywhere;hyphens:auto}
.gp-badge{position:fixed;z-index:2147483001;left:16px;right:16px;top:calc(12px + env(safe-area-inset-top,0px));max-width:448px;margin:0 auto;min-height:76px;padding:10px 16px 10px 12px;display:flex;align-items:center;gap:12px;width:auto;background:#0d0d0f;border:1px solid #6d6b66;border-radius:18px;outline:1px solid #2c2c30;outline-offset:-5px;cursor:pointer;transform:translateY(-130%);opacity:0;transition:transform .5s cubic-bezier(.2,.9,.25,1),opacity .2s linear;touch-action:manipulation}
.gp-badge.gp-on{transform:none;opacity:1}
.gp-badge canvas{width:56px;height:56px;flex:none}
.gp-badge b{display:block;font:700 18px/1.2 ${SERIF};overflow-wrap:anywhere}
.gp-badge span{display:block;color:var(--gp-soft);font-size:14px;line-height:1.3;margin-top:2px;overflow-wrap:anywhere}
@media (max-width:389px){.gp .gp-title{font-size:27px}.gp-week svg{width:20px;height:20px}}
@media (prefers-reduced-motion:reduce){.gp-in{animation:none}.gp-out,.gp-badge,.gp-go{transition:none}}
`;
  function styles() { if (!document.getElementById('gp-css')) { const s = document.createElement('style'); s.id = 'gp-css'; s.textContent = CSS; document.head.appendChild(s); } }

  let chain = Promise.resolve(), openPlates = 0; const waiting = [];
  const whenFree = f => openPlates ? waiting.push(f) : f();

  /* A plate. build(root, w, h) returns { draw(t), end, cues:[{t, fn}] } and is called again when the window changes.
     tap: 'close' closes at any time; 'finish' first runs to the final picture, the next tap closes. */
  function plate({ kind, label, button, tap = 'close', setup, build }) {
    openPlates++;
    const p = chain.then(fontReady).then(() => new Promise(done => {
      styles();
      const before = document.activeElement, root = el('div', 'gp gp-' + kind), go = el('button', 'gp-go', button), foot = el('div', 'gp-foot');
      root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', label); root.tabIndex = -1;
      go.type = 'button'; foot.append(go);
      if (!reduced() && !frozen()) root.classList.add('gp-in');
      let raf = 0, t = 0, last = 0, scene = null, over = false, rested = false, cue = 0; const born = performance.now();
      const close = () => {
        if (over) return; over = true; cancelAnimationFrame(raf); removeEventListener('resize', resize); document.removeEventListener('keydown', key, true);
        root.classList.remove('gp-in'); root.classList.add('gp-out');
        setTimeout(() => {
          root.remove(); openPlates--;
          try { if (before && before !== document.body && document.contains(before)) before.focus({ preventScroll: true }); } catch (e) { /* gone */ }
          done(); setTimeout(() => { while (!openPlates && waiting.length) waiting.shift()(); }, 60);
        }, reduced() ? 0 : 190);
      };
      const cues = upTo => { while (scene && scene.cues && cue < scene.cues.length && scene.cues[cue].t <= upTo) scene.cues[cue++].fn(); };
      const rest = () => { rested = true; root.classList.add('gp-rest'); };
      const paint = at => { try { scene.draw(at); return true; } catch (e) { console.error('GymParty', e); rest(); return false; } };
      const make = () => { try { scene = build(root, root.clientWidth || innerWidth, root.clientHeight || innerHeight); return true; } catch (e) { console.error('GymParty', e); rest(); return false; } };
      const settle = () => { cancelAnimationFrame(raf); t = scene.end; if (paint(t)) rest(); };
      const frame = now => {
        if (over) return; t += last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
        if (t >= scene.end) { cues(t); settle(); return; }
        cues(t); if (paint(t)) raf = requestAnimationFrame(frame);
      };
      const key = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
        else if (e.key === 'Tab') { e.preventDefault(); go.focus(); }
      };
      let sized = 0; const resize = () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => { if (!over && make()) paint(frozen() ? api.freeze : t); }); };
      root.addEventListener('click', e => {
        if (go.contains(e.target)) { close(); return; }
        if (performance.now() - born < 350) return; // the tail of the tap that opened it
        if (tap === 'finish' && !rested && scene) settle(); else close();
      });
      if (setup) setup(root); root.append(foot); document.body.appendChild(root); go.focus({ preventScroll: true });
      document.addEventListener('keydown', key, true); addEventListener('resize', resize);
      if (!make()) return;
      if (frozen()) { if (paint(api.freeze) && api.freeze >= scene.end) rest(); }
      else if (reduced()) { cues(Infinity); settle(); }
      else raf = requestAnimationFrame(frame);
    }));
    chain = p.catch(() => {}); return p;
  }
  // A word that comes in at a time
  function show(node, k, dy = 10) { if (!node) return; const o = k >= 1 ? '' : k.toFixed(3); if (node.style.opacity !== o || o === '0.000') { node.style.opacity = o; node.style.transform = k >= 1 ? '' : `translateY(${((1 - k) * dy).toFixed(2)}px)`; } }

  // ---------- record ----------
  function record(o) {
    o = o || {}; const to = num(o.to), from = num(o.from), pair = !!o.pair, name = o.name ? String(o.name) : 'Gewicht';
    if (to === null) return Promise.resolve();
    const mood = from === null ? 'first' : to > from ? 'up' : 'calm';
    const kind = mood === 'up' ? 'Neues Gewicht' : mood === 'first' ? 'Erstes Gewicht' : 'Neu eingestellt';
    const plus = mood === 'up' ? (pair ? 'je ' : '') + '+' + de(to - from) + ' kg' : '';
    const was = from !== null && from !== to ? 'vorher ' + weight(from, pair) : '';
    let head, delta, below;
    return plate({
      kind: 'record', button: 'Weiter', label: `${kind}: ${name}, ${weight(to, pair)}${plus ? ', ' + plus : ''}${was ? ', ' + was : ''}`,
      setup(root) {
        root.append(el('canvas', 'gp-sky')); root.firstChild.setAttribute('aria-hidden', 'true');
        head = el('div', 'gp-head'); head.append(el('p', 'gp-kind', kind), el('h2', 'gp-name', name)); delta = el('p', 'gp-delta', plus); below = el('p', 'gp-below', was);
        root.append(head, el('p', 'gp-hide', weight(to, pair)), delta, below);
      },
      build(root, w, h) {
        const sv = surface(root.querySelector('canvas'), w, h);
        const s = mood === 'calm' ? calmScene(sv, from, to, pair) : recordScene(sv, from, to, pair);
        head.style.top = '0'; head.style.height = Math.round(s.top) + 'px'; delta.style.top = Math.round(s.delta) + 'px'; below.style.top = Math.round(s.below) + 'px';
        return { end: s.end, cues: mood === 'calm' ? [] : [{ t: s.ignite - 0.19, fn: () => sound('record') }], draw(t) { s.draw(t); show(head, out3(seg(t, 0.05, 0.4))); show(delta, out3(seg(t, s.words, 0.35)), 16); show(below, out3(seg(t, s.words + 0.15, 0.35))); } };
      },
    });
  }
  function frameOf(w, h) {
    const R = Math.min(w * 0.375, (h - 250) * 0.27, 210), cy = clamp(h * 0.445, R * 1.36 + 112, h - R * 1.36 - 118);
    return { cx: w / 2, cy, R, top: cy - R * 1.36 - 12, below: cy + R * 1.36 + 10 };
  }
  // Baseline of the figure and the place of the step under it
  function lineOf(s, broken, cy, R, step) { const gap = s * (broken ? 0.21 : 0.1) + 12, low = s * 0.31 + gap + 31 - R * 0.9; return { y: cy + s * 0.31 - (step ? clamp(low, 0, s * 0.09) : 0), gap }; }

  function recordScene({ c, dpr, w, h }, from, to, pair) {
    const { cx, cy, R, top, below } = frameOf(w, h), rnd = chance(Math.round(to * 40) + 7), first = from === null;
    const room = Math.min(w - 30, 600), most = R * 1.22;
    // When what happens. Without a former weight the dust comes straight out of the sky
    const T = first ? { gather: 0.45, ignite: 1.2 } : { stroke: 0.5, crack: 0.76, burst: 1.06, gather: 1.52, ignite: 2.14 };
    T.num = T.ignite + 0.06; T.shade = T.ignite + 0.58; T.rise = T.ignite + 0.14; T.words = T.ignite + 0.85; const end = T.ignite + 1.5;
    const sky = makeHeavens(w, h, cx, cy, R, 11);

    const N = fitNumeral(de(to), pair, room, most), nx = cx - N.w / 2, { y: ny, gap } = lineOf(N.s, to % 1 !== 0, cy, R, !first), reach = Math.hypot(N.w / 2, N.s * 0.5) + 6;
    const face = solid(N, dpr), dark = halo(N, dpr), shadow = shade(N, dpr), lay = sheet(N, dpr);
    let O, ox, oy, old, shards = [], bits = [], shavings = [];
    if (!first) {
      O = fitNumeral(de(from), pair, room, most); ox = cx - O.w / 2; oy = cy + O.s * 0.31; old = hatched(O, dpr);
      shards = shardsOf(O, old, dpr, rnd, 44).map(s => {
        const x = ox + s.x, y = oy + s.y, dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1, v = 160 + rnd() * 330;
        return { ...s, x, y, d, ux: dx / d, uy: dy / d, vx: dx / d * v + (rnd() - 0.5) * 170, vy: dy / d * v * 1.15 + (rnd() - 0.62) * 210, spin: (rnd() - 0.5) * 7, tip: 2 + rnd() * 7, z: 0.8 + rnd() * 1.1 };
      });
      bits = piecesOf(O, rnd, 820).map(b => {
        const x = ox + b.x, y = oy + b.y, dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx) + (rnd() - 0.5) * 1.5, v = 130 + Math.pow(rnd(), 1.7) * 900;
        return { x, y, l: b.l, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: T.burst + rnd() * 0.06, g: T.gather + rnd() * 0.24, sw: 2.1 + rnd() * 1.7, w: Math.floor(rnd() * 3) };
      });
      for (let i = 0; i < 26; i++) shavings.push({ k: rnd(), a: -0.9 - rnd() * 1.9, v: 50 + rnd() * 120, l: 4 + rnd() * 7, c: (rnd() - 0.5) * 9 });
    } else for (let i = 0; i < 620; i++) {
      const a = rnd() * TAU, r = R * 0.5 + Math.sqrt(rnd()) * Math.hypot(w, h) * 0.55;
      bits.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, l: 1.2 + rnd() * 1.4, vx: 0, vy: 0, t0: 0, g: T.gather + rnd() * 0.22, sw: 1.7 + rnd() * 1.5, w: Math.floor(rnd() * 3), sky: true });
    }
    // The rays of glory outside the ring
    const glory = []; for (let i = 0; i < 180; i++) { const m = i % 15 === 0 ? 1 : i % 5 === 0 ? 0.74 : i % 5 === 2 || i % 5 === 3 ? 0.5 : 0.32; glory.push([i * TAU / 180 - Math.PI / 2, m * (0.86 + rnd() * 0.14), 0.75 + m * 0.75]); }
    // The burin's way: from the lower left to the upper right, a little bowed
    const sx = Math.min(w * 0.46, (O ? O.w : 0) / 2 + 16), sy = (O ? O.s : 0) * 0.27, way = k => [cx - sx + 2 * sx * k, cy + sy - 2 * sy * k + Math.sin(k * Math.PI) * 9];

    const where = [0, 0];
    function at(p, t) {
      const a = Math.max(0, t - p.t0), f = p.sky ? 0 : (1 - Math.exp(-3.4 * a)) / 3.4; let x = p.x + p.vx * f, y = p.y + p.vy * f + (p.sky ? 0 : 26 * a * a);
      const e = seg(t, p.g, T.ignite - p.g + 0.02);
      if (e > 0) { const q = Math.pow(e, 2.3), dx = x - cx, dy = y - cy, r = p.sw * q, co = Math.cos(r), si = Math.sin(r), s = 1 - q; x = cx + (dx * co - dy * si) * s; y = cy + (dx * si + dy * co) * s; }
      where[0] = x; where[1] = y;
    }

    function draw(t) {
      c.globalAlpha = 1; c.fillStyle = BLACK; c.fillRect(0, 0, w, h);
      const pull = first ? both(seg(t, T.gather, 0.9)) : both(seg(t, T.gather, 0.85)), lit = t - T.ignite;
      // a short jolt when it breaks and when it ignites
      const jolt = (first ? 0 : seg(t, T.burst, 0.001) * Math.exp(-(t - (T.burst || 0)) * 11) * 5) + (lit > 0 ? Math.exp(-lit * 10) * 4 : 0);
      c.save(); if (jolt > 0.05) c.translate(Math.sin(t * 95) * jolt, Math.cos(t * 81) * jolt * 0.7);
      sky(c, out3(seg(t, 0, first ? 0.5 : 0.9)), -0.16 + pull * 0.3 + out5(seg(t, T.ignite, 1.3)) * 0.1, first ? 1 - 0.4 * seg(t, T.gather, 0.3) + 0.4 * seg(t, T.ignite, 0.4) : 1);

      if (!first && t < T.burst + 0.06) {
        // the former weight, engraved, struck through
        const inn = out3(seg(t, 0, 0.4)), crack = seg(t, T.crack, T.burst - T.crack);
        if (crack <= 0) { c.save(); c.globalAlpha = inn; put(c, old, ox - PAD, oy - O.up - PAD); c.restore(); }
      }
      if (!first && t > T.crack) {
        const a = Math.max(0, t - T.burst), f = (1 - Math.exp(-3.1 * a)) / 3.1, fade = 1 - seg(t, T.burst + 0.1, 0.42);
        if (fade > 0) for (const s of shards) {
          const creep = out3(seg(t, T.crack + s.d / (R * 7), 0.16)) * (1.2 + 2.6 * seg(t, T.crack, T.burst - T.crack));
          c.save(); c.globalAlpha = fade; c.translate(s.x + s.ux * creep + s.vx * f, s.y + s.uy * creep + s.vy * f + 120 * a * a);
          const g = 1 + (s.z - 0.8) * f * 1.4; c.rotate(s.spin * f + creep * s.spin * 0.004); c.scale(g, g * Math.cos(s.tip * f)); put(c, s.pic, -s.w / 2, -s.h / 2); c.restore();
        }
      }
      if (!first) {
        const k = both(seg(t, T.stroke, 0.24)), gone = 1 - seg(t, T.burst, 0.12);
        if (k > 0 && gone > 0) {
          const line = [], n = 34; for (let i = 0; i <= n; i++) { const u = i / n * k, q = way(u); line.push([q[0], q[1], (0.5 + 2.6 * Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.02)), 0.8)) * clamp((k - u) * 14 + 0.25)]); }
          c.save(); c.globalAlpha = gone; engrave(c, [line.map(p => [p[0], p[1], p[2] + 2.6])], 1, BLACK); engrave(c, [line]); c.restore();
          const q = way(k), glow = Math.sin(Math.PI * clamp(k * 1.04)); if (k < 1) { star(c, q[0], q[1], 26 * glow + 4, INK, 0.05); }
          // chips that curl off the plate
          c.save(); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath();
          for (const s of shavings) { const age = t - T.stroke - 0.24 * (0.25 + s.k * 0.5); if (age <= 0 || age > 0.5) continue; const b = way(s.k), g = 1 - age / 0.5, x = b[0] + Math.cos(s.a) * s.v * age, y = b[1] + Math.sin(s.a) * s.v * age + 300 * age * age; c.moveTo(x, y); c.quadraticCurveTo(x + s.c * g, y - s.l * g, x + s.l * g, y - s.l * 0.4 * g); }
          c.stroke(); c.restore();
        }
      }
      // the lines and the dust
      if (t > (first ? 0 : T.burst) && lit < 0.02) {
        c.save(); c.strokeStyle = INK; c.lineCap = 'round'; const turn = first ? 1 : out3(seg(t, T.burst, 0.3));
        for (let b = 0; b < 3; b++) {
          c.lineWidth = [0.9, 1.5, 2.2][b] * (first ? 0.8 : 1); c.globalAlpha = [0.7, 0.88, 1][b] * (first ? seg(t, 0.05, 0.4) : 1); c.beginPath();
          for (const p of bits) {
            if (p.w !== b) continue; at(p, t - 0.022); const x0 = where[0], y0 = where[1]; at(p, t); const x1 = where[0], y1 = where[1];
            let dx = x1 - x0, dy = y1 - y0; const v = Math.hypot(dx, dy), l = Math.max(p.l * (first ? 1 : mix(1, 0.62, turn)), Math.min(v * 1.15, 30));
            if (v > 0.02) { dx /= v; dy /= v; } else { dx = 1; dy = 0; } if (turn < 1) { dx = mix(dx < 0 ? -1 : 1, dx, turn); dy *= turn; }
            c.moveTo(x1 - dx * l * 0.5, y1 - dy * l * 0.5); c.lineTo(x1 + dx * l * 0.5, y1 + dy * l * 0.5);
          }
          c.stroke();
        }
        // the core that grows while the dust falls in
        const core = in3(seg(t, T.gather + 0.2, T.ignite - T.gather - 0.2)); if (core > 0) { c.globalAlpha = 1; bigStar(c, cx, cy, 4 + core * 26, INK, (1 - core) * 1.2); }
        c.restore();
      }
      if (lit > 0) {
        // glory: rays shoot out of the star and settle around the ring
        const fly = out5(seg(lit, 0, 0.75)), calm = both(seg(lit, 0.12, 0.7));
        c.save(); c.translate(cx, cy); c.fillStyle = INK; c.globalAlpha = 0.92; c.beginPath();
        for (const [a, m, wide] of glory) {
          const r0 = mix(R * 0.1, R * 1.075, fly), r1 = mix(mix(R * 0.3, R * 2.6 * (0.55 + m * 0.6), out3(seg(lit, 0, 0.22))), R * (1.095 + 0.225 * m), calm); if (r1 <= r0) continue;
          const ww = wide * mix(1.5, 1, calm), ca = Math.cos(a), sa = Math.sin(a); c.moveTo(ca * r0 - sa * ww, sa * r0 + ca * ww); c.lineTo(ca * r1, sa * r1); c.lineTo(ca * r0 + sa * ww, sa * r0 - ca * ww); c.closePath();
        }
        c.fill();
        // the waves that run ahead
        c.strokeStyle = INK; for (let i = 0; i < 4; i++) { const k = seg(lit, i * 0.05, 0.62); if (k <= 0 || k >= 1) continue; c.globalAlpha = (1 - k) * 0.9; c.lineWidth = (4.5 - i) * (1 - k) + 0.4; c.beginPath(); c.arc(0, 0, out3(k) * R * (2.7 - i * 0.35), 0, TAU); c.stroke(); }
        c.restore();
        const ring = both(seg(lit, 0.16, 0.62)); graduated(c, cx, cy, R * 0.955, R * 1.045, ring * 0.5, { n: 120, alpha: 0.85 }); graduated(c, cx, cy, R * 0.955, R * 1.045, ring * 0.5, { n: 120, alpha: 0.85, back: true });
        // the long cross of light
        const flash = seg(lit, 0, 0.5); if (flash < 1) { const f = Math.pow(1 - flash, 1.6), l = Math.max(w * 0.62, R * 1.6) * out5(seg(lit, 0, 0.12)); c.save(); c.globalAlpha = Math.min(1, f * 1.6); c.translate(cx, cy); c.fillStyle = INK; c.beginPath(); for (const [ax, ay, m] of [[1, 0, 1], [0, 1, 0.92]]) { const q = 7 * f + 0.4; c.moveTo(ax * l * m, ay * l * m); c.lineTo(ay * q, ax * q); c.lineTo(-ax * l * m, -ay * l * m); c.lineTo(-ay * q, -ax * q); c.closePath(); } c.fill(); c.restore(); }

        // the new weight: rings run out from the star and swell until they are one
        const p = seg(t, T.num, 0.62), x = nx - PAD, y = ny - N.up - PAD;
        if (p > 0) {
          c.save(); c.beginPath(); c.arc(cx, cy, reach * 1.15 * out3(seg(t, T.num, 0.4)), 0, TAU); c.clip(); put(c, dark, x, y); c.restore();
          const wipe = out3(seg(t, T.shade, 0.42)); if (wipe > 0) { c.save(); c.beginPath(); c.rect(x, y, shadow.w, shadow.h * wipe); c.clip(); put(c, shadow, x, y); c.restore(); }
          if (p < 1) {
            const g = lay.c, step = 3.4, ix = cx - x, iy = cy - y; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, lay.w, lay.h); g.strokeStyle = INK;
            for (let r = step / 2; r < reach; r += step) { const k = out3(seg(t, T.num + r / reach * 0.28, 0.34)); if (k <= 0) break; g.lineWidth = Math.max(0.3, step * 1.12 * k); g.beginPath(); g.arc(ix, iy, r, 0, TAU); g.stroke(); }
            g.globalCompositeOperation = 'destination-in'; put(g, face, 0, 0); put(c, lay, x, y);
          } else put(c, face, x, y);
        }
        // the star climbs to the head of the ring and burns red there
        const k = both(seg(t, T.rise, 0.6)), heat = seg(t, T.rise + 0.46, 0.14), hit = seg(t, T.rise + 0.56, 0.5), r = mix(30, R * 0.15, k) * (1 + 0.5 * Math.sin(Math.PI * hit) * (1 - hit)), yy = cy - R * k;
        if (t < T.rise + 0.02 || k > 0) {
          if (k > 0.86) { c.fillStyle = BLACK; c.beginPath(); c.arc(cx, yy, r * 0.62, 0, TAU); c.fill(); }
          bigStar(c, cx, yy, r + 3, BLACK); bigStar(c, cx, yy, r, heat > 0 ? RED : INK, (1 - k) * 0.6);
          if (hit > 0 && hit < 1) { c.save(); c.strokeStyle = RED; c.globalAlpha = 1 - hit; c.lineWidth = 1.6 * (1 - hit) + 0.3; c.beginPath(); c.arc(cx, yy, r * (0.8 + hit * 2.2), 0, TAU); c.stroke(); c.restore(); }
        }
      }
      c.restore();
    }
    return { draw, end, ignite: T.ignite, words: T.words, top, below, delta: ny + gap };
  }

  // A lighter weight: one plate is burnished smooth, the next is cut. No star, no red
  function calmScene({ c, dpr, w, h }, from, to, pair) {
    const { cx, cy, R, top, below } = frameOf(w, h), room = Math.min(w - 30, 600), most = R * 1.22, sky = makeHeavens(w, h, cx, cy, R, 11, 0.6);
    const N = fitNumeral(de(to), pair, room, most), nx = cx - N.w / 2, { y: ny, gap } = lineOf(N.s, to % 1 !== 0, cy, R, false), face = solid(N, dpr), dark = halo(N, dpr), shadow = shade(N, dpr), lay = sheet(N, dpr);
    const O = from === to ? null : fitNumeral(de(from), pair, room, most), old = O && hatched(O, dpr);
    const T = { off: 0.45, on: O ? 0.6 : 0.2 }, end = T.on + 1.3;
    function draw(t) {
      c.globalAlpha = 1; c.fillStyle = BLACK; c.fillRect(0, 0, w, h); sky(c, out3(seg(t, 0, 0.9)), -0.05 + 0.05 * out3(seg(t, 0, end)), 0.85);
      graduated(c, cx, cy, R * 0.955, R * 1.045, both(seg(t, 0.1, 1.2)), { alpha: 0.6 });
      const x = nx - PAD, y = ny - N.up - PAD;
      if (O) { // the former figure goes line by line, from the top
        const ox = cx - O.w / 2 - PAD, oy = cy + O.s * 0.31 - O.up - PAD, k = both(seg(t, T.off, 0.75));
        if (k < 1) { c.save(); c.globalAlpha = out3(seg(t, 0, 0.35)); c.beginPath(); c.rect(ox, oy + old.h * k, old.w, old.h); c.clip(); put(c, old, ox, oy); c.restore(); }
      }
      const p = seg(t, T.on, 0.9);
      if (p > 0) {
        c.save(); c.beginPath(); c.rect(x, y, dark.w, dark.h * both(p)); c.clip(); put(c, dark, x, y); c.restore();
        const wipe = out3(seg(t, T.on + 0.6, 0.5)); if (wipe > 0) { c.save(); c.beginPath(); c.rect(x, y, shadow.w, shadow.h * wipe); c.clip(); put(c, shadow, x, y); c.restore(); }
        if (p < 1) {
          const g = lay.c, step = 3.2; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, lay.w, lay.h); g.fillStyle = INK; g.beginPath();
          for (let v = 0; v < lay.h; v += step) { const k = out3(seg(t, T.on + v / lay.h * 0.5, 0.4)); if (k > 0) g.rect(0, v + step * (1 - k) / 2, lay.w, step * k * 1.05); }
          g.fill(); g.globalCompositeOperation = 'destination-in'; put(g, face, 0, 0); put(c, lay, x, y);
        } else put(c, face, x, y);
      }
    }
    return { draw, end, ignite: 0, words: T.on + 0.7, top, below, delta: ny + gap };
  }

  // ---------- sun, moon, sea ----------
  function sunRays(c, R) {
    const r0 = R * 0.66, n = 32; c.fillStyle = INK; c.strokeStyle = INK; c.beginPath();
    const ray = i => { const long = i % 4 === 0, mid = i % 2 === 0; return [i * TAU / n, R * (long ? 1.36 : mid ? 1.18 : 1.02), long ? 0.075 : mid ? 0.055 : 0.03]; };
    for (let i = 0; i < n; i++) { const [a, tip, wide] = ray(i), f = r0 * 1.1; c.moveTo(Math.cos(a) * tip, Math.sin(a) * tip); c.lineTo(Math.cos(a - wide) * f, Math.sin(a - wide) * f); c.lineTo(Math.cos(a) * f, Math.sin(a) * f); c.closePath(); }
    c.fill(); c.lineWidth = Math.max(0.55, R / 95); c.globalAlpha = 0.9; c.beginPath();
    for (let i = 0; i < n; i++) {
      const [a, tip, wide] = ray(i), f = r0 * 1.1;
      for (const k of [0.45, 0.8, 1.15]) { c.moveTo(Math.cos(a) * tip, Math.sin(a) * tip); c.lineTo(Math.cos(a + wide * k) * f, Math.sin(a + wide * k) * f); }
      for (const q of [0.33, 0.66]) { const b = (i + q) * TAU / n; c.moveTo(Math.cos(b) * r0 * 1.12, Math.sin(b) * r0 * 1.12); c.lineTo(Math.cos(b) * r0 * 1.3, Math.sin(b) * r0 * 1.3); }
    }
    c.stroke(); c.globalAlpha = 1;
  }
  function sunDisc(c, R) {
    const r0 = R * 0.66, lines = [], step = Math.max(1.9, R / 26);
    for (let r = r0; r > 0.8; r -= step) {
      const l = [], n = Math.max(18, Math.round(r * 2.4));
      for (let i = 0; i <= n; i++) { const a = i * TAU / n, x = Math.cos(a) * r / r0, y = Math.sin(a) * r / r0, z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); l.push([Math.cos(a) * r, Math.sin(a) * r, step * (0.12 + 0.4 * clamp(0.3 + 0.8 * (-0.5 * x - 0.62 * y + 0.6 * z)))]); }
      lines.push(l);
    }
    engrave(c, lines);
  }
  function moonDisc(c, R, turn) {
    const lx = Math.sin(turn * TAU), lz = -Math.cos(turn * TAU), step = Math.max(1.7, R / 27), lines = [], dim = [];
    const pits = [[-0.35, -0.3, 0.3], [0.12, -0.45, 0.2], [0.35, -0.08, 0.24], [-0.1, 0.12, 0.16], [-0.42, 0.22, 0.2], [0.1, 0.55, 0.13], [0.5, 0.42, 0.12], [-0.15, 0.62, 0.1]];
    c.fillStyle = BLACK; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    for (let v = -R + step / 2; v < R; v += step) {
      const half = Math.sqrt(R * R - v * v), n = Math.max(8, Math.round(half * 1.3)), l = [], k = [];
      for (let i = 0; i <= n; i++) {
        const u = -half + 2 * half * i / n, x = u / R, y = v / R, z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); let sea = 0;
        for (const [px, py, pr] of pits) sea = Math.max(sea, clamp(1.25 - Math.hypot(x - px, y - py) / pr) * (pr > 0.18 ? 0.62 : 0.4));
        const t = Math.pow(clamp((x * lx + z * lz) * 1.5), 0.55) * (1 - sea) * (0.95 + 0.06 * Math.sin(x * 11 + y * 7)), bow = Math.sin(x * 1.4) * R * 0.02;
        l.push([u, v + bow, step * 0.5 * t]); k.push([u, v + bow, t < 0.12 ? 0.16 : 0]);
      }
      lines.push(l); dim.push(k);
    }
    engrave(c, dim, 0.45); engrave(c, lines); c.strokeStyle = INK; c.lineWidth = 0.8; c.globalAlpha = 0.75; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); c.globalAlpha = 1;
  }
  // The true phase of that night: 0 new, 0.5 full. Near the new moon a thin sickle stays, so that there is something to see
  const phaseOf = ms => { const p = (((ms - 947182440000) / 86400000 / 29.530588853) % 1 + 1) % 1; return p < 0.09 ? 0.09 : p > 0.91 ? 0.91 : p; };

  // ---------- the lifter in the sky ----------
  // Joints, x to both sides, y from the top 0 to the bottom 1. up: he presses the bar. down: he pulls himself up to it
  const LIFTERS = {
    push: {
      p: { BL: [-0.6, 0.085], HL: [-0.27, 0.085], HR: [0.27, 0.085], BR: [0.6, 0.085], EL: [-0.262, 0.245], ER: [0.262, 0.245], SL: [-0.17, 0.385], SR: [0.17, 0.385], H: [0, 0.27], N: [0, 0.385], PL: [-0.095, 0.645], PR: [0.095, 0.645], KL: [-0.185, 0.81], KR: [0.185, 0.81], FL: [-0.225, 0.985], FR: [0.225, 0.985] },
      e: ['FL KL', 'FR KR', 'KL PL', 'KR PR', 'PL PR', 'PL SL', 'PR SR', 'SL N', 'N SR', 'N H', 'SL EL', 'SR ER', 'EL HL', 'ER HR', 'HL HR', 'HL BL', 'HR BR'], bar: 0.085, plates: true, upward: true,
    },
    pull: {
      p: { BL: [-0.6, 0.2], HL: [-0.36, 0.2], HR: [0.36, 0.2], BR: [0.6, 0.2], EL: [-0.375, 0.405], ER: [0.375, 0.405], SL: [-0.175, 0.325], SR: [0.175, 0.325], H: [0, 0.165], N: [0, 0.305], PL: [-0.085, 0.605], PR: [0.085, 0.605], KL: [-0.11, 0.79], KR: [0.11, 0.79], FL: [-0.075, 0.965], FR: [0.075, 0.965] },
      e: ['HL BL', 'HR BR', 'HL HR', 'HL EL', 'HR ER', 'EL SL', 'ER SR', 'SL N', 'N SR', 'N H', 'SL PL', 'SR PR', 'PL PR', 'PL KL', 'PR KR', 'KL FL', 'KR FR'], bar: 0.2, plates: false, upward: false,
    },
  };
  // n stars on his joints; with more sets than joints the longest lines get stars between
  function constellation(kind, n) {
    const f = LIFTERS[kind], order = ['H', 'SL', 'SR', 'HL', 'HR', 'FL', 'FR', 'BL', 'BR', 'PL', 'PR', 'KL', 'KR', 'EL', 'ER', 'N'], stars = [], lines = [], id = {};
    order.forEach((k, i) => { id[k] = stars.length; stars.push({ x: f.p[k][0], y: f.p[k][1], lit: i < n, big: i < 5 }); });
    f.e.forEach(e => { const [a, b] = e.split(' '); lines.push([id[a], id[b]]); });
    for (let extra = n - order.length; extra > 0; extra--) {
      let best = 0, len = -1; lines.forEach(([a, b], i) => { const l = Math.hypot(stars[a].x - stars[b].x, stars[a].y - stars[b].y); if (l > len + 1e-6) { len = l; best = i; } });
      const [a, b] = lines[best], k = stars.length, bend = (k % 2 ? 1 : -1) * 0.006; stars.push({ x: (stars[a].x + stars[b].x) / 2 + bend, y: (stars[a].y + stars[b].y) / 2 + bend, lit: true }); lines.splice(best, 1, [a, k], [k, b]);
    }
    return { stars, lines, f };
  }
  // His body behind the stars, as the old atlases drew their heroes: hatched, faint
  function heroSprite(kind, size, dpr) {
    const f = LIFTERS[kind], W = size * 1.5, H = size * 1.06, X = v => W / 2 + v * size, Y = v => v * size + size * 0.03;
    return sprite(W, H, dpr, c => {
      const P = k => [X(f.p[k][0]), Y(f.p[k][1])], u = size;
      const limb = (a, b, w0, w1, bulge, side = 0) => { const l = [], n = 14; for (let i = 0; i <= n; i++) { const k = i / n, dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy), s = Math.sin(Math.PI * Math.pow(k, 0.75)); l.push([mix(a[0], b[0], k) - dy / q * side * s * u, mix(a[1], b[1], k) + dx / q * side * s * u, (mix(w0, w1, k) + bulge * s) * u]); } ribbon(c, l); };
      const ball = (a, r, ry) => { c.moveTo(a[0] + r * u, a[1]); c.ellipse(a[0], a[1], r * u, (ry || r) * u, 0, 0, TAU); };
      c.fillStyle = INK; c.beginPath();
      for (const s of ['L', 'R']) {
        const d = s === 'L' ? -1 : 1;
        limb(P('S' + s), P('E' + s), 0.036, 0.026, 0.014); limb(P('E' + s), P('H' + s), 0.027, 0.016, 0.009); ball(P('H' + s), 0.026); ball(P('S' + s), 0.047, 0.043); ball(P('E' + s), 0.026);
        limb([X(d * 0.066), Y(f.p.PL[1] - 0.02)], P('K' + s), 0.062, 0.035, 0.012, d * 0.004); limb(P('K' + s), P('F' + s), 0.034, 0.018, 0.017, -d * 0.006); ball(P('K' + s), 0.034);
        const F = P('F' + s); c.moveTo(F[0] - 0.02 * u, F[1] - 0.012 * u); c.lineTo(F[0] + d * 0.058 * u, F[1] + (f.upward ? 0.012 : 0.03) * u); c.lineTo(F[0] - 0.02 * d * u, F[1] + 0.014 * u); c.closePath();
      }
      ball([X(f.p.H[0]), Y(f.p.H[1] - 0.004)], 0.044, 0.058); c.rect(X(-0.028), Y(f.p.H[1] + 0.03), 0.056 * u, 0.08 * u);
      c.fill();
      // the trunk: broad shoulders, narrow waist
      const s = f.p.SL[1], p = f.p.PL[1]; c.beginPath(); c.moveTo(X(-0.03), Y(s - 0.055)); c.quadraticCurveTo(X(-0.1), Y(s - 0.03), X(-0.2), Y(s - 0.012));
      c.bezierCurveTo(X(-0.19), Y(s + 0.09), X(-0.12), Y(s + 0.14), X(-0.098), Y(p - 0.075)); c.bezierCurveTo(X(-0.1), Y(p - 0.03), X(-0.125), Y(p), X(-0.12), Y(p + 0.035)); c.lineTo(X(0), Y(p + 0.06)); c.lineTo(X(0.12), Y(p + 0.035));
      c.bezierCurveTo(X(0.125), Y(p), X(0.1), Y(p - 0.03), X(0.098), Y(p - 0.075)); c.bezierCurveTo(X(0.12), Y(s + 0.14), X(0.19), Y(s + 0.09), X(0.2), Y(s - 0.012)); c.quadraticCurveTo(X(0.1), Y(s - 0.03), X(0.03), Y(s - 0.055)); c.closePath(); c.fill();
      // cut the tone into it
      c.globalCompositeOperation = 'source-in'; const hatch = sprite(W, H, dpr, g => {
        const lines = [], step = clamp(size / 74, 2, 3); for (let v = 0; v < H; v += step) { const l = []; for (let i = 0; i <= 60; i++) { const x = W * i / 60, q = (x - W / 2) / size; l.push([x, v + Math.abs(q) * 9, step * (0.24 + 0.1 * Math.sin(q * 26 + v / size * 9) - q * 0.18)]); } lines.push(l); } engrave(g, lines);
      }); put(c, hatch, 0, 0);
    });
  }

  // ---------- what the moved weight weighs ----------
  // Rounded, widely known figures; the text names the figure it uses
  const THINGS = [
    { kg: 70, one: 'eine Waschmaschine', many: 'Waschmaschinen', fact: 'Eine Waschmaschine wiegt rund 70 kg.', pic: 'washer', r: 0.8 },
    { kg: 480, one: 'ein Konzertflügel', many: 'Konzertflügel', fact: 'Ein Konzertflügel wiegt rund 480 kg.', pic: 'piano', r: 1.3 },
    { kg: 1200, one: 'ein Kleinwagen', many: 'Kleinwagen', fact: 'Ein Kleinwagen wiegt rund 1,2 t.', pic: 'car', r: 2.1 },
    { kg: 5000, one: 'ein Elefant', many: 'Elefanten', fact: 'Ein Elefant wiegt rund 5 t.', pic: 'elephant', r: 1.42 },
    { kg: 13700, one: 'die Glocke Big Ben', many: null, fact: 'Die große Glocke in London wiegt 13,7 t.', pic: 'bell', r: 0.92 },
  ];
  const WORDS = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  function likeWhat(kg) {
    if (!(kg >= 62)) return null; let best = null;
    for (const a of THINGS) for (let n = 1; n <= (a.many ? a.kg === 5000 ? 400 : 8 : 1); n++) { const r = kg / (n * a.kg), miss = Math.abs(r - 1) + (r < 0.92 ? 0.05 : 0) + Math.min(0.2, n * 0.011); if (!best || miss < best.miss) best = { a, n, r, miss }; if (r < 0.7) break; }
    const { a, n, r } = best, near = r > 1.035 ? 1 : r < 0.965 ? -1 : 0, count = (WORDS[n] || de(n)) + ' ' + a.many;
    const text = n === 1 ? (near > 0 ? 'Schwerer als ' : near < 0 ? 'Fast so schwer wie ' : 'So schwer wie ') + a.one : r > 1.1 ? 'Schwerer als ' + count : 'So schwer wie ' + (near > 0 ? 'gut ' : r < 0.92 ? 'fast ' : near < 0 ? 'knapp ' : '') + count;
    return { a, n, text };
  }
  // Each in a box 100 wide, or 100 high for the tall ones; body() is the outline, lines() the drawing on it
  const PICS = {
    elephant: { w: 100, h: 70, body(c) { c.moveTo(7, 33); c.bezierCurveTo(7, 18, 18, 9, 33, 9); c.bezierCurveTo(44, 9, 50, 13, 57, 11); c.bezierCurveTo(62, 4, 72, 3, 78, 9); c.bezierCurveTo(83, 14, 84, 22, 85, 30); c.bezierCurveTo(86, 41, 85, 51, 88, 58); c.bezierCurveTo(89.5, 61.5, 93, 61, 94, 57); c.lineTo(97.5, 58); c.bezierCurveTo(97, 66, 89, 69, 84.5, 64); c.bezierCurveTo(80, 58, 80, 48, 77, 40); c.bezierCurveTo(74, 42, 70, 42, 67, 41); c.bezierCurveTo(66, 50, 67, 58, 67, 68); c.lineTo(55, 68); c.bezierCurveTo(55, 61, 55, 56, 53, 50); c.bezierCurveTo(46, 53, 39, 53, 33, 50); c.bezierCurveTo(31, 56, 32, 61, 32, 68); c.lineTo(19.5, 68); c.bezierCurveTo(19, 60, 18, 56, 13, 51); c.bezierCurveTo(8, 46, 7, 40, 7, 33); c.closePath(); },
      lines(c) { c.moveTo(60, 12); c.bezierCurveTo(50, 16, 49, 31, 55, 38); c.bezierCurveTo(61, 41, 68, 34, 69, 25); c.bezierCurveTo(70, 18, 67, 12, 60, 12); c.moveTo(7.5, 30); c.bezierCurveTo(3, 36, 4, 42, 3, 49); c.moveTo(77.5, 38); c.quadraticCurveTo(84, 45, 92, 43); c.moveTo(43, 52); c.lineTo(43, 64); c.moveTo(74, 64); c.lineTo(74, 46); },
      dots: [[75.5, 19, 1.5]] },
    car: { w: 100, h: 46, body(c) { c.moveTo(4, 36); c.bezierCurveTo(2, 28, 4, 21, 9, 19); c.bezierCurveTo(14, 9, 19, 5, 28, 4.5); c.lineTo(50, 4.5); c.bezierCurveTo(60, 5, 66, 11, 73, 18); c.bezierCurveTo(84, 19.5, 93, 21, 95.5, 26); c.bezierCurveTo(97, 30, 97, 33, 96, 36); c.lineTo(87, 36); c.arc(77, 36, 9.5, 0, Math.PI, true); c.lineTo(32, 36); c.arc(22.5, 36, 9.5, 0, Math.PI, true); c.closePath(); },
      hole(c) { c.moveTo(17, 18); c.bezierCurveTo(20, 11, 23, 9, 29, 8.6); c.lineTo(38, 8.6); c.lineTo(38, 18); c.closePath(); c.moveTo(42, 8.6); c.lineTo(50, 8.6); c.bezierCurveTo(56, 9, 60, 13, 65, 18); c.lineTo(42, 18); c.closePath(); },
      lines(c) { for (const x of [22.5, 77]) for (const r of [7.4, 3.6]) { c.moveTo(x + r, 36); c.arc(x, 36, r, 0, TAU); } c.moveTo(40, 21); c.lineTo(40, 34); c.moveTo(44, 23); c.lineTo(49, 23); } },
    piano: { w: 100, h: 76, body(c) { c.moveTo(6, 40); c.lineTo(94, 38); c.lineTo(95, 49); c.lineTo(6, 51); c.closePath(); c.moveTo(20, 38); c.lineTo(31, 5); c.bezierCurveTo(48, 1, 56, 14, 70, 13); c.bezierCurveTo(82, 12, 91, 16, 93, 36); c.closePath(); c.moveTo(12, 51); c.lineTo(18, 51); c.lineTo(16.5, 73); c.lineTo(13.5, 73); c.closePath(); c.moveTo(84, 50); c.lineTo(90, 50); c.lineTo(88.5, 73); c.lineTo(85.5, 73); c.closePath(); c.moveTo(56, 51); c.lineTo(61, 51); c.lineTo(60, 69); c.lineTo(57, 69); c.closePath(); },
      lines(c) { c.moveTo(66, 38); c.lineTo(60, 13); c.moveTo(6, 45); c.lineTo(95, 43); c.moveTo(33, 51); c.lineTo(31, 68); c.moveTo(37, 51); c.lineTo(39, 68); c.moveTo(28, 68); c.lineTo(42, 68); } },
    washer: { w: 80, h: 90, body(c) { c.roundRect ? c.roundRect(8, 4, 64, 82, 5) : c.rect(8, 4, 64, 82); }, hole(c) { c.moveTo(60, 53); c.arc(40, 53, 20, 0, TAU); },
      lines(c) { c.moveTo(8, 20); c.lineTo(72, 20); c.moveTo(64, 53); c.arc(40, 53, 24, 0, TAU); c.moveTo(57, 53); c.arc(40, 53, 17, 0, TAU); c.moveTo(25, 57); c.bezierCurveTo(32, 50, 40, 64, 55, 55); c.moveTo(63, 12); c.arc(60, 12, 3.4, 0, TAU); c.moveTo(15, 12); c.lineTo(32, 12); } },
    bell: { w: 82, h: 90, body(c) { c.moveTo(27, 16); c.bezierCurveTo(33, 13, 49, 13, 55, 16); c.bezierCurveTo(61, 34, 59, 52, 73, 70); c.lineTo(77, 77); c.lineTo(5, 77); c.lineTo(9, 70); c.bezierCurveTo(23, 52, 21, 34, 27, 16); c.closePath(); },
      lines(c) { c.moveTo(9, 70); c.lineTo(73, 70); c.moveTo(24.5, 26); c.lineTo(57.5, 26); c.moveTo(24, 29); c.lineTo(58, 29); c.moveTo(17, 58); c.lineTo(65, 58); c.moveTo(34, 14); c.bezierCurveTo(32, 3, 50, 3, 48, 14); c.moveTo(41, 14); c.lineTo(41, 5); c.moveTo(35, 78); c.arc(41, 80, 6, Math.PI, 0, true); } },
  };
  function thing(kind, height, dpr) {
    const p = PICS[kind], k = height / p.h;
    return sprite(p.w * k + 2, height + 2, dpr, c => {
      c.translate(1, 1); c.scale(k, k); const px = 1 / k, lines = []; c.fillStyle = INK; c.beginPath(); p.body(c); c.fill();
      if (p.hole) { c.globalCompositeOperation = 'destination-out'; c.beginPath(); p.hole(c); c.fill(); }
      c.globalCompositeOperation = 'source-in';
      const hatch = sprite(p.w * k + 2, height + 2, dpr, g => { const step = 2.2; for (let v = 0.6; v < height; v += step) { const l = []; for (let i = 0; i <= 24; i++) { const u = i / 24; l.push([u * p.w * k, v, step * clamp(0.5 - 0.3 * v / height - 0.16 * Math.abs(u - 0.4), 0.1, 0.46)]); } lines.push(l); } engrave(g, lines); });
      c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); put(c, hatch, 0, 0); c.restore();
      c.globalCompositeOperation = 'source-over'; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.lineWidth = 1.15 * px; c.beginPath(); p.body(c); if (p.hole) p.hole(c); c.stroke(); c.lineWidth = 0.95 * px; c.beginPath(); p.lines(c); c.stroke();
      for (const [x, y, r] of p.dots || []) { c.fillStyle = BLACK; c.beginPath(); c.arc(x, y, r * 1.9, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    });
  }

  // ---------- finish ----------
  const SVG = 'http://www.w3.org/2000/svg';
  function starIcon(size, color, full = true) {
    const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', '-12 -12 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', 'M0-11Q1.6-1.6 11 0Q1.6 1.6 0 11Q-1.6 1.6-11 0Q-1.6-1.6 0-11Z'); if (full) p.setAttribute('fill', color); else { p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#6d6b66'); p.setAttribute('stroke-width', '1'); } s.append(p); return s;
  }
  /* finish({ day, sets, volume, minutes, records, best, weekCount, goal })
     sets: number, or the list of sets [{ex, kg, reps, at}] · volume in kg · records: [{ name, from, to, pair, ex? }]
     best: true for the most weight moved so far, or a text, or a set { name, kg, reps, pair } */
  function finish(o) {
    o = o || {}; const list = Array.isArray(o.sets) ? o.sets.filter(Boolean) : null, n = Math.max(0, Math.round(list ? list.length : num(o.sets) || 0));
    const volume = Math.max(0, num(o.volume) || 0), minutes = num(o.minutes), records = (Array.isArray(o.records) ? o.records : []).filter(r => r && r.name);
    const goal = Math.max(1, Math.round(num(o.goal) || 4)), count = num(o.weekCount) === null ? null : Math.max(0, Math.round(num(o.weekCount)));
    const lastAt = num(o.at) || (list && list.length && num(list[list.length - 1].at)) || Date.now(), hour = new Date(lastAt).getHours(), night = hour >= 19 || hour < 5;
    const kind = o.day === 'pull' ? 'pull' : 'push', title = (o.day === 'pull' ? 'Pull' : o.day === 'push' ? 'Push' : 'Training') + ' geschafft', like = likeWhat(volume);
    const steps = list ? list.map(s => (num(s.kg) || 0) * (num(s.reps) || 0)) : [], sum = steps.reduce((a, b) => a + b, 0), tons = volume >= 1000;
    const hot = new Set(records.flatMap(r => (list || []).filter(s => s.ex !== undefined && (s.ex === r.ex || s.ex === r.id) && num(s.kg) === num(r.to))));
    const b = o.best, bestText = b === true ? 'So viel hast du noch nie bewegt.' : typeof b === 'string' ? b : b && typeof b === 'object' && b.name && num(b.kg) !== null ? `Stärkster Satz: ${b.name}, ${weight(num(b.kg), b.pair)}${num(b.reps) ? ' × ' + num(b.reps) : ''}` : '';
    const weekText = count === null ? '' : count > goal ? `${count} statt ${goal} Trainings` : count === goal ? 'Wochenziel erreicht' : `${count} von ${goal} Trainings`;
    let body, h2, figs, likeBox, best, recs = [], week, weekStars = [], dds = {}, scroller;
    return plate({
      kind: 'finish', button: 'Fertig', tap: 'finish', label: `${title}: ${n} Sätze, ${de(volume, 0)} kg bewegt`,
      setup(root) {
        scroller = el('div', 'gp-roll'); const sky = el('canvas', 'gp-sky'); sky.setAttribute('aria-hidden', 'true'); body = el('div', 'gp-body'); h2 = el('h2', 'gp-title', title); figs = el('dl', 'gp-figs'); const top = el('div', 'gp-top'); top.append(h2);
        const fig = (id, unit, label) => { const box = el('div'), dd = el('dd'), v = el('span'); dd.append(v); if (unit) dd.append(el('small', '', unit)); box.append(el('dt', '', label), dd); dds[id] = v; figs.append(box); };
        fig('sets', '', n === 1 ? 'Satz' : 'Sätze'); if (volume > 0) fig('volume', tons ? 't' : 'kg', 'bewegt'); if (minutes !== null) fig('minutes', '', Math.round(minutes) === 1 ? 'Minute' : 'Minuten');
        body.append(top, figs);
        const compare = () => { if (like) { likeBox = el('div', 'gp-like'); const pic = el('canvas'); pic.setAttribute('aria-hidden', 'true'); const p = el('p', '', like.text); p.append(el('span', '', like.a.fact)); likeBox.append(pic, p); body.append(likeBox); }
        if (bestText) { best = el('p', 'gp-best', bestText); body.append(best); } };
        if (records.length) {
          const ul = el('ul'); for (const r of records) { const li = el('li'), v = el('span'), to = num(r.to) === null ? num(r.kg) : num(r.to), from = num(r.from); li.append(starIcon(20, RED), el('b', '', r.name), v); if (to !== null) v.append(weight(to, r.pair)); if (from !== null) v.append(el('i', '', 'vorher ' + weight(from, r.pair))); ul.append(li); recs.push(li); } body.append(ul);
        }
        compare();
        if (count !== null) { week = el('div', 'gp-week'); const box = el('div'), slots = Math.min(7, Math.max(goal, count)); for (let i = 0; i < slots; i++) { const s = starIcon(slots > 5 ? 16 : 24, INK, i < count); box.append(s); if (i === Math.min(7, count) - 1) weekStars.push(s); } const said = el('span'); said.append(el('span', 'gp-hide', 'Diese Woche '), weekText); week.append(box, said); top.append(week); }
        scroller.append(sky, body); root.append(scroller);
      },
      build(root, w, h) {
        let row = null; if (like) { // as many of them as it takes, packed into one small box
          const cv = likeBox.firstChild, shape = PICS[like.a.pic].w / PICS[like.a.pic].h, many = like.n > 8 ? 1 : like.n, gap = 6, H = 58, most = 138; let cols = 1, size = 0;
          for (let q = 1; q <= many; q++) { const lines = Math.ceil(many / q), fit = Math.min((H - gap * (lines - 1)) / lines, (most - gap * (q - 1)) / q / shape, 50); if (fit > size + 0.5) { size = fit; cols = q; } }
          const pic = thing(like.a.pic, size, Math.min(2, window.devicePixelRatio || 1)), lines = Math.ceil(many / cols), W = Math.ceil(cols * pic.w + gap * (cols - 1)), HH = Math.ceil(lines * pic.h + gap * (lines - 1)); cv.style.width = W + 'px'; cv.style.height = HH + 'px'; row = { ...surface(cv, W, HH), many, gap, cols, pic }; }
        body.style.paddingTop = '0px'; const words = body.offsetHeight; // with the room for the button
        const S = finishScene(surface(root.querySelector('.gp-sky'), w, h), { kind, n, night, at: lastAt, words, hot: list ? list.map(s => hot.has(s)) : [] }); body.style.paddingTop = Math.round(S.floor) + 'px'; root.querySelector('.gp-sky').style.height = h + 'px';
        const T = { like: S.done + 0.15, recs: S.done + 0.45, week: S.done + 0.6 + Math.min(4, records.length) * 0.1 };
        return {
          end: Math.max(S.end, T.week + 0.75), cues: [{ t: Math.max(0, S.done - 1.02), fn: () => sound('finish') }],
          draw(t) {
            S.draw(t); const lit = S.litAt(t), k = n ? lit / n : seg(t, 1, 1.5);
            let moved = volume * k; if (sum > 0 && lit < n) { moved = 0; for (let i = 0; i < lit; i++) moved += steps[i]; moved *= volume / sum; }
            const done = k >= 1, text = (id, v) => { if (dds[id] && dds[id].textContent !== v) dds[id].textContent = v; };
            text('sets', String(lit)); text('volume', tons ? Number((done ? volume : moved) / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : de(moved, 0)); text('minutes', de((minutes || 0) * k, 0));
            show(h2, out3(seg(t, 0.35, 0.45))); show(figs, out3(seg(t, 0.55, 0.45)));
            if (row) {
              show(likeBox, seg(t, T.like, 0.2), 0); const { c, pic, gap } = row; c.clearRect(0, 0, row.w, row.h);
              for (let i = 0; i < row.many; i++) { const q = out3(seg(t, T.like + 0.05 + i * 0.07, 0.4)); if (q <= 0) continue; const x = i % row.cols * (pic.w + gap), y = Math.floor(i / row.cols) * (pic.h + gap); c.save(); c.beginPath(); c.rect(x, y + pic.h * (1 - q), pic.w, pic.h * q); c.clip(); put(c, pic, x, y); c.restore(); }
            }
            show(best, out3(seg(t, T.like + 0.25, 0.4))); recs.forEach((r, i) => show(r, out3(seg(t, T.recs + Math.min(i, 5) * 0.1, 0.35)))); show(week, out3(seg(t, T.week, 0.3)));
            for (const s of weekStars) { const q = seg(t, T.week + 0.2, 0.45); s.style.transform = q >= 1 ? '' : `scale(${(over(q) * (1 + 0.6 * Math.sin(Math.PI * q))).toFixed(3)}) rotate(${((1 - q) * 90).toFixed(1)}deg)`; }
          },
        };
      },
    });
  }
  function finishScene({ c, dpr, w, h }, { kind, n, night, at, hot, words }) {
    const hor = Math.round(clamp(h - words - 68, Math.max(232, h * 0.4), Math.max(232, Math.min(h * 0.52, 520)))), R = Math.min(96, hor * 0.2, w * 0.21), cx = w / 2, sunY = hor - R * (night ? 0.62 : 0.4), ring = R * 1.54, top = Math.max(16, h * 0.026);
    const figure = sunY - ring - 3 - top, size = Math.min(figure, 300, w * 0.72), fy = sunY - ring - size + (kind === 'push' ? size * 0.036 : -6), sky = makeHeavens(w, h, cx, hor, R * 1.05, 23, night ? 1.5 : 0.9);
    const rays = night ? null : sprite(R * 3, R * 3, dpr, g => { g.translate(R * 1.5, R * 1.5); sunRays(g, R); }), disc = sprite(R * 2.1, R * 2.1, dpr, g => { g.translate(R * 1.05, R * 1.05); night ? moonDisc(g, R * 0.92, phaseOf(at)) : sunDisc(g, R); });
    const shown = Math.min(n, 60), sky2 = constellation(kind, shown), hero = heroSprite(kind, size, dpr), up = sky2.f.upward, pos = s => [cx + s.x * size, fy + s.y * size];
    // the lifter grows from the ground to the bar, or hangs down from it
    const order = sky2.stars.map((s, i) => i).filter(i => sky2.stars[i].lit).sort((a, b) => up ? sky2.stars[b].y - sky2.stars[a].y : sky2.stars[a].y - sky2.stars[b].y);
    const T0 = 0.95, span = clamp(shown * 0.09, 0.5, 1.9), when = sky2.stars.map(() => T0 + span * 0.5); order.forEach((i, k) => { when[i] = T0 + span * (k + 1) / Math.max(1, order.length); });
    const done = T0 + span, end = done + 0.9; let red = 0; const hots = hot.filter(Boolean).length; const redOnes = new Set([3, 4, 7, 8, 0, 1, 2].filter(i => sky2.stars[i].lit).filter(() => red++ < hots));
    const seaLines = Math.round(clamp(hor / 50, 7, 11));

    function draw(t) {
      c.globalAlpha = 1; c.fillStyle = BLACK; c.fillRect(0, 0, w, h);
      const rise = out3(seg(t, 0.1, 1.9)), y = mix(hor + ring * 0.75, sunY, rise);
      sky(c, out3(seg(t, 0, 1.1)), (1 - rise) * -0.35, 0.9, hor);
      c.save(); c.beginPath(); c.rect(0, 0, w, hor); c.clip();
      // a black ground for the disc and its ring
      c.fillStyle = BLACK; c.beginPath(); c.arc(cx, y, ring, 0, TAU); c.fill();
      c.save(); c.translate(cx, y); c.rotate((1 - rise) * 0.9); graduated(c, 0, 0, R * 1.42, ring, 1, { alpha: 0.8 }); c.restore();
      if (rays) { c.save(); c.translate(cx, y); c.rotate((1 - rise) * -1.1); put(c, rays, -R * 1.5, -R * 1.5); c.restore(); }
      else { c.save(); c.strokeStyle = INK; c.lineWidth = 0.7; for (let i = 0; i < 3; i++) { c.globalAlpha = 0.5 - i * 0.14; c.beginPath(); c.arc(cx, y, R * (1.05 + i * 0.11), 0, TAU); c.stroke(); } c.restore(); }
      put(c, disc, cx - R * 1.05, y - R * 1.05); c.restore();
      // the sea: lines that swell under the light
      const open = out5(seg(t, 0, 0.8)), lines = [], reach = w * 0.5 * open + 30;
      for (let i = 0; i < seaLines; i++) {
        const l = [], yy = hor + 1.5 + i * 2.6 + i * i * 0.5, m = 64, move = t * 2.6 * (1 - 0.7 * seg(t, end - 1, 1));
        for (let k = 0; k <= m; k++) { const u = cx + (k / m * 2 - 1) * reach, d = (u - cx) / (R * (1.35 + i * 0.13)), light = Math.exp(-d * d) * mix(0.25, 1, rise), glint = 0.62 + 0.38 * Math.sin(u * 0.075 * (1 + i * 0.06) + i * 2.3 + move * (i % 2 ? 1 : -1)); l.push([u, yy + Math.sin(u * 0.03 + i + move * 0.6) * 0.28 * i, (0.95 - i * 0.045) * (0.24 * (1 - i / seaLines * 0.5) + 1.6 * light * (i ? glint : 1))]); }
        lines.push(l);
      }
      engrave(c, lines);

      // the hero, first faint, clear when his last star stands
      const body = seg(t, T0, span) * 0.2 + out3(seg(t, done - 0.1, 0.7)) * 0.34;
      if (body > 0) { const wipe = clamp(seg(t, T0, span) * 1.06); c.save(); c.globalAlpha = body; c.beginPath(); up ? c.rect(0, fy - 20 + (size + 40) * (1 - wipe), w, size + 40) : c.rect(0, fy - 20, w, (size + 40) * wipe); c.clip(); put(c, hero, cx - hero.w / 2, fy - size * 0.03); c.restore(); }
      const f = sky2.f, barK = up ? out3(seg(t, done - 0.12, 0.3)) : out3(seg(t, T0, 0.3)), by = fy + f.bar * size;
      if (barK > 0) {
        c.save(); if (f.plates) { // the plates of the bar, seen from the edge
          const lines = []; for (const d of [-1, 1]) [[0.6, 0.068], [0.568, 0.085], [0.536, 0.085], [0.505, 0.058]].forEach(([x, hh], i) => { const hx = cx + d * x * size, e = hh * size * barK; lines.push([[hx, by - e, 0.4], [hx, by - e * 0.4, 2.7 - i * 0.2], [hx, by + e * 0.4, 2.2 - i * 0.2], [hx, by + e, 0.4]]); }); engrave(c, lines, 0.95);
        } else { c.strokeStyle = INK; c.lineWidth = 0.7; c.globalAlpha = 0.5; c.beginPath(); for (const d of [-1, 1]) { const x = cx + d * 0.6 * size; c.moveTo(x, by); c.lineTo(x, by - (by + 5) * barK); } c.stroke(); } c.restore();
      }
      // the lines of the constellation, then its stars
      const glow = out3(seg(t, done, 0.35)); c.save(); c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 1 + 0.35 * glow; c.globalAlpha = 0.6 + 0.35 * glow; c.beginPath();
      for (const [a, b] of sky2.lines) {
        const start = Math.max(when[a], when[b]), k = out3(seg(t, start, 0.22)); if (k <= 0) continue; const late = when[b] >= when[a], A = pos(sky2.stars[late ? a : b]), B = pos(sky2.stars[late ? b : a]); c.moveTo(A[0], A[1]); c.lineTo(mix(A[0], B[0], k), mix(A[1], B[1], k));
      }
      c.stroke(); c.restore();
      sky2.stars.forEach((s, i) => {
        if (!s.lit) return; const k = seg(t, when[i], 0.34); if (k <= 0) return; const [x, yy] = pos(s), r = (s.big ? 8.6 : 6.2) * (size / 190 * 0.5 + 0.5), flash = Math.sin(Math.PI * k) * (1 - k), wave = seg(t, done + (up ? (1 - s.y) : s.y) * 0.3, 0.3), pulse = Math.sin(Math.PI * wave) * 0.7;
        c.fillStyle = BLACK; c.beginPath(); c.arc(x, yy, r * 0.62, 0, TAU); c.fill(); star(c, x, yy, r * over(k) * (1 + flash * 2.4 + pulse), redOnes.has(i) ? RED : INK, 0.16);
        if (k < 1) { c.save(); c.strokeStyle = INK; c.globalAlpha = 1 - k; c.lineWidth = 0.9; c.beginPath(); c.arc(x, yy, r * (0.5 + out3(k) * 2), 0, TAU); c.stroke(); c.restore(); }
      });
    }
    return { draw, end, done, floor: hor + seaLines * 2.6 + seaLines * seaLines * 0.5 + 8, litAt: t => t >= done ? n : Math.floor(n * clamp((t - T0) / span)) };
  }

  // ---------- rank ----------
  function rank(o) {
    o = o || {}; const title = o.title ? String(o.title) : 'Neuer Rang', level = num(o.level), stars = level === null ? 0 : clamp(Math.round(level), 0, 12); let head, word, below;
    return plate({
      kind: 'rank', button: 'Weiter', label: `Neuer Rang: ${title}${level === null ? '' : ', Stufe ' + de(level)}`,
      setup(root) { const cv = el('canvas', 'gp-sky'); cv.setAttribute('aria-hidden', 'true'); head = el('div', 'gp-head'); head.append(el('p', 'gp-kind', 'Neuer Rang')); word = el('h2', 'gp-rank', title); word.lang = 'de'; below = el('p', 'gp-below', level === null ? '' : 'Stufe ' + de(level)); root.append(cv, head, word, below); },
      build(root, w, h) {
        const { c, dpr } = surface(root.querySelector('canvas'), w, h), R = Math.min(w * 0.325, (h - 250) * 0.245, 190), cx = w / 2, cy = clamp(h * 0.44, R * 1.5 + 90, h - R * 1.5 - 118), rnd = chance(31 + stars), sky = makeHeavens(w, h, cx, cy, R * 1.05, 47);
        const box = R * 1.56; word.style.cssText = `left:${cx - box / 2}px;top:${cy - box * 0.36}px;width:${box}px;height:${box * 0.72}px;opacity:0`; let size = Math.min(48, R * 0.34); word.style.fontSize = size + 'px'; const tight = () => { word.classList.remove('gp-break'); while (size > 21 && (word.scrollWidth > box + 1 || word.scrollHeight > box * 0.72 + 1)) word.style.fontSize = --size + 'px'; if (word.scrollWidth > box + 1) word.classList.add('gp-break'); }; tight(); while (size > 15 && (word.scrollWidth > box + 1 || word.scrollHeight > box * 0.72 + 1)) word.style.fontSize = --size + 'px';
        head.style.top = '0'; head.style.height = (cy - R * 1.5 - 12) + 'px'; below.style.top = (cy + R * 1.5 + 10) + 'px';
        const T = { cut: 0.15, close: 1.2 }, end = 2.9, flames = 32, start = -Math.PI / 2, chips = []; for (let i = 0; i < 90; i++) chips.push([rnd(), rnd() * 1.2 - 0.6, 30 + rnd() * 90, 3 + rnd() * 5]);
        const inner = sprite(R * 2.1, R * 2.1, dpr, g => { // a rim of fine lines that swells to the lower right, like a dish of silver
          g.translate(R * 1.05, R * 1.05); const lines = []; for (let i = 0; i < 9; i++) { const l = [], r = R * (0.925 - i * 0.017); for (let k = 0; k <= 160; k++) { const a = k * TAU / 160, tone = clamp(0.35 + 0.65 * Math.cos(a - 0.85)) * (1 - i / 9); l.push([Math.cos(a) * r, Math.sin(a) * r, R * 0.0072 * tone]); } lines.push(l); } engrave(g, lines);
        });
        return { end, cues: [{ t: T.close, fn: () => sound('rank') }], draw(t) {
          c.globalAlpha = 1; c.fillStyle = BLACK; c.fillRect(0, 0, w, h); const k = both(seg(t, T.cut, T.close - T.cut)), lit = t - T.close;
          sky(c, out3(seg(t, 0, 1)), -0.25 * (1 - out3(seg(t, 0, 2))), 1); c.fillStyle = BLACK; c.beginPath(); c.arc(cx, cy, R * 1.5, 0, TAU); c.fill(); graduated(c, cx, cy, R * 0.945, R * 1.05, k, { n: 144, big: 12, alpha: 0.95 });
          if (k > 0) { c.save(); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R * 1.05, start, start + TAU * k); c.stroke(); c.restore(); }
          if (k > 0 && k < 1) {
            const a = start + TAU * k; c.save(); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath();
            for (const [u, d, v, l] of chips) { const age = (k - u) * 1.05; if (age <= 0 || age > 0.32) continue; const b = start + TAU * u, g = 1 - age / 0.32, dir = b + d, x = cx + Math.cos(b) * R * 1.05 + Math.cos(dir) * v * age, y = cy + Math.sin(b) * R * 1.05 + Math.sin(dir) * v * age + 160 * age * age; c.moveTo(x, y); c.quadraticCurveTo(x + l * g, y - l * g, x + l * g, y + l * 0.4 * g); }
            c.stroke(); c.restore(); star(c, cx + Math.cos(a) * R * 1.05, cy + Math.sin(a) * R * 1.05, 20, INK, 0.05);
          }
          if (lit > 0) {
            // flames run from the head of the ring down both sides and meet below
            c.save(); c.translate(cx, cy); c.fillStyle = INK; c.strokeStyle = INK; const flame = i => { const q = i > flames / 2 ? flames - i : i, g = over(seg(lit, 0.04 + q * 0.03, 0.4)); return [start + i * TAU / flames, R * (1.075 + (i % 4 === 0 ? 0.42 : i % 2 === 0 ? 0.27 : 0.14) * g), i % 4 === 0 ? 0.066 : i % 2 === 0 ? 0.05 : 0.03, g]; }, f = R * 1.075;
            c.beginPath(); for (let i = 0; i < flames; i++) { const [a, tip, wide, g] = flame(i); if (g <= 0 || i === 0) continue; c.moveTo(Math.cos(a) * tip, Math.sin(a) * tip); c.lineTo(Math.cos(a - wide) * f, Math.sin(a - wide) * f); c.lineTo(Math.cos(a) * f, Math.sin(a) * f); c.closePath(); } c.fill();
            c.lineWidth = 0.8; c.globalAlpha = 0.9; c.beginPath(); for (let i = 1; i < flames; i++) { const [a, tip, wide, g] = flame(i); if (g <= 0) continue; for (const q of [0.4, 0.75, 1.1]) { c.moveTo(Math.cos(a) * tip, Math.sin(a) * tip); c.lineTo(Math.cos(a + wide * q) * f, Math.sin(a + wide * q) * f); } } c.stroke();
            c.globalAlpha = out3(seg(lit, 0.1, 0.6)); put(c, inner, -R * 1.05, -R * 1.05); c.strokeStyle = INK; for (let i = 0; i < 3; i++) { const q = seg(lit, i * 0.07, 0.8); if (q <= 0 || q >= 1) continue; c.globalAlpha = 1 - q; c.lineWidth = (3.4 - i) * (1 - q) + 0.3; c.beginPath(); c.arc(0, 0, R * (1.1 + out3(q) * (1.5 - i * 0.3)), 0, TAU); c.stroke(); } c.restore();
            // one star for each rank reached, on the lower rim; the newest is the red one at the head
            for (let i = 0; i < stars - 1; i++) { const a = Math.PI / 2 + ((stars - 2) / 2 - i) * 0.23, q = over(seg(lit, 0.75 + i * 0.07, 0.3)), x = cx + Math.cos(a) * R * 0.997, y = cy + Math.sin(a) * R * 0.997; if (q <= 0) continue; bigStar(c, x, y, R * 0.085 * q + 3.5, BLACK); c.fillStyle = BLACK; c.beginPath(); c.arc(x, y, R * 0.06, 0, TAU); c.fill(); star(c, x, y, R * 0.085 * q, INK, 0.16); }
            const q = seg(lit, 0, 0.5), r = R * 0.2 * over(clamp(q * 1.2)) * (1 + 1.1 * Math.sin(Math.PI * q) * (1 - q)), y = cy - R * 1.06, fl = Math.pow(1 - seg(lit, 0, 0.45), 1.6);
            if (fl > 0) { c.save(); c.globalAlpha = Math.min(1, fl * 1.5); c.translate(cx, y); c.fillStyle = INK; c.beginPath(); const l = w * 0.55 * out5(seg(lit, 0, 0.12)), e = 5 * fl + 0.3; c.moveTo(l, 0); c.lineTo(0, e); c.lineTo(-l, 0); c.lineTo(0, -e); c.moveTo(0, l * 0.7); c.lineTo(e, 0); c.lineTo(0, -l * 0.7); c.lineTo(-e, 0); c.fill(); c.restore(); }
            bigStar(c, cx, y, r + 5, BLACK); c.fillStyle = BLACK; c.beginPath(); c.arc(cx, y, r * 0.6, 0, TAU); c.fill(); bigStar(c, cx, y, r, RED);
          }
          show(head, out3(seg(t, 0.05, 0.4))); show(below, out3(seg(t, T.close + 0.8, 0.4))); const a = both(seg(t, T.close + 0.12, 0.7)); word.style.opacity = a > 0 ? '1' : '0'; word.style.clipPath = a >= 1 ? '' : `inset(-10% ${((1 - a) * 50).toFixed(2)}% -10% ${((1 - a) * 50).toFixed(2)}%)`;
        } };
      },
    });
  }

  // ---------- badge ----------
  let badges = Promise.resolve();
  function badge(o) {
    o = o || {}; const name = o.name ? String(o.name) : ''; if (!name) return Promise.resolve();
    const p = badges.then(() => new Promise(whenFree)).then(() => new Promise(done => {
      styles(); const still = reduced() || frozen(), box = el('div', 'gp-badge'), cv = el('canvas'), text = el('div'); box.setAttribute('role', 'status'); cv.setAttribute('aria-hidden', 'true'); text.append(el('b', '', name)); if (o.how) text.append(el('span', '', o.how)); box.append(cv, text); document.body.appendChild(box);
      const { c } = surface(cv, 56, 56), medal = t => {
        c.clearRect(0, 0, 56, 56); graduated(c, 28, 28, 21.5, 26, both(seg(t, 0.15, 0.7)), { n: 60, big: 5, alpha: 0.95 }); const lines = []; for (let i = 0; i < 5; i++) { const l = [], r = 19.5 - i * 1.9; for (let k = 0; k <= 60; k++) { const a = k * TAU / 60; l.push([28 + Math.cos(a) * r, 28 + Math.sin(a) * r, 0.62 * clamp(0.3 + 0.7 * Math.cos(a - 0.85)) * out3(seg(t, 0.35 + i * 0.05, 0.4))]); } lines.push(l); } engrave(c, lines);
        const k = seg(t, 0.75, 0.45), r = 15 * over(k) * (1 + 0.9 * Math.sin(Math.PI * k) * (1 - k)); bigStar(c, 28, 28, r + 2.5, BLACK); bigStar(c, 28, 28, r, INK, (1 - k) * 0.8);
      };
      let over_ = false, timer = 0; const leave = () => { if (over_) return; over_ = true; clearTimeout(timer); box.classList.remove('gp-on'); setTimeout(() => { box.remove(); done(); }, still ? 0 : 420); };
      box.addEventListener('click', leave); void box.offsetWidth; box.classList.add('gp-on'); timer = setTimeout(leave, 4000 + (still ? 0 : 300));
      if (still) medal(frozen() ? api.freeze : 9); else { let first = 0; const f = now => { if (over_) return; first = first || now; const t = (now - first) / 1000; medal(t); if (t < 1.3) requestAnimationFrame(f); }; requestAnimationFrame(f); }
    }));
    badges = p.catch(() => {}); return p;
  }

  // ---------- intro ----------
  function intro(host) {
    if (!host || !host.appendChild) return Promise.resolve();
    return fontReady().then(() => new Promise(done => {
      const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight, cv = el('canvas'); cv.style.cssText = 'display:block;width:100%;height:100%'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Gym'); host.appendChild(cv);
      const { c, dpr } = surface(cv, w, h), cx = w / 2, cy = h * 0.46, R = Math.min(w * 0.19, h * 0.16, 132), gap = R * 1.5, end = 1.6, sky = makeHeavens(w, h, cx, cy, R * 1.75, 5);
      const s = R * 0.94, L = { s, up: s * 0.8, down: s * 0.24, parts: [{ text: 'GYM', size: s, x: 0, main: true }] }; { const m = document.createElement('canvas').getContext('2d'); m.font = `700 ${s}px ${SERIF}`; L.w = m.measureText('GYM').width; }
      const face = solid(L, dpr), dark = halo(L, dpr), shadow = shade(L, dpr), lay = sheet(L, dpr), nx = cx - L.w / 2 - PAD, ny = cy + s * 0.35 - L.up - PAD;
      const plateDisc = sprite(R * 2.1, R * 2.1, dpr, g => { g.translate(R * 1.05, R * 1.05); const lines = []; for (let r = R * 0.8, i = 0; r > R * 0.2; r -= R / 21, i++) { const l = []; for (let k = 0; k <= 110; k++) { const a = k * TAU / 110; l.push([Math.cos(a) * r, Math.sin(a) * r, R / 21 * (0.07 + 0.3 * clamp(0.18 + 0.82 * Math.cos(a + 2.25)))]); } lines.push(l); } engrave(g, lines); g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, R * 0.14, 0, TAU); g.stroke(); });
      function draw(t) {
        c.globalAlpha = 1; c.fillStyle = BLACK; c.fillRect(0, 0, w, h); sky(c, out3(seg(t, 0.55, 0.9)), -0.2 * (1 - out3(seg(t, 0.4, 1.2))), 0.9);
        const bar = out3(seg(t, 0, 0.5)), half = (gap + R * 1.0) * bar, line = []; for (let i = 0; i <= 50; i++) { const u = i / 50 * 2 - 1; line.push([cx + u * half, cy, 2.5 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 6)), 0.5) * (0.65 + 0.35 * Math.cos(u * 9)) + 0.3]); }
        engrave(c, [line]); if (bar < 1) for (const d of [-1, 1]) star(c, cx + d * half, cy, 20 * (1 - bar) + 5, INK, 0.05);
        // the plates: first seen from the edge, then they turn to us and are two heavens
        for (const d of [-1, 1]) {
          const cut = out3(seg(t, 0.22, 0.36)), turn = both(seg(t, 0.55, 0.62)), sq = mix(0.1, 1, Math.sin(turn * Math.PI / 2)), x = cx + d * gap; if (cut <= 0) continue;
          c.save(); c.translate(x, cy); c.scale(sq, cut); c.fillStyle = BLACK; c.beginPath(); c.arc(0, 0, R * 1.04, 0, TAU); c.fill();
          if (turn < 0.1) { c.fillStyle = INK; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); }
          c.save(); if (turn < 0.1) c.globalAlpha = 0; c.rotate(d * (1 - turn) * 1.6); put(c, plateDisc, -R * 1.05, -R * 1.05); graduated(c, 0, 0, R * 0.89, R, 1, { n: 90, big: 15, alpha: 1 }); c.restore();
          c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, R * 1.04, 0, TAU); c.stroke(); c.restore();
          // the smaller plates outside slide into the large one
          const k = 1 - both(seg(turn, 0, 0.5)); if (k > 0) engrave(c, [[0.26, 0.74], [0.46, 0.48]].map(([dx, hh], i) => { const q = out3(seg(t, 0.32 + i * 0.09, 0.3)) * hh * R, X = x + d * dx * R * k, W = R * 0.07 * k; return [[X, cy - q, W * 0.3], [X, cy - q * 0.86, W], [X, cy + q * 0.86, W], [X, cy + q, W * 0.3]]; }));
        }
        const p = seg(t, 0.72, 0.55); if (p > 0) {
          c.save(); const half = (dark.w / 2) * out3(seg(p, 0, 0.5)); c.beginPath(); c.rect(cx - half, ny, half * 2, dark.h); c.clip(); c.fillStyle = BLACK; c.fillRect(nx + PAD, cy - 5, L.w, 10); put(c, dark, nx, ny); c.restore(); const wipe = out3(seg(t, 1.12, 0.36)); if (wipe > 0) { c.save(); c.beginPath(); c.rect(nx, ny, shadow.w, shadow.h * wipe); c.clip(); put(c, shadow, nx, ny); c.restore(); }
          if (p < 1) { const g = lay.c, step = 2.8; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, lay.w, lay.h); g.fillStyle = INK; g.beginPath(); for (let v = 0; v < lay.h; v += step) { const k = out3(seg(p, Math.abs(v / lay.h - 0.5) * 0.8, 0.6)); if (k > 0) g.rect(0, v + step * (1 - k) / 2, lay.w, step * k * 1.05); } g.fill(); g.globalCompositeOperation = 'destination-in'; put(g, face, 0, 0); put(c, lay, nx, ny); } else put(c, face, nx, ny);
        }
        const k = seg(t, 1.12, 0.42); if (k > 0) { const y = cy - R * 1.34, r = R * 0.17 * over(k) * (1 + 1.3 * Math.sin(Math.PI * k) * (1 - k)); bigStar(c, cx, y, r, INK, (1 - k) * 0.8); }
      }
      let over_ = false; const stop = () => { if (!over_) { over_ = true; host.removeEventListener('pointerdown', stop); done(); } };
      if (frozen()) { draw(api.freeze); return; }
      host.addEventListener('pointerdown', stop); const safe = setTimeout(stop, 4000);
      if (reduced()) { draw(end); setTimeout(stop, 500); return; }
      let t = 0, last = 0; const f = now => { if (over_) return; t += last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; try { draw(Math.min(t, end)); } catch (e) { console.error('GymParty', e); t = end; } if (t < end) requestAnimationFrame(f); else { clearTimeout(safe); stop(); } }; requestAnimationFrame(f);
    }));
  }

  const api = { record, finish, rank, badge, intro, freeze: null, _like: likeWhat };
  window.GymParty = api;
})();
