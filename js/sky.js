/* GymSky: a living star map of the person's strength, engraved white on black.
   Two hemispheres: "Push" is the lifter, "Pull" the archer. Every exercise is a star that grows with its weight.

   const sky = GymSky.mount(el, { exercises, workouts, onPick })   // el gives width and height
   sky.update({ exercises, workouts })   sky.focus(id)   sky.destroy()

   First tap on a star flies to it and opens its label, a second tap (or a tap on the label) calls onPick(id).
   World units: a hemisphere has radius 100, y points down. Pixels are CSS pixels, the canvas is scaled by dpr. */
(function () {
  'use strict';

  var INK = '#f6f4ef', SOFT = '#aaa7a0', RED = '#ff3b30';
  var SERIF = 'Lora, Georgia, serif', SANS = '"Instrument Sans", system-ui, sans-serif';
  var TAU = Math.PI * 2, WEEK = 7 * 864e5, GAP = 103;
  var DAYS = ['push', 'pull'];
  var TITLE = { push: 'Push', pull: 'Pull' }, FIGURE = { push: 'Der Stemmer', pull: 'Der Bogenschütze' };
  var CX = { push: -GAP, pull: GAP };

  /* ---------- the two constellations ----------
     nodes: points of the drawing. A star that has its fixed place sits on one of them, a node without a star is a small dot.
     free: further places for new exercises, in the order they look best. */
  var MAP = {
    push: {
      nodes: { globeL: [-59.1, -52.7], handL: [-27.5, -52.6], handR: [26.9, -52.3], globeR: [58.6, -52.2], elbL: [-20.7, -32.5], elbR: [21, -31.9], head: [.5, -28.8],
        chest: [-1.3, -5.8], hip: [-1.4, 16.5], kneeF: [-30.6, 28.1], footF: [-38.4, 53.5], kneeB: [12.6, 44.4], footB: [36.6, 50.4] },
      home: { seitenheben: ['globeL', 'B'], schulterpresse: ['globeR', 'B'], trizeps_oben: ['elbL', 'L'], trizeps_unten: ['elbR', 'R'], trizeps_ueberkopf: ['head', 'T'],
        butterfly: ['chest', 'R'], brustpresse: ['hip', 'R'], brustpresse_liegend: ['kneeF', 'L'], brustpresse_vertikal: ['footB', 'R'] },
      lines: ['globeL handL handR globeR', 'handL elbL chest elbR handR', 'head chest hip kneeF footF', 'hip kneeB footB'],
      run: 'footF kneeF hip chest elbR handR globeR',
      free: ['footF', 'handR', 'kneeB', 'handL', [-66, 4], [66, 8], [-64, 32], [62, 28], [-46, -10], [46, -8], [0, -74], [-4, 70], [-34, -76], [36, -76], [-40, 76], [42, 72]]
    },
    pull: {
      nodes: { tipT: [23.7, -79.1], upper: [41.5, -47.6], grip: [45.9, -16.4], lower: [41.5, 14.8], tipB: [23.7, 46.2], arrow: [70, -17.2], draw: [-10.6, -17.3], elb: [-35.7, -25.1],
        chest: [-9.9, 3.5], hip: [-9.5, 26.9], kneeF: [24.1, 28.7], footF: [30.5, 58.2], kneeB: [-23.5, 58.9], footB: [-49.9, 54.2] },
      home: { latzug: ['tipT', 'L'], curls_seil: ['upper', 'R'], curls_stange: ['arrow', 'T'], curls_maschine: ['lower', 'R'], rudern_eng: ['draw', 'TR'], butterfly_reverse: ['elb', 'L'],
        rueckenstrecker: ['chest', 'L'], ab_crunch: ['hip', 'L'], kettlebell_seite: ['footB', 'T'], trow: ['footF', 'R'] },
      lines: ['tipT upper grip lower tipB', 'tipT draw tipB', 'draw grip arrow', 'draw elb chest', 'chest hip kneeF footF', 'hip kneeB footB'],
      run: 'footB kneeB hip chest elb draw grip arrow',
      free: ['kneeB', 'grip', 'kneeF', 'tipB', [-62, 4], [-58, -44], [66, 36], [-24, -58], [-70, 28], [70, -50], [-62, -14], [0, 78], [-46, -68], [58, 60], [-40, 76], [-6, -82]]
    }
  };

  /* ---------- small helpers ---------- */
  function bare() { return Object.create(null); }             // a map that has no names of its own
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function inOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function backOut(t) { t = clamp(t, 0, 1) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hit(a, b, pad) { pad = pad || 0; return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad; }
  function num(v) { return typeof v === 'number' && isFinite(v) && v > 0 ? v : null; }
  function kgText(kg, pair) { var n = (Math.round(kg * 100) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }); return (pair ? '2 × ' : '') + n + ' kg'; }
  var MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function dayText(ms, now) {
    var a = new Date(ms), b = new Date(now), n = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
    if (n === 0) return 'heute'; if (n === 1) return 'gestern'; if (n > 1 && n < 8) return 'vor ' + n + ' Tagen';
    return 'am ' + a.getDate() + '. ' + MONTHS[a.getMonth()] + (a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : '');
  }
  function segHitsRect(ax, ay, bx, by, r) {
    var t0 = 0, t1 = 1, dx = bx - ax, dy = by - ay, p = [-dx, dx, -dy, dy], q = [ax - r.x, r.x + r.w - ax, ay - r.y, r.y + r.h - ay];
    for (var i = 0; i < 4; i++) { if (p[i] === 0) { if (q[i] < 0) return false; } else { var t = q[i] / p[i]; if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
    return true;
  }

  /* ---------- the engraved figures: strokes that swell and thin ---------- */
  var figures = null;
  function decodeFigures() {
    if (figures) return figures; figures = {};
    var A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', T = {}; for (var i = 0; i < 64; i++) T[A[i]] = i;
    DAYS.forEach(function (d) {
      figures[d] = FIG[d].split(' ').map(function (s) {
        var x = [(T[s[1]] * 64 + T[s[2]] - 1200) / 10], y = [(T[s[3]] * 64 + T[s[4]] - 1200) / 10], w = [T[s[5]] / 63 * 1.2], i, n;
        for (i = 6; i < s.length; i += 3) { n = x.length - 1; x.push(x[n] + (T[s[i]] - 32) / 10); y.push(y[n] + (T[s[i + 1]] - 32) / 10); w.push(T[s[i + 2]] / 63 * 1.2); }
        n = x.length; var nx = [], ny = [];
        for (i = 0; i < n; i++) { var a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = x[b] - x[a], dy = y[b] - y[a], l = Math.hypot(dx, dy) || 1; nx.push(-dy / l); ny.push(dx / l); }
        return { odd: s[0] === '1', x: x, y: y, w: w, nx: nx, ny: ny, n: n };
      });
    });
    DAYS.forEach(function (d) { var o = cover[d] = new Uint8Array(64 * 64); figures[d].forEach(function (s) { for (var i = 0; i < s.n; i++) o[(Math.round(s.y[i] / 4) + 32) * 64 + Math.round(s.x[i] / 4) + 32] = 1; }); });
    return figures;
  }
  var cover = {};
  function covered(day, r, z) { var o = cover[day], n = 0, c = 0; if (!o) return 0; for (var x = Math.round((r.x / z - CX[day]) / 4), x1 = (r.x + r.w) / z - CX[day]; x * 4 <= x1; x++) for (var y = Math.round(r.y / z / 4); y * 4 <= (r.y + r.h) / z; y++) { n++; if (x > -33 && x < 32 && y > -33 && y < 32 && o[(y + 32) * 64 + x + 32]) c++; } return n ? c / n : 0; }
  function traceFigure(g, day, z, ox, oy, box) {
    var st = decodeFigures()[day], thin = z < 1.35, gain = z > 2.6 ? Math.pow(2.6 / z, .35) : 1, i, j;
    g.beginPath();
    for (i = 0; i < st.length; i++) {
      var s = st[i]; if (thin && s.odd) continue;
      var x0 = s.x[0] * z + ox, y0 = s.y[0] * z + oy, reach = 60 * z; if (x0 < box.x - reach || x0 > box.x + box.w + reach || y0 < box.y - reach || y0 > box.y + box.h + reach) continue;
      for (j = 0; j < s.n; j++) { var h = Math.max(.16, s.w[j] * z * gain * (thin ? .75 : .5)), px = s.x[j] * z + ox + s.nx[j] * h, py = s.y[j] * z + oy + s.ny[j] * h; j ? g.lineTo(px, py) : g.moveTo(px, py); }
      for (j = s.n - 1; j >= 0; j--) { h = Math.max(.16, s.w[j] * z * gain * (thin ? .75 : .5)); g.lineTo(s.x[j] * z + ox - s.nx[j] * h, s.y[j] * z + oy - s.ny[j] * h); }
      g.closePath();
    }
    g.fill();
  }

  /* ---------- the plate: graduated ring, celestial circles, figure, curved title ---------- */
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
  function ticks(g, x, y, r, len, n, w) { if (r < 1) return; var c = TAU * r / n; g.lineWidth = len; g.setLineDash([w, c - w]); g.lineDashOffset = w / 2; circle(g, x, y, r); g.setLineDash([]); g.lineDashOffset = 0; }
  function drawPlate(g, z, ox, oy, box) {
    DAYS.forEach(function (day) {
      var cx = CX[day] * z + ox, cy = oy, R = 100 * z, k = clamp(z / 2.2, .5, 1.6), i;
      if (cx + R * 1.5 < box.x || cx - R * 1.5 > box.x + box.w) return;
      g.strokeStyle = INK;
      // echoes of the ring in the outer sky
      g.save(); g.beginPath(); g.rect(box.x, box.y, box.w, box.h); DAYS.forEach(function (d) { g.moveTo(CX[d] * z + ox + 100 * z, oy); g.arc(CX[d] * z + ox, oy, 100 * z, 0, TAU, true); }); g.clip('evenodd');
      [[107, .26], [116, .19], [128, .13], [143, .09]].forEach(function (q, n) { g.globalAlpha = q[1]; g.lineWidth = .7; circle(g, cx, cy, q[0] * z); if (!n) ticks(g, cx, cy, q[0] * z + 2, 3, 72, .8); });
      g.restore();
      // stereographic net of the sky
      g.save(); g.beginPath(); g.arc(cx, cy, 95 * z, 0, TAU); g.clip(); g.lineWidth = .7; g.globalAlpha = .17; R = 95 * z; circle(g, cx, cy, 0.01);
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      for (i = 20; i < 90; i += 20) { var f = i * Math.PI / 180, q = R / Math.sin(f), r = R / Math.tan(f); circle(g, cx, cy - q, r); circle(g, cx, cy + q, r); }
      for (i = 22.5; i < 90; i += 22.5) { f = i * Math.PI / 180; q = R * Math.tan(f); r = R / Math.cos(f); circle(g, cx - q, cy, r); circle(g, cx + q, cy, r); }
      // the ecliptic, a graduated great circle
      f = 23.4 * Math.PI / 180; var side = day === 'push' ? 1 : -1; q = R / Math.tan(f); r = R / Math.sin(f); g.globalAlpha = .34; circle(g, cx + side * q * Math.sin(.5), cy - q * Math.cos(.5), r); ticks(g, cx + side * q * Math.sin(.5), cy - q * Math.cos(.5), r + 2.2 * k, 3.4 * k, Math.round(TAU * r / (4.2 * k)), .7);
      g.restore(); R = 100 * z;
      // ring: heavy line, scale of black and white, degrees
      g.globalAlpha = .95; g.lineWidth = 1.5 * k; circle(g, cx, cy, R); g.globalAlpha = .7; g.lineWidth = .7; circle(g, cx, cy, 98.3 * z); circle(g, cx, cy, 96.9 * z);
      g.globalAlpha = .85; var c = TAU * 97.6 * z / 72; g.lineWidth = 1.4 * z; g.setLineDash([c, c]); circle(g, cx, cy, 97.6 * z); g.setLineDash([]);
      g.globalAlpha = .55; if (z > 1.3) ticks(g, cx, cy, 96.3 * z, 1.2 * z, 360, .7); g.globalAlpha = .8; ticks(g, cx, cy, 95.9 * z, 2 * z, 72, .8); g.globalAlpha = .95; ticks(g, cx, cy, 95.4 * z, 3 * z, 12, 1.3 * k);
      // figure
      g.fillStyle = INK; g.globalAlpha = z < 1.35 ? .74 : z > 3.4 ? .56 : .66; traceFigure(g, day, z, cx, cy, box);
      // title along the ring
      if (z > 1.35) curvedTitle(g, day, cx, cy, 89.5 * z, clamp(8.2 * z, 17, 30));
      g.globalAlpha = 1;
    });
  }
  function titleSpan(g, day, size) { g.font = '700 ' + size + 'px ' + SERIF; var a = g.measureText(TITLE[day]).width; g.font = 'italic 500 ' + size * .82 + 'px ' + SERIF; return a + size * .9 + g.measureText(FIGURE[day]).width; }
  function curvedTitle(g, day, cx, cy, r, size) {
    var total = titleSpan(g, day, size), a = Math.PI / 2 + total / 2 / r; g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    function run(text, font, alpha) { g.font = font; g.globalAlpha = alpha; var last = 0; for (var i = 1; i <= text.length; i++) { var w = g.measureText(text.slice(0, i)).width, m = (last + w) / 2, th = a - m / r; g.save(); g.translate(cx + Math.cos(th) * r, cy + Math.sin(th) * r); g.rotate(th - Math.PI / 2); g.fillText(text[i - 1], 0, 0); g.restore(); last = w; } a -= last / r; }
    g.fillStyle = INK; run(TITLE[day], '700 ' + size + 'px ' + SERIF, 1);
    var th = a - size * .45 / r; g.save(); g.translate(cx + Math.cos(th) * (r - size * .3), cy + Math.sin(th) * (r - size * .3)); spark(g, size * .24, size * .06); g.restore(); a -= size * .9 / r;
    run(FIGURE[day], 'italic 500 ' + size * .82 + 'px ' + SERIF, .82); g.restore();
  }
  function spark(g, r, b) { g.beginPath(); for (var i = 0; i < 8; i++) { var q = i * Math.PI / 4, l = i % 2 ? b * 1.4 : r; g.lineTo(Math.cos(q) * l, Math.sin(q) * l); } g.closePath(); g.fill(); }

  /* ---------- a star, drawn like the stars of an old atlas: every ray half light, half dark ---------- */
  function ray(g, ang, len, base, split) {
    var c = Math.cos(ang), s = Math.sin(ang), tx = c * len, ty = s * len, a = ang + .72, b = ang - .72, ax = Math.cos(a) * base, ay = Math.sin(a) * base, bx = Math.cos(b) * base, by = Math.sin(b) * base;
    if (!split) { g.beginPath(); g.moveTo(ax, ay); g.lineTo(tx, ty); g.lineTo(bx, by); g.lineTo(0, 0); g.closePath(); g.fill(); return; }
    var col = g.fillStyle; g.beginPath(); g.moveTo(0, 0); g.lineTo(tx, ty); g.lineTo(bx, by); g.closePath(); g.fillStyle = '#000'; g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(tx, ty); g.lineTo(ax, ay); g.closePath(); g.fill();
  }
  function starShape(g, L, m, col, t, ph, burn) {
    var i, split = L > 13, fl = function (i, a) { return 1 + a * Math.sin(t * 1.9 + ph + i * 1.7) * Math.sin(t * .83 + ph * 2 + i); };
    g.fillStyle = '#000'; g.globalAlpha *= .82; g.beginPath(); g.arc(0, 0, Math.max(5.5, L * .56), 0, TAU); g.fill(); g.globalAlpha /= .82;
    g.fillStyle = col; g.strokeStyle = col; g.lineJoin = 'round';
    if (m > .3 || burn) {                         // fine lines between the rays, longer and shorter
      var n = burn ? 48 : m > .7 ? 40 : 24, r0 = L * .24; g.lineWidth = Math.max(.6, L * .018); g.beginPath();
      for (i = 0; i < n; i++) { var q = i * TAU / n, r1 = L * (i % 2 ? .40 : .52) * (burn ? 1.05 + .22 * Math.sin(t * 5.2 + i * 2.4 + ph) * Math.sin(t * 3.1 + i) : fl(i, .08)); g.moveTo(Math.cos(q) * r0, Math.sin(q) * r0); g.lineTo(Math.cos(q) * r1, Math.sin(q) * r1); }
      g.stroke();
    }
    g.lineWidth = Math.max(.6, L * .022);
    if (m > .12) for (i = 0; i < 4; i++) ray(g, Math.PI / 4 + i * Math.PI / 2, L * .56 * fl(i + 4, .07), L * .13, split);
    for (i = 0; i < 4; i++) ray(g, i * Math.PI / 2, L * fl(i, burn ? .1 : .06), L * (m > .12 ? .15 : .2), split);
  }

  /* ================================================================ mount */
  function mount(el, opts) {
    opts = opts || {};
    injectStyle();
    var doc = el.ownerDocument, onPick = typeof opts.onPick === 'function' ? opts.onPick : function () {};
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    if (el.clientHeight < 80) el.style.height = '480px';
    var root = doc.createElement('div'); root.className = 'gsky';
    var cv = doc.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); root.appendChild(cv); var g = cv.getContext('2d', { alpha: false }) || cv.getContext('2d');
    var list = doc.createElement('div'); list.className = 'gsky-list'; list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Sternkarte deiner Übungen'); root.appendChild(list);
    var ARROW = '<svg viewBox="8 0 26 12" width="26" height="12" aria-hidden="true"><path d="M8 6h23M25.5 1 32 6l-6.500 5" fill="none" stroke="currentColor" stroke-width="1.300"/></svg>';
    function hud(cls, label, html) { var b = doc.createElement('button'); b.type = 'button'; b.className = 'gsky-b ' + cls; b.setAttribute('aria-label', label); b.innerHTML = html; root.appendChild(b); return b; }
    var bAll = hud('gsky-all', 'Ganze Karte zeigen', '<svg viewBox="0 0 34 20" width="34" height="20" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.300"><circle cx="9.200" cy="10" r="7.800"/><circle cx="24.800" cy="10" r="7.800"/></g><path d="M9.200 5.500l1 3.500 3.500 1-3.500 1-1 3.500-1-3.500-3.500-1 3.500-1zM24.800 5.500l1 3.500 3.500 1-3.500 1-1 3.500-1-3.500-3.500-1 3.500-1z" fill="currentColor"/></svg>');
    var bNext = hud('gsky-next', 'Zum Sternbild Pull', '<span>Pull</span>' + ARROW), bPrev = hud('gsky-prev', 'Zum Sternbild Push', ARROW + '<span>Push</span>');
    var bBack = hud('gsky-back', 'Zurück zum Sternbild', '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" fill="none" stroke="currentColor" stroke-width="1.500"/></svg>');
    el.appendChild(root);

    var W = 0, H = 0, dpr = 1, dprCap = opts.dpr || 2.5, zHome = 2.4, zAll = 1, wide = false, allY = 0;
    var cam = { x: CX.push, y: 0, z: 2 }, flight = null, snap = null, vel = { x: 0, y: 0 }, layers = [], kept = [], stars = [], byId = bare(), slots = { push: bare(), pull: bare() };
    var sel = null, selAt = 0, cart = 0, cartBox = null, now = Date.now(), T = 0, amb = 0, intro = 0, born = false, focusK = 0;
    var raf = 0, last = 0, visible = false, dead = false, idleUntil = 0, labelsAt = 0, labelsZ = 0, labelsDirty = true, sprites = {}, meteor = null, nextMeteor = 4 + Math.random() * 5, slow = [];
    var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, calm = !!mq.matches;

    /* ---------- data ---------- */
    function setData(d) {
      now = Date.now(); var ex = Array.isArray(d.exercises) ? d.exercises : null, wo = Array.isArray(d.workouts) ? d.workouts : null;
      if (wo) { lastDone = bare(); wo.forEach(function (w) { (w && w.sets || []).forEach(function (s) { if (s && s.at && !(lastDone[s.ex] > s.at)) lastDone[s.ex] = s.at; }); }); }
      if (!ex) { labelsDirty = true; return; }
      var seen = bare(), next = [];
      ex.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); }).forEach(function (e) {
        if (!e || e.id == null || seen[e.id]) return; var id = String(e.id), day = e.day === 'pull' ? 'pull' : 'push', s = byId[id]; seen[id] = 1;
        var kg = num(e.kg), hist = (Array.isArray(e.history) ? e.history : []).filter(function (h) { return h && num(h.kg); }).map(function (h) { return { kg: +h.kg, at: h.at || null }; });
        if (hist.length > 24) hist = [hist[0]].concat(hist.slice(-23));
        var first = hist.length ? hist[0].kg : kg, prev = hist.length ? hist[hist.length - 1].kg : null, gain = kg && first ? kg / first - 1 : 0;
        if (!s) { s = { id: id, ph: hash(id) % 628 / 100, alive: 0, m: 0, red: 0, open: kg ? 0 : 1, la: 0, f: 0, comps: [], burst: 0, fresh: true }; }
        var before = s.kg, grew = !s.fresh && kg && before && kg > before;
        s.name = String(e.name == null ? '' : e.name).replace(/\s+/g, ' ').trim() || 'Übung'; s.day = day; s.pair = !!e.pair; s.kg = kg; s.since = e.since || null; s.hist = kg ? hist : []; s.first = first; s.gain = gain;
        s.isRed = !!(kg && prev && kg > prev && s.since && now - s.since < WEEK && now - s.since > -864e5); s.tm = gain > 0 ? clamp(Math.pow(gain / 1.2, .6), .14, 1) : 0;
        s.comps = s.hist.map(function (h, i) { var o = s.comps[i]; return { kg: h.kg, a: o ? o.a : s.ph + i * TAU / Math.max(2, s.hist.length) + (i % 3 - 1) * .22, b: o ? o.b : s.fresh ? 1 : 0, r: o ? o.r : 0 }; });
        if (grew) { s.burst = 1; if (!calm) meteor = null; } s.fresh = false; next.push(s); byId[id] = s;
      });
      Object.keys(byId).forEach(function (id) { if (!seen[id]) { delete byId[id]; if (sel === id) { sel = null; cart = 0; } } });
      stars = next; place(); links(); mirror(); labelsDirty = true; prefer = prefer || freshest(); now = Date.now(); wake();
    }
    var lastDone = bare(), prefer = null, edges = [], runs = {};
    function freshest() { var b = null; stars.forEach(function (s) { if (s.isRed && (!b || s.since > b.since)) b = s; }); return b ? b.day : null; }

    /* every known id has its own place. Others keep the place they once got, new ones start looking at a place given by their id */
    function place() {
      DAYS.forEach(function (day) {
        var M = MAP[day], used = bare(), mine = stars.filter(function (s) { return s.day === day; }), keep = slots[day], key = function (p) { return typeof p === 'string' ? p : p.join(); };
        Object.keys(keep).forEach(function (id) { if (!byId[id] || byId[id].day !== day) delete keep[id]; });
        mine.forEach(function (s) { var h = M.home.hasOwnProperty(s.id) ? M.home[s.id] : null; if (h) { keep[s.id] = { p: h[0], side: h[1] }; } if (keep[s.id]) used[key(keep[s.id].p)] = 1; });
        mine.forEach(function (s) {
          if (keep[s.id]) return; var F = M.free, half = 8, st = hash(s.id), i, p = null;
          for (i = 0; i < half && !p; i++) { var c = F[(st + i) % half]; if (!used[key(c)]) p = c; }
          for (i = half; i < F.length && !p; i++) if (!used[key(F[i])]) p = F[i];
          for (i = 1; i < 400 && !p; i++) { var r = 84 * Math.sqrt(((i * .618034) + (st % 97) / 97) % 1), a = i * 2.39996 + st % 6, q = [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))]; if (clear(q, i < 200 ? 17 : 11)) p = q; }
          p = p || [st % 120 - 60, (st >> 8) % 120 - 60]; keep[s.id] = { p: p, side: null }; used[key(p)] = 1;
        });
        function clear(q, d) { for (var n in M.nodes) if (Math.hypot(M.nodes[n][0] - q[0], M.nodes[n][1] - q[1]) < d) return false; for (var id in keep) { var p = keep[id].p; if (typeof p !== 'string' && Math.hypot(p[0] - q[0], p[1] - q[1]) < d) return false; } return !(q[1] > 74 && Math.abs(q[0]) < 50); }
        mine.forEach(function (s) { var k = keep[s.id], p = typeof k.p === 'string' ? M.nodes[k.p] : k.p; s.node = typeof k.p === 'string' ? k.p : null; s.x = CX[day] + p[0]; s.y = p[1]; s.side = k.side; });
      });
    }
    function links() {
      edges = []; runs = {};
      DAYS.forEach(function (day) {
        var M = MAP[day], at = {}, n = 0; stars.forEach(function (s) { if (s.day === day && s.node) at[s.node] = s; });
        var pt = function (k) { return at[k] || { x: CX[day] + M.nodes[k][0], y: M.nodes[k][1], dot: true, node: k }; };
        M.lines.forEach(function (l) { var k = l.split(' '); for (var i = 1; i < k.length; i++) edges.push({ a: pt(k[i - 1]), b: pt(k[i]), day: day, i: n++ }); });
        runs[day] = M.run.split(' ').map(pt); runs[day].dots = Object.keys(M.nodes).filter(function (k) { return !at[k]; }).map(pt);
        // stars outside the figure hang on the nearest star by a dotted line, like the "unformed" stars of old atlases
        stars.forEach(function (s) { if (s.day !== day || s.node) return; var b = null, bd = 1e9; Object.keys(M.nodes).forEach(function (k) { var p = pt(k), d = Math.hypot(p.x - s.x, p.y - s.y); if (d < bd) { bd = d; b = p; } }); edges.push({ a: b, b: s, day: day, i: n++, loose: true }); });
      });
    }

    /* the same map as a list of buttons for keyboard and screen reader */
    function mirror() {
      var act = doc.activeElement && list.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-id') : null; list.textContent = '';
      DAYS.forEach(function (day) {
        var ul = doc.createElement('ul'); ul.setAttribute('aria-label', 'Sternbild ' + TITLE[day] + ', ' + FIGURE[day]);
        stars.forEach(function (s) {
          if (s.day !== day) return; var li = doc.createElement('li'), b = doc.createElement('button'); b.type = 'button'; b.setAttribute('data-id', s.id);
          b.textContent = s.name + (s.kg ? ', jetzt ' + kgText(s.kg, s.pair) : ', noch kein Gewicht') + (s.hist.length ? ', am Anfang ' + kgText(s.first, s.pair) : '') + (s.isRed ? ', in den letzten 7 Tagen gesteigert' : '');
          b.addEventListener('focus', function () { var v = true; try { v = b.matches(':focus-visible'); } catch (e) {} if (v) select(s.id); }); b.addEventListener('click', function () { onPick(s.id); });
          li.appendChild(b); ul.appendChild(li); if (act === s.id) requestAnimationFrame(function () { if (!dead) b.focus({ preventScroll: true }); });
        });
        if (ul.firstChild) list.appendChild(ul);
      });
    }

    /* ---------- size and camera ---------- */
    function resize() {
      var w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; var d = Math.min(window.devicePixelRatio || 1, dprCap);
      if (w === W && h === H && d === dpr) return; var firstTime = !W, wasAll = wide || cam.z < zHome * .8; W = w; H = h; dpr = d;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      zAll = Math.min((W - 16) / 406, (H - 16) / 200); zHome = Math.min(1.2 * W / 200, (H - 16) / 200); wide = zAll >= zHome * .84; if (wide) zHome = zAll;
      allY = wide ? 0 : Math.min(34, (H - 200 * zAll) * .10) / zAll; sprites = {}; layers = []; kept = []; labelsDirty = true; flight = snap = null;
      if (firstTime) { var c = homeView(prefer || 'push'); cam = { x: c.x, y: c.y, z: c.z }; if (sel) focusNow(); } else if (sel) { var v = starView(byId[sel]); cam = { x: v.x, y: v.y, z: v.z }; } else { c = wasAll && !wide ? allView() : homeView(near()); cam = { x: c.x, y: c.y, z: c.z }; }
      wake();
    }
    function homeView(day) { return wide ? { x: 0, y: 0, z: zHome } : { x: CX[day], y: 0, z: zHome }; }
    function allView() { return { x: 0, y: allY, z: zAll }; }
    function near() { return cam.x > 0 ? 'pull' : 'push'; }
    function geo() {                                 // where a chosen star and its label sit
      var side = W >= 640, cw = Math.min(W - 32, side ? 330 : 340), R = side ? Math.min(150, H * .27) : Math.min(108, H * .205, W * .27);
      return side ? { side: true, sx: Math.max(R + 60, W / 2 - 150), sy: H / 2, R: R, cw: cw } : { side: false, sx: W / 2, sy: Math.max(R + 28, H * .325), R: R, cw: cw };
    }
    function starView(s) { var q = geo(), z = Math.max(zHome * (wide ? 1.6 : 2), 3.6); return { x: s.x - (q.sx - W / 2) / z, y: s.y - (q.sy - H / 2) / z, z: z }; }
    function bounds(z) {
      var k = mix(1, .3, clamp((z / zHome - 1.1) / .7, 0, 1)), hx = W / 2 / z * k, hy = H / 2 / z * k, X = z < zHome * .98 ? 203 : 203 + (W / 2 / zHome - 100) * (wide ? 0 : 1), b = { x0: -X + hx, x1: X - hx, y0: -104 + hy, y1: 104 - hy };
      if (!wide && z > zHome * .96) { b.x0 = Math.min(b.x0, CX.push); b.x1 = Math.max(b.x1, CX.pull); } if (b.x0 > b.x1) b.x0 = b.x1 = 0;
      if (b.y0 > b.y1) b.y0 = b.y1 = wide ? 0 : allY * smooth((zHome * .9 - z) / (zHome * .9 - zAll)); return b;
    }
    function fly(to, ms, done) {
      snap = null; vel.x = vel.y = 0; bake(to);
      if (calm) { cam.x = to.x; cam.y = to.y; cam.z = to.z; flight = null; labelsDirty = true; wake(); done && done(); return; }
      var far = Math.hypot((to.x - cam.x) * Math.min(cam.z, to.z) / W, (to.y - cam.y) * Math.min(cam.z, to.z) / H); flight = { a: { x: cam.x, y: cam.y, z: cam.z }, b: to, t: 0, d: ms || clamp(560 + far * 330 + Math.abs(Math.log(to.z / cam.z)) * 260, 480, 1250), dip: clamp(far - .7, 0, 1) * .22, done: done }; wake();
    }
    function select(id) { id = String(id); if (!byId[id]) return; if (sel !== id) { sel = id; selAt = performance.now(); cart = 0; } fly(starView(byId[id])); announceHud(); }
    function unselect(go) { sel = null; labelsDirty = true; if (go) fly(homeView(near())); announceHud(); wake(); }
    function focusNow() { var v = starView(byId[sel]); cam = { x: v.x, y: v.y, z: v.z }; layers = []; }
    function announceHud() {
      var all = !wide && cam.z < zHome * .8 && !flight || (flight && flight.b.z < zHome * .8), d = flight ? (flight.b.x > 0 ? 'pull' : 'push') : near(), zoomed = (flight ? flight.b.z : cam.z) > zHome * 1.15;
      show(bAll, !wide && !all && !sel); show(bNext, !wide && !all && !sel && d === 'push'); show(bPrev, !wide && !all && !sel && d === 'pull'); show(bBack, !!sel || wide && zoomed);
    }
    function show(b, v) { if (b._v === v) return; b._v = v; b.classList.toggle('gsky-on', v); b.tabIndex = v ? 0 : -1; if (v) b.removeAttribute('aria-hidden'); else b.setAttribute('aria-hidden', 'true'); }

    /* ---------- the plate as a picture: drawn once per zoom, moved with the camera ---------- */
    function bake(v) {
      var t = layers[layers.length - 1]; if (t && covers(t, v) && Math.abs(t.z / v.z - 1) < .01) return;
      for (var i = 0; i < kept.length; i++) if (kept[i].z === v.z && covers(kept[i], v) && kept[i] !== t) { kept[i].a = layers.length ? 0 : 1; layers = layers.slice(-1).concat(kept[i]); return; }
      var z = v.z, x0 = -246, x1 = 246, y0 = -146, y1 = 146, max = 5.2e6;
      y0 = Math.max(y0, -H / 2 / Math.min(z, zHome) - 6 + Math.min(0, v.y)); y1 = Math.min(y1, H / 2 / Math.min(z, zHome) + 6 + Math.max(0, v.y));
      if ((x1 - x0) * (y1 - y0) * z * z * dpr * dpr > max) { var mx = W / 2 / z * (z > zHome * 1.2 ? 1.45 : 1.9), my = H / 2 / z * 1.4; x0 = Math.max(x0, v.x - mx); x1 = Math.min(x1, v.x + mx); y0 = Math.max(y0, v.y - my); y1 = Math.min(y1, v.y + my); }
      var c = doc.createElement('canvas'); c.width = Math.max(1, Math.ceil((x1 - x0) * z * dpr)); c.height = Math.max(1, Math.ceil((y1 - y0) * z * dpr)); var k = c.getContext('2d'); if (!k) return; k.scale(dpr, dpr);
      drawPlate(k, z, -x0 * z, -y0 * z, { x: 0, y: 0, w: c.width / dpr, h: c.height / dpr });
      t = { cv: c, z: z, x0: x0, y0: y0, x1: x1, y1: y1, a: layers.length ? 0 : 1 }; layers = layers.slice(-1).concat(t); if (z === zHome || z === zAll) kept.push(t);   // the two resting views are kept, the way back costs nothing
    }
    function covers(l, v) { var hx = W / 2 / v.z, hy = H / 2 / v.z; return v.x - hx > l.x0 - .5 && v.x + hx < l.x1 + .5 && (v.y - hy > l.y0 - .5 || l.y0 < -103) && (v.y + hy < l.y1 + .5 || l.y1 > 103) || (l.x0 <= -240 && l.x1 >= 240 && l.y0 < -103 && l.y1 > 103); }
    function putPlate(l) { var s = cam.z / l.z, x = (l.x0 - cam.x) * cam.z + W / 2, y = (l.y0 - cam.y) * cam.z + H / 2; if (Math.abs(s - 1) < .002) { x = Math.round(x * dpr) / dpr; y = Math.round(y * dpr) / dpr; s = 1; } g.drawImage(l.cv, x, y, l.cv.width / dpr * s, l.cv.height / dpr * s); }

    /* ---------- names of the stars ---------- */
    function starL(s) { return (7.5 + 20 * s.m) * (W >= 760 ? 1.12 : 1); }
    function zoomK() { return Math.pow(cam.z / zHome, cam.z > zHome ? .5 : .62); }
    function extent(s, k) { return k * Math.max(starL(s) * .8, s.comps.length ? ringR(s) + 3 : 0, 6); }
    function ringR(s) { return starL(s) * .58 + 5; }
    function wrap(text, font, max, lines) {
      g.font = font; var words = text.replace(/ ([\/&+–-]) /g, '\u00a0$1 ').split(' '), out = [], cur = '', cut = false;
      words.forEach(function (w) { while (g.measureText(w).width > max) { var n = w.length - 1; while (n > 1 && g.measureText(w.slice(0, n) + '-').width > max) n--; if (cur) { out.push(cur); cur = ''; } out.push(w.slice(0, n) + '-'); w = w.slice(n); } var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; });
      if (cur) out.push(cur); if (out.length > lines) { out = out.slice(0, lines); cut = true; } if (cut) { var l = out[lines - 1]; while (l.length > 1 && g.measureText(l + '…').width > max) l = l.slice(0, -1); out[lines - 1] = l.replace(/[\s-]+$/, '') + '…'; }
      var wd = 0; out.forEach(function (l) { wd = Math.max(wd, g.measureText(l).width); }); return { lines: out, w: wd };
    }
    function balanced(text, font, max, lines) { var a = wrap(text, font, max, lines); if (a.lines.length < 2) return a; for (var m = max - 8; m > 56; m -= 8) { var b = wrap(text, font, m, lines); if (b.lines.length > a.lines.length || b.lines[b.lines.length - 1].slice(-1) === '…' || b.lines.some(function (l) { return /[^\s]-$/.test(l) && text.indexOf(l) < 0; })) break; a = b; } return a; }
    function sprite(s, wideLine, al) {
      var size = W >= 760 ? 14 : 13, red = s.isRed, key = [s.name, red ? kgText(s.kg, s.pair) : '', s.kg ? 1 : 0, wideLine, al, size].join('|'); if (sprites[key]) return sprites[key];
      var font = '500 ' + size + 'px ' + SANS, t = balanced(s.name, font, wideLine ? 150 : 104, wideLine ? 2 : 3), lh = Math.round(size * 1.18), kg = red ? kgText(s.kg, s.pair) : null, w = t.w, P = 5, row1 = wideLine === 2 && kg && t.lines.length === 1, kf = '700 ' + (size + 2) + 'px ' + SERIF;
      if (kg) { g.font = kf; var kw = g.measureText(kg).width; w = row1 ? w + 7 + kw : Math.max(w, kw); }
      w = Math.ceil(w); var h = t.lines.length * lh + (kg && !row1 ? lh + 3 : 0), c = doc.createElement('canvas'); c.width = Math.ceil((w + P * 2) * dpr); c.height = Math.ceil((h + P * 2) * dpr); var k = c.getContext('2d'); k.scale(dpr, dpr); k.textAlign = row1 ? 'left' : al < 0 ? 'right' : al > 0 ? 'left' : 'center'; k.textBaseline = 'alphabetic'; k.lineJoin = 'round';
      var x = P + (row1 ? 0 : al < 0 ? w : al > 0 ? 0 : w / 2), row = function (txt, y, f, col, dx) { k.font = f; k.strokeStyle = '#000'; k.lineWidth = 5.5; k.strokeText(txt, x + (dx || 0), y); return function () { k.font = f; k.fillStyle = col; k.fillText(txt, x + (dx || 0), y); }; }, todo = [];
      t.lines.forEach(function (l, i) { todo.push(row(l, P + lh * (i + 1) - size * .28, font, s.kg ? INK : SOFT)); }); if (kg) todo.push(row1 ? row(kg, P + lh - size * .28, kf, RED, w - kw) : row(kg, P + lh * (t.lines.length + 1) + 2 - size * .24, kf, RED)); todo.forEach(function (f) { f(); });
      return (sprites[key] = { cv: c, w: w, h: h, P: P, n: t.lines.length });
    }
    var ANCH = { R: [1, 0], L: [-1, 0], T: [0, -1], B: [0, 1], TR: [.72, -.72], TL: [-.72, -.72], BR: [.72, .72], BL: [-.72, .72] };
    function layoutLabels() {
      labelsDirty = false; labelsAt = T; labelsZ = cam.z; var z = cam.z, k = zoomK(), over = !wide && z < zHome * .62, order = stars.slice().sort(function (a, b) { return (b.isRed - a.isRed) || (b.kg ? 1 : 0) - (a.kg ? 1 : 0) || b.tm - a.tm || (a.id < b.id ? -1 : 1); }), put = [], block = [], atHome = z < zHome * 1.12;
      DAYS.forEach(function (d) { var cx = CX[d] * z, tw = titleSpan(g, d, clamp(8.2 * z, 17, 30)) / 2 + 4; if (!over) block.push({ x: cx - tw, y: 80.500 * z, w: tw * 2, h: 12 * z }); if (atHome && !wide && !over) { block.push({ x: cx + W / 2 - 62, y: -H / 2, w: 62, h: 58 }); block.push(d === 'push' ? { x: cx + W / 2 - 98, y: H / 2 - 54, w: 98, h: 54 } : { x: cx - W / 2, y: H / 2 - 54, w: 98, h: 54 }); } });
      var disc = stars.map(function (s) { var e = extent(s, k) * .8; return { s: s, x: s.x * z - e, y: s.y * z - e, w: e * 2, h: e * 2 }; });
      function cand(s, pass) {
        var best = null, e = extent(s, k), mine = s.lab;
        (s.isRed ? [1, 2, 0] : [1, 0]).forEach(function (wl) {
          for (var a in ANCH) {
            var A = ANCH[a], al = A[0] > .1 ? 1 : A[0] < -.1 ? -1 : 0, sp = sprite(s, wl, al); if (!wl && sp.n < 2 || wl === 2 && sp.n > 1) continue;
            for (var far = 0; far < 2; far++) {
              var d = e + 3 + far * 9, x = s.x * z + A[0] * d + (al > 0 ? 0 : al < 0 ? -sp.w : -sp.w / 2), y = s.y * z + A[1] * d + (A[1] < -.1 ? -sp.h : A[1] > .1 ? 0 : -sp.h / 2), r = { x: x, y: y, w: sp.w, h: sp.h }, cost = far * 3 + (atHome && Math.max(Math.hypot(x - CX[s.day] * z, y), Math.hypot(x + sp.w - CX[s.day] * z, y), Math.hypot(x - CX[s.day] * z, y + sp.h), Math.hypot(x + sp.w - CX[s.day] * z, y + sp.h)) > 94.5 * z ? 17 : 0) + (sp.n > 2 ? 2 : 0) + (wl === 2 ? 1.5 : 0) + (a === s.side ? -7 : a.length > 1 ? 1.5 : 0) + (mine && mine.a === a && mine.wl === wl ? -2.5 : 0), bad = false, i;
              var cx = CX[s.day] * z, lim = atHome && !wide && !over ? Math.min(W / 2 - 8, 200 * z) : 101 * z, slide = 0; if (!al) { slide = Math.max(0, cx - lim - x) - Math.max(0, x + sp.w - cx - lim); if (Math.abs(slide) < sp.w * .36) { x += slide; r.x = x; cost += Math.abs(slide) * .08; } } if (x < cx - lim || x + sp.w > cx + lim) bad = true; if (y < -H / 2 + 4 && atHome || y + sp.h > H / 2 - 4 && atHome) bad = true;
              for (i = 0; i < put.length && !bad; i++) if (put[i].s !== s && hit(r, put[i].r, 4)) bad = true; for (i = 0; i < block.length && !bad; i++) if (hit(r, block[i], 3)) bad = true;
              for (i = 0; i < disc.length && !bad; i++) if (disc[i].s !== s && hit(r, disc[i], 1)) { if (hit(r, { x: disc[i].x + disc[i].w * .22, y: disc[i].y + disc[i].h * .22, w: disc[i].w * .56, h: disc[i].h * .56 }, 0)) bad = true; else cost += 9; }
              if (bad) continue; cost += 11 * covered(s.day, r, z); for (i = 0; i < edges.length; i++) { var q = edges[i]; if (q.day === s.day && segHitsRect(q.a.x * z, q.a.y * z, q.b.x * z, q.b.y * z, r)) cost += q.a === s || q.b === s ? 4 : 3; }
              if (!best || cost < best.cost) best = { a: a, wl: wl, al: al, cost: cost, r: r, dx: x - s.x * z, dy: y - s.y * z, sp: sp };
            }
          }
        });
        return best;
      }
      for (var pass = 0; pass < 3; pass++) order.forEach(function (s) { if (over && !s.isRed) { s.show = false; return; } put = put.filter(function (p) { return p.s !== s; }); var b = cand(s, pass); if (b) put.push({ s: s, r: b.r, b: b }); });
      stars.forEach(function (s) { s.show = false; }); put.forEach(function (p) { var s = p.s, o = s.lab; s.show = true; s.lab = p.b; if (!o || s.la < .05) { s.lx = p.b.dx; s.ly = p.b.dy; } });
    }

    /* ---------- one frame ---------- */
    function step(dt) {
      var s = dt / 1000, i, p; T += s; if (!calm) amb += s; intro = calm ? 1 : Math.min(1, intro + s / 2.1);
      if (flight) {
        var f = flight; f.t = Math.min(1, f.t + dt / f.d); var e = inOut(f.t), z = Math.exp(mix(Math.log(f.a.z), Math.log(f.b.z), e)) * (1 - f.dip * Math.sin(Math.PI * e)), u = e, L = Math.abs(Math.log(f.b.z / f.a.z));
        if (L > .05 && !f.dip) u = mix(e, (1 / z - 1 / f.a.z) / (1 / f.b.z - 1 / f.a.z), clamp(L * 2, 0, 1)); cam.x = mix(f.a.x, f.b.x, u); cam.y = mix(f.a.y, f.b.y, u); cam.z = z; if (f.t >= 1) { flight = null; cam.z = f.b.z; labelsDirty = true; announceHud(); f.done && f.done(); }
      } else if (!pan) {
        var b = bounds(cam.z);
        if (snap) { var k = 120, c = 21; for (i = 0; i < 2; i++) { vel.x += ((snap.x - cam.x) * k - vel.x * c) * s / 2; vel.y += ((snap.y - cam.y) * k - vel.y * c) * s / 2; cam.x += vel.x * s / 2; cam.y += vel.y * s / 2; } cam.z *= Math.pow(snap.z / cam.z, 1 - Math.exp(-s * 11)); if (Math.hypot(snap.x - cam.x, snap.y - cam.y) * cam.z < .3 && Math.hypot(vel.x, vel.y) * cam.z < 4 && Math.abs(cam.z / snap.z - 1) < .002) { cam.x = snap.x; cam.y = snap.y; cam.z = snap.z; snap = null; vel.x = vel.y = 0; announceHud(); } }
        else { cam.x += vel.x * s; cam.y += vel.y * s; var fr = Math.exp(-s / .34); vel.x *= fr; vel.y *= fr; if (Math.hypot(vel.x, vel.y) * cam.z < 6) vel.x = vel.y = 0;
          var bx = clamp(cam.x, b.x0, b.x1), by = clamp(cam.y, b.y0, b.y1); if (bx !== cam.x) { cam.x += (bx - cam.x) * (1 - Math.exp(-s * 12)); vel.x *= .8; if (Math.abs(bx - cam.x) * cam.z < .2) cam.x = bx; } if (by !== cam.y) { cam.y += (by - cam.y) * (1 - Math.exp(-s * 12)); vel.y *= .8; if (Math.abs(by - cam.y) * cam.z < .2) cam.y = by; } }
      }
      // picture of the plate: sharp again as soon as the camera rests
      var top = layers[layers.length - 1]; if (!top) { bake(cam); top = layers[0]; }
      if (!flight && (!covers(top, cam) || (Math.abs(top.z / cam.z - 1) > .015 && !pinch && !snap))) { bake(cam); top = layers[layers.length - 1]; }
      if (layers.length > 1) { top.a = calm ? 1 : flight ? smooth((flight.t - .25) / .5) : Math.min(1, top.a + dt / 200); if (top.a >= 1) layers.shift(); } else if (top) top.a = 1;
      var ease = calm ? 1 : 1 - Math.exp(-s * 7), slowE = calm ? 1 : 1 - Math.exp(-s * 2.6); focusK += ((sel ? 1 : 0) - focusK) * ease;
      cart = sel && (!flight || flight.t > .55) ? calm ? 1 : Math.min(1, cart + s / .62) : sel ? cart : Math.max(0, cart - s / .18);
      if (labelsDirty || Math.abs(labelsZ / cam.z - 1) > .04 && T - labelsAt > .12) layoutLabels();
      for (i = 0; i < stars.length; i++) {
        p = stars[i]; p.alive = calm ? 1 : clamp((intro - .16 - (i % 12) * .035) / .3, p.alive, 1); if (born && intro >= 1) p.alive = Math.min(1, Math.max(p.alive, 0) + s / .6);
        p.m += (p.tm - p.m) * slowE; if (Math.abs(p.tm - p.m) > .01) labelsDirty = labelsDirty || T - labelsAt > .25; p.red += ((p.isRed ? 1 : 0) - p.red) * slowE; p.open += ((p.kg ? 0 : 1) - p.open) * slowE; p.f += ((sel === p.id ? 1 : 0) - p.f) * ease; p.burst = Math.max(0, p.burst - s / 1.8);
        var want = p.show && !sel ? 1 : 0; p.la += (want - p.la) * (calm ? 1 : 1 - Math.exp(-s * (want ? 6 : 12))); if (p.lab) { var e2 = calm ? 1 : 1 - Math.exp(-s * 10); p.lx = mix(p.lx, p.lab.dx, e2); p.ly = mix(p.ly, p.lab.dy, e2); }
        for (var j = 0; j < p.comps.length; j++) { var q = p.comps[j]; if (!calm) q.a += s * .2 * (p.ph > 3.1 ? 1 : -1); q.b = calm ? 1 : Math.min(1, q.b + s / 1.5); }
      }
      if (intro >= 1) born = true;
      if (!calm) { nextMeteor -= s; if (nextMeteor < 0 && !meteor) { var a = .35 + Math.random() * .35, dir = Math.random() < .5 ? 1 : -1; meteor = { x: W * (dir > 0 ? Math.random() * .55 : .45 + Math.random() * .55), y: H * Math.random() * .4, dx: Math.cos(a) * dir, dy: Math.sin(a), l: 90 + Math.random() * 90, t: 0 }; nextMeteor = 7 + Math.random() * 10; } if (meteor && (meteor.t += s / .95) > 1) meteor = null; }
    }
    function X(x) { return (x - cam.x) * cam.z + W / 2; }
    function Y(y) { return (y - cam.y) * cam.z + H / 2; }

    function draw() {
      var i, s, k = zoomK(), dim = 1 - .5 * focusK, all = wide ? 0 : smooth((zHome * .62 - cam.z) / (zHome * .62 - zAll * 1.02)), ap = smooth(intro * 2.2);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      drawDust(ap); if (meteor) drawMeteor();
      // plate, and the light that glides over the copper now and then
      if (layers.length > 1) { g.globalAlpha = ap * dim * (1 - layers[1].a * layers[1].a); putPlate(layers[0]); g.globalAlpha = ap * dim * layers[1].a; putPlate(layers[1]); } else if (layers[0]) { g.globalAlpha = ap * dim; putPlate(layers[0]); }
      if (!calm && !sel && layers.length === 1) { var c = (amb % 11) / 3.2; if (c < 1) { var gx = mix(-W * .35, W * 1.35, inOut(c)), sl = H * .32; g.globalCompositeOperation = 'lighter'; [[92, .16], [56, .2], [24, .26]].forEach(function (q) { g.save(); g.beginPath(); g.moveTo(gx - q[0] + sl / 2, 0); g.lineTo(gx + q[0] + sl / 2, 0); g.lineTo(gx + q[0] - sl / 2, H); g.lineTo(gx - q[0] - sl / 2, H); g.closePath(); g.clip(); g.globalAlpha = q[1] * ap * Math.sin(Math.PI * c); putPlate(layers[0]); g.restore(); }); g.globalCompositeOperation = 'source-over'; } }
      drawLines(k, 1 - .72 * focusK);
      for (i = 0; i < stars.length; i++) { s = stars[i]; if (s.id !== sel && s.f < .5) drawStar(s, k); }
      for (i = 0; i < stars.length; i++) { s = stars[i]; if (s.id !== sel && s.f < .5 && s.la > .01 && s.lab) { var sp = s.lab.sp; g.globalAlpha = s.la * s.alive; g.drawImage(sp.cv, Math.round((X(s.x) + s.lx - sp.P) * dpr) / dpr, Math.round((Y(s.y) + s.ly - sp.P) * dpr) / dpr, sp.cv.width / dpr, sp.cv.height / dpr); } }
      if (all > .01) drawKey(all * ap, false); else if (wide && focusK < .98) drawKey(ap * (1 - focusK) * (cam.z < zHome * 1.03 ? 1 : 0), true);
      drawEmpty(ap);
      for (i = 0; i < stars.length; i++) { s = stars[i]; if (s.id === sel || s.f >= .5) drawStar(s, k); }
      cartBox = null; if (sel && byId[sel]) drawCart(byId[sel]); g.globalAlpha = 1;
    }

    /* faint dust, thicker along the milky way, a little behind the plate */
    var dust = (function () {
      var r = rng(20261227), a = []; for (var i = 0; i < 1050; i++) { var x = (r() - .5) * 540, y = (r() - .5) * 460; if (i % 5 < 3) { var t = (r() - .5) * 2; x = t * 270; y = 62 * Math.sin(t * 2.6 + .5) - t * 30 + (r() + r() + r() - 1.5) * 46; } a.push({ x: x, y: y, r: .35 + Math.pow(r(), 5) * 1.15, a: .16 + r() * .42, p: r() * 6.28, v: r() < .12 }); } return a;
    })();
    function drawDust(ap) {
      var z = zHome * Math.pow(cam.z / zHome, .72), cx = W / 2 - cam.x * .84 * z, cy = H / 2 - cam.y * .84 * z; g.fillStyle = INK;
      for (var i = 0; i < dust.length; i++) { var d = dust[i], x = d.x * z + cx, y = d.y * z + cy; if (x < -2 || y < -2 || x > W + 2 || y > H + 2) continue; var a = d.v ? d.a * (.55 + .45 * Math.sin(amb * 1.4 + d.p)) : d.a, r = d.r; g.globalAlpha = a * ap; if (r > .85) { r *= 2.1; g.fillRect(x - r, y - .32, r * 2, .64); g.fillRect(x - .32, y - r, .64, r * 2); r = .55; } g.fillRect(x - r, y - r, r * 2, r * 2); }
    }
    function drawMeteor() {
      var m = meteor, e = smooth(m.t), hx = m.x + m.dx * m.l * 2.1 * e, hy = m.y + m.dy * m.l * 2.1 * e, l = m.l * Math.sin(Math.PI * Math.min(1, m.t * 1.05)), nx = -m.dy, ny = m.dx; g.fillStyle = INK; g.strokeStyle = INK; g.globalAlpha = .95 * Math.sin(Math.PI * m.t);
      g.beginPath(); g.moveTo(hx + nx * 1.1, hy + ny * 1.1); g.lineTo(hx - m.dx * l, hy - m.dy * l); g.lineTo(hx - nx * 1.1, hy - ny * 1.1); g.closePath(); g.fill();
      g.lineWidth = .7; g.beginPath(); [-1, 1].forEach(function (q) { g.moveTo(hx - m.dx * l * .12 + nx * 3 * q, hy - m.dy * l * .12 + ny * 3 * q); g.lineTo(hx - m.dx * l * .55 + nx * 2 * q, hy - m.dy * l * .55 + ny * 2 * q); }); g.stroke(); g.save(); g.translate(hx, hy); spark(g, 5, 1.3); g.restore();
    }
    function drawLines(k, alpha) {
      var i, e; g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'butt';
      for (i = 0; i < edges.length; i++) {
        e = edges[i]; var q = smooth((intro - .1 - (e.i % 14) * .034) / .3); if (q <= 0) continue; var ax = X(e.a.x), ay = Y(e.a.y), bx = X(e.b.x), by = Y(e.b.y), d = Math.hypot(bx - ax, by - ay), ra = e.a.dot ? 4 : extent(e.a, k) + 2.5, rb = e.b.dot ? 4 : extent(e.b, k) + 2.5; if (d < ra + rb + 2) continue; if (Math.max(ax, bx) < 0 || Math.min(ax, bx) > W) continue;
        var ux = (bx - ax) / d, uy = (by - ay) / d, end = mix(ra, d - rb, q); g.lineWidth = 3.4; g.strokeStyle = '#000'; g.globalAlpha = alpha * .5; g.beginPath(); g.moveTo(ax + ux * ra, ay + uy * ra); g.lineTo(ax + ux * end, ay + uy * end); g.stroke();
        g.strokeStyle = INK; g.globalAlpha = alpha * (e.loose ? .5 : .82); g.lineWidth = e.loose ? 1 : 1.15; if (e.loose) g.setLineDash([1.2, 4]); g.beginPath(); g.moveTo(ax + ux * ra, ay + uy * ra); g.lineTo(ax + ux * end, ay + uy * end); g.stroke(); if (e.loose) g.setLineDash([]);
      }
      DAYS.forEach(function (d, n) {                 // points of the figure that carry no star, and a spark that runs through it
        var a = smooth(intro * 1.6 - .5); (runs[d] ? runs[d].dots : []).forEach(function (p) { var x = X(p.x), y = Y(p.y); g.globalAlpha = alpha * a; g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, 3.6, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(x, y, 1.9, 0, TAU); g.fill(); });
        if (calm || !born || sel || !runs[d]) return; var r = runs[d], t = (amb + n * 4.2) % 8.4 / 3.4; if (t >= 1) return; var f = inOut(t) * (r.length - 1), at = function (v) { v = clamp(v, 0, r.length - 1.0001); var j = Math.floor(v), w = v - j; return [X(mix(r[j].x, r[j + 1].x, w)), Y(mix(r[j].y, r[j + 1].y, w))]; }, h = at(f);
        for (var j = 0; j < 9; j++) { var p0 = at(f - j * .035), p1 = at(f - (j + 1) * .035); g.globalAlpha = (1 - j / 9) * Math.sin(Math.PI * t); g.strokeStyle = INK; g.lineWidth = 2.8 * (1 - j / 9); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); } g.globalAlpha = Math.sin(Math.PI * t); g.save(); g.translate(h[0], h[1]); spark(g, 6, 1.5); g.restore();
      });
    }
    function drawStar(s, k) {
      var x = X(s.x), y = Y(s.y), q = geo(), f = smooth(s.f), n = s.comps.length, L = starL(s) * mix(k, 1, f) * mix(1, 1.35, f), al = backOut(s.alive), i; if (s.alive <= 0 || x < -140 || y < -140 || x > W + 140 || y > H + 140) return; if (f > 0) L = mix(L, mix(q.R * .3, q.R * .56, s.m), f);
      var col = s.red > .5 ? RED : INK, base = Math.min(1, s.alive * 1.4) * (sel && sel !== s.id ? mix(1, .5 * smooth((Math.hypot(x - X(byId[sel].x), y - Y(byId[sel].y)) - q.R - 6) / 46), focusK) : 1); g.save(); g.translate(x, y); g.globalAlpha = base;
      // the former weights on their graduated rings
      var spacing = n > 1 ? Math.min(16, q.R * .4 / (n - 1)) : 0, rf0 = n > 1 ? q.R - spacing * (n - 1) : q.R * .8, rr = [];
      for (i = 0; i < n; i++) rr.push(mix(ringR(s) * k, rf0 + spacing * i, f) * mix(.6, 1, Math.min(1, al)));
      g.strokeStyle = s.red > .5 ? RED : INK;
      for (i = 0; i < n; i++) { if (i && f < .02) break; g.globalAlpha = base * mix(.75, .55, f) * (i ? f : 1); g.lineWidth = .7; g.beginPath(); g.arc(0, 0, rr[i], 0, TAU); g.stroke(); if (k > .7) { g.globalAlpha *= .9; g.save(); g.rotate((i % 2 ? -1 : 1) * amb * .05); var tn = f > .4 ? 72 : 30; ticks(g, 0, 0, rr[i] + mix(1.1, 1.8, f), mix(2, 3.4, f), tn, .7); if (f > .4) ticks(g, 0, 0, rr[i] + 2.6, 5.2, 12, 1); g.restore(); } }
      if (f > .02) { g.globalAlpha = base * f * .8; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, q.R + 8, 0, TAU); g.stroke(); g.globalAlpha *= .8; ticks(g, 0, 0, q.R + 11, 5, 90, .7); }
      // the star itself
      g.globalAlpha = base; g.save(); g.scale(Math.max(.01, al), Math.max(.01, al));
      if (s.open > .5) { var ro = Math.max(4.2, 5.6 * mix(k, 1.6, f)); g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, ro + 2, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, ro, 0, TAU); g.stroke(); }
      else starShape(g, L, s.m, col, amb, s.ph, s.red > .5); g.restore();
      if (s.red > .5 && !calm) { var pu = (amb * .42 + s.ph) % 1; g.strokeStyle = RED; g.globalAlpha = base * .75 * (1 - pu) * (1 - pu); g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, L * .5 + pu * L * 1.15, 0, TAU); g.stroke(); }
      if (s.burst > 0 && !calm) { var bu = 1 - s.burst, e = 1 - Math.pow(1 - bu, 3); g.strokeStyle = RED; g.globalAlpha = s.burst; g.lineWidth = 1.4; g.beginPath(); for (i = 0; i < 32; i++) { var a = i * TAU / 32, r0 = L * .6 + e * 60, r1 = r0 + (i % 2 ? 10 : 20) * s.burst; g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } g.stroke(); }
      // companions, each with its weight once the star is chosen
      var every = n > 8 ? Math.ceil((n - 1) / 6) : 1, turn = amb * .045 + s.ph;
      for (i = 0; i < n; i++) {
        var c = s.comps[i], a1 = turn + i * TAU / Math.max(3, Math.min(n, 7)), da = ((a1 - c.a) % TAU + TAU * 1.5) % TAU - Math.PI, an = c.a + da * f, b = smooth(c.b), r = rr[i] * b, px = Math.cos(an) * r, py = Math.sin(an) * r, pr = mix(1.9 * Math.max(.75, k), 3.4, f);
        g.globalAlpha = base; g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, pr + 1.6, 0, TAU); g.fill(); g.fillStyle = c.b < 1 ? RED : INK; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
        if (f > .5 && (i === 0 || i === n - 1 || i % every === 0) && !(i !== n - 1 && every > 1 && n - 1 - i < every)) { g.globalAlpha = base * (f - .5) * 2; g.font = '600 13px ' + SANS; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.textAlign = px >= 0 ? 'left' : 'right'; var tx = px + (px >= 0 ? 8 : -8), t = kgText(c.kg, false); g.strokeStyle = '#000'; g.lineWidth = 5; g.strokeText(t, tx, py); g.fillStyle = INK; g.fillText(t, tx, py); }
      }
      g.restore();
    }

    /* the engraved label of the chosen star */
    function drawCart(s) {
      if (cart <= 0) return; var q = geo(), sx = X(s.x), sy = Y(s.y), P = 18, w = q.cw, now2 = now, name = wrap(s.name, '700 20px ' + SERIF, w - P * 2, 3), nh = name.lines.length * 24, grown = s.hist.length > 0, h = 16 + nh + (s.kg ? 54 : 26) + (grown ? 26 : 4) + 32, x, y, e = inOut(clamp(cart / .6, 0, 1)), ca = smooth((cart - .45) / .55);
      if (q.side) { x = sx + q.R + 46; y = sy - h / 2; } else { x = sx - w / 2; y = sy + q.R + 26; if (H - 10 - h < y - (H / 2 - sy) * 0) y = Math.min(y, sy + (H - 10 - h - q.sy)); }
      var ew = w * mix(.06, 1, e), ex = q.side ? x : x + (w - ew) / 2; cartBox = { x: x, y: y, w: w, h: h }; g.save(); g.lineJoin = 'miter';
      // leader from the ring to the label
      g.strokeStyle = INK; g.fillStyle = INK; g.globalAlpha = e; g.lineWidth = 1; g.beginPath(); if (q.side) { g.moveTo(sx + q.R + 8, sy); g.lineTo(x, sy); } else { g.moveTo(sx, sy + q.R + 8); g.lineTo(sx, y); } g.stroke();
      frame(ex, y, ew, h, 9); g.globalAlpha = .93; g.fillStyle = '#000'; g.fill(); g.globalAlpha = 1; g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); if (ew > 40) { frame(ex + 4, y + 4, ew - 8, h - 8, 7); g.lineWidth = .6; g.globalAlpha = .75; g.stroke(); }
      g.fillStyle = INK; g.globalAlpha = 1; g.save(); q.side ? g.translate(x, sy) : g.translate(sx, y); spark(g, 7, 2); g.restore();
      if (ca > 0) {
        g.globalAlpha = ca; var l = x + P, r = x + w - P, cy = y + 16, col = s.isRed ? RED : INK; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = INK; g.font = '700 20px ' + SERIF; name.lines.forEach(function (t, i) { g.fillText(t, l, cy + 18 + i * 24); }); cy += nh;
        if (s.kg) {
          if (grown) { g.fillStyle = SOFT; g.font = '500 13px ' + SANS; g.fillText('am Anfang', l, cy + 17); g.font = '700 21px ' + SERIF; g.fillText(kgText(s.first, s.pair), l, cy + 46); }
          g.textAlign = grown ? 'right' : 'left'; g.fillStyle = SOFT; g.font = '500 13px ' + SANS; g.fillText('jetzt', grown ? r : l, cy + 17); g.fillStyle = col; g.font = '700 30px ' + SERIF; g.fillText(kgText(s.kg, s.pair), grown ? r : l, cy + 46); cy += 54;
          if (grown) {                                // the way from then to now as a graduated rule
            var ks = s.hist.map(function (o) { return o.kg; }).concat(s.kg), lo = Math.min.apply(0, ks), hi = Math.max.apply(0, ks), yy = cy + 14, pos = function (v) { return hi > lo ? mix(l + 3, r - 6, (v - lo) / (hi - lo)) : l + 3; }, grow = smooth((cart - .5) / .5), lim = mix(l, r, grow);
            g.strokeStyle = SOFT; g.lineWidth = .8; g.beginPath(); g.moveTo(l, yy); g.lineTo(r, yy); for (var i = 0; i <= 40; i++) { var tx = mix(l, r, i / 40); g.moveTo(tx, yy); g.lineTo(tx, yy + (i % 5 ? 3 : 6)); } g.stroke(); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(pos(s.first), yy); g.lineTo(Math.min(lim, pos(s.kg)), yy); g.stroke();
            s.hist.forEach(function (o) { var px = pos(o.kg); if (px > lim) return; g.fillStyle = '#000'; g.beginPath(); g.arc(px, yy, 4.6, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(px, yy, 2.9, 0, TAU); g.fill(); }); g.fillStyle = '#000'; g.beginPath(); g.arc(pos(s.kg), yy, 6, 0, TAU); g.fill(); g.fillStyle = col; g.save(); g.translate(pos(s.kg), yy); spark(g, 9 * grow + .1, 2.6 * grow + .1); g.restore(); cy += 26;
          } else cy += 4;
        } else { g.fillStyle = SOFT; g.font = '500 14px ' + SANS; g.fillText('Noch kein Gewicht eingetragen', l, cy + 20); cy += 30; }
        var by = y + h - 17; g.font = '600 14px ' + SANS; g.textAlign = 'right'; g.fillStyle = INK; g.fillText('Öffnen', r - 14, by); g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(r - 7, by - 9.500); g.lineTo(r - 2, by - 4.700); g.lineTo(r - 7, by); g.stroke();
        var max = r - l - 78, note = [], pct = s.first ? Math.round((s.kg / s.first - 1) * 100) : 0; if (s.kg && grown && pct) note.push((pct > 0 ? '+' : '−') + Math.abs(pct) + ' %'); if (s.isRed) note.push('gesteigert ' + dayText(s.since, now2)); else if (s.kg && s.since) note.push('seit ' + dayText(s.since, now2).replace(/^am /, 'dem ').replace(/^vor /, '')); else if (lastDone[s.id]) note.push('trainiert ' + dayText(lastDone[s.id], now2)); else if (s.kg && !grown) note.push('erster Eintrag');
        g.font = '500 13px ' + SANS; while (note.length > 1 && g.measureText(note.join(', ')).width > max) note.shift(); g.textAlign = 'left'; g.fillStyle = SOFT; if (note.length && g.measureText(note.join(', ')).width <= max + 8) g.fillText(note.join(', ').replace(/^./, function (c) { return c.toUpperCase(); }), l, by);
      }
      g.restore();
    }
    function frame(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w, y, r, Math.PI, Math.PI / 2, true); g.lineTo(x + w, y + h - r); g.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true); g.lineTo(x + r, y + h); g.arc(x, y + h, r, 0, -Math.PI / 2, true); g.lineTo(x, y + r); g.arc(x, y, r, Math.PI / 2, 0, true); g.closePath(); }

    /* whole map: titles above the hemispheres and the key to the stars below */
    function drawKey(a, corners) {
      g.save(); g.globalAlpha = a; g.textBaseline = 'alphabetic'; var items = [[0, 'Je größer, desto mehr Zuwachs', 'Größer: mehr', 'Zuwachs'], [1, 'Rot: in den letzten 7 Tagen gesteigert', 'Rot: diese', 'Woche mehr'], [2, 'Offen: noch kein Gewicht', 'Offen: noch', 'kein Gewicht']];
      var glyph = function (i, x, y) { g.save(); g.translate(x, y); if (i === 2) { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 5.6, 0, TAU); g.stroke(); } else if (i === 1) starShape(g, 15, .5, RED, amb, 1, true); else { g.translate(-17, 0); starShape(g, 7, 0, INK, amb, 1); g.translate(17, 0); starShape(g, 14, .5, INK, amb, 2); } g.restore(); };
      if (corners) { if (H < 440 || W < 1000) { g.restore(); return; } [[26, 'left'], [W / 2, 'center'], [W - 26, 'right']].forEach(function (c, i) { var free = i === 1 ? 2 * (GAP * zAll - Math.sqrt(Math.max(0, Math.pow(100 * zAll, 2) - Math.pow(H / 2 - 50, 2)))) : W / 2 - GAP * zAll - Math.sqrt(Math.max(0, Math.pow(100 * zAll, 2) - Math.pow(H / 2 - 50, 2))); if (free < 140) return; g.font = '500 13px ' + SANS; g.textAlign = 'left'; var tw = Math.max(g.measureText(items[i][2]).width, g.measureText(items[i][3]).width) + 28, x0 = i === 0 ? c[0] : i === 1 ? c[0] - tw / 2 : c[0] - tw; if (i) glyph(i, x0 + 8, H - 26); else { g.save(); g.translate(x0 + 8, H - 26); starShape(g, 14, .5, INK, amb, 2); g.restore(); } g.globalAlpha = a; g.fillStyle = SOFT; g.fillText(items[i][2], x0 + 28, H - 30); g.fillText(items[i][3], x0 + 28, H - 13); }); g.restore(); return; }
      var cy = Y(0), R = 100 * cam.z; g.textAlign = 'center';
      DAYS.forEach(function (d) { var mine = stars.filter(function (s) { return s.day === d; }), up = mine.filter(function (s) { return s.kg && s.gain > 0; }).length, x = X(CX[d]); g.fillStyle = INK; g.font = '700 22px ' + SERIF; g.fillText(TITLE[d], x, cy - R - 38); g.fillStyle = SOFT; g.font = '500 13px ' + SANS; g.fillText(mine.length ? up + ' von ' + mine.length + ' gewachsen' : 'Noch keine Übung', x, cy - R - 18); });
      var y0 = cy + R + 36, room = H - y0 - 8, gap = Math.min(34, room / 3); if (gap < 20) { g.restore(); return; } g.font = '500 14px ' + SANS; g.textAlign = 'left'; var x0 = Math.max(56, W / 2 - 122); items.forEach(function (t, i) { var y = y0 + i * gap; g.globalAlpha = a; glyph(i, x0 - 14, y); g.globalAlpha = a; g.fillStyle = i === 1 ? INK : SOFT; g.fillText(t[1], x0 + 14, y + 5); }); g.restore();
    }
    function drawEmpty(ap) {
      DAYS.forEach(function (d) {
        if (stars.some(function (s) { return s.day === d; }) || cam.z < zHome * .7) return; var x = X(CX[d]), y = Y(65); g.save(); g.globalAlpha = ap * (1 - focusK); g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.lineWidth = 7;
        g.font = '700 18px ' + SERIF; g.strokeText('Noch keine Sterne', x, y); g.fillStyle = INK; g.fillText('Noch keine Sterne', x, y); g.font = '500 13px ' + SANS; g.strokeText('Jede Übung wird hier zu einem Stern', x, y + 17); g.fillStyle = SOFT; g.fillText('Jede Übung wird hier zu einem Stern', x, y + 17); g.restore();
      });
    }

    /* ---------- loop: sleeps out of sight, and with reduced motion as soon as nothing changes ---------- */
    function loop(t) {
      raf = 0; if (dead || !visible || doc.hidden || !W) return; var dt = last ? Math.min(50, t - last) : 16; watch(t - last); last = t; step(dt); draw();
      if (!calm || flight || snap || pan || T < idleUntil || layers.length > 1) raf = requestAnimationFrame(loop); else last = 0;
    }
    function wake() { idleUntil = T + .5; if (!raf && !dead && visible && !doc.hidden && W) { last = 0; raf = requestAnimationFrame(loop); } }
    function watch(d) { if (opts.dpr || d > 200 || d <= 0 || T < 3) return; slow.push(d); if (slow.length < 90) return; slow.sort(function (a, b) { return a - b; }); var mid = slow[45]; slow = []; if (mid > 21 && dprCap > 1.5 && dpr > 1.5) { dprCap = Math.max(1.5, Math.min(dpr, dprCap) - .5); resize(); } }

    /* ---------- fingers, mouse, wheel ---------- */
    var ptr = new Map(), pan = null, pinch = null, tapAt = { t: 0, x: 0, y: 0 };
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function down(e) {
      if (e.button > 0) return; var p = pos(e); p.t = performance.now(); p.sx = p.x; p.sy = p.y; ptr.set(e.pointerId, p); if (e.pointerType === 'mouse') try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      if (ptr.size === 1) { vel.x = vel.y = 0; p.was = !!snap; } else if (ptr.size === 2) { var a = Array.from(ptr.values()); a.forEach(function (q) { q.moved = true; }); startPinch(a); } wake();
    }
    function startPinch(a) { flight = snap = null; pan = null; var mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2; pinch = { d: Math.max(20, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)), z: cam.z, wx: (mx - W / 2) / cam.z + cam.x, wy: (my - H / 2) / cam.z + cam.y }; }
    function move(e) {
      var p = ptr.get(e.pointerId), q = pos(e); if (!p) { if (e.pointerType === 'mouse') cv.style.cursor = findStar(q.x, q.y) || inCart(q) ? 'pointer' : 'grab'; return; } p.x = q.x; p.y = q.y;
      if (pinch && ptr.size >= 2) { var a = Array.from(ptr.values()), mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2, z = pinch.z * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / pinch.d, lo = zAll, hi = zHome * 3.4; if (z < lo) z = lo * Math.pow(z / lo, .3); if (z > hi) z = hi * Math.pow(z / hi, .3); cam.z = z; cam.x = pinch.wx - (mx - W / 2) / z; cam.y = pinch.wy - (my - H / 2) / z; if (sel) { sel = null; labelsDirty = true; } wake(); return; }
      var dx = p.x - p.sx, dy = p.y - p.sy;
      if (!p.moved) { if (Math.hypot(dx, dy) < 8) return; if (e.pointerType !== 'mouse' && Math.abs(dx) < Math.abs(dy)) { p.dead = true; p.moved = true; return; } p.moved = true; flight = snap = null; pan = { x: cam.x, y: cam.y, px: p.x, py: p.y, trail: [], from: near() }; cv.style.cursor = 'grabbing'; }
      if (!pan || p.dead) return; var b = bounds(cam.z), rub = function (v, lo, hi, s) { return v < lo ? lo - rubber((lo - v) * cam.z, s) / cam.z : v > hi ? hi + rubber((v - hi) * cam.z, s) / cam.z : v; };
      cam.x = rub(pan.x - (p.x - pan.px) / cam.z, b.x0, b.x1, W); cam.y = rub(pan.y - (p.y - pan.py) / cam.z, b.y0, b.y1, H); pan.trail.push({ t: performance.now(), x: cam.x, y: cam.y }); if (pan.trail.length > 12) pan.trail.shift();
      if (sel && Math.hypot(p.x - p.sx, p.y - p.sy) > 60) unselect(false); wake();
    }
    function rubber(d, s) { return d * .5 / (1 + d / s * 1.6); }
    function up(e) {
      var p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); cv.style.cursor = 'grab';
      if (pinch) { if (ptr.size < 2) { pinch = null; var rest = ptr.values().next().value; if (rest) { rest.dead = true; } settle(); } return; }
      if (pan) { var tr = pan.trail.filter(function (q) { return performance.now() - q.t < 90; }); if (tr.length > 1) { var a = tr[0], b = tr[tr.length - 1], d = Math.max(8, b.t - a.t) / 1000; vel.x = clamp((b.x - a.x) / d, -900, 900); vel.y = clamp((b.y - a.y) / d, -900, 900); } var from = pan.from; pan = null; settle(from); return; }
      if (e.type === 'pointerup' && !p.moved && performance.now() - p.t < 600) tap(p.x, p.y);
    }
    function settle(from) {                              // on the phone the map comes to rest on one of the two hemispheres
      if (!wide && cam.z < zHome * 1.2) { if (cam.z < zHome * .72) { vel.x = vel.y = 0; snap = allView(); } else { var x = cam.x + clamp(vel.x * .16, -120, 120), to = x > 0 ? 'pull' : 'push'; if (CX[from]) to = Math.abs(x - CX[from]) > 44 && (x > CX[from]) === (from === 'push') ? from === 'push' ? 'pull' : 'push' : from; snap = homeView(to); } bake(snap); } else if (cam.z < zHome) { snap = homeView('push'); bake(snap); } else if (cam.z > zHome * 3.4) { snap = { x: cam.x, y: cam.y, z: zHome * 3.4 }; }
      if (snap && calm) { cam.x = snap.x; cam.y = snap.y; cam.z = snap.z; snap = null; } announceHud(); labelsDirty = true; wake();
    }
    function inCart(q) { return cartBox && cart > .5 && q.x > cartBox.x - 6 && q.x < cartBox.x + cartBox.w + 6 && q.y > cartBox.y - 6 && q.y < cartBox.y + cartBox.h + 6; }
    function findStar(x, y) { var b = null, bd = 1e9, r = !wide && cam.z < zHome * .7 ? 15 : 28; stars.forEach(function (s) { var d = Math.hypot(X(s.x) - x, Y(s.y) - y), lim = s.id === sel ? Math.max(r, geo().R * .7) : r; if (!sel && s.show && s.la > .5 && s.lab) { var l = s.lab; if (x > X(s.x) + s.lx - 4 && x < X(s.x) + s.lx + l.sp.w + 4 && y > Y(s.y) + s.ly - 6 && y < Y(s.y) + s.ly + l.sp.h + 6) d = Math.min(d, 12); } if (d < lim && d < bd) { bd = d; b = s; } }); return b; }
    function tap(x, y) {
      var t = performance.now(), dbl = t - tapAt.t < 330 && Math.hypot(x - tapAt.x, y - tapAt.y) < 34; tapAt = { t: t, x: x, y: y };
      if (sel && inCart({ x: x, y: y })) { onPick(sel); return; } var s = findStar(x, y);
      if (s) { if (s.id === sel) { if (t - selAt > 380) onPick(s.id); } else select(s.id); return; }
      if (dbl) { tapAt.t = 0; if (cam.z > zHome * 1.25 || flight && flight.b.z > zHome * 1.25) unselect(true); else { var z = zHome * 1.9, b = bounds(z), v = { x: clamp((x - W / 2) / cam.z + cam.x - (x - W / 2) / z, b.x0, b.x1), y: clamp((y - H / 2) / cam.z + cam.y - (y - H / 2) / z, b.y0, b.y1), z: z }; sel = null; fly(v); announceHud(); } return; }
      if (sel) { unselect(true); return; } if (!wide && cam.z < zHome * .8 && !flight) { fly(homeView((x - W / 2) / cam.z + cam.x > 0 ? 'pull' : 'push')); announceHud(); }
    }
    function wheel(e) {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); var q = pos(e), z = clamp(cam.z * Math.exp(-e.deltaY * .008), zAll, zHome * 3.4), wx = (q.x - W / 2) / cam.z + cam.x, wy = (q.y - H / 2) / cam.z + cam.y; flight = snap = null; if (sel) unselect(false); cam.z = z; cam.x = wx - (q.x - W / 2) / z; cam.y = wy - (q.y - H / 2) / z; announceHud(); wake(); clearTimeout(wheelT); wheelT = setTimeout(function () { settle(); }, 160); }
      else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2) { e.preventDefault(); flight = snap = null; if (sel) unselect(false); var b = bounds(cam.z); cam.x = clamp(cam.x + e.deltaX / cam.z, b.x0, b.x1); wake(); clearTimeout(wheelT); wheelT = setTimeout(function () { settle(); }, 160); }
    }
    var wheelT = 0; function touch(e) { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, { passive: false }); cv.addEventListener('touchstart', touch, { passive: false }); cv.addEventListener('touchmove', touch, { passive: false });
    bAll.addEventListener('click', function () { sel = null; fly(allView()); announceHud(); }); bNext.addEventListener('click', function () { fly(homeView('pull')); announceHud(); }); bPrev.addEventListener('click', function () { fly(homeView('push')); announceHud(); }); bBack.addEventListener('click', function () { unselect(true); });
    function key(e) { if (e.key === 'Escape' && (sel || cam.z > zHome * 1.15)) { unselect(true); e.stopPropagation(); } } root.addEventListener('keydown', key);

    /* ---------- life ---------- */
    var io = null, ro = null; function vis() { wake(); } function motion() { calm = !!mq.matches; wake(); }
    if (window.IntersectionObserver) { io = new IntersectionObserver(function (en) { visible = en[en.length - 1].isIntersecting; if (visible) { now = Date.now(); wake(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } }, { rootMargin: '40px' }); io.observe(root); } else visible = true;
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { resize(); }); ro.observe(el); } window.addEventListener('resize', resize); doc.addEventListener('visibilitychange', vis); if (mq.addEventListener) mq.addEventListener('change', motion);
    function fontsIn() { if (dead) return; sprites = {}; labelsDirty = true; layers = []; kept = []; wake(); }
    if (doc.fonts && doc.fonts.load) { Promise.all(['700 20px Lora', 'italic 500 16px Lora', '500 13px "Instrument Sans"', '600 14px "Instrument Sans"'].map(function (f) { return doc.fonts.load(f, 'Aä').catch(function () {}); })).then(fontsIn); }
    setData({ exercises: opts.exercises || [], workouts: opts.workouts || [] }); resize(); announceHud();

    return {
      update: function (d) { if (!dead) setData(d || {}); },
      focus: function (id) { if (!dead && byId[String(id)]) { if (!W) resize(); select(id); } },
      state: function () { return { x: cam.x, y: cam.y, z: cam.z, home: zHome, all: zAll, selected: sel, running: !!raf, dpr: dpr, stars: stars.map(function (s) { return { id: s.id, x: X(s.x), y: Y(s.y), label: !!s.show, red: s.isRed }; }) }; },
      destroy: function () { if (dead) return; dead = true; if (raf) cancelAnimationFrame(raf); clearTimeout(wheelT); io && io.disconnect(); ro && ro.disconnect(); window.removeEventListener('resize', resize); doc.removeEventListener('visibilitychange', vis); if (mq.removeEventListener) mq.removeEventListener('change', motion); layers = []; kept = []; sprites = {}; root.remove(); }
    };
  }

  function injectStyle() {
    if (document.getElementById('gsky-style')) return; var s = document.createElement('style'); s.id = 'gsky-style';
    s.textContent = '.gsky{position:absolute;inset:0;overflow:hidden;background:#000;color:#f6f4ef;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}' +
      '.gsky canvas{display:block;touch-action:pan-y;cursor:grab;-webkit-touch-callout:none}' +
      '.gsky-list{position:absolute;left:0;top:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}' +
      '.gsky-b{position:absolute;display:flex;align-items:center;justify-content:center;gap:8px;min-width:52px;height:52px;padding:0 14px;border:0;margin:0;background:none;color:inherit;font:700 18px Lora,Georgia,serif;cursor:pointer;opacity:0;visibility:hidden;transition:opacity .28s,visibility 0s .28s;touch-action:manipulation;text-shadow:0 0 2px #000,0 0 2px #000,0 0 3px #000,0 0 3px #000,2px 0 0 #000,-2px 0 0 #000,0 2px 0 #000,0 -2px 0 #000}' +
      '.gsky-b.gsky-on{opacity:1;visibility:visible;transition:opacity .28s .12s,visibility 0s}.gsky-b:active{opacity:.55}.gsky-b:focus-visible{outline:2px solid #f6f4ef;outline-offset:-6px}' +
      '.gsky-b svg{display:block;flex:none}.gsky-prev svg{transform:scaleX(-1)}.gsky-all{right:2px;top:2px}.gsky-back{right:2px;top:2px}.gsky-next{right:2px;bottom:0}.gsky-prev{left:2px;bottom:0}' +
      '@media (prefers-reduced-motion:reduce){.gsky-b,.gsky-b.gsky-on{transition:none}}';
    document.head.appendChild(s);
  }

  /* The figures. Each word is one stroke: parity of the line, start x and y (2 characters each, tenths of a unit + 1200), width,
     then for every further point dx, dy (tenths, 32 = none) and width (63 = 1.2 units). Posed and engraved from the app's own 3D athlete. */
  var FIG = {
    push: '1HML4LRhFVaGacJbeEZYBXTAS9PUQP 0HCLI6aeJfhJdbEaW9YOCXJNRDVUNNTSFSWDPcDQa6 1HRKg3OZCSWCQb5 1JwKx3dd5je3 1HBLI6bfIaeIebNddDeX8eQBYREXOIR7TTRQQRIRP3 0HQKa3MUEOc6 0JkKs3enEbcHhaIqc3 0H6LQ3bR8XXCfmJdZPhhAhX6dU7ZU8bHDXMLVPQRLWUOUUSMSUCGO3 1HSKY4UQAQTFRXHQZDTWANB3 1JlLB3ciBcaIeXLhWHnZ3 1H3La3cQAaVFciIfWQhiCea3 1I3Lu3hM8YS9YIEVCSKJXOPIPSBJRENR5 0JjLY3cYCkWNqWDhX3 0GrLZ3Wb3Za3 0H4Li3dOBbdFhTSkmBea3 0IJLv3bQ9bIDVNEUIUXJTVPKQTCJRJKOFHQNMSITSKUQMRSGPUHOYJSWFUTAQG4 1JfLi3fWGiVOtVBhX3 1H9Ll5lQRZWTpq3 1IQL-3cJGiKKaOKUTIOSGSPPUGVTKMRSGFQMGLPFRVSSWVQSQQFLTIOYKSWHUSCQG4 0JLLC3Rc7UX9GMQESKSROUOTTMSSQO8NSFLPLSMTTFUQ8PO6FUJQYMSWIUSCQE4 0H9Ll6lQSZWUpr3 0IVM33aLHbSNcUQhWOnUFiT8lb6nXMiVLyW3 1HVJs3FTKQYNTWLSRESH4 1JQKv3MYGMSOPXMNVHPULSQSQJTSRS7NWMQIGR3 1H9Ll7gTPdWScbOjj3 1IaM93WPCZSJbTQbURqUKqUDjY8kbKkVItW3 0HYJl4NVBMRKPYNTVKTRDRF4 0JXKf3KWGNTMIYHLVNRSTRKWSSUBQVGS7CP3 0H9Lm8eUMcYReaMkh3 0IdMB5ZQKcRTmSPnTLqY8pgIoUBgX3 1HaJf4KSCOQJLWKUTFSI4 1JdKR3IVHMTLIZHLXPPNWTSTTUNPTFHSOKSADTGKS5 1H9Ln6XX8WYCYXFZULbXOsi3 1IhMF7bPPaTUzNNqZ7ifAdZEjVBhY3 0HbJc5NQCMLHOUMRWHTUBTN4 0JhKF3JVGMUKIZHMXOPRUPQNOUGISKHRGASNQUHRT7 0H0Lr6nbKgZEfc3 0IjMP5aMMbRUxNNgWHhZ8if7cZAjW8dY3 1HdJW4MPCMIEPVKPWFSU8UR3 1JmK23IWGNVJJYHLYNPSTFQJESPFRPFRQLR8 1FiLo4bh3 1GqLr6bbDnbJhb9Yc3 1IlMZ5ZKIaQSyLMrZ9lh6eY9fY3 0HZJJ6IGCOVIOXETW9TT3 0JrJp3QW9MZHCZGLYNPQUNXQKRN8STKQOFTLMR5 0GiLv7abJgZNjcBZd3 0ImMk3YKEbPRaTUtLNmWGkc3 0JuMP3eZ8dZ3 1GtHP3XT5YW7di9dc4 1H8Hb3UP8KJAPV3 1KOIc3YQ5SZ3 1HZJ65OO9PTFMWLNX6 1JwJW3HeGFcEPXFNWNPRWOYWSSQSVM4URGREERJJR4 1GYL_6caKeYNidCZe3 1IoMv4XIDbQQcSUhRQfQObUOhWJma3 0GtHP3XT5YX7dh9dd4 0H9Ha3SK9QLAMKAUW8TZ5 0H8Hr3OM3 0KRIY3cEAUXFSbHEw3 0HeI-6OPEJTMNXQNX9 0JzJE3FjGJcBOXENVOPRYOZVLW79VKBPECRNLP8 0GQM25XaEfaNicEcf3 0IpN14YLCaPPdRTiRQgPPiUMqa3 1GuHT3XP6ei9cd4 1H9Ha3VKBI7BOMAUW7Ta4 1HAHo4IH3 1KWIO3eF5WRARaJLkQTZMOZ8 1HjIv6PPHQTGNVEKXMRXGSV8 1J-J63Fg9Ja8KVONSZOaWMZ4BVKGSLFSMKSRQTPQQ8 1FOLt4fe3 1GJM54XbFbaMifCcc3 1IrNC3YJDaPQeRTkRPePPkVMqY3 0HGHd4SICJC9K7DTSCTX8Ud4 0H9Hi3PQ8ON4UP6fj9cc4 0KfI73bH6WRCPdNMhULb9TZ4 0JaJA3NUJMRXKaVMY7EWP9UVBQUPQHUPDINGRUAQV3 0FILw5aaAdY7Ta6Ya3 0GAM93efKll3 0ItNK4XMAYRJaSSeQSiSQhQQbUQhWLoZ3 1GuHL7ad7SQ6 1HJHW5OJCIA9SMBQFBSPCTWBUY8Vd4 1KnHs3YH6VSAQcLRfRNfVRbQNc3 1JdJ24PUFPTSOTVJVKHZBLWTEZaDOOMQTMQLKNJRUDQY3 1G2ME3cYEYZHcfEge3 1IvNR4XOBZQLbSScRSkSPmOQoYGiX3 0HJHV4QM9I97QG8RA5PMASXAUY7Wi3 0KsHV3WM5UU9RbJQkRLkRPaMPa3 0JkIv3FTWRTXSTQPVGNXCBcGEVS8POKRMABPQSRTWQKcKPV9 0FyML3aUAaXEbeDfh3 0IwNX5bLKdPScTRlTPiPReVOvZ3 1GkG43RT8SY8Va5Wg3 1HKHO4IF6QL7QF5UK3 1KtH93UR8SaGPoQOjPLgQNe3 1JuIg3QcBLURRTQSQBRU8CcCCbGHWKGTJKTKMQKHFOHGTOUTMZKOU8 1FtMP3bU8ZXCbdBdi3 1IyNc5cNLdQQdTPkUOkPQcVPkZFhV3 0GfFt4TU8TW8TY5Va3 0HJHG4FE6SN6TH3 0KuGw3UR9TWDUYGQuPNqOKfSNf3 0K3IR3FaSSSSQRGNU8BfBBfDHYGFUIIQIILINLLI5PPVEPZ8TU5 0FZMD4Wf7Yd3 0FpMT3aU7ZY9hx5ca3 0IzNh4ePJcSNfSMkVNjPQpXHiV3 1GhFr3TPBTTDSWAQZ3 1HIH93HF4QI3 1KvGe3SRBSYHTnLTmQNsRIgSNf3 1K5I73RWBOSUQTPQVGKb8Am5HeAHZF8VHNTFORCMLGOJHMECQM3 1EpMA6abKbV6 1FKMC7XcDhaAbe3 1FlMV3ZX5YZ6aq7df3 1J1Nn4cVBfOJeTKkUOkPPzV3 0GhFr3TLESPESVBMa3 0KvGM3QQEUWIUYKUrNTrROqRSbRNdRIh3 0I-IJ3MZB4WGFS8JIJF7FPK3 0EUMG7eaBeWOcTOfU9 0F3MG9aaFlYGha7ab3 0FgMf3Xk6bd6bb3 0J4Nu3bY8aVCgLJrSPjPOwU3 1GiFr4SHJTPJTSFPVBLc3 1KwG04PUDQXCTZ9Vd9Sa3 1KZGO3cnQStQReRNeSGi3 1J2I83Nc7PYBGUGFX9QU8KMKNJLLHINI4LG3 1EPMK5ZZGbX6 1EdMNAiSWgZMoZHfb8aZ3 1FUMq3bh7ed3 1JAO23cY8ZVChJJrPNgRLlTAeX3 0GtGB3OC5RCQPCMSUIRXDKd7Rb3 0KzFj3OXBLa3 0KXGK3cmPVgQShOSbLNbENcDOd3 0JFHn3GmBLcEFWAFV6OTBNOKLIME8FF89F83 0EdMPBhYSpYIgb9Xd3 0FHMt3dh7ed3 0EIMP6eXGdV9 0JGOC3cX8aVDeMHiMKqOGiT8cW3 1L4FZ3QVBOXDRYAQa3 1KWGI3aiNUiONhGIkKNe3 1JTHO3BuBDkCHXAFU6NTDNOLKJLFAIG9EF9BN9GSHNRGUSEWNCLPSENYCJh9Qd3 1EDMS7jXPgYMiXPfYKbYFYaAXi3 1F4Mw3fi7eb3 1JMOP3YU5gSFoDJkPFkR8bW3 0LCFS3OSGMWJOZBPe3 0JgH13Fn7FoAFkCHcEKUBMTEIMM9AKHCJICIMCNQ8VRAVR9WQJPPOFPSBPUBLXCObCOgBQf3 0KVGJ3Sk8LrLSbJMe3 0E9MV8kaXraMYYIWbDcj5ik7gb3 0JWOp3TJ5YR9lLGrDFjQ8dW3 1LIFN3QQGOTOMVKMZDQcANm7Om3 1K0GU36z76zBGiHGhNPXNOVJLRKIMM47LKHJKGGPEPQ3WUEWQDVWHOTNG8K94RESYFSbGSjGPZ8Va3 1KKGX3UhCSfHRcFPb4 1E3MX8icWjbQaaIag9be7if7ic3 1JeO-3TG8ZQCpIGjHDgR8cX3 0GoEi38Q98PFNWHPbJTeKRbEUg3 0LOFH3MMNQTQEVEPYIRaMQdMOnHOmCNmAOm8Dx8BuA8sFDiNMZPHTK7GM47LHDDQ9OVDRWDTXURaVNmX3 0KCGj4Og4 0DzMZ7ecSaZXifJhl7ig8hb3 0JmP93WT4TH9bNDnKEiHAcT7cY3 1GjET3EWBGTEHQGNWIPaKPgHSi3 1LWFB3MIQNSOOWENWAFaQQZVRcWNnSNnOLvHLvACzALiBLfECkKGcOMXLNUILRLHMM6ALID8UPFWPLeHKYJLYTHfU4 1DuMc7caPabWkhHgj8gf8eb3 1JtPJ3UFAcJDkODgF9bV7ba3 0GgEE3MZANXEGUGJSGOWFOZIPbKRdBUd3 0LfF04OIORTRQWOJV72bQPXLRZCOjAOqVNqQNqLQm9Th7MpBDnEEhK9hPKXPLUN4KMBHLNMARO3 0DmMf6eZMbbVmmErs3 0JyPQ3VGBaPDcQDgQDdI9bW6bc3 1GaE03RY8EYHKYHFWCFdGRaATb3 1LpEo3QJKRUOMXLIW6GXGJaPHXA 1JzFPAfbTXaVLyMQm6Sk5Rg8SbBJgEHfKGePCeVJVR8NM8KMKM6PQ4 1DiMj8eZQbaVmmGot3 1K0PW3ZDDnJDbPAaW8hd3 0GODq3BaHNcFHb7GbBPa4 0LxEZ3RNGQUL6Y7HXHHXRPWKQV8 0JmFm7aZFYYIUq4 0JlGS3Rd5HjI1mRDcVLVRKSLGRMENLKQ5 0DeMo9eaUcaUkkHnu3 0K3Pb3YKEaQGqKBoV5YS4VO3 1GDDg3HaEQfCSZ9Hd5IX9OZ3 1M1EP3RQBQTFBV8FZIIUUOVPPU8 1JbGa4KfIDgQKaTEZUGTL5JKHR7VV4XU3 1DZMv9eaSdZSffJnsDed3 1K5Pg3aKHbQJlOGpS8aS8XO6eV3 0G5Da3LYBPjANc7PX7HXBNY4 0M3EF3NS8DS9OVFLYONTVRVRLV9 0JYGZ3Jb9KbRKbV9aWOWRNTLLQIMO5 0DXN28daOgZNghFjmHhd3 0K8Pj3aMJbRMnOGoPAfO8dV3 1F-DU3NY9PkAPbBPXDJVFLX5 1L-E73FRBNRJNWRRUUQVPKW7 1I0Fu3NP9QP4 1JIGb7IbUFbYIXXJVMLSHSS9bS3 1DUNE8fYLgYKgeFhlMaaGeZ3 1KAPp3aMHcPPqOIqNBgP3 0FtDN3PZ8NjCQbERWGMVHKV6 0L-E23LSBLNPQVUOUQLW8 0I8Ft3LLGMP6 0JHGb6JZU9YYJXJFUFUUBYR3 0DUNQ8hUNgZIedLdhRbcEcY4 0KDPt3bMJcQOrLJtOAdP3 1FnDI3BmEKWGLX5 1M3Dy3PW9QUERRMOOVQURLV8 1JcFf7NcJPf3 1IBFt3SQAOMLNN7 1JOGI3MSEVcAZb3 1JHGb5JWUITYHZTNTEFG7QW3 1DRNd9hQPcUNbXLbbMdhUch7 1KIPx3ZNFePLnMIiRClTBfL3 0FcDH3FeDMYBOW3 0M8Dr3OXARVEQQOQNVRURNV9 0JZFa8NaLPf3 0ICFt3PCSTROUQA 0JEG88MeWMeZNZZRVXMSMNVOPUPRTIRQ5 0JHGa4SW9UTCYV9aY3 0DONq8aTHePRbUPcWOZZPdhVZcLXc8 0KOP_3bLFiMHlPBpS7cR8aP4 1FYDB3DcDMY9QW3 1MBDj3PY9SVDPPOROVOTISU7 1JXFV9PaJQc3 1IDFs4RESVQOXPA 1JAG67OcTQYWRUYPQXMUQQRPSUSTYSRdIQX7 1DKO18bTHfMSfSQZZQegUZbHWc7 1KXP-3dO9eOAhR7gT3 1L9Pb3gR7cQ4 0FUD23GcEJYAOU3 0MBDb3QVBJMTPSJUR8 0JXFQ9PaGQd3 0JAG13OZHQVRSSWQOUJVQLPVTYTSdFTY8 0IEFs7RDPWKA 0DGOC7bVGfLSbSRaVRebVbaQYbEWe5 0LEPe3gS7cR3 1FSCv3ObAMZFHW9QT3 1MEDS3DPSQRKUP7 1J8Fu3QYGRVQTTVUPWRRSIWRIPWPaVQOKWP9 1DCOO7ZXCYUGgISdSRgZUbZOZaEXd5 1LHPi3jS5aT3 0FQCl3OdCLZHHVBOS3 0MHDK3IRORURRSJUO6 0JBFf3MZPTWTROVSTRJVQLUTOQQOT6 0D9Ob7ZWDZTIgFSbTRgZTdXMZZDXc6 0LMPo3kR3 1FMCa3RdBMbHGWGRU9ST4 1MMDC3HSMRTSSTNSN7 1JFFT3GXUNQOFVQMTSKN7 1D6Om8ZWEZTJfHTbPRiaTfVJXZBXc6 0FHCQ3ReCOaIJWKLT4 0MPD33OVELRTSSPTO7 0JIFI3GXRJTL9UNOTHPO4 0D2Ow7aXEZTKfISdLRgbSdUJZXDWZ9Sd8Wc6 1FCCI3QdDRYIKWKKV5 1MUCw3NXEMRSTSQSN8 1JKF83HVPIYHFWFHUBOQ3 1D0P67ZWFaRMdKSfJQaWQcbQcWFYc6 0F7CB3SbBSXFJXJLW4 0MZCn3MXFPSRSRSRO8 0JLE-4JVKBc84W3 0CzPF7ZYGbQOcLShFQbXPacNec6 1F4C73QZBLXIJY6 1MdCd3LXHRUPTPRQP8 1JOEq3JXFKZ3 1CvPO6aZGbROk7QaRPZUOZZNbiJbeAag8bc3 0F0C23RZALXFQYBRW5 0MgCU3MWISUPSRQRP8 0JPEh3MYBKZ3 0CtPa7aXHbQQhCQeMNZVMZZLfqGfi3 1ExB-3HZDRX8RV3 1MkCN3LUJRTQTTNRR8 1JPEa3NYALa3 1IREq3MW5PU3 1CqPk7bWHbQQgGQiFLZZIfqDff3 1MVQE3RR4YT3 0EtBr3IYDRY9RV3 0MmCG3ITNOQ8 0JSES3MXDLb3 0IhEi3JZ9KVDNV8SR3 0CnPu7aWGcQQk8OfMJbZGenAee3 0MmQJ3MM5XS5bS3 1EoBi3KYCMY5 1MoCA3JULOR8 1JTEK3KWFNb3 1InEX3DcHHWJPTCPM3 1CkQ38cUIbPQl7NeNHZXFaZCgn6dc3 1N0QN3JM7VP7YR7jN6bP4 0EkBa3KYBLY3 0MqC23KXKSUISS8 0JUE83LYDKc3 0IkEQ3EaJEW3 0ChQE7dRJcPRj9NdNIaUFaXBdf3 0NEQQ3GK9SPAYQ9fOBbQ4 1EgBU3LWAKZ3 1MtBu4LZJRTFTR7 1JPDx3PZ6Hg3 1InEI3EZHJa3 1I4EF5UTDSR4 1CeQO7dQJdOSp2IfSAcc3 1NSQT3QQ7GMBSRCYPDiK4 0EdBO3JVEJX3 0MxBl4LXIRUGTT8 0JMDk3Kf7Dn6LaFGXKJbCRWBTTDVNKRP8 0CcQY8dPKcORn8JgOAZV6ZZ3 0NfQW3SP8CKDRREXSFYSElQ3 1EgBI3ETKPWGPV5 1M-Bd4KWHOR7 1JNDY3Mc97rALdN6TXSTUQP9 1CZQf8eRKaRQkDLhMBZW8aY3 1NtQZ3UO9HKETQFYSDYVBqW3 0EjBD3LSGKULNVEQS4 0N2BV3HVHNU6 0JLDO3EiGGmIKbSPWVOTYRTWSVNTSBXO5 0CXQl7jORgLMiNAZW7Xa3 0O4Qe3ZMAKMEVTFaTDmW7aU4 1EkB83KSAET5PU3 1N7BO3GUHHW4 1JDDH3Ta9DdPFlVSYWQSZRQPUTFXQ6 1CVQp8jRQoMBZW7Xb3 1DBQp3cW8cT4 1OBQn3YT5aM9SKFiQ8ZT4 0NCBF3CWIEY3 0IxDB5KfPPZRTVMUTFYT9ZT5 0CTQt8jVRjSFaXAaa3 0D7Qx3eXDgU3 0O4Qw3iN8cMAYLFjL6 1N9B83EXECa3 1CPQx8fWOcXSaXPhUDjc6hXDfU3 1O2Qy3nMBcPBdJGeQEbP6 0MxB437Z3 0O2Qz4hSFeREmFEhMFbO7 0CMQ-8eXPcYTcYOnXAnZDiW3 1O3R06aTEeUKlODgLBoKEcM4 1CGR38gWPcYTfbMlWDrZChW3 0EGAo3OU6PT5 0O2R68jRQqLCjM8lN9gN3 0C8R76iXOcYTjcKoWDoZCiY3 1EoAk34VEKUJPQFSJ5 1B_RB5qaSodHoYEoYBiY3 1O0RC8jRU-J7yF3 0EwAX3QaAOXHMWNLUQQSRQPSQL9 0MXAr3QU7PS5 0BuRD6qcRteFlZDmYBlZ3 0NyRI7mQW-L7gS3uN3 1ErAC3UfBTYITWOKOQOTITS9 1N4Ao37W7NUDQTIQP7 1BhRF4vdPziCxcBlZ3 1NsRQ5qOXmRKnR7yO3 0NKAS3Ue7RcCJZFDVHMTORSMTO7 0BaRH6rcQzkBzeBla3 0NqRW8iRUcUXnRLnR8oU3 1NCAC5UdGSgPSaQRYQKUNKSPSSIUO7 1BLRL5mYMeZSkbKnfAteAja3 1NkRg5iPRdTYmSMmRAgV3 0B9RP5mXMfZSlbKke9rg3 0NfRq6gPMgSYzNBhW3 1B0RS6lYNfZTseElf3 1NaR-6jNTeSYwPFlV3 0AvRW6jYQeYUtfDfe3 0NZS39iQWeSYuPGkX3 1ArRcAgWScYUoeEcc3 1NYS99hRVgSWkSLoW3 0AmRm7eUMdXPeaEZa3 0NXSG7fSQdTTiTLnV3 1NZSN5bSFcVJgUDgW3 17yAq3XC3WD4 07_A-3WF6VF9XG6YH4 183B73UAAVBFYBCZD5 088BG3S6DV3MY7Hc85 18DBM3TGATGIWDMWDQZ9Ld74 08IBS3SECTEIWANW9Sa7RbFBbL4 18OBW3REBTDHV8NX8SYGTZHUbGEcK4 08TBZ3RFATAHV8NX8SYAVaFVcHGbN6 18ZBb3REAS8IV7OX7Ta8WbDWbJIdM5 0T19Z3Zs3 08fBc3QBBT8IV5PY6Ta8WcCWcKHdM4 1Sv9P3ap7Zz3 18lBb3QABT6JV6PY7Tb7WcCWbMNfL6 0Sm9H3ai8Zk9Yr6Xr3 08rBa3R9BT8IV4PY7Tb8WdAVbNQgK6 1Se9C3biBZnBYx7Yx3 18yBZ3R8BT8IV5OZ7Ta8VeAVcMQgL6 0SV983cjDapDYmBYmAWm6Wn3 094BX3QABT6IW6OZ5Sb8UeBUcMPhM5 1SM943dkGbsGYoDYnBWq7Wq3 19BBU3RABT5IX5OY6Sc9TeCSdNOhN5 0SD925dkJdzHXpEYpCWq7Wr3 09JBR3R8BU5IW6NZ9QcASeDRdLMgP4 1S4915adGZdLamKalJXrGYrDWs8Vt3 19RBN3RAAU5HX5Ma8Pd9QdGOdNIhQ3 0Rv905cdIZdNanMamLYtHYtEVt8Vu3 09ZBI3SBAV6GX7La8NcBOdHMeNGgR3 1Rn916bdLZdQbmPasMXuIYtEUu8Vt3 19iBD3SAAV9FXAJa9LcCMdIKeNEgR3 0Rd927bdMacRboRatOXvJYvFUu9Uu3 09qB63UC9V9EYCHZCJcEJdJIdOCeS3 1RT947cdNZcTcoSavPXvKXvFUwATu3 19zA_3VD7VDCZEEYDGbGHcLFcOBeS3 0RK977cdPZcUcqTZvQXwLXxFTt9Tt3 0A6As3WG6WFAYGCZGEaIEcLCcP8cU3 1RB9B7cdQZcVbqUavRWwLWwGUvASs3 1AGAi3W39b7BeC9bQ6aU3 0R39G7bcRZeWbqVZvRXwMVxGTu9Ro3 0APAU3YC7ZE8cI7cO3 1Qw9M7bcPZdWbqVYvRWwLVvGTt9Sn3 1AbAB3ZH5aL3 0Qp9S7acPYdWaoVYwRWuLVuGTrARl3 1Qi9Z7ZdOYdVZpTYpRVsMWtGTqASi3 0Qc9h7akUZ_RVrMWrHTmBTi3 1QW9r6ZlRXnRWqMWrHSt3 0QR9_6YmKXlOVrIUv3 1QNAB5XqBVn7Wm3 0ENA5OjVOhYNcZLccJajNcgMYdGTg8OmAPnBWfDckEgnFmrDmsAhq8jtEjkGspGkmDl-CabGedIemJenLbZMmUNfYOkWPcTPXBKPILM2MZHPk3PdLPlKPnROlXLhaIebFjlBdl8Yi8Wo8OrBPsESpKXdPcXPhTPpYPpIPcQPgCPhBOgGPlHPuCPgMPeJOj5Oo3Oo4OdENXJMI5FQMMVPNXQOh6PeRPoUOtaLdaJZbLYgNUgMVr8TnAThBMnBOsBQy9Px8Ot8Ns8Qx8Jy8Ix8Lo8Gm9Dn9LiASl9UxBUxCTvFSvHPoIQoIRgJJlMOmFPqDUn8Qj9Rq9Rp8Pp9UeFZcHxpInlGgkBbj9Xj8Rp8Nk8Jl8OnEj-Biz9ar9YmBYmDYcEibEdbEfgHfbIioIgbGlaEmaCld9gY9fTBaICYUCZWCkgGldHvfHwfH-eKrXKgZKidFhlAXcAUeBKqDCt9FsBFrDJiDIeFLaHNUIRPLTKOcDPl2PiCPXNPTQNKS81P82P82P82P81P8AR85U8JRCLNHJCKE7HE8EMFGO4HMDJMDLSFMSEMTCNTCNUQNTUMKd84k8Ad84h84i83d84e85a86b96b9NbAQhEKbMObOMjOPqOPpNWaNbbMbc8ef8Wo8KtAFqFNxHWgHblGWlEau9Um8Rc8Oa8FYA6XA7XA7WA7XA3TGKTLRQOVQPaOPZRPdRPxMOrROrRPoMPfMPcFOf3Oe2Of3Oe2Of3Oe2Ob5Oc4PfIPfPPvKPrIOqQPpMKlQKsPKnXFgZClU8jQCeTKrJKbOOZJOUJJRDKSDKUGKVFKXBMYCNXBPaJPYAPUIPYLPQJIOIIPFIR8IQ8IR8IRIHLIDHJFHIGH8JNCJOCJMEIQ4ILAHN7JP9IQ8IOEHI7LQ4KQHOVDPYPPbRPdSPgTP 0B9ACKlXKagKaXK_WK-WK_WK-XK_WLaZLWhLUaKMWG3WG3WG3VG3WG3WGSYFSf9JX9SUAURDW6KYOK 0Q3AGKiWKZYKWpIWqHUYGJW9UUAUOESUF6WF6WF6VF6WG7WG6WGRVHUTIYLJbTJwWKvWKwWKwWKwWKwWKaUKYNK 0F0AQJzWKzWKzWKzWKzWKzWKzWKzWKzXKzWKzWKzWKzWKzWKzWKzWKbWLYZLQjKQZJ2VI2WI2WI2WH2WH2WH2WG3WG2WG2WF2VF2WFHVG7WG8WG7WGSUIPIJ 09M8vPpVNqaLocJmgGlkDhkBhs8ZhOUtNXy9Qm8Nn8Ep8Hh8Cf8Bb8AW8DS8BO8EJBKKEIBHQGKSCMWDOaAPfAQeKRhKRoJRpNQsRP 0Ro8-OuXNrbKnfImiFkmCip8bo8as8Ur8Qp8Mq8Kl8Fk8Gf8Dc89Z8FU8DS8EN9GKCLLEMHGNEJSCLW3PaEPfDQgHRjJRsIQqPPmTP 0GoG56enCdmHfmGfmGaiCVi6 0HnFw6hdGhbHbVFYP6 0F5MD6kTBqWErWIqQHmPFlOCnU6 0K7J16XdEUgIVhGUg6 0JzHM6YDGYMIkBFgF6 0JkFn6XiEZkIUgIOgFIZ6',
    pull: '1ISNA3fM3 1F2N34iNEfOEpD4 0IQNC3cO6bS3 0EwNF6rJYlNafLYiE8 1ILNL3hG8cR3 1EsNO5lPXpUXjQWbPVcEVaK8 0HgMU3IZFRZGUfCXi3 0ILNL3YS6eL9dQ4 0EpNY5cRGfUVoWVhVSfTQcTPaPQZ7TXH9 1ILNM3YR7eLBdQ4 1EpNg5bRIdUSpXQpYNeVNfSLdLMXJPS9QTJ6 0InLh3HWCSX8TZ3 0IGLv3Kd7JZ3 0H8Mh3Ti7Sa9QVDLPERaCTg9Yi7YY7eY3 0IKNP3ZO9eLDdQ5 0EqNn5cSJdVQvaMhaJfXMaUOnKKfGIWIKQHPPMNPK4 1IoLV3OYBKVHQYCSc3 1IDLl3Ef9MZ3 1HaM13Kb7JZ7Qa4Tc4Ul9TbCRWFLQFRWERZDPgIQaLNTNMPKMO4 1EsNx4aSDdVLvbJiaIgXOhNSiPNsQCfW9jO3 1IJNS3aLAdMEeP6 0IpLK3HaGJX3 0HoLl3Gb8LeDKYFNY7Tb6RlASaDRVFNRGQVEQZENfIPXKSULNPJLT3 0IJNS3bLCcMGeP6 0EwO43bTBeWIpZGjcIfWPbTTfNTeQSjTKqT9hS3 1IpL93HbGMa3 1HaLf3AeGNXBOZ6Ua6QkCRZEFPHEbIMXLLQJMU5 1IINV3cHEcOIZSFbT7 1F1OE3ZU7dWCmZGoZUcTUiKTdTSrQHtV3 0IpK-3QYANcHLZ3 0HKLb3Ga3 0GyLg3QZ6PiDRaGGOIFXLGXONQIPV6 0IINV3hAKaRGbT7 0FDOO3bVBgZSkUWdUVjKUeTRqSFrW5ZY3 1IqKo3NYCPcIRZEPZ3 1I6LH3Jb8CX3 1HGLT3Ja6FV8OiEQZHHQKFUNFVQHQ7 1IHNX3fFKbQReN8 1FKOd3eRNeUTgSVqLSrSFqY7cZ3 0IpKb3OYDRZIQcHOc3 0FNKd3NS6OP3 0I9L43HeCMYEHX78dAGYDJSAPhGRZICPM2PQQVKQR7 0IMNn3YS5VL9ZNHiJTgL7 0FPOo3YV7eNQrMVvRFiZAkW6aY3 1IpKP3PXCNbKLh3 1FLKR3NR9OT7MO3 1I5Kz3EcG9Y7CdEFXLQWFMQAPhHPYKNUNJQPANSNWHRQ6 1IXNm3XS7WKHdJTfMUeN7 1FSOw6dMSgQWdYVdTRfWLfUFrb9iV3 0IrKG3OWCMaMRZKPc3 0FLKN3ON4JP9HM3 0H_Ks3HZ9KX3 0HJK-35ZROYKQU9NO9MhKPXNMSP7ITMVKTUDSP6 0IgNn3YR7WKIeHUdNUdNA 0FUO-7bRNaVVdaVeSReXMiSFsc9hV3 1JLJH3La9Ma4 1IxK83GXMOYROYJPa3 1FEK93OQCNOBLR8OQ4VW3 1I5Ke3Ib8FZ3 1HFKs34ZKPVFRU6LL8OZGReMRWOEOPENQQTGRR6 1InNn3YS7ZGKhGVbPTbOB 1FRPA6bSGbbTYXVdUSfVNiSFpZAeZ8gV3 0JQJ83GdCMZ6 0I-J-3IZOMYUNWNOZ3 0FEK73LLCJJCCJ5UX3 0IAKI3PeALdDKaCMY3 0HKKi3EXDEXNRVMNQ3 0GPKU3TW7KfKPXMJSKFPPQTHTS7 0ItNm3ZT7bGKlDVZRQXPC 0FMPP6bTGabSYXUcUSeXOkQFrZ9gZ7eU3 1JTJ03FeGMZ7 1FFJx3QX6PT875BMQBRR9UW6Va3 1IoJu3KYCKY3 1I3K73QfJNdLMaKIa8MYA2XUMQSOVHRS3 1GKKL3IfFPXGKTGKRMRTHST8 1IyNm3bR8dHJmGTZQOWPA 1FIPc6aUEZbPZXScUSeYNeRIbVFnZ9oY3 0JWIu3NbALYHQXEQZ4 0F2Jk3QV7LM9KHBRNHRVGPP8Ub3 0HzK33LcSQaWQYTKYEJZKDUXLSOGUJOU3 0GIKB3IgDNYFNUIOTNOP8 0ItNy3YT5cS3 0J2Nm3dP9dJInHSZOPWO9 0FEPp5ZVAbZOcVRfYNkSElZ3 1JaIj3Pc9MZFPXFMX6 1FHJW3JU8NZ3SW6KK9G5JRVFST9UY4 1IlJi3KVFMU3 1HrK03BbA6ZJBTIBUHHTBLhMMaPLTSNP7 1I_Nz3YT5cS6XP4dQ9eMGoFQZNQXM9 1FCP-5dXLdVPeZMnTBea3 0JfIU3Of8ObDPYGJW6 0ItJN4PZJRXPMUEOZ3 0HjJx3Da72XCDTD6NHMUHSXGUaETiUPZZPUYOQBPU3 0FFJL4IV7MX3 0EpJL3IIBPGGQHKUVJPY6 0JANy3bQ8YN6mHFlHPZMQZK7 0F9QC5YU7cVHbUMebJkSCgZ3 1JkIC3Nk9OdDNaCMV4 1IuJ74LUMSXIPb3 1HcJr3Ab8BVAHTB8LGAQJRWHSYDSjHTZGJUDNR4 1FFJF4TT8RUAGU3 1EgJ63QOAQMFO4LTVIPd5 1JKNy3aP8ZM7y6NaJMZJ7 1F8QT4XT7hNKfcFhR9eW3 1FCQYCWcDXQC 0JdID3Qd4Mc3 0HaJi37c8EV8FR9GOFFOKISGPWDQYAReMSYQQVKPR5 0FIJA5MSCFP3 0EeIx3PNCROHSEJREMSZESg4 0JUNy3ZP9XM8rGIdNMbLLXQLYK7 0F7Qj5ZR9ZWDXPGZTHgcCgQ6bW3 1HaJa3LX6Eb8DV5EOB8FJHNJPXIBgOPWHST7 1FMJ58TSERUHAO3 1EdIl3QQBQMHSDJTELURMTWJTZETj3 1JfNx3XHBsFIcPKYIMaRNWSMaK7 1FOQu9Ua9ZS8 1F6Q_4ZP9YaBYMDYTEhZ9eW3 0HbJT3FW7Dc3 0GjJX3NRAKMBFGAKICSWBFb8Pe4 0FSI_8MOKAM3 0EcIa3RRAQMGS9IS9KUSLSTKTWHUaBVp3 0JpNw3YKDrDIeMGWILZPPYPKaP7 0F6RD4gLBcW8aZ3 1HmJJ3KY6EW3 1GoJR3KRBHLBFG9GG8QQ3 1FSIp6LRJGN8OT3 1EbIM3QRBSNES7GR7JPLLQREUYAVZ7Yo4 1J-Nw3YMDt9IYPHVKJYOObNPeM8 1F4RM3Wd6YX8aU9dQ7aW3 0HyJ53La5Ba3 0GvJI3HUBFNC9A78B3 0FPIX5LREGP6OV3 0EZI83SR8SKDUFDUFDTMEJEDRRBSV9TY8UZ5Wb3 0K9Nv3XQ9YREnFIaRHXQFVJIZJQbQNhPCWU6 0F1RS3VeDZaFaWDiU3 1ERH53PR9ED3 1DvGd3QX5Tc3 1HbJ43FY3 1G-J93CUCDOCDIACC6BC3 1FLIN5KR8FL3 1EZHw3SQ8UO9XS7ZW3 1KKNu3aKFmHIaPGXQETEMYPQcRRnOVVSNbRBhT4 1F0RT4UgIXdIcYEiW3 0I2Io3Dc6EdAEY3JX8CSCFOBEOBGJ9GG6GH3 0F2Hi3LH9957LK5LQ3 0DlGT3RY5Tc3 0FJIG4KS7MN3 0KUNt3aKEmIIaQGXOESGLYPQdRToPVcMGbV9gV3 0EZRL7ZZCaYEnY4 0E-RT5WbDRfLYcLfbGlX3 1KQHH3KQANXAHi6Br3 1J4I93Eh4Dh55i7GcBHbEKZGHYAJXB6QCFOBFNBAD98A492993DJH8MQ3 1DnGN3PS6SW6Sb6Td3 1FGIC3KO3 1KfNs3ZKFmKHaOFXNFSILZPQcSSpOUdPFhU4 1EXRP7fbMfcMYaMWfNacLhbFmX3 0KdHG36IMOWLNcFMgBAt9Bt7Dk79gA9gCGcEFbFEaDEaAJXC5OBELBELAFH8GH6E99E8BE9EHL3 0DtGP3GG7QT8Ra9Rk3 0KqNr3aLDjLHdLFWQFTIKYQPfQTmPUgPDeV4 0EVRS7ehPdoLneGkX8dY3 1KqHD3EPFDKTQVUQWSHhI9wFAwBGjABfCBdDBdDBdEDZACcAJYC6QB5HAHLAAA6FA7EA9E8GMNAHN3 1DwGP3NP6HB5QT5SW8TYATj7SZ3 1K_Nq3bMCiMGdJFXRFUJLZPPeQTjQTfQBfT4 1ETRX4YmFaeHccJohDnZ3 0DOFj3RV7SYBSi7Ta3 0K_HA3BLIAKXOTYPWVGeDRZEKhKHpIHqFMgFQaF9hFAdGBdHBcHGaFFZD8XCGUBCP9HOAIL8975JF6JF6A4EIL3 0DzGP3HI6KF3 0LBNo3aOChNGbPHbLGVJKaPPmLUfPDeS5 0ENRp3fgFghFhe9ea3 1DJFX3SW6SZ9Sf7Sa3 1JeGs4IcISaNMnMNnLLjK6lJBdKAeM8cN3bE4YCESBES9CL6JL3 1EpH64MJ7QMHOMA9L5IN7JJ4QN3 1LCH733GPKNXIPEQUDRWLRZQNfJNZ4 1LMNn3bNCfNHdOHaNIYJMZQRjLUcPGdT5 1EMRv3igEkn3 0D9FQ3Nh4 0JjGJ4Ke7Ga6UZ6Xe3 0JkGj3gHDYWEZYGacJVaKQdDQY4 0IzGu8acNXcTTgROnQOeOMdO4lOGaOGaPEaKEZFDaDDZCJWBJTADO6LP3 0EpH63OL6SIHTOFQP8OS3 0E7GL3JQ7FI3 0LQH43HNFGNQQRURQTPP7 0LXNm3aOCkFJaNKbHQgKWbPNeR5 0ELR_3gcAfj3 1JfGJ3FZ3 1JBGR5Wg8Xf3 1IDGw3LX5Ka4KX6UY4 1EmH03RP4VEFTICa73 1IqH55RkPSdTFkQBgO9bN9cL8dC8bC3X95P3 1LlH33AKG9KTSQSQN8 1LgNl3bNEeMKeIMcHSeLXbNHeS5 1EKS33ea6ce3 0IzGX3Qd9ef3 0ICGm5LXBMb3 0EmGh3WH8YA3 0IXHG7RZGSdTNfTMcSEcSFaQEZP8eD9cC5W7HU3 0LzH83RO9DKI9JTSSQSO8 0LnNm3cMHbPLiARiAXcOHhT4 1IFGO4NXCRaKBp3 1EnGZ3YF3 1ImG-8HZTLZ9Ua3 1IRHF7HcXHgY7gYBcUBdFHcCEbBLX9DV3 1M6H93UO9SSCJMJ9ISSSMVQ8 1LuNn3cLKhINeESdEWePJkV3 0HlGG6VbEUbIQl3 0IkGt3BOHTSFWP8 0I2H66agUVYXRZX2iZGbULZMLU8ReCMcD3h8HW3 0MFH73VOBTSFGKMGLSSSNWQA 0LyNs3XRBaQLhJNfDQeDTbSQbUKkW3 1HaGG3Xl3 1GLH49UMHRN3 1HkH89TcOSaWDfSOYPGWAIV5SkCReCBd3 1MQH53PJIHJQQOUQRPSP8 1L_Nu3aOHbROhHKk2OhRIjX3 0FCGT5VZ6ZXAYUATU8 0HWH33UX7MVLRZRRXRPWGSb3 0GwHG3OYELVJOUCNQ3 0GTH47SMOUMKUREMT6DW8QU3 0MaH33RRCRNMPOQQHWTSTTRHTU8 0M5Ns7ZRIbSPgGJj9JfSFkY3 1D5FF3KQ6QQ5RO3 1HNGl3NdHSWISUCRW4 1GvH53RYCPXNRVRSUNTTJTMQULLTQBSS5NV36WCQTCMTKLSBXT6 1FFGR6hXHQXGRV8 1EtGy3gP3 1MiH03OOJOJUUEWOL8 1M7Nt6eSJZTNh8HeNFgTBhY3 1CwQx9QpPOhHekBfe4fd3 0DCFH3TR7KT9OOBSNAWI6 0FpGP4OUATT5 0GtG-3OYFLUKSGJTM7 0MrG-3ONJPKWVFYSQQTQB 0MJNv6bMLbHHbPEhRBib3 0CgQu7RiWTcVWeRbfMot9UZ7NY3 1DKFF3PPAKWBSUERQIUPMXLMbKFaRBgQ5 1GsGu3PW7MR9TRAUM5 1MzGy3OLMSKWUHYRQRUQA 1MPNx5ZOHXOKYNHaSFcUDcWBlh3 1CVQvBSgWUdZbgVgjMchFTZCHb3 0DOFF3YRBVPH9ZFTSIUONYJVbOVhOHfS4 0N5Gv3OIPTBYTQURO9 0MTO04ZBJYQHaTFbWEaYDhhAcb3 0CHQxATdSXcYnrQZfLSbHFXASY7VY3 1DOFF3YSAXOJaLINdHKbGTVHWRJgEMdQKfP4 1NEGs3PIOUDYTQUSRHVT8 1MVO24bEJYQJZVIeZFimAcc3 1C9Qx5KZBUaLcaXebZjnTXbPQbK5YBUY7YZ3 0DOFF4ZSAXNLaLLRZMVTMfLMdO5 0NOGp3SSAUPKWLVVNXUQRPP9 0MXO63dJIYQJaUJccHipAcb3 0BvQy6GWSPZVtgZaaYTcWWfQ8bETZAZb3 1DRFH4cLMgGRcPJXQ6 1NYGk3TU9URGWEWUOPQQ9 1MZOC3fMGaRJYVImxAcb3 1BrQy8KVSLZVGVXPTWTXWXbYlgXYaVUfPJcFWYDdc7XZ3 0DcFR3bKJfLQcMRaPIVP5 0NjGg3SUAURHWHVVQQTP9 0MaOL3ZR6eSFcRImzAZa7aX3 0AxQs6SdIYbUZVYWdXYcUVaQdpAdd3 0BqQwAKUUQXUWaUTXUGVXNSSOXJbQAVV6 1DrFZ3YLFiHObMQXMGRP4 1NsGe3RNJVMUVPRVP9 1McOU3YR5eTDdSHl-Cab7aX3 1BqQwAKUUQXUWZUTYUFUWPTSPWIdO9WV6 1AjR27XdCTlDbiLZXLaUJYINZUOZZMcm9cc3 0E7Fe3WOAfEMZKOWNGRP5 0NzGc3RPGULTWRQWO9 0MeOb3nNHdmFemDab9aX3 0BqQwAOUQRWVRXUVaURXUGUWQTQQWJhN9XT6 0AdRf7eWJdSJYRJXKOYVOaZMYfGYXEWbBac7bY3 1GMFN3MQ3 1EOFh3ZCHZHLWPIUO8aV3 1O4Ga3QQGUORVPOXQ9 1MgOj3fUBcSFYWGdmFenDab9bX3 1BqQvAKVUQXUWZUTXUDUWSUSVSKeM7 1AdRj8eTKeQJYSJXKOYZMWiGdZCbc7bX3 0GQFM3RQ8CH3 0HYFT3FU3 0EeFl3VDGXMJZJAaT3 0OCGY3PPIURRWQRWOB 0MkOv3iPEZWFdnFenEab9bX3 0BrQv9JUUQYUVZTUXUCUVUUTXSNdPFaR6 0AcRp7fPLgMIgbCbb7cX3 1HWFI3KW8CW3 1GXFH5QTDQPHGMBMO3 1EpFp3W8JYOGaO4 1OLGV3OQJURQVQNZP8 1MmP73ZV6eNEZVFdnFeoFbb9bX3 1BrQv9JUUQYUVZTVXUCUWWUWXTUgPMdO7 1AcRy6gLNhLHdWDdc7fY3 0HUFA3HWAFU3 0GoF83JXGOTONLLFOHMN4 0EyFt3XBJYPGZP4 0OUGT3POLUSQWRNaO9 0MlPQ3bS7dIEZVGbcHizFbbAcX3 0BrQv9JUUQYUVZTVXTNWUTUVXSWfQSiN4 0AZS85jIPoFEda7gX3 1HaF33BWDAQ4GWLOVSSUTPOPDOMML6 1F5Fv4XDLaJ4 1OeGS3QOIUQQWQLZQ7 1MRQ33hI3 1MhPk3eO9dFFaTHdeJixFbbAcW3 1BrQv8MUROWTePLgT3 1AVSJ6jKRbRUuCAgW3 0HiEy3FVI8QCLRDDVUIORDQRRRKRN6 0FEF-3WCLXPFYS5 0OmGR3PHQWPKZP6 0MUQ64bQBjLDfBIbTJZYKacLlyFba9bW3 0BrQv8RUFbV8aX3 0ARSW5iKSbRVlKPvC3 1HmEl4LWHOWL8QFKSJFST2NUPRSRK6 1FOG13VCLXRFbS5 1OuGS3QCSVRMYN7 1MWQB4jNIi9KbTMaYMacNmyEbZAaW3 1AOSj6hLRcRUnJMnIDjK3 0HvEW3Pa8IVL9RGFQLHURESUKRXSTXOK8 0FXG63UDNZRJdQ5 0P0GS3Q8SVSOXN8 0MYQF7iSNfAMZUNbVNcbOglJfmEbZ9bW3 0ALS_6lETqFKnKAjK7gK3 1HoEK3RZ9OWDESIERMFTRFUWOSYRRZTSSRQ9 1FfGC3ULGXNPYRNbO7 1P7GS3Q5QVRNVOA 1McQN7eULYUNdBOYTOZVPgcPfmKgmFbaAcW3 1AKTC7fLPcRTmGL-A3 0HgE53UY6SX8GUGGUOGTTGTYLOXTRKVR8 0FnGG3UMGXLQZPQYOA 0PEGU3SFESGPVQKWP9 0MgQW7cVHaTNaBQZRQZWQdbQgnLhnGcaAcX3 0AKTK5eOMcRQy9CiP3 1HSDk3Xb7TZD5VSCOVSSIXR8 1FwGK3TKGYGSWPMYO6 1PJGY3TJGR4OVRLWP9 1MlQg8bWFZSMa9RYTRZWRaZRgnMhnIdcCeY3 1ANTS3iLGpI9eS3 0G3GL3SOBYGNUNSWQMXP8 0PLGb3ULIVNMT4NWL9 0MpQr8aWFZTLcBRZURbaQo-JdaEfY3 1GEGN3TOAYJJPERVOIZP6 1PNGb3VLJVONU2OXK8 1MqR06dYHYWLdDRZTRccQmtJbZFgW3 0GQGQ3XAITPKONPTOSWQKaP5 0PQGd3UGNVFPWGRWNMZM5 0MtRC8dZJZWNeIRZURbZPdhNcbJcYFgW3 1GaGR3ZJGVLJSNNMKRURSYOJfL5 1PTGf3TFOWERWEVYORbK7 1MuRO8eZMbWPYUQaNRaVRpiJkV3 0GlF-4TPDQNSUPVYOReL7 0GhGT3ZO7YM3 0PYGg3TOGVNPWETWEWaLWbQHaS6 0MsRY8gYQbXTjMRmeKmS3 1GpFh7TQKWSNaSIcR4 1PgGe3SRCTMLWGOWFSZQUaQTcREdV3 1MqRfAgYUcWXkQSmaMqR3 0GvFY4ZT8dT3 0P-Gb3LS7ST9TPCVKDYFKYQOcQKhS4 0MoRm9gXVeWYlSToYLlQBeV3 1Q9GM3SQ9QL9UMCaPEcU9bW3 1MnRuAeVUgWZkTUsWMlQHhV3 0MlS07dUPgWXpUSpVNpOLdVDgW3 1MjS98dUNfWUrTQqTMuOOgUDfW4 0MiSK6dTKcVQxTMoRNpSPgRQeTJkU5 1MjSb3ZPCfSMmULlTKwNPvNUgSIkT5 0MrSg3YSBcTH-QKqNLpQRoPWjPGlU3 1N2Sh3eTBuQL-JQ_KViQHkU3 0NOSi3vOIzJOzJTjSFkV4 1NlSi3kRDhPIrNNsNTkSIpV3 0O3Sj3nNGqNNpNThTQsU4 1OMSk3pNJxHSiTOpT3 0OnSj3iPGmLNiSJlT3 1P9Si3jLEiRAeU3 0NJNp3NO7 1NQNi3RSCRS7 0NWNb4RRCSS7 1NdNU3RRCRS7 0NjNM3RSCRR7 1NqNF3QRCRS7 0NwN73RSCRR7 1O0N03QRCSS8 0O7Mu3PRDRS7 1OCMm4RSCRR7 0OJMe3PSDRR7 1OOMW4QSERR7 0OVMP3PRDRS7 1OaMH3QRDQS7 0OgM83PSDRS7 1OmM04PSEQS7 0OrLu3PSERS8 1OxLm3PSEQS8 0P0Le3PSEQR7 1P5LV4PSEQS7 0PBLN3PSEPS7 1PGLF3PSEPR7 0PLL63OSEQS7 1PQK-3OREQT8 0PVKr3OSFPS7 1PaKj3OREPS7 0PeKa3PSEPS8 1PjKR3OSFPS7 0PnKI3OSEPT8 1PsK93NSFPT8 0PwK03NSFPT8 1P-Jt3NSFPT8 0Q2Jk3NSFPT8 1Q5Jb4OSFPT8 0Q9JS3NSFPT7 1QDJI3NTFOT7 0QHJ93MTFOT8 1QKJ03MTFOS8 0QNIs3MTFOT7 1QQIj3MTFOT8 0QSIZ3MTFPU8 1QWIP3LUFOU7 0QYIG3MUFNT8 1QZI53MVFNU9 0QcHx3KVFNV8 1QdHn3KWFOV8 0QdHd3KWFMW8 1QdHS3KXFMX8 0QdHI3KYFLX7 1QbH83KYGLY7 0QaGz3JZGKZ7 1QZGq3GZGLY6 0QXGg3LYBMY4 1QVFh3LTDIT6 0QYFX3HTIMU8 1QZFN3JUIMT8 0QbFD3JUHMU7 1QcF33KVGMU7 0QeEu3JWFMV7 1QdEk3MWEMW8 0QcEa4MXELW7 1QcEP3LYEMX7 0QaEF3MYEMY7 1QYE53MYEMY5 0QVDx3NZEMY7 1QTDn3MZENZ6 0QQDe3MZENY5 1QNDU3MZENZ5 0QKDL3MZDNZ5 1QHDB3MaENZ5 0QED23MZENa5 1QACu3MaDNa4 0Q6Cl3NaDNZ5 1Q2Cc3NaDNZ5 0P-CT3NaDNa5 1PwCK3NaDOa4 0PsCB3NaDOa4 1PoC23NaDNa5 0PjBv3NaDOa4 1PfBm3NaDOb4 0PaBd3NbDOa4 1PVBU3ObDOa4 0PQBM3OaDOb4 1PLBD3ObCOa4 0PGB43PbCNb4 1PBAy3ObDOb3 0P6Ap3ObCOb3 1P0Ah3ObCPb4 0OxAY3PbCOc3 1OrAQ3PbCOc3 0OmAI3ObCPc3 1OgAA3PbCOb4 0OaA23PbCOc3 1OU9w3PbBPb3 0OO9o3PbBPb3 1OI9g3QbBPb4 0OC9Y3PcBQb3 1O69R3PbBPb3 0O09J3PbBQb3 1Nw9B3PbBPc3 0Np933QcBPb3 1Nj8y3PbBQc3 0Nc8q3QcBQb3 1NW8j3QbAPc3 0NP8c3QbAQb3 1NJ8U3PcARb3 0NC8N3QbAQb3 1N58G3QbAQb3 0M_893Qa9Qb3 1Mv813Qa9Qa4 0Mq7w3QZ8QZ4 1Mk7o3SYCQZ3 0Mh7f3RYBRY3 0GiDXPpVNhYMldJgdHkoDgoBgoAalEbmHWaHSbHOdARi8Sc8Bn8TdAXgJZYKpaKoaKsfPjXOlYI-KJtUKoZImjPcXPlSPlSPxUOwUNsROsQOsRPqUOuWPuXPuWPnRPnSPuIPuIPgTPhZNgcMkbNbbNaoIUxJSjKPcKHXAMWENUGKRJ5RBLVCIYCHZB9gA8f99f8Ga9FZ96g8Cb82j82j8HZ8AW8QY8Br8Os8Ot8Os8Js8AyBTcBZw9Zv8Wo8Wo8Up8Tl8Tm8TlFYiFUiPyXOoTOnTOrOOsROmMOsUNrZNraNpXNqXOjaLfcHfhDbmAXgBWiPZtOZoEczEcyEbyEczEcyEbzEcyEbmHdfKqjNtcMsbMxfLhcIeeEbhBWdBRbBKaAKYA4Y95X92VA3UB2VCFSGMOJUOLWEOb6Nb7NVEMQ5MMALLAKYKLTPLYULmMGZ8ES6NR9OULITNKSSM8QNLWIJY82a82b8EX8EY86W87X8IV8Ca8CY8ET8FT8GR8GR8MW8NY8Sc8S_8R-8S-8Oq8Pq8Rn8Rn8Kv8Ir8Is8Kw8Pg8Pc8Hc8DW9DQBDQC5QC4RC5RC5QC5RC4RCSYASeBKtBKtCLtCNkCKlCMdCPYCQSEPOISMLWINaCNaDObGObGOWFMXELaBPbOPePPwHPkSOlYNmeKefPZXPpUPqUPeXPeaPdjNdh8gh8md8sb8hY9kXMZRNgCNiRLnZIZUIY9JY9LX9Md2NdANcAOO9MMIGLLHOHJRFMWHObHPeIPlGPoIPoJPXQOSMKO7LRAMRBMHAFD3FD3FMGIMGKSDLT8LS7LT8LT7LP9IMGE67DOLFK3GQEGPDFNFLVIOZMOiHPlQPkYMukMwfLveKnjJiiJrlLugOgWPtJPPLGNJHQGKULMWJNaFOfGPiKPlNPiSP 0EpF-HYmKWvKmILgSOqQORSNNRGHQGFTH 0MP6OLdXLZZKXmJXnHZqHdtHhsHlpHx_Hy-HryHrxHoxHoxHlvGkvGgrGhrGgrFdrFerFdqFctEbtDYlCXmBVrBTsASrAVqAXsCatCZtCXnBVpCSwCRqDM-DM-EPnEOoELtFKtFLqFKrGHsGHsHFtHFsHFtIBuIBuJLgHUUIUPMVLOXSOw1OnAOnAOm9OlAOm9NhDNhDNhBNgCNeENeENeCNdBMcBMcBMZDLYELT6KSGJSFJXTJcQJaOIZCGWIHSGLNOMVTMaFLaFLZ7KTCJUCJPBIQAIL4IM4HJ5HJ6HI8HI9HIAHIBHF9HE9HF9HA7HA6HLHHOHHOAIR7JU2KZCL 0MZOVNYcNbvJTqITpITZJMbKUUKVSKY3MaCMdAN 0MMPoKZZKVbKUPK 0ExHi6fcClqIevFZn6 0FeGG6ke8gaAvaDwaHpWHcUIbSIdIIYIIVEHTOGSQG6IDNUBLX9Eg6 0HdH56hXGiVIhUEcS6 0J4K66P8DW9FW8IXNIfDGvCCqC6 0HCFa6KVCNaFSfGUmIYoGafEdaBhU6 0FIHi6B6IOLFPK6 0D7Rj6gbBjZGqXGpYGgTDfL6 0EVFt6HTE9NILPHEHCRU9RY6 0GIH86QUFOUIIU6 0C-R26YmIXn6 0J4O96IWIIW6 0FXK56OGIUOFVP6 0JiGq6EWCFWIBbFRSDQJ6 0MT6PBGzBH-BGzBH-BGzBG-BHzBGzBG-BHzBG-BHzBG-BGzBHzBG-BGzBH-BGzBH-BGzB 0MTP-BG2BH2BG1BH2BG2BG2BH1BG2BG2BH2BG1BH2BG2BG2BH1BG2BG2BH2BG1BH2BG2B 0HLG3M-WM_WM-WM_WM-WM_WM-WM-WM_WM-WM_WM-WM-XM_WM-WM_WM-WM_WM-WM-WM_WM-WM_WM-WM_WM-WM 0UUG459PBAPI9PO 0TQFlOorB 0HbG3IEA6 0HmG3IEA6 0HxG3IEA6 0I6G3IEA6 0IHG3IEA6 0ISG3IEA6 0UUG459dBAdI9dO 0TQGPOoBB 0HbG3IEs6 0HmG3IEs6 0HxG3IEs6 0I6G3IEs6 0IHG3IEs6 0ISG3IEs6'
  };

  window.GymSky = { mount: mount };
})();
