/* The 3D stage: one engraved athlete, his machine, a dial on the floor. One WebGL context for the whole app.
   const st = GymStage.create(); st.attach(hostElement); await st.load('latzug'); st.red(['lat'], ['bizeps']); st.play(); */
(() => {
  const T = window.THREE, SCALE = 1.6, UP = 0.9, cache = new Map();
  const RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // ---------- data
  async function unpack(b64) {
    const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
    return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  }
  const json = async id => { const r = await fetch('motions/' + id + '.json'); if (!r.ok) throw new Error('motion ' + id + ' ' + r.status); return r.json(); };
  const once = (key, make) => { if (!cache.has(key)) { const p = make(); cache.set(key, p); p.catch(() => cache.delete(key)); } return cache.get(key); };
  const body = () => once('#body', async () => {
    const d = await json('body'), [bi, br, bl, bm] = await Promise.all([unpack(d.idx), unpack(d.rest), unpack(d.line), unpack(d.mus)]), n = d.f * 3, idx = new Uint16Array(n); let run = 0;
    for (let i = 0; i < n; i++) { run += (bi[i] | bi[i + n] << 8 | bi[i + 2 * n] << 16 | bi[i + 3 * n] << 24); idx[i] = run; }
    const v = d.v, rest = new Float32Array(v * 4), at = (i, m) => { const x = br[i] | br[i + m] << 8; return (x > 32767 ? x - 65536 : x) / 32767 * SCALE; };
    for (let i = 0; i < v; i++) { rest[i * 4] = at(i, v * 3); rest[i * 4 + 1] = at(i + v, v * 3) + UP; rest[i * 4 + 2] = at(i + 2 * v, v * 3); rest[i * 4 + 3] = (bl[i] | bl[i + v] << 8) / 65535 * SCALE; }
    return { v, idx: new T.BufferAttribute(idx, 1), rest: new T.BufferAttribute(rest, 4), mus: bm, names: d.muscles };
  });
  const motion = id => once(id, async () => {
    const d = await json(id), [bp, bn, ba] = await Promise.all([unpack(d.pos), unpack(d.nor), unpack(d.ao)]), v = d.v, m = d.n * 3 * v, frames = [];
    let P = new Int16Array(v * 4), N = new Int8Array(v * 4), O = new Uint8Array(v);
    for (let f = 0; f < d.n; f++) {
      const p = new Int16Array(P), n = new Int8Array(N);
      for (let c = 0; c < 3; c++) for (let i = 0, o = (f * 3 + c) * v; i < v; i++, o++) p[i * 4 + c] += bp[o] | bp[o + m] << 8;
      for (let c = 0; c < 2; c++) for (let i = 0, o = (f * 2 + c) * v; i < v; i++, o++) n[i * 4 + c] += bn[o];
      for (let i = 0, o = f * v; i < v; i++, o++) { O[i] += ba[o]; p[i * 4 + 3] = O[i] * 128; }
      frames.push({ p: new T.BufferAttribute(p, 4, true), n: new T.BufferAttribute(n, 4, true) }); P = p; N = n;
    }
    return { id, n: d.n, frames, gear: d.gear, cam: d.cam, hands: d.hands, marks: d.marks || [], floor: d.floor !== false, note: d.note };
  });

  // ---------- engraving shaders
  const LINES = `
    uniform float uLine;
    float one(float phase, float w, float tone){ float f = abs(fract(phase) - .5) * 2., c = clamp((tone - f) / (2. * w + 1e-4) + .5, 0., 1.) * step(.02, tone); return mix(c, tone, smoothstep(.34, .85, w)); }
    float cut(float phase, float tone){ float w = fwidth(phase), k = max(0., log2(uLine / max(w, 1e-5))), i = floor(k), m = exp2(i); return mix(one(phase * m, w * m, tone), one(phase * m * 2., w * m * 2., tone), smoothstep(.55, 1., k - i)); }
    vec3 ink(float c, float tone, float red){ vec3 col = mix(vec3(.965,.955,.935), vec3(1.,.231,.188), red); return col * (c * .74 + tone * .26); }`;
  const LIGHT = `
    float light(vec3 n, vec3 v, float ao){ float k = max(dot(n, normalize(vec3(-.62,.62,.52))), 0.), b = max(dot(n, normalize(vec3(.85,.10,-.30))), 0.), r = pow(1. - max(dot(n, v), 0.), 3.2); k = pow(k, 1.18); return clamp((k * .96 + .05) * (.25 + .75 * ao) + b * .42 * ao + r * .34, 0., 1.); }`;
  const DECODE = `
    attribute vec4 aP0, aP1, aN0, aN1, aRest; attribute float aRed; uniform float uT;
    vec3 oct(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
    vec3 bodyP(){ return mix(aP0.xyz, aP1.xyz, uT) * ${SCALE.toFixed(1)} + vec3(0., ${UP.toFixed(1)}, 0.); }
    vec3 bodyN(){ return normalize(mix(oct(aN0.xy), oct(aN1.xy), uT)); }`;
  const HULL = `vec4 c = projectionMatrix * mv; vec2 d = (projectionMatrix * vec4(vn, 0.)).xy; c.xy += normalize(d + 1e-6) * uPx * 2. / uRes * c.w; gl_Position = c;`;
  const uni = { uT: { value: 0 }, uRes: { value: new T.Vector2(800, 800) }, uPulse: { value: 0 }, uLine: { value: .2 } };
  const mat = (vs, fs, o = {}) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, extensions: { derivatives: true }, ...o, uniforms: { ...uni, ...(o.uniforms || {}) } });
  const bodyMat = mat(`${DECODE} varying vec3 vN, vV; varying vec4 vR; varying float vRed, vAO;
    void main(){ vec4 mv = modelViewMatrix * vec4(bodyP(), 1.); vN = normalMatrix * bodyN(); vV = -mv.xyz; vR = aRest; vRed = aRed; vAO = clamp(mix(aP0.w, aP1.w, uT) * 1.0039, 0., 1.); gl_Position = projectionMatrix * mv; }`,
    `uniform float uPulse; varying vec3 vN, vV; varying vec4 vR; varying float vRed, vAO; ${LINES}${LIGHT}
    float band(float x, float a, float w){ float f = fwidth(x); return 1. - smoothstep(w, w + f * 1.3, abs(x - a)); }
    void main(){ vec3 n = normalize(vN), v = normalize(vV); float t = light(n, v, vAO), side = step(abs(vR.x), .33), red = vRed, ph = vR.w / .0092;
      float hem = .735 + vR.z * .10, waist = 1.012 + vR.z * .06, sh = side * step(hem, vR.y) * step(vR.y, waist), shoe = side * step(vR.y, .088 - vR.z * .10), hair = step(1.722 + max(vR.z + .01, 0.) * .62, vR.y);
      if (sh > .5) { red *= .55; float e = band(vR.y, hem, .0035) + band(vR.y, waist, .0035) + band(vR.y, waist - .034, .0012) + band(vR.y, hem + .013, .0010); t = t * .34; ph = (atan(vR.z, abs(vR.x) - .10) * .10 + vR.y * .16) / .0092; float c = max(cut(ph, t), min(e, 1.) * .9); gl_FragColor = vec4(ink(c, t, red), 1.); return; }
      if (shoe > .5) { red = 0.; float sole = step(vR.y, .021); t = sole > .5 ? min(1., t * .5 + .62) : t * .62; ph = (vR.z * .8 + vR.y) / .0085; float c = max(cut(ph, t), band(vR.y, .0225, .0016)); gl_FragColor = vec4(ink(c, t, 0.), 1.); return; }
      if (hair > .5) { t = t * .52; ph = (vR.x * .5 + vR.z + vR.y * .4) / .0062; }
      t = mix(t, clamp(t * 1.18 + .20, 0., 1.), red * (.75 + .25 * uPulse)); gl_FragColor = vec4(ink(cut(ph, t), t, clamp(red * (.80 + .35 * uPulse), 0., 1.)), 1.); }`);
  const bodyHalo = mat(`${DECODE} uniform float uPx; uniform vec2 uRes; void main(){ vec4 mv = modelViewMatrix * vec4(bodyP(), 1.); vec3 vn = normalMatrix * bodyN(); ${HULL} }`, `void main(){ gl_FragColor = vec4(0.,0.,0.,1.); }`, { side: T.BackSide, uniforms: { uPx: { value: 5 } } });
  const bodyShadow = mat(`${DECODE} void main(){ vec3 p = bodyP(); p += vec3(.34, -1., -.30) * p.y; p.y = .002; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, `void main(){ gl_FragColor = vec4(0.,0.,0.,.80); }`, { transparent: true, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp });
  const GTONE = { steel: [1, .0085], dark: [.42, .0085], pad: [.50, .0075], iron: [.70, .0065], rubber: [.32, .0050], cable: [1, .01] };
  const gearMat = {}; for (const k in GTONE) gearMat[k] = mat(`varying vec3 vN, vV, vL; attribute float aPhase; varying float vPh; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; vL = position; vPh = aPhase; gl_Position = projectionMatrix * mv; }`,
    `uniform float uTone, uPitch; varying vec3 vN, vV; varying float vPh; ${LINES}${LIGHT} void main(){ float t = light(normalize(vN), normalize(vV), 1.) * uTone; ${k === 'pad' ? 't = t * .9 + .05;' : ''} gl_FragColor = vec4(ink(cut(vPh / uPitch, t), t, 0.), 1.); }`, { uniforms: { uTone: { value: GTONE[k][0] }, uPitch: { value: GTONE[k][1] } } });
  const hull = (px, col) => mat(`uniform float uPx; uniform vec2 uRes; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 vn = normalMatrix * normal; ${HULL} }`, `uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.); }`, { side: T.BackSide, uniforms: { uPx: { value: px }, uCol: { value: new T.Color(col) } } });
  const gearLine = hull(1.3, '#cfcbc2'), gearHalo = hull(4.5, '#000000'), pickMat = new T.MeshBasicMaterial({ color: 0xff3b30 });
  const cableMat = mat(`uniform float uPx; uniform vec2 uRes; attribute float aSide; attribute vec3 aDir; void main(){ vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.), e = projectionMatrix * modelViewMatrix * vec4(position + aDir * .01, 1.); vec2 d = normalize((e.xy / e.w - c.xy / c.w) * uRes + 1e-6); c.xy += vec2(-d.y, d.x) * aSide * uPx / uRes * c.w; gl_Position = c; }`, `uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.); }`, { side: T.DoubleSide, uniforms: { uPx: { value: 2.6 }, uCol: { value: new T.Color('#e9e5dc') } } });

  // ---------- gear shapes, all with smooth normals so that the outline closes
  const phased = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = f(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('aPhase', new T.BufferAttribute(a, 1)); return g; };
  function boxGeo(w, h, d, b) {
    b = Math.min(b, w / 2, h / 2, d / 2) * .999; const n = b > .012 ? 4 : 2, g = new T.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1), p = g.attributes.position, nn = g.attributes.normal, q = new T.Vector3(), c = new T.Vector3(), half = [w / 2, h / 2, d / 2], N = n * 2 + 1;
    const map = (u, H) => { const k = Math.round((u + .5) * N); return k <= n ? [-(H - b), -Math.cos(k / n * Math.PI / 2)] : [H - b, Math.cos((N - k) / n * Math.PI / 2)]; };
    for (let i = 0; i < p.count; i++) { const x = map(p.getX(i), half[0]), y = map(p.getY(i), half[1]), z = map(p.getZ(i), half[2]); q.set(x[1], y[1], z[1]); const a = Math.abs(nn.getX(i)), e = Math.abs(nn.getY(i));
      const inner = [Math.abs(p.getX(i)) , Math.abs(p.getY(i)), Math.abs(p.getZ(i))]; const f = k => Math.abs(Math.abs(q.getComponent(k)) - 0) ; for (let k = 0; k < 3; k++) { const on = (k === 0 ? a : k === 1 ? e : 1 - a - e) > .5; if (on) q.setComponent(k, Math.sign(nn.getComponent ? 0 : 0) || Math.sign([p.getX(i), p.getY(i), p.getZ(i)][k])); }
      // a point of the sphere for the corner, pushed out from the inner box
      const s = new T.Vector3(x[1], y[1], z[1]); const ax = a > .5 ? 0 : e > .5 ? 1 : 2, others = [0, 1, 2].filter(k => k !== ax), u = Math.abs(s.getComponent(others[0])) , v = Math.abs(s.getComponent(others[1])); s.setComponent(ax, Math.sign([p.getX(i), p.getY(i), p.getZ(i)][ax]) * Math.max(1 - Math.max(u, v) * .0, .0001)); s.setComponent(others[0], Math.sign(s.getComponent(others[0])) * Math.tan(u * Math.PI / 4) * (u > 0 ? 1 : 0)); s.setComponent(others[1], Math.sign(s.getComponent(others[1])) * Math.tan(v * Math.PI / 4) * (v > 0 ? 1 : 0)); s.normalize();
      c.set(x[0], y[0], z[0]); p.setXYZ(i, c.x + s.x * b, c.y + s.y * b, c.z + s.z * b); nn.setXYZ(i, s.x, s.y, s.z); }
    const ax = w >= h && w >= d ? 0 : h >= d ? 1 : 2; return phased(g, (x, y, z) => ax === 0 ? y + z * .6 : ax === 1 ? x + z * .6 : y + x * .6);
  }
  function lathe(pts, seg, f) { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); g.computeVertexNormals(); const n = g.attributes.normal, m = pts.length; for (let j = 0; j < m; j++) { const a = j, b = seg * m + j, v = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return phased(g, f); }
  const cylGeo = (r, h) => { const b = Math.min(r * .25, .004, h / 4); return lathe([[1e-4, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [1e-4, h / 2]], r > .03 ? 32 : 16, (x, y) => y); };
  const discGeo = (r, w, hole) => { const b = Math.min(.006, w / 4), q = w / 2, i = Math.max(hole, 1e-4), m = r * .80, k = r * .34; return lathe([[i, -q], [k, -q], [k + .008, -q * .62], [m - .008, -q * .62], [m, -q], [r - b, -q], [r, -q + b], [r, q - b], [r - b, q], [m, q], [m - .008, q * .62], [k + .008, q * .62], [k, q], [i, q]].map(p => [Math.max(p[0], 1e-4), p[1]]), 48, (x, y, z) => Math.hypot(x, z)); };
  function tubeGeo(r, closed, pts) {
    const v = pts.map(p => new T.Vector3(...p)), path = new T.CurvePath(), n = v.length, cut = Math.max(r * 2.6, .05); let last = null;
    const cor = i => { const a = v[(i - 1 + n) % n], b = v[i], c = v[(i + 1) % n], k = Math.min(cut, a.distanceTo(b) * .48, c.distanceTo(b) * .48); return [b.clone().add(a.clone().sub(b).setLength(k)), b, b.clone().add(c.clone().sub(b).setLength(k))]; };
    const from = closed ? cor(0)[2] : v[0]; last = from; for (let i = 1; i < (closed ? n + 1 : n - 1); i++) { const [a, b, c] = cor(i % n); path.add(new T.LineCurve3(last, a)); path.add(new T.QuadraticBezierCurve3(a, b, c)); last = c; } if (!closed) path.add(new T.LineCurve3(last, v[n - 1]));
    const len = path.getLength(), g = new T.TubeGeometry(path, Math.min(160, Math.max(12, Math.round(len / .025))), r, 12, false), rad = 13; return phased(g, (() => { let i = 0; const seg = g.parameters.tubularSegments; return () => Math.floor(i++ / rad) / seg * len; })());
  }
  const q0 = new T.Quaternion(), q1 = new T.Quaternion(), v0 = new T.Vector3(), v1 = new T.Vector3();
  function buildGear(list) {
    const root = new T.Group(), geos = [], movers = [];
    const solid = (g, m, tr, order = 0) => { const o = new T.Group(), a = new T.Mesh(g, gearMat[m] || gearMat.steel), b = new T.Mesh(g, gearLine), c = new T.Mesh(g, gearHalo); a.renderOrder = 2; b.renderOrder = 2; c.renderOrder = 1; o.add(a, b, c); o.children.forEach(x => x.frustumCulled = false); geos.push(g); root.add(o); const set = (i, j, t) => { const A = tr[Math.min(i, tr.length - 1)], B = tr[Math.min(j, tr.length - 1)]; o.position.set(A[0], A[1], A[2]).lerp(v0.set(B[0], B[1], B[2]), t); o.quaternion.set(A[3], A[4], A[5], A[6]).slerp(q1.set(B[3], B[4], B[5], B[6]), t); if (A.length > 7) o.scale.y = A[7] + (B[7] - A[7]) * t; }; set(0, 0, 0); if (tr.length > 1) movers.push(set); return o; };
    for (const p of list) {
      const d = p.d;
      if (p.t === 'box') solid(boxGeo(d[0], d[1], d[2], d[3]), p.m, p.f);
      else if (p.t === 'cyl') solid(cylGeo(d[0], d[1]), p.m, p.f);
      else if (p.t === 'disc') solid(discGeo(d[0], d[1], d[2]), p.m, p.f);
      else if (p.t === 'tube') solid(tubeGeo(d[0], d[1], d[2]), p.m, p.f);
      else if (p.t === 'cable') {
        const g = new T.BufferGeometry(), pos = new Float32Array(12), dir = new Float32Array(12); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aDir', new T.BufferAttribute(dir, 3)); g.setAttribute('aSide', new T.BufferAttribute(new Float32Array([-1, 1, -1, 1]), 1)); g.setIndex([0, 1, 2, 2, 1, 3]); const m = new T.Mesh(g, cableMat); m.frustumCulled = false; m.renderOrder = 3; root.add(m); geos.push(g);
        const set = (i, j, t) => { const A = p.f[Math.min(i, p.f.length - 1)], B = p.f[Math.min(j, p.f.length - 1)], e = k => A[k] + (B[k] - A[k]) * t; v0.set(e(3) - e(0), e(4) - e(1), e(5) - e(2)).normalize(); for (let k = 0; k < 4; k++) { const o = k < 2 ? 0 : 3; pos.set([e(o), e(o + 1), e(o + 2)], k * 3); dir.set([v0.x, v0.y, v0.z], k * 3); } g.attributes.position.needsUpdate = g.attributes.aDir.needsUpdate = true; }; set(0, 0, 0); if (p.f.length > 1) movers.push(set);
      } else if (p.t === 'stack') {
        const [w, h, z, n, pick] = d, gap = h * 1.12, slab = boxGeo(w, h, z, .004), at = k => [p.f[0][0], p.f[0][1] + .04 + gap * (k + .5), p.f[0][2], 0, 0, 0, 1], up = [];
        for (let k = 0; k < n; k++) { const o = solid(slab, 'iron', [at(k)]); if (k >= n - pick) up.push([o, at(k)[1]]); }
        const top = p.f[0][1] + .04 + gap * n, H = top + 1.0, x = p.f[0][0], y = p.f[0][1], zz = p.f[0][2]; for (const s of [-1, 1]) solid(cylGeo(.009, H - y), 'steel', [[x + s * w * .34, (H + y) / 2, zz, 0, 0, 0, 1]]);
        const pin = new T.Mesh(boxGeo(.05, .014, .014, .003), pickMat); pin.renderOrder = 3; root.add(pin); geos.push(pin.geometry); const yp = at(n - pick)[1], set = (i, j, t) => { const L = p.f[Math.min(i, p.f.length - 1)][3] * (1 - t) + p.f[Math.min(j, p.f.length - 1)][3] * t; for (const [o, y0] of up) o.position.y = y0 + L; pin.position.set(x + w / 2 + .012, yp + L, zz); }; set(0, 0, 0); movers.push(set);
      }
    }
    return { root, set: (i, j, t) => movers.forEach(f => f(i, j, t)), free: () => { geos.forEach(g => g.dispose()); root.removeFromParent(); } };
  }

  // ---------- floor dial and sky
  function dial() {
    const g = new T.Group(), pts = [], seg = (a, b) => pts.push(a[0], 0, a[1], b[0], 0, b[1]), ring = (r, n = 128) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; seg([Math.cos(a) * r, Math.sin(a) * r], [Math.cos(b) * r, Math.sin(b) * r]); } };
    [1.02, 1.05, 1.16, 1.60, 2.3].forEach(r => ring(r)); for (let i = 0; i < 180; i++) { const a = i / 180 * 6.2832, r = i % 15 ? i % 5 ? 1.075 : 1.095 : 1.16; seg([Math.cos(a) * 1.05, Math.sin(a) * 1.05], [Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; seg([Math.cos(a) * 1.16, Math.sin(a) * 1.16], [Math.cos(a) * 2.3, Math.sin(a) * 2.3]); }
    const l = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float r; void main(){ r = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float r; void main(){ gl_FragColor = vec4(vec3(.95), r > 1.17 ? .16 * (1. - smoothstep(1.2, 2.3, r)) + .02 : .5); }' }));
    const disc = new T.Mesh(new T.CircleGeometry(1.02, 96), new T.ShaderMaterial({ transparent: true, depthWrite: false, extensions: { derivatives: true }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 p; ${LINES} void main(){ float r = length(p); gl_FragColor = vec4(vec3(.95), cut(r / .021, .20 * (1. - r * .45)) * .55); }` }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = .0005; l.position.y = .001; disc.renderOrder = -3; l.renderOrder = -2; g.add(disc, l); return g;
  }
  function sky() {
    const n = 420, p = [], s = []; let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const a = rnd() * 6.2832, y = rnd() * 1.5 - .35, k = 9; p.push(Math.cos(a) * k, y * 6 + 1, Math.sin(a) * k); s.push(.8 + rnd() ** 6 * 4.5); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 1));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, uniforms: { k: { value: 2 } }, vertexShader: 'attribute float s; varying float v; uniform float k; void main(){ v = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = s * k * 1.7; }', fragmentShader: 'varying float v; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float c = v > 2.4 ? smoothstep(1., .0, pow(q.x, .5) + pow(q.y, .5)) * 1.4 : smoothstep(1., .4, length(q)); gl_FragColor = vec4(vec3(.96), c * (v > 2.4 ? .9 : .5)); }' })); m.renderOrder = -5; m.frustumCulled = false; return m;
  }

  // ---------- the stage
  function create() {
    const canvas = document.createElement('canvas'); canvas.className = 'stage-canvas'; canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;outline:none'; canvas.setAttribute('role', 'img');
    const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' }); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.setClearColor(0, 0); T.ColorManagement.enabled = false;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 40), geo = new T.BufferGeometry(), figure = new T.Group(), D = dial(), K = sky(); scene.add(K, D, figure);
    const mBody = new T.Mesh(geo, bodyMat), mHalo = new T.Mesh(geo, bodyHalo), mShadow = new T.Mesh(geo, bodyShadow); [mBody, mHalo, mShadow].forEach(m => m.frustumCulled = false); mBody.renderOrder = 4; mHalo.renderOrder = 3.5; mShadow.renderOrder = -1; figure.add(mShadow, mHalo, mBody);
    const trailG = new T.BufferGeometry(), TN = 34, trailP = new Float32Array(TN * 2 * 3), trailS = new Float32Array(TN * 2); trailG.setAttribute('position', new T.BufferAttribute(trailP, 3)); trailG.setAttribute('s', new T.BufferAttribute(trailS, 1));
    const trail = new T.Points(trailG, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { now: { value: 0 }, k: { value: 2 } }, vertexShader: 'attribute float s; uniform float now, k; varying float on, big; void main(){ on = step(s, now + .001); big = step(abs(s - now), .5 / 33.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = (big > .5 ? 9. : 3.2) * k; }', fragmentShader: 'varying float on, big; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; if (big > .5 && d > .52 && d < .80) discard; gl_FragColor = vec4(mix(vec3(.75), vec3(1.,.231,.188), on), mix(.55, 1., on)); }' })); trail.renderOrder = 9; trail.frustumCulled = false; figure.add(trail);
    let host = null, labels = null, cur = null, gear = null, B = null, redMap = {}, az = 35, el = 8, zoom = 1, userAz = 0, userEl = 0, vAz = 0, touched = 0, s = 0, playing = false, speed = 1, tempo = [3, 1, 1.5, 1], clock = 0, lastT = 0, raf = 0, visible = true, lastPhase = '', want = null, sway = true, target = new T.Vector3(0, .95, 0), dist = 3.2, fade = 1; const api = {};
    const dpr = () => Math.min(window.devicePixelRatio || 1, api.dprMax || 2);
    const size = () => { if (!host) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const k = dpr(); gl.setPixelRatio(k); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); uni.uRes.value.set(w * k, h * k); uni.uLine.value = 1 / (6.4 * k); bodyHalo.uniforms.uPx.value = 2.2 * k; gearLine.uniforms.uPx.value = .62 * k; gearHalo.uniforms.uPx.value = 2.6 * k; cableMat.uniforms.uPx.value = 1.25 * k; trail.material.uniforms.k.value = k; K.material.uniforms.k.value = k; draw(); };
    const ro = new ResizeObserver(size), io = new IntersectionObserver(e => { visible = e[0].isIntersecting; kick(); });
    const frameAt = x => { const n = cur.n - 1, f = Math.min(Math.max(x, 0), 1) * n, i = Math.min(Math.floor(f), Math.max(n - 1, 0)); return [i, Math.min(i + 1, n), f - i]; };
    function pose(x) {
      s = x; if (!cur) return; const [i, j, t] = frameAt(x), a = cur.frames[i], b = cur.frames[j]; if (geo.attributes.aP0 !== a.p) { geo.setAttribute('aP0', a.p); geo.setAttribute('aN0', a.n); geo.setAttribute('aP1', b.p); geo.setAttribute('aN1', b.n); }
      uni.uT.value = t; gear?.set(i, j, t); trail.material.uniforms.now.value = x;
    }
    function camera() { const A = (az + userAz) * Math.PI / 180, L = Math.max(-12, Math.min(72, el + userEl)) * Math.PI / 180, fit = Math.max(1, .80 / cam.aspect), d = dist * fit / zoom; cam.position.set(target.x + Math.sin(A) * Math.cos(L) * d, target.y + Math.sin(L) * d, target.z + Math.cos(A) * Math.cos(L) * d); cam.lookAt(target); }
    function place() { // labels at both sides, each with a hairline to its point
      if (!labels || !cur) return; const w = host.clientWidth, h = host.clientHeight, L = [], R = []; labels.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      cur.marks.forEach((m, k) => { const e = labels.items[k]; if (!e) return; const on = api.labels !== false && s >= m.show[0] - .001 && s <= m.show[1] + .001, [i, j, t] = frameAt(s), a = m.p[i], b = m.p[j]; v0.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t).project(cam); e.x = (v0.x + 1) / 2 * w; e.y = (1 - v0.y) / 2 * h; e.on = on; e.el.style.opacity = on ? 1 : 0; e.line.style.opacity = on ? 1 : 0; if (on) (e.side = e.side ? (e.side < 0 ? (e.x > w * .62 ? 1 : -1) : (e.x < w * .38 ? -1 : 1)) : e.x < w / 2 ? -1 : 1) < 0 ? L.push(e) : R.push(e); });
      for (const S of [L, R]) { S.sort((a, b) => a.y - b.y); let y = 14; for (const e of S) { const H = e.el.offsetHeight, W = e.el.offsetWidth, ty = Math.max(y, Math.min(h - H - 14, e.y - H / 2 - 18)); y = ty + H + 10; e.ly = e.ly == null ? ty : e.ly + (ty - e.ly) * .22; const lx = e.side < 0 ? 12 : w - 12 - W; e.el.style.transform = `translate(${lx}px,${e.ly}px)`; const ex = e.side < 0 ? lx + W + 6 : lx - 6; e.line.setAttribute('d', `M${ex} ${e.ly + H / 2}L${e.x} ${e.y}`); e.dot.setAttribute('cx', e.x); e.dot.setAttribute('cy', e.y); e.dot.style.opacity = 1; } }
      for (const e of labels.items) if (!e.on) e.dot.style.opacity = 0;
    }
    function draw() { if (!host || !cur) return; camera(); gl.render(scene, cam); place(); }
    const ease = t => t * t * (3 - 2 * t);
    function phase(dt) { // tempo: lower, hold low, lift, hold top
      const [dn, h0, up, h1] = tempo, a = [Math.max(up, .4), Math.max(h1, .25), Math.max(dn, .4), Math.max(h0, .25)], all = a[0] + a[1] + a[2] + a[3]; clock = (clock + dt * speed) % all; let c = clock, k = 0; while (c >= a[k] && k < 3) c -= a[k++];
      const f = c / a[k], x = k === 0 ? ease(f) : k === 1 ? 1 : k === 2 ? 1 - ease(f) : 0; uni.uPulse.value += ((k < 2 ? 1 : .35) - uni.uPulse.value) * Math.min(1, dt * 5); const name = ['up', 'top', 'down', 'low'][k]; if (name !== lastPhase) { lastPhase = name; api.onPhase?.(name, a[k] / speed); } api.onTime?.(x, name, f); return x;
    }
    function loop(t) {
      raf = 0; const dt = Math.min(.05, (t - lastT) / 1000 || .016); lastT = t; if (!host || !visible || document.hidden) return;
      if (playing && cur) pose(phase(dt)); const idle = t - touched > 2600; if (Math.abs(vAz) > .02 && !down.size) { userAz += vAz; vAz *= .94; }
      if (sway && !RM.matches && !down.size) { if (api.spin) { userAz += dt * api.spin; } else if (idle && playing) { const w = Math.sin(t / 5200) * 13; userAz += (w - ((userAz + 540) % 360 - 180)) * .012; userEl += (0 - userEl) * .012; } }
      draw(); if (playing || Math.abs(vAz) > .02 || (api.spin && !RM.matches) || down.size) kick();
    }
    const kick = () => { if (!raf && host && visible) { raf = requestAnimationFrame(loop); } };
    document.addEventListener('visibilitychange', () => { lastT = performance.now(); kick(); });
    // touch: sideways turns him, two fingers zoom, a double tap resets
    const down = new Map(); let pinch = 0, tapT = 0, moved = 0;
    canvas.addEventListener('pointerdown', e => { down.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; vAz = 0; try { canvas.setPointerCapture(e.pointerId); } catch {} touched = performance.now(); kick(); });
    canvas.addEventListener('pointermove', e => { const p = down.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; down.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); touched = performance.now(); if (down.size === 2) { const [a, b] = [...down.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom = Math.max(.7, Math.min(2.4, zoom * q / pinch)); pinch = q; } else { userAz -= dx * .45; vAz = -dx * .45; userEl += dy * (e.pointerType === 'mouse' ? .3 : .12); } if (!playing) draw(); kick(); });
    const up = e => { if (!down.delete(e.pointerId)) return; pinch = 0; touched = performance.now(); if (e.type === 'pointerup' && moved < 8) { if (e.timeStamp - tapT < 320) { zoom = 1; userAz = userEl = 0; tapT = 0; draw(); } else { tapT = e.timeStamp; api.onTap?.(); } } kick(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => canvas.addEventListener(n, up));
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); }); canvas.addEventListener('webglcontextrestored', () => { size(); kick(); });

    function setLabels() {
      labels?.box.remove(); labels = null; if (!host || !cur?.marks.length) return; const box = document.createElement('div'), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); box.className = 'stage-labels'; box.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden'; svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; box.append(svg);
      labels = { box, svg, items: cur.marks.map(m => { const el = document.createElement('div'), line = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle'); el.className = 'stage-label'; el.textContent = m.text; line.setAttribute('class', 'stage-line'); dot.setAttribute('class', 'stage-dot'); dot.setAttribute('r', 3); svg.append(line, dot); box.append(el); return { el, line, dot, ly: null }; }) }; host.append(box);
    }
    function paintRed() { if (!B) return; const n = B.v, a = new Uint8Array(n), M = B.mus; for (const id in redMap) { const k = B.names.indexOf(id), w = redMap[id]; if (k < 0 || !w) continue; for (let i = 0, o = k * n; i < n; i++, o++) { const v = M[o] * w; if (v > a[i]) a[i] = v; } } geo.setAttribute('aRed', new T.BufferAttribute(a, 1, true)); }
    Object.assign(api, {
      canvas, spin: 0, labels: true, onPhase: null, onTime: null, onTap: null,
      attach(h) { if (host === h) return api; ro.disconnect(); io.disconnect(); labels?.box.remove(); labels = null; host = h; if (!h) { canvas.remove(); visible = false; return api; } if (getComputedStyle(h).position === 'static') h.style.position = 'relative'; h.prepend(canvas); ro.observe(h); io.observe(h); visible = true; setLabels(); size(); kick(); return api; },
      async load(id, { keepView } = {}) {
        want = id; const [b, m] = await Promise.all([body(), motion(id)]); if (want !== id) return false; if (!B) { B = b; geo.setIndex(B.idx); geo.setAttribute('aRest', B.rest); paintRed(); }
        gear?.free(); gear = buildGear(m.gear); figure.add(gear.root); cur = m; clock = 0; lastPhase = ''; if (!keepView) { userAz = userEl = vAz = 0; zoom = 1; } az = m.cam.az; el = m.cam.el; dist = m.cam.dist; target.set(...m.cam.at); D.visible = m.floor; mShadow.visible = m.floor;
        for (let h = 0; h < 2; h++) for (let i = 0; i < TN; i++) { const x = i / (TN - 1), [a, c, t] = frameAt(x), P = m.hands[a][h], Q = m.hands[c][h], o = (h * TN + i) * 3; for (let k = 0; k < 3; k++) trailP[o + k] = P[k] + (Q[k] - P[k]) * t; trailS[h * TN + i] = x; } trailG.attributes.position.needsUpdate = trailG.attributes.s.needsUpdate = true; trail.visible = m.hands.length > 1 && id !== 'statue' && api.trail !== false;
        setLabels(); pose(0); size(); kick(); return true;
      },
      preload: id => { motion(id).catch(() => {}); }, red(primary = [], secondary = []) { redMap = {}; secondary.forEach(k => redMap[k] = .42); primary.forEach(k => redMap[k] = 1); paintRed(); draw(); }, heat(map) { redMap = { ...map }; paintRed(); draw(); },
      play() { playing = true; lastT = performance.now(); kick(); }, pause() { playing = false; }, get playing() { return playing; }, seek(x) { pose(x); uni.uPulse.value = x; draw(); }, get at() { return s; }, set speed(v) { speed = v; }, get speed() { return speed; }, set tempo(v) { if (v?.length === 4) tempo = v; }, get tempo() { return tempo; },
      view(a, e, z) { if (a != null) userAz = a - az; if (e != null) userEl = e - el; if (z) zoom = z; draw(); }, resetView() { userAz = userEl = vAz = 0; zoom = 1; draw(); }, showTrail(v) { api.trail = v; trail.visible = v && !!cur && cur.id !== 'statue'; draw(); }, setSway(v) { sway = v; }, draw, aim(x, y, z) { target.set(x, y, z); draw(); }, snapshot(type = 'image/webp', q = .9) { draw(); return canvas.toDataURL(type, q); }, get motion() { return cur; }, parts: { D, K, scene, cam }, renderOnly: () => gl.render(scene, cam)
    });
    return api;
  }
  window.GymStage = { create, motion, body, ok: (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })() };
})();
