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
  const json = async id => { const r = await fetch('motions/' + id + '.json?v=5'); if (!r.ok) throw new Error('motion ' + id + ' ' + r.status); return r.json(); };
  const once = (key, make) => { if (!cache.has(key)) { const p = make(); cache.set(key, p); p.catch(() => cache.delete(key)); } return cache.get(key); };
  const pic = (name, u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); t.anisotropy = 4; t.premultiplyAlpha = false; t.needsUpdate = true; uni[u].value = t; ok(); }; i.onerror = () => no(new Error('picture ' + name)); i.src = 'motions/' + name + '.webp?v=5'; });
  const pics = () => Promise.all([pic('body_a', 'uTex'), pic('body_h', 'uTall')]);
  const body = () => once('#body', async () => {
    const d = await json('body'), [bi, br, bu, bp, bm] = await Promise.all([unpack(d.idx), unpack(d.rest), unpack(d.uv), unpack(d.part), unpack(d.mus), pics()]), n = d.f * 3, idx = new Uint16Array(n); let run = 0;
    for (let i = 0; i < n; i++) { run += (bi[i] | bi[i + n] << 8 | bi[i + 2 * n] << 16 | bi[i + 3 * n] << 24); idx[i] = run; }
    const v = d.v, rest = new Float32Array(v * 4), uv = new Uint16Array(v * 2), at = (i, m) => { const x = br[i] | br[i + m] << 8; return (x > 32767 ? x - 65536 : x) / 32767 * SCALE; };
    for (let i = 0; i < v; i++) { rest[i * 4] = at(i, v * 3); rest[i * 4 + 1] = at(i + v, v * 3) + UP; rest[i * 4 + 2] = at(i + 2 * v, v * 3); rest[i * 4 + 3] = bp[i]; uv[i * 2] = bu[i] | bu[i + 2 * v] << 8; uv[i * 2 + 1] = bu[i + v] | bu[i + 3 * v] << 8; }
    return { v, idx: new T.BufferAttribute(idx, 1), rest: new T.BufferAttribute(rest, 4), uv: new T.BufferAttribute(uv, 2, true), alpha: d.alpha, mus: bm, names: d.muscles };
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
    attribute vec4 aP0, aP1, aN0, aN1, aRest; attribute float aRed, aGrow; uniform float uT, uGrow;
    vec3 oct(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
    vec3 bodyP(){ return mix(aP0.xyz, aP1.xyz, uT) * ${SCALE.toFixed(1)} + vec3(0., ${UP.toFixed(1)}, 0.) + normalize(mix(oct(aN0.xy), oct(aN1.xy), uT)) * aGrow * uGrow; }
    vec3 bodyN(){ return normalize(mix(oct(aN0.xy), oct(aN1.xy), uT)); }`;
  const HULL = `vec4 c = projectionMatrix * mv; vec2 d = (projectionMatrix * vec4(vn, 0.)).xy; c.xy += normalize(d + 1e-6) * uPx * 2. / uRes * c.w; gl_Position = c;`;
  const uni = { uT: { value: 0 }, uRes: { value: new T.Vector2(800, 800) }, uPulse: { value: 0 }, uLine: { value: .2 }, uTex: { value: null }, uTall: { value: null }, uGrow: { value: 1 }, uTime: { value: 0 }, uMix: { value: 1 } };
  const mat = (vs, fs, o = {}) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, extensions: { derivatives: true }, ...o, uniforms: { ...uni, ...(o.uniforms || {}) } });
  // the studio: a big soft key from the upper left, a cool strip on each side behind him, a faint fill. All in eye space, so the light stays with the viewer
  const STUDIO = `
    float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
    vec3 bump(vec3 n, vec3 pos, float h){ vec3 a = dFdx(pos), b = dFdy(pos), r1 = cross(b, n), r2 = cross(n, a); float det = dot(a, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
    float ggx(vec3 n, vec3 v, vec3 l, float a){ vec3 h = normalize(l + v); float d = max(dot(n, h), 0.); float k = d * d * (a * a - 1.) + 1.; return a * a / (3.14 * k * k) * max(dot(n, l), 0.); }
    vec3 studio(vec3 n, vec3 v, vec3 col, float rough, float gloss, float ao){
      vec3 K = normalize(vec3(-.55,.70,.62)), R = normalize(vec3(.95,.25,-.42)), L = normalize(vec3(-.95,.15,-.50));
      float k = clamp((dot(n, K) + .22) / 1.22, 0., 1.); k = k * k * (.35 + .65 * k); float fill = .5 + .5 * n.y, fres = pow(1. - max(dot(n, v), 0.), 4.);
      vec3 c = col * (vec3(1.,.975,.94) * k * 1.75 + vec3(.80,.90,1.) * (fill * .060 + .022) + vec3(.82,.91,1.) * (max(dot(n, R), 0.) * .62 + max(dot(n, L), 0.) * .30)) * mix(.10, 1., ao * ao * ao);
      c += gloss * (vec3(1.,.98,.95) * ggx(n, v, K, rough) * .30 + vec3(.85,.93,1.) * (ggx(n, v, R, rough * 1.2) * .55 + ggx(n, v, L, rough * 1.2) * .32) + vec3(.8,.9,1.) * fres * .16) * mix(.3, 1., ao);
      return c; }
    vec3 film(vec3 c){ c *= 1.12; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }`;
  // a real body: 0 skin, 1 shorts, 2 shoe, 3 eye, 4 hair, 5 brow and lash (alpha pictures come last)
  const BODY_VS = `${DECODE} attribute vec2 aUV; varying vec2 vU; varying vec3 vN, vV; varying vec4 vR; varying float vRed, vAO;
    void main(){ vec3 p = bodyP(); vec4 mv = modelViewMatrix * vec4(p, 1.); vN = normalMatrix * bodyN(); vV = -mv.xyz; vR = aRest; vU = aUV; vRed = aRed; vAO = clamp(mix(aP0.w, aP1.w, uT) * 1.0039, 0., 1.); gl_Position = projectionMatrix * mv; }`;
  // a look is GLSL for: void look(inout vec3 col, inout float rough, inout float gloss, inout float ao, inout vec3 glowing, vec3 n, vec3 v, vec3 r, float part, float red, float t)
  const bodyFor = glsl => mat(BODY_VS, `uniform float uPulse, uTime, uMix; uniform sampler2D uTex, uTall; varying vec2 vU; varying vec3 vN, vV; varying vec4 vR; varying float vRed, vAO; ${STUDIO}
    vec3 bump2(vec3 n, vec3 pos, vec2 dh){ vec3 a = dFdx(pos), b = dFdy(pos), r1 = cross(b, n), r2 = cross(n, a); float det = dot(a, r1); vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * n - g); }
    ${glsl || ''}
    void main(){ vec3 shine = vec3(0.); vec3 n = normalize(vN), v = normalize(vV), r = vR.xyz; if (!gl_FrontFacing) n = -n; float part = vR.w, red = vRed, ao = vAO, rough = .42, gloss = .5, h = 0.; float t = texture2D(uTex, vU).r; vec3 col; vec2 dh = vec2(0.);
      if (part < .5) { // skin, like a black and white photograph
        float k = pow(t / .70, 2.4); col = vec3(.232,.219,.210) * k; vec2 q = vec2(vU.x * 2., vU.y * 2. - 1.); vec3 g = (texture2D(uTall, q).rgb - .4980) * 2.4; dh = vec2(dot(g.xy, dFdx(q)), dot(g.xy, dFdy(q))) * 1.15; ao *= 1. - .30 * smoothstep(.10, .60, -g.z);
        float pore = noise(r * 620.); h = pore * .00005; rough = .37 + .10 * pore; gloss = .56;
        float head = smoothstep(1.55, 1.60, r.y); red *= 1. - head; ao = mix(ao, 1., .38 * head);
        float fib = noise(vec3(r.x * 70., r.y * 330., r.z * 70.)); h += red * (fib - .5) * .00028; }
      else if (part < 1.5) { // shorts
        col = vec3(.020,.0205,.022); rough = .72; gloss = .07; red *= .22; float band = smoothstep(.962, .964, r.y - .070 * clamp((.03 - r.z) / .10, 0., 1.)), fold = noise(vec3(r.x * 20., r.y * 6., r.z * 20.)); h = (fold - .5) * .0042 * (1. - band) + (noise(vec3(r.x * 46., r.y * 15., r.z * 46.)) - .5) * .0012 * (1. - band) + band * sin(atan(r.x, r.z) * 170.) * .00012 + sin(r.y * 2300.) * sin((r.x + r.z) * 2300.) * .00003;
        col = mix(col, vec3(.050), band); col *= 1. - .5 * (1. - smoothstep(.0008, .0022, abs(r.y - .687))); h -= .0006 * (1. - smoothstep(.0008, .0022, abs(r.y - .687))); if (!gl_FrontFacing) col *= .35; }
      else if (part < 2.5) { red = 0.; col = vec3(pow(t, 2.) * .62 + .006); rough = .46; gloss = .24; h = t * .0011; }
      else { red = 0.; col = vec3(pow(t / .70, 2.2) * .17); rough = .12; gloss = .7; ao = mix(ao, 1., .2); }
      dh += vec2(dFdx(h), dFdy(h)); n = bump2(n, -vV, dh);
      // the working muscle: lit from inside, the skin stays visible
      float glow = red * (.74 + .26 * uPulse); vec3 hot = vec3(.60,.030,.018) * (.35 + .65 * t / .70); col = mix(col, hot, clamp(glow * .92, 0., .92)); gloss *= 1. - .35 * glow;
      ${glsl ? 'look(col, rough, gloss, ao, shine, n, v, r, part, glow, t);' : ''}
      vec3 c = studio(n, v, col, rough, gloss, ao) + shine; float f = max(dot(n, v), 0.); c += vec3(.95,.030,.014) * glow * (.055 + .10 * uPulse) * (.30 + .70 * f * f) * ao; c += vec3(1.,.10,.06) * glow * pow(1. - f, 3.) * .28;
      gl_FragColor = vec4(film(c), 1.); }`, { side: T.DoubleSide });
  const bodyMat = bodyFor(''), looks = new Map([['', bodyMat]]);
  const hairMat = mat(BODY_VS, `uniform sampler2D uTex; uniform vec3 uHair; varying vec2 vU; varying vec3 vN, vV; varying vec4 vR; varying float vRed, vAO; ${STUDIO}
    void main(){ vec4 t = texture2D(uTex, vU); if (t.a < .12) discard; vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n; float hair = step(vR.w, 4.5); vec3 col = mix(vec3(.010), vec3(.008) + t.r * t.r * .34, hair);
      n = bump(n, -vV, t.r * .0040 * hair); gl_FragColor = vec4(film(studio(n, v, col, .50, .14 * hair, vAO) * uHair), mix(t.a * .72, smoothstep(.16, .72, t.a), hair)); }`, { side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { uHair: { value: new T.Vector3(1, 1, 1) } } });
  const bodyShadow = mat(`${DECODE} void main(){ vec3 p = bodyP(); p += vec3(.34, -1., -.30) * p.y; p.y = .002; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, `void main(){ gl_FragColor = vec4(0.,0.,0.,.55); }`, { transparent: true, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp });
  // colour, roughness, gloss, grain
  const GEAR = { steel: [[.21,.214,.225], .27, .95, 1], dark: [[.045,.046,.050], .36, .42, 0], pad: [[.040,.038,.038], .46, .30, 2], iron: [[.085,.086,.092], .40, .50, 3], rubber: [[.022,.022,.024], .70, .12, 2] };
  const gearMat = {}; for (const k in GEAR) gearMat[k] = mat(`varying vec3 vN, vV, vL; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; vL = position; gl_Position = projectionMatrix * mv; }`,
    `uniform vec3 uCol; uniform vec3 uFin; varying vec3 vN, vV, vL; ${STUDIO} void main(){ float h = ${GEAR[k][3] === 1 ? 'noise(vec3(vL.x * 30., vL.y * 900., vL.z * 30.)) * .00006' : GEAR[k][3] === 2 ? 'noise(vL * 480.) * .00030' : GEAR[k][3] === 3 ? 'noise(vL * 260.) * .00022' : '0.'}; vec3 n = bump(normalize(vN), -vV, h); gl_FragColor = vec4(film(studio(n, normalize(vV), uCol, uFin.x, uFin.y, 1.)), 1.); }`, { uniforms: { uCol: { value: new T.Vector3(...GEAR[k][0]) }, uFin: { value: new T.Vector3(GEAR[k][1], GEAR[k][2], 0) } } });
  const pickMat = new T.MeshBasicMaterial({ color: 0xff3b30 });
  const cableMat = mat(`uniform float uPx; uniform vec2 uRes; attribute float aSide; attribute vec3 aDir; void main(){ vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.), e = projectionMatrix * modelViewMatrix * vec4(position + aDir * .01, 1.); vec2 d = normalize((e.xy / e.w - c.xy / c.w) * uRes + 1e-6); c.xy += vec2(-d.y, d.x) * aSide * uPx / uRes * c.w; gl_Position = c; }`, `uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.); }`, { side: T.DoubleSide, uniforms: { uPx: { value: 2.6 }, uCol: { value: new T.Color('#8d8f94') } } });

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
    const solid = (g, m, tr, order = 0) => { const o = new T.Group(), a = new T.Mesh(g, gearMat[m] || gearMat.steel); a.renderOrder = 2; o.add(a); o.children.forEach(x => x.frustumCulled = false); geos.push(g); root.add(o); const set = (i, j, t) => { const A = tr[Math.min(i, tr.length - 1)], B = tr[Math.min(j, tr.length - 1)]; o.position.set(A[0], A[1], A[2]).lerp(v0.set(B[0], B[1], B[2]), t); o.quaternion.set(A[3], A[4], A[5], A[6]).slerp(q1.set(B[3], B[4], B[5], B[6]), t); if (A.length > 7) o.scale.y = A[7] + (B[7] - A[7]) * t; }; set(0, 0, 0); if (tr.length > 1) movers.push(set); return o; };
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
    const l = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float r; void main(){ r = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float r; void main(){ gl_FragColor = vec4(vec3(.95), r > 1.17 ? .10 * (1. - smoothstep(1.2, 2.3, r)) : .34); }' }));
    const disc = new T.Mesh(new T.CircleGeometry(3.2, 96), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 p; void main(){ float r = length(p), pool = exp(-r * r * 1.15); vec3 c = vec3(.92,.96,1.) * pool * .085; float veil = mix(.74, 1., smoothstep(.25, 1.5, r)); gl_FragColor = vec4(c, veil); }` }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = .0005; l.position.y = .001; disc.renderOrder = -3; l.renderOrder = -2; g.add(disc, l); return g;
  }
  function backdrop() { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uAsp: { value: 1 }, uHot: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: `varying vec2 q; uniform float uAsp, uHot; float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } void main(){ vec2 p = vec2(q.x * uAsp, q.y - .16); float g = exp(-dot(p, p) * 2.1); vec3 c = vec3(.150,.158,.172) * g + vec3(.30,.02,.012) * g * g * uHot; c += (hash(gl_FragCoord.xy) - .5) / 160.; float ex = 1. - q.x * q.x, ey = 1. - pow(abs(q.y), 3.); float ed = ex * ex * ey; gl_FragColor = vec4(c * ed, 1.); }` })); m.frustumCulled = false; m.renderOrder = -9; return m; }
  // a huge word on the wall behind him
  function wordmark() { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, uBox: { value: new T.Vector4(0, .40, .94, .3) }, uOn: { value: 0 } }, vertexShader: 'varying vec2 q; uniform vec4 uBox; void main(){ q = uv; gl_Position = vec4(uBox.x + position.x * uBox.z, uBox.y + position.y * uBox.w, 1., 1.); }', fragmentShader: 'varying vec2 q; uniform sampler2D map; uniform float uOn; void main(){ float a = texture2D(map, q).a * mix(.10, .92, smoothstep(.0, .95, q.y)) * uOn; gl_FragColor = vec4(vec3(.97,.96,.94) * a, a); }', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = -7; m.visible = false; return m; }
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
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 40), geo = new T.BufferGeometry(), figure = new T.Group(), D = dial(), K = sky(), BG = backdrop(), W = wordmark(), room = new T.Scene(); room.add(BG, W, K); scene.add(D, figure); gl.autoClear = false;
    const mBody = new T.Mesh(geo, [bodyMat, hairMat]), mShadow = new T.Mesh(geo, bodyShadow); [mBody, mShadow].forEach(m => m.frustumCulled = false); mBody.renderOrder = 4; mShadow.renderOrder = -1; figure.add(mShadow, mBody);
    const trailG = new T.BufferGeometry(), TN = 34, trailP = new Float32Array(TN * 2 * 3), trailS = new Float32Array(TN * 2); trailG.setAttribute('position', new T.BufferAttribute(trailP, 3)); trailG.setAttribute('s', new T.BufferAttribute(trailS, 1));
    const trail = new T.Points(trailG, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { now: { value: 0 }, k: { value: 2 } }, vertexShader: 'attribute float s; uniform float now, k; varying float on, big; void main(){ on = step(s, now + .001); big = step(abs(s - now), .5 / 33.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = (big > .5 ? 9. : 3.2) * k; }', fragmentShader: 'varying float on, big; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; if (big > .5 && d > .52 && d < .80) discard; gl_FragColor = vec4(mix(vec3(.75), vec3(1.,.231,.188), on), mix(.55, 1., on)); }' })); trail.renderOrder = 9; trail.frustumCulled = false; figure.add(trail);
    let host = null, labels = null, cur = null, gear = null, B = null, redMap = {}, az = 35, el = 8, zoom = 1, userAz = 0, userEl = 0, vAz = 0, touched = 0, s = 0, playing = false, speed = 1, tempo = [3, 1, 1.5, 1], clock = 0, lastT = 0, raf = 0, visible = true, lastPhase = '', want = null, sway = true, slow = 16, seen = 0, level = 0, held = false, target = new T.Vector3(0, .95, 0), dist = 3.2, fade = 1; const api = {}, frameFns = new Set();
    const dpr = () => Math.min(window.devicePixelRatio || 1, api.dprMax || [2.2, 1.7, 1.35, 1.1][level]);
    const size = () => { if (!host) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const k = dpr(); gl.setPixelRatio(k); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); BG.material.uniforms.uAsp.value = cam.aspect; if (W.userData.asp) W.material.uniforms.uBox.value.w = W.material.uniforms.uBox.value.z * cam.aspect / W.userData.asp; uni.uRes.value.set(w * k, h * k); uni.uLine.value = 1 / (6.4 * k); cableMat.uniforms.uPx.value = 1.25 * k; trail.material.uniforms.k.value = k; K.material.uniforms.k.value = k; draw(); };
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
    // room, then his mirror image, then the glass floor over it, then himself
    function paint() { gl.clear(); BG.material.uniforms.uHot.value = Object.keys(redMap).length ? .35 + .65 * uni.uPulse.value : 0; gl.render(room, cam); if (cur.floor && level < 3 && el + userEl > -1) { const tv = trail.visible; D.visible = mShadow.visible = trail.visible = false; figure.scale.y = -1; gl.render(scene, cam); figure.scale.y = 1; gl.clearDepth(); D.visible = mShadow.visible = true; trail.visible = tv; } gl.render(scene, cam); }
    function draw() { if (!host || !cur) return; camera(); paint(); place(); }
    const ease = t => t * t * (3 - 2 * t);
    function phase(dt) { // tempo: lower, hold low, lift, hold top
      const [dn, h0, up, h1] = tempo, a = [Math.max(up, .4), Math.max(h1, .25), Math.max(dn, .4), Math.max(h0, .25)], all = a[0] + a[1] + a[2] + a[3]; clock = (clock + dt * speed) % all; let c = clock, k = 0; while (c >= a[k] && k < 3) c -= a[k++];
      const f = c / a[k], x = k === 0 ? ease(f) : k === 1 ? 1 : k === 2 ? 1 - ease(f) : 0; uni.uPulse.value += ((k < 2 ? 1 : .35) - uni.uPulse.value) * Math.min(1, dt * 5); const name = ['up', 'top', 'down', 'low'][k]; if (name !== lastPhase) { lastPhase = name; api.onPhase?.(name, a[k] / speed); } api.onTime?.(x, name, f); return x;
    }
    function loop(t) {
      raf = 0; if (held) return; const gap = t - lastT, dt = Math.min(.05, gap / 1000 || .016); lastT = t;
      // a slow phone gets a slightly softer picture, then no mirror, before it gets a jerky one
      if (gap > 4 && gap < 250) { slow += (gap - slow) * .06; if (++seen > 70 && slow > 27 && level < 3) { level++; seen = 0; slow = 16; size(); } } if (!host || !visible || document.hidden) return;
      uni.uTime.value += dt; if (playing && cur) pose(phase(dt)); for (const f of frameFns) f(dt, uni.uTime.value); const idle = t - touched > 2600; if (Math.abs(vAz) > .02 && !down.size) { userAz += vAz; vAz *= .94; }
      if (sway && !RM.matches && !down.size) { if (api.spin) { userAz += dt * api.spin; } else if (idle && playing) { const w = Math.sin(t / 5200) * 13; userAz += (w - ((userAz + 540) % 360 - 180)) * .012; userEl += (0 - userEl) * .012; } }
      draw(); if (playing || Math.abs(vAz) > .02 || (api.spin && !RM.matches) || down.size || frameFns.size) kick();
    }
    const kick = () => { if (!raf && host && visible) { raf = requestAnimationFrame(loop); } };
    document.addEventListener('visibilitychange', () => { lastT = performance.now(); kick(); });
    // touch: sideways turns him, two fingers zoom, a double tap resets
    const down = new Map(); let pinch = 0, tapT = 0, moved = 0;
    canvas.addEventListener('pointerdown', e => { down.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; vAz = 0; try { canvas.setPointerCapture(e.pointerId); } catch {} touched = performance.now(); kick(); });
    canvas.addEventListener('pointermove', e => { const p = down.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; down.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); touched = performance.now(); if (down.size === 2) { const [a, b] = [...down.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom = Math.max(.7, Math.min(2.4, zoom * q / pinch)); pinch = q; } else { userAz -= dx * .45; vAz = -dx * .45; userEl += dy * (e.pointerType === 'mouse' ? .3 : .12); } if (!playing) draw(); kick(); });
    const up = e => { if (!down.delete(e.pointerId)) return; pinch = 0; touched = performance.now(); if (e.type === 'pointerup' && moved < 8) { if (e.timeStamp - tapT < 320) { zoom = 1; userAz = userEl = 0; tapT = 0; draw(); } else { tapT = e.timeStamp; api.onTap?.(e.clientX, e.clientY); } } kick(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => canvas.addEventListener(n, up));
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); }); canvas.addEventListener('webglcontextrestored', () => { size(); kick(); });

    function setLabels() {
      labels?.box.remove(); labels = null; if (!host || !cur?.marks.length) return; const box = document.createElement('div'), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); box.className = 'stage-labels'; box.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden'; svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; box.append(svg);
      labels = { box, svg, items: cur.marks.map(m => { const el = document.createElement('div'), line = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle'); el.className = 'stage-label'; el.textContent = m.text; line.setAttribute('class', 'stage-line'); dot.setAttribute('class', 'stage-dot'); dot.setAttribute('r', 3); svg.append(line, dot); box.append(el); return { el, line, dot, ly: null }; }) }; host.append(box);
    }
    function paintRed() { if (!B) return; const n = B.v, a = new Uint8Array(n), M = B.mus; for (const id in redMap) { const k = B.names.indexOf(id), w = redMap[id]; if (k < 0 || !w) continue; for (let i = 0, o = k * n; i < n; i++, o++) { const v = M[o] * w; if (v > a[i]) a[i] = v; } } geo.setAttribute('aRed', new T.BufferAttribute(a, 1, true)); }
    let growMap = {}; function paintGrow() { if (!B) return; const n = B.v, a = new Float32Array(n), M = B.mus; for (const id in growMap) { const k = B.names.indexOf(id), w = growMap[id]; if (k < 0 || !w) continue; for (let i = 0, o = k * n; i < n; i++, o++) a[i] += M[o] / 255 * w; } geo.setAttribute('aGrow', new T.BufferAttribute(a, 1)); }
    // what is under a finger: brute force over the triangles of the pose on screen
    function pick(cx, cy) {
      if (!cur || !B || !host) return null; const box = canvas.getBoundingClientRect(), X = (cx - box.left) / box.width * 2 - 1, Y = 1 - (cy - box.top) / box.height * 2, [f0, f1, k] = frameAt(s), a = cur.frames[f0].p.array, b = cur.frames[f1].p.array, n = B.v, q = new Float32Array(n * 3), I = B.idx.array, w = new T.Vector3(); camera(); cam.updateMatrixWorld();
      for (let i = 0; i < n; i++) { const o = i * 4, g = c => (a[o + c] + (b[o + c] - a[o + c]) * k) / 32767 * SCALE; w.set(g(0), g(1) + UP, g(2)).project(cam); q[i * 3] = w.x; q[i * 3 + 1] = w.y; q[i * 3 + 2] = w.z; }
      let best = 9, hit = null; for (let i = 0; i < B.alpha; i += 3) { const A = I[i] * 3, C = I[i + 1] * 3, D = I[i + 2] * 3, x0 = q[A] - X, y0 = q[A + 1] - Y, x1 = q[C] - X, y1 = q[C + 1] - Y, x2 = q[D] - X, y2 = q[D + 1] - Y, e0 = x1 * y2 - x2 * y1, e1 = x2 * y0 - x0 * y2, e2 = x0 * y1 - x1 * y0; if ((e0 < 0 || e1 < 0 || e2 < 0) && (e0 > 0 || e1 > 0 || e2 > 0)) continue; const S = e0 + e1 + e2; if (!S) continue; const z = (e0 * q[A + 2] + e1 * q[C + 2] + e2 * q[D + 2]) / S; if (z < best) { best = z; hit = [I[i], I[i + 1], I[i + 2]]; } }
      if (!hit) return null; let m = null, top = 40; B.names.forEach((id, j) => { const v = Math.max(...hit.map(i => B.mus[j * n + i])); if (v > top) { top = v; m = id; } }); return { muscle: m, rest: [0, 1, 2].map(c => B.rest.array[hit[0] * 4 + c]) };
    }
    let said = '';
    async function word(s) { said = s; if (!s) { W.visible = false; return; } try { await document.fonts.load('900 100px Archivo', s); } catch { /* the fallback font will do */ } if (said !== s) return; const c = document.createElement('canvas'), x = c.getContext('2d'), F = "900 300px Archivo, 'Arial Black', sans-serif"; x.font = F; try { x.fontStretch = 'expanded'; } catch { /* normal width */ } const m = x.measureText(s), H = 226; c.width = Math.ceil(m.actualBoundingBoxRight + m.actualBoundingBoxLeft) + 8; c.height = H; x.font = F; try { x.fontStretch = 'expanded'; } catch { /* normal width */ } x.fillStyle = '#fff'; x.fillText(s, m.actualBoundingBoxLeft + 4, H - 6); const u = W.material.uniforms; u.map.value?.dispose(); u.map.value = new T.CanvasTexture(c); u.map.value.minFilter = T.LinearFilter; u.map.value.generateMipmaps = false; W.userData.asp = c.width / H; u.uOn.value = 1; W.visible = true; size(); }
    Object.defineProperties(api, Object.getOwnPropertyDescriptors({   // not Object.assign: that would freeze the getters
      grow(map) { growMap = { ...map }; paintGrow(); draw(); kick(); }, get growing() { return growMap; }, set growth(v) { uni.uGrow.value = v; }, get growth() { return uni.uGrow.value; }, pick, get level() { return level; },
      look(id, glsl, o = {}) { if (id && !looks.has(id)) looks.set(id, bodyFor(glsl)); mBody.material = [looks.get(id || ''), hairMat]; hairMat.uniforms.uHair.value.set(...(o.hair || [1, 1, 1])); draw(); }, every(f) { frameFns.add(f); lastT = performance.now(); kick(); return () => frameFns.delete(f); }, hold(v) { held = v; lastT = performance.now(); if (!v) { size(); kick(); } }, kick,
      word, wordAt(y, w = .94) { W.material.uniforms.uBox.value.y = y; W.material.uniforms.uBox.value.z = w; size(); },
      canvas, spin: 0, labels: true, onPhase: null, onTime: null, onTap: null,
      attach(h) { if (host === h) return api; ro.disconnect(); io.disconnect(); labels?.box.remove(); labels = null; host = h; if (!h) { canvas.remove(); visible = false; return api; } if (getComputedStyle(h).position === 'static') h.style.position = 'relative'; h.prepend(canvas); ro.observe(h); io.observe(h); visible = true; setLabels(); size(); kick(); return api; },
      async load(id, o = {}) { const { keepView } = o;
        want = id; const [b, m] = await Promise.all([body(), motion(id)]); if (want !== id) return false; if (!B) { B = b; geo.setIndex(B.idx); geo.setAttribute('aRest', B.rest); geo.setAttribute('aUV', B.uv); geo.clearGroups(); geo.addGroup(0, B.alpha, 0); geo.addGroup(B.alpha, B.idx.count - B.alpha, 1); paintRed(); paintGrow(); }
        gear?.free(); gear = buildGear(m.gear); figure.add(gear.root); cur = m; clock = 0; lastPhase = ''; if (!keepView) { userAz = userEl = vAz = 0; zoom = 1; } az = m.cam.az; el = m.cam.el; dist = m.cam.dist * (o.far || 1); target.set(...m.cam.at); if (o.lift) target.y -= o.lift; D.visible = m.floor; mShadow.visible = m.floor;
        for (let h = 0; h < 2; h++) for (let i = 0; i < TN; i++) { const x = i / (TN - 1), [a, c, t] = frameAt(x), P = m.hands[a][h], Q = m.hands[c][h], o = (h * TN + i) * 3; for (let k = 0; k < 3; k++) trailP[o + k] = P[k] + (Q[k] - P[k]) * t; trailS[h * TN + i] = x; } trailG.attributes.position.needsUpdate = trailG.attributes.s.needsUpdate = true; trail.visible = m.hands.length > 1 && id !== 'statue' && api.trail !== false;
        setLabels(); pose(0); size(); kick(); return true;
      },
      preload: id => { motion(id).catch(() => {}); }, red(primary = [], secondary = []) { redMap = {}; secondary.forEach(k => redMap[k] = .42); primary.forEach(k => redMap[k] = 1); paintRed(); draw(); }, heat(map) { redMap = { ...map }; paintRed(); draw(); },
      play() { playing = true; lastT = performance.now(); kick(); }, pause() { playing = false; }, get playing() { return playing; }, seek(x) { pose(x); uni.uPulse.value = x; draw(); }, get at() { return s; }, set speed(v) { speed = v; }, get speed() { return speed; }, set tempo(v) { if (v?.length === 4) tempo = v; }, get tempo() { return tempo; },
      view(a, e, z) { if (a != null) userAz = a - az; if (e != null) userEl = e - el; if (z) zoom = z; draw(); }, resetView() { userAz = userEl = vAz = 0; zoom = 1; draw(); }, showTrail(v) { api.trail = v; trail.visible = v && !!cur && cur.id !== 'statue'; draw(); }, setSway(v) { sway = v; }, draw, aim(x, y, z) { target.set(x, y, z); draw(); }, snapshot(type = 'image/webp', q = .9) { draw(); return canvas.toDataURL(type, q); }, get motion() { return cur; }, parts: { D, K, W, BG, scene, room, cam, figure, body: mBody, shadow: mShadow, gl, uni, get gear() { return gear; }, target }, renderOnly: paint
    }));
    return api;
  }
  window.GymStage = { create, motion, body, ok: (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })() };
})();
