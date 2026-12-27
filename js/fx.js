/* GymFX: the air around the athlete. Beams from above, a red light behind him that breathes with the movement, ground fog, dust, a ring of light
   on the floor, and bursts for the big moments. Everything moves in shaders; per frame only a few numbers change.
   GymFX.apply(stage, o); GymFX.mood('home'|'train'|'exercise'|'calm'); GymFX.burst('set'|'record'|'finish'|'look'|'start'); GymFX.show(false) hides it all */
window.GymFX = (() => {
  const T = window.THREE, RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const MOODS = { // beam, red light, fog, dust, embers, floor ring, red edge on the body
    home: [1, .85, .9, 1, .8, .9, 1], train: [.85, .8, 1, .9, 1, 1.15, 1.1], exercise: [.62, .62, .65, .7, .3, .75, .65], calm: [.5, .4, .7, .7, 0, .45, .4] };
  const LIFE = { set: 1.7, record: 2.6, finish: 7.5, look: 1.7, start: 2.2 }, SPARK = { set: 0, record: 1, finish: 2, look: 3 };
  let st = null, P = null, X = null, off = null, name = 'home', now = MOODS.home.slice(), yaw = null, lvl = -1, idle = 0, shown = true, pending = null, live = {}, punch = false, playing = false, own = 0, slow = 16, seen = 0, last = 0;

  const U = { fT: { value: 0 }, uMir: { value: 1 }, uFog: { value: 0 }, uDust: { value: 0 }, uEmber: { value: 0 }, uRing: { value: 0 }, uRed: { value: 0 }, uRim: { value: 0 }, uFlash: { value: 0 }, uWave: { value: 9 }, uBig: { value: 0 }, uScan: { value: -9 }, uTurn: { value: 0 }, uAt: { value: T ? new T.Vector3() : null }, uSide: { value: T ? new T.Vector3(1, 0, 0) : null } };
  const NOISE = `float h2(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
    float grain(){ return (h2(gl_FragCoord.xy * .37) - .5) / 128.; }`;
  // light only adds; the canvas keeps its own alpha
  const lamp = (uni, vs, fs, u = {}, o = {}) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, ...o, uniforms: { ...U, uPulse: uni.uPulse, uRes: uni.uRes, ...u } });
  const mesh = (g, m, order) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; return x; };
  const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(4711);

  function build() {
    const { scene, room, figure, uni, body } = P, rig = new T.Group(), air = new T.Group(), hits = new T.Group();
    // --- behind him: the red light with slow rays
    const glow = mesh(new T.PlaneGeometry(2, 2), lamp(uni, `varying vec2 q; void main(){ q = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(1.75, 1.75); gl_Position = projectionMatrix * c; }`,
      `varying vec2 q; uniform float fT, uRed, uPulse, uFlash; ${NOISE}
      void main(){ float r = length(q); if (r > 1.) discard; vec2 d = q / max(r, 1e-3); float edge = 1. - smoothstep(.35, 1., r);
        float ray = n2(d * 3.1 + fT * .05) * n2(d * 7.3 - fT * .08) * 2.2; ray = mix(.55, ray, smoothstep(.04, .34, r)); float breathe = .50 + .50 * uPulse;
        float core = exp(-r * r * 9.), wide = exp(-r * r * 3.2);
        vec3 c = vec3(.62,.050,.030) * (core * .34 + wide * (.15 + .46 * ray)) * uRed * breathe;
        c += vec3(1.,.90,.84) * uFlash * (core * .42 + wide * ray * .34);
        gl_FragColor = vec4(max(c * edge + grain() * edge, 0.), 1.); }`, {}, { depthTest: false }), -8.5);
    glow.position.set(0, 1.12, -1.3); rig.add(glow);
    // --- beams: open cones, brightest in the middle, dust drifting through
    const cone = new T.CylinderGeometry(.05, 1, 1, 40, 1, true); cone.translate(0, -.5, 0);
    const beams = [[0, 3.15, -.85, 0, 0, .62, 3.2, .20, 0], [-1.15, 3.0, -1.2, .20, .30, .46, 3.5, .17, 0], [1.15, 3.0, -1.2, .20, -.30, .46, 3.5, .17, 0], [-.55, 3.1, -2.2, -.1, -.52, .30, 3.9, .22, 1], [.55, 3.1, -2.2, -.1, .52, .30, 3.9, .22, 1]].map(([x, y, z, rx, rz, w, l, a, red], i) => {
      const m = mesh(cone, lamp(uni, `varying vec3 vN, vV; varying vec2 p; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; p = vec2(uv.x, -position.y); gl_Position = projectionMatrix * mv; }`,
        `varying vec3 vN, vV; varying vec2 p; uniform float fT, uOn, uAmp, uHue, uPulse; ${NOISE}
        void main(){ float e = max(dot(normalize(vN), normalize(vV)), 0.); float body = e * e * e, h = p.y; float dust = .62 + .38 * n2(vec2(gl_FragCoord.x * .006 + fT * .10 + uHue * 9., h * 5. - fT * .16));
          float a = body * (exp(-h * 2.1) * 1.25 + .16) * (1. - smoothstep(.55, 1., h)) * dust * uOn * uAmp;
          vec3 c = mix(vec3(.90,.95,1.), vec3(1.,.13,.08) * (.65 + .5 * uPulse), uHue); gl_FragColor = vec4(max(c * a + grain() * a * 4., 0.), 1.); }`, { uOn: { value: 1 }, uAmp: { value: a }, uHue: { value: red } }, { depthTest: false }), -8);
      m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.scale.set(w, l, w); m.userData = { i, rz, on: 1 }; rig.add(m); return m; });
    room.add(rig);
    // --- the floor: ring of light, shock wave
    const floor = mesh(new T.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), lamp(uni, `varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      `varying vec2 p; uniform float fT, uRing, uPulse, uWave, uBig, uScan; ${NOISE}
      float line(float r, float at, float w){ float d = (r - at) / w; return exp(-d * d); }
      void main(){ float r = length(p); if (r > 3.2) discard; vec2 d = p / max(r, 1e-3); float an = atan(p.y, p.x);
        float run = pow(.5 + .5 * cos(an - fT * .55), 5.) + pow(.5 + .5 * cos(an + 3.1416 - fT * .55), 5.), beat = .35 + .65 * uPulse;
        float px = fwidth(r), thin = line(r, 1.34, max(.009, px)) * min(1., .009 / max(px, 1e-4) + .35), soft = line(r, 1.34, .10), wide = exp(-abs(r - 1.34) * 3.6);
        vec3 red = vec3(1.,.17,.11), c = red * uRing * (thin * (.42 + .58 * run) + (soft * .22 + wide * .10) * beat * (.55 + .6 * run));
        float w = uWave, R = .25 + 3.1 * (1. - exp(-w * (1.9 + uBig * .7))), k = exp(-w * 2.3) * step(0., w) * (1. - smoothstep(2.2, 3.1, R));
        float rough = .72 + .5 * n2(d * 6. + 3.); float front = line(r, R, .035 + w * .06), back = smoothstep(R - .75, R, r) * step(r, R);
        c += mix(vec3(1.,.24,.16), vec3(1.,.92,.86), front * (.45 + .55 * uBig)) * (front * .95 + back * .26 * rough) * k * (1. + uBig * .5);
        c += vec3(1.,.95,.9) * exp(-r * r * 5.) * .30 * smoothstep(.5, 0., abs(uScan));
        gl_FragColor = vec4(max(c * (1. - smoothstep(2.5, 3.2, r)), 0.), 1.); }`, {}, { extensions: { derivatives: true } }), -1.5);
    floor.position.y = .004;
    // --- fog: three low walls of drifting mist around him, thin in front
    const fogs = [1.25, 1.85, 2.5].map((r, i) => { const g = new T.CylinderGeometry(r, r * .97, 1, 48, 1, true); g.translate(0, .5, 0); g.scale(1, .30 + i * .10, 1); g.setAttribute('aL', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1)); return g; });
    const join = gs => { const o = new T.BufferGeometry(), I = []; let n = 0; for (const k of ['position', 'uv', 'aL']) { const s = gs[0].attributes[k].itemSize, a = []; gs.forEach(g => a.push(...g.attributes[k].array)); o.setAttribute(k, new T.Float32BufferAttribute(a, s)); } gs.forEach(g => { I.push(...Array.from(g.index.array, v => v + n)); n += g.attributes.position.count; g.dispose(); }); o.setIndex(I); return o; };
    const fog = mesh(join(fogs), lamp(uni, `attribute float aL; varying vec3 w; varying float h, L, z; void main(){ w = position; h = uv.y; L = aL; vec4 mv = modelViewMatrix * vec4(position, 1.), c = modelViewMatrix * vec4(0., 0., 0., 1.); z = c.z - mv.z; gl_Position = projectionMatrix * mv; }`,
      `varying vec3 w; varying float h, L, z; uniform float fT, uFog, uPulse, uRed, uFlash; ${NOISE}
      void main(){ float s = L * 1.7 + 1.; vec2 d = normalize(w.xz) * (2.2 + L); float t = fT * (.10 + L * .025);
        float n = n2(d * 1.5 + vec2(t, h * 1.3 - t * .4) + s * 7.) * .62 + n2(d * 3.7 + vec2(-t * 1.6, h * 2.6) + s * 3.) * .38; n = smoothstep(.30 + h * .42, .95, n);
        float far = smoothstep(-.8, 1.2, z), a = n * smoothstep(0., .10, h) * (1. - h) * mix(.10, .34, far) * uFog;
        gl_FragColor = vec4((mix(vec3(.60,.64,.70), vec3(.95,.20,.13) * (.6 + .5 * uPulse), .55 * far * min(uRed, 1.)) + uFlash * .8) * a, 1.); }`, {}, { side: T.DoubleSide }), 7);
    // --- dust in the light and a few embers
    const DN = 260, dp = [], ds = []; for (let i = 0; i < DN; i++) { const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * 1.75; dp.push(Math.cos(a) * r, rnd() * 2.6, Math.sin(a) * r); ds.push(rnd(), rnd(), rnd(), rnd() < .16 ? 1 : 0); }
    const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); dg.setAttribute('aS', new T.Float32BufferAttribute(ds, 4));
    const dust = new T.Points(dg, lamp(uni, `attribute vec4 aS; uniform float fT, uDust, uEmber; uniform vec2 uRes; varying float a, hot;
      void main(){ hot = aS.w; vec3 p = position; float t = fT * mix(.035 + .05 * aS.x, .16 + .22 * aS.x, hot); p.y = mod(p.y + t * mix(-1., 1., hot), 2.6); p.x += sin(fT * (.18 + aS.y * .3) + aS.z * 40.) * .12; p.z += cos(fT * (.15 + aS.x * .3) + aS.y * 40.) * .12;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float r = length(p.xz), ends = smoothstep(0., .25, p.y) * smoothstep(2.6, 2.1, p.y); float size = (.0032 + .0075 * aS.z * aS.z) * mix(1., .9, hot);
        gl_PointSize = max(size * uRes.y * projectionMatrix[1][1] * .5 / -mv.z, 1.6); float tw = .55 + .45 * sin(fT * (.8 + aS.x * 2.) + aS.y * 30.);
        a = ends * tw * mix(uDust * .62 * exp(-r * r * .7), uEmber * .95, hot) * (1. - .55 * aS.z * aS.z) * smoothstep(.9, 1.8, -mv.z); }`,
      `varying float a, hot; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = exp(-d * d * 3.5) * (1. - smoothstep(.8, 1., d)); gl_FragColor = vec4(mix(vec3(.92,.95,1.), vec3(1.,.26,.12), hot) * k * a, 1.); }`), 0);
    dust.frustumCulled = false; dust.renderOrder = 8; air.add(floor, fog, dust);
    // --- sparks: ribbons that fly in the shader. mode 0 out of the ring, 1 out of the strike, 2 ember rain, 3 spiral up
    const SN = 220, sp = [], ss = [], si = []; for (let i = 0; i < SN; i++) { const q = [rnd(), rnd(), rnd(), rnd()]; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { sp.push(x, y, 0); ss.push(...q); } const o = i * 4; si.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setAttribute('aS', new T.Float32BufferAttribute(ss, 4)); sg.setIndex(si);
    const SPARKS = { uB: { value: 99 }, uMode: { value: 0 } };
    const sparks = mesh(sg, lamp(uni, `attribute vec4 aS; uniform float uB, uMode, uMir; uniform vec3 uAt; uniform vec2 uRes; varying float a, q; varying vec2 e;
      vec3 at(float t){ float an = aS.x * 6.2832; vec3 d = vec3(cos(an), 0., sin(an));
        if (uMode < .5) { float v = 1.5 + 3.2 * aS.y, y = v * t - 4.9 * t * t; float T0 = v / 4.9; if (t > T0) { float k = t - T0, w = v * .38; y = max(w * k - 4.9 * k * k, 0.); } vec3 p = d * (1.30 + (.25 + 1.1 * aS.z) * t); p.y = y + .012; return p; }
        if (uMode < 1.5) { float up = aS.y * 1.1, s = (1.4 + 4.2 * aS.z) * (1. - exp(-t * 2.6)) / 2.6; vec3 p = uAt + vec3(d.x * cos(up), sin(up), d.z * cos(up)) * s; p.y = max(p.y + .02 - 1.5 * t * t, .012); return p; }
        if (uMode < 2.5) { float r = .25 + 1.75 * sqrt(aS.y); return vec3(d.x * r + sin(t * (1. + aS.z) + aS.w * 20.) * .10, max(3.1 - t * (.55 + .6 * aS.z), .012), d.z * r + cos(t * (.8 + aS.y) + aS.w * 20.) * .10); }
        an += t * (5. + 3. * aS.z); float r = .62 + .22 * aS.y; return vec3(cos(an) * r, t * (1.6 + 1.3 * aS.z), sin(an) * r); }
      void main(){ float late = uMode < .5 ? aS.w * .12 : uMode < 1.5 ? 0. : uMode < 2.5 ? aS.w * 2.6 : aS.w * .45, life = uMode < .5 ? .7 + .7 * aS.w : uMode < 1.5 ? .7 + 1.2 * aS.w : uMode < 2.5 ? 3.6 : .95, t = uB - late, k = clamp(t / life, 0., 1.);
        vec3 h = at(max(t, 0.)), b = at(max(t - (uMode > 1.5 && uMode < 2.5 ? .055 : uMode > 2.5 ? .012 : .040), 0.)); h.y *= uMir; b.y *= uMir; vec4 A = projectionMatrix * modelViewMatrix * vec4(h, 1.), B = projectionMatrix * modelViewMatrix * vec4(b, 1.);
        vec2 d = (A.xy / A.w - B.xy / B.w) * uRes; float len = length(d); d = len > .01 ? d / len : vec2(0., 1.); float px = clamp(uRes.y * .0062 / A.w * (uMode > 2.5 ? 1.4 : uMode > 1.5 ? 3.2 : 2.6) , 1.5, 9.) * (.6 + .6 * aS.z);
        vec4 c = position.y < .5 ? A : B; vec2 o = vec2(-d.y, d.x) * position.x * px + d * (position.y < .5 ? px : -px); c.xy += o / uRes * 2. * c.w; if (t <= 0. || k >= 1. || uB > 20.) c = vec4(2., 2., 2., 1.); gl_Position = c;
        e = vec2(position.x, position.y); q = k; a = (1. - k * k) * (uMode > 1.5 && uMode < 2.5 ? smoothstep(0., .1, k) * (.55 + .45 * sin(uB * (6. + 9. * aS.z) + aS.w * 50.)) : 1.) * smoothstep(.6, 1.3, A.w); }`,
      `varying float a, q; varying vec2 e; void main(){ float w = 1. - e.x * e.x, l = 1. - e.y; float k = w * w * (l * l * .9 + .1) * smoothstep(0., .12, e.y); gl_FragColor = vec4(mix(vec3(1.,.86,.70), vec3(1.,.20,.09), smoothstep(.05, .55, q + e.y * .3)) * k * a * 1.5, 1.); }`, SPARKS, { side: T.DoubleSide }), 8);
    // --- lightning: main strand and two arms, bent in the shader by a seed
    const bp = [], bi = []; for (let s = 0; s < 3; s++) for (let i = 0; i <= 44; i++) { const o = bp.length / 3; bp.push(-1, i / 44, s, 1, i / 44, s); if (i < 44) bi.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setIndex(bi);
    const BOLT = { uK: { value: 0 }, uSeed: { value: 1 } };
    const bolt = mesh(bg, lamp(uni, `uniform float uSeed, uMir; uniform vec3 uAt, uSide; uniform vec2 uRes; varying float x, a;
      float h1(float n){ return fract(sin(n * 91.17 + uSeed * 13.7) * 4375.85) * 2. - 1.; } float zig(float t, float f){ float i = floor(t * f); return mix(h1(i + f), h1(i + 1. + f), fract(t * f)); }
      vec3 strand(float t){ float off = (zig(t, 7.) * .20 + zig(t, 17.) * .075 + zig(t, 39.) * .028) * smoothstep(1., .86, t); return uAt + vec3(0., 3.6 * (1. - t), 0.) + uSide * (off + .30 * (1. - t)); }
      vec3 at(float t){ if (position.z < .5) return strand(t); float s = position.z < 1.5 ? 1. : -1., t0 = position.z < 1.5 ? .34 : .52; return strand(t0) + uSide * s * (t * .62 + zig(t, 9.) * .07) + vec3(0., -t * .72 + zig(t + 3., 13.) * .05, 0.); }
      void main(){ vec3 p = at(position.y), q = at(position.y + .012); p.y *= uMir; q.y *= uMir; vec4 A = projectionMatrix * modelViewMatrix * vec4(p, 1.), B = projectionMatrix * modelViewMatrix * vec4(q, 1.); vec2 d = normalize((B.xy / B.w - A.xy / A.w) * uRes + 1e-5); float arm = step(.5, position.z), w = uRes.y * .024 * mix(1., .5 * (1. - position.y) + .1, arm); A.xy += vec2(-d.y, d.x) * position.x * w / uRes * 2. * A.w; gl_Position = A; x = position.x; a = mix(1., .7 * (1. - position.y), arm); }`,
      `uniform float uK; varying float x, a; void main(){ float d = abs(x), core = 1. - smoothstep(.04, .13, d), halo = exp(-d * d * 14.) * (1. - d); gl_FragColor = vec4((vec3(1.,.97,.94) * core + vec3(1.,.28,.18) * halo * .55) * a * uK, 1.); }`, BOLT, { side: T.DoubleSide }), 6);
    // --- column of light that climbs up him
    const cg = new T.CylinderGeometry(.62, .62, 1, 48, 1, true); cg.translate(0, .5, 0);
    const col = mesh(cg, lamp(uni, `varying vec2 u; varying float y, e; uniform float uScan; void main(){ u = uv; vec3 p = position; p.y *= 2.5; y = p.y; vec4 mv = modelViewMatrix * vec4(p, 1.); e = abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 u; varying float y, e; uniform float uScan, fT; ${NOISE} void main(){ float d = y - uScan, head = exp(-d * d * 900.), tail = step(d, 0.) * exp(d * 3.4), top = 1. - smoothstep(1.7, 2.3, uScan); float side = pow(1. - e, 1.6); gl_FragColor = vec4(mix(vec3(1.,.24,.15), vec3(1.,.95,.9), head) * (head * (.30 + .5 * side) + tail * (.045 + .26 * side) * (.6 + .6 * n2(vec2(u.x * 60., y * 2. - uScan * 3.)))) * top, 1.); }`, {}, { side: T.DoubleSide }), 7);
    hits.add(sparks, bolt, col); scene.add(air, hits);
    // --- the red edge the back light draws on his skin, and the scan line; same body, same pose
    const rim = mesh(body.geometry, [lamp(uni, body.material[0].vertexShader, `varying vec3 vN, vV; varying vec4 vR; varying float vRed, vAO; uniform float uRim, uPulse, uScan, uFlash;
      void main(){ vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n; float f = 1. - max(dot(n, v), 0.), side = smoothstep(-.35, .9, n.x * .8 + n.y * .45), e = f * f * f * (.18 + .82 * side) * (.3 + .7 * vAO);
        vec3 c = vec3(1.,.15,.09) * e * uRim * (.42 + .50 * uPulse) + vec3(1.,.93,.88) * f * f * uFlash * .8; float d = vR.y - uScan; c += vec3(1.,.90,.84) * exp(-d * d * 1600.) * .75 + vec3(1.,.16,.10) * step(d, 0.) * exp(d * 7.) * .30 * step(-1., uScan) * (1. - smoothstep(1.7, 2.3, uScan));
        gl_FragColor = vec4(c, 1.); }`, { ...uni }, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), new T.MeshBasicMaterial({ visible: false })], 5);
    figure.add(rim);
    // the stage draws the scene twice, first upside down for the floor: there only the bright things show, mirrored
    const before = scene.onBeforeRender; scene.onBeforeRender = function (...a) { before.apply(this, a); const mir = figure.scale.y < 0; U.uMir.value = mir ? -1 : 1; air.visible = shown && lvl < 3 && !mir; hits.visible = shown; col.visible = !mir && U.uScan.value > -1; floor.visible = fog.visible = P.D.visible && P.D.parent === scene; };
    return { rig, air, hits, glow, beams, floor, fog, dust, sparks, bolt, col, rim, SPARKS, BOLT };
  }

  const alive = () => Object.keys(live).length > 0;
  function levels() { // a slow phone gets less air
    const l = Math.max(own, st.level || 0); if (l === lvl) return; lvl = l; X.dust.geometry.setDrawRange(0, [260, 170, 80, 0][l]); X.sparks.geometry.setDrawRange(0, [220, 160, 90, 45][l] * 6); X.beams.forEach((b, i) => b.visible = l < 2 || (l === 2 && i === 0)); }
  function settle(dt) {
    const want = MOODS[name], k = RM.matches || dt === 0 ? 1 : Math.min(1, dt * 1.8); for (let i = 0; i < 7; i++) now[i] += (want[i] - now[i]) * k;
    const cam = P.cam.position, t = P.target, to = Math.atan2(cam.x - t.x, cam.z - t.z); if (yaw === null || RM.matches) yaw = to; else yaw += Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * Math.min(1, dt * 1.6);
    X.rig.rotation.y = yaw; X.rig.position.set(t.x, 0, t.z); X.glow.position.y = .50 + .65 * Math.min(1, t.y); U.uSide.value.set(Math.cos(to), 0, -Math.sin(to));
  }
  const ramp = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  function values() {
    const [beam, red, fog, dust, ember, ring, rim] = now, T0 = U.fT.value, still = RM.matches; let swell = 0, dark = 1, flash = 0, scan = -9, wave = 9, big = 0, bolt = 0, kick = 0;
    for (const k in live) { const t = live[k];
      if (still) { swell = Math.max(swell, Math.sin(Math.min(1, t / LIFE[k]) * Math.PI) * .5); continue; }
      if (k === 'set') { if (t < wave) wave = t; swell = Math.max(swell, Math.exp(-t * 2.6) * .8); }
      if (k === 'record') { if (t < wave) { wave = t; big = 1; } const f = Math.exp(-t * 5) + .45 * Math.exp(-Math.pow((t - .42) * 9, 2)); flash = Math.max(flash, Math.min(1, f)); bolt = Math.min(1, f * 1.25) * (t < .95 ? 1 : 0); kick = Math.exp(-t * 6.5); swell = Math.max(swell, Math.exp(-t * 1.3) * 1.2); X.BOLT.uSeed.value = t < .30 ? X.BOLT.seed : X.BOLT.seed + 1.7; }
      if (k === 'finish') swell = Math.max(swell, ramp(t, 0, .8) * (1 - ramp(t, 4, 7.4)) * .75);
      if (k === 'look') { scan = -.15 + ramp(t, 0, 1.55) * 2.6; swell = Math.max(swell, .4 * Math.sin(Math.min(1, t / 1.7) * Math.PI)); }
      if (k === 'start') dark = ramp(t, 1.25, 1.9);
    }
    const s = live.start, order = [3, 1, 2, 0, 0]; X.beams.forEach((b, i) => { let on = 1; if (s !== undefined && !still) { const t = s - (.18 + order[i] * .34); on = t < 0 ? 0 : 1 + .9 * Math.exp(-t * 5); } b.material.uniforms.uOn.value = beam * on * (i > 2 ? .6 + swell * .7 : 1 + swell * .25); if (!still) b.rotation.z = b.userData.rz + Math.sin(T0 * (.16 + i * .03) + i * 1.9) * .055; });
    U.uRed.value = red * dark * (1 + swell * .75); U.uRing.value = ring * dark * (1 + swell * .9); U.uFog.value = lvl < 2 ? fog * (1 + swell * .2) : 0; U.uDust.value = dust; U.uEmber.value = ember * (1 + swell * .5); U.uRim.value = rim * dark * (1 + swell * .6);
    U.uFlash.value = flash; U.uWave.value = wave; U.uBig.value = big; U.uScan.value = scan; X.BOLT.uK.value = bolt; X.bolt.visible = bolt > .01; X.sparks.visible = X.SPARKS.uB.value < 20; X.rim.visible = shown && (lvl < 1 || scan > -1 || flash > .02);
    const cam = P.cam; if (kick > .012) { const a = cam.aspect; punch = true; cam.zoom = 1 + kick * .035; cam.setViewOffset(a, 1, Math.sin(live.record * 61) * kick * .010, Math.cos(live.record * 47) * kick * .016, a, 1); } else if (punch) { punch = false; cam.zoom = 1; cam.clearViewOffset(); }
  }
  function tick(dt) {
    const t = performance.now(), gap = t - last; last = t; if (gap > 4 && gap < 250) { slow += (gap - slow) * .06; if (++seen > 80 && slow > 27 && own < 3) { own++; seen = 0; slow = 16; } }
    if (!shown) return sleep(); levels(); if (!RM.matches) U.fT.value += dt; for (const k in live) { live[k] += dt; if (live[k] > LIFE[k]) delete live[k]; }
    if (X.SPARKS.uB.value < 20) { X.SPARKS.uB.value += dt; if (X.SPARKS.uB.value > X.SPARKS.end) X.SPARKS.uB.value = 99; }
    settle(dt); values();
    // nothing moves any more (paused, resting, or less motion wished): let the phone sleep
    idle = !alive() && !punch && (RM.matches || !playing) ? idle + dt : 0; if (idle > 1) sleep();
  }
  function wake() { idle = 0; if (!off && st && X && shown) off = st.every(tick); }
  function sleep() { off?.(); off = null; }

  function apply(stage, o = {}) {
    if (!T || !stage?.parts?.scene) return; const first = st !== stage;
    if (first) { sleep(); st = stage; P = stage.parts; X = build(); lvl = -1; const { play, pause } = stage; stage.play = (...a) => { const r = play.apply(stage, a); playing = true; wake(); return r; }; stage.pause = (...a) => { playing = false; return pause.apply(stage, a); }; }
    const at = stage.canvas, c = q => at.closest?.(q); mood(o.mood || (c('.hero') ? 'home' : c('.tr') ? 'train' : c('.ue') ? 'exercise' : 'calm')); yaw = null; for (const k in live) if (k !== 'start') delete live[k]; X.SPARKS.uB.value = 99;
    show(true); levels(); settle(0); values(); if (pending && Date.now() - pending.at < 5000) burst(pending.kind); pending = null; wake();
  }
  function mood(n) { if (!MOODS[n]) return; name = n; if (X) { if (RM.matches) { settle(0); values(); st.kick(); } wake(); } }
  function burst(kind) {
    if (!(kind in LIFE)) return; if (!X || !st.canvas.isConnected) { pending = { kind, at: Date.now() }; return; }
    if (!shown || (kind === 'start' && live.start < 1.5)) return; live[kind] = 0;
    if (kind === 'record') { const s = U.uSide.value, t = P.target; X.BOLT.seed = Math.random() * 50; U.uAt.value.set(t.x + s.x * .50 + s.z * .45, 0, t.z + s.z * .50 - s.x * .45); if (!RM.matches) edge(); }
    if (kind in SPARK && !RM.matches) { X.SPARKS.uMode.value = SPARK[kind]; X.SPARKS.uB.value = 0; X.SPARKS.end = LIFE[kind]; }
    values(); wake();
  }
  // a short red light on the frame of the stage
  function edge() { const host = st.canvas.parentElement; if (!host) return; host.querySelector(':scope > .fx-edge')?.remove(); const e = document.createElement('i'); e.className = 'fx-edge'; e.setAttribute('aria-hidden', 'true'); e.addEventListener('animationend', () => e.remove()); st.canvas.after(e); setTimeout(() => e.remove(), 1500); }
  function show(v) { shown = !!v; if (!X) return; X.rig.visible = X.air.visible = X.hits.visible = X.rim.visible = shown; if (shown) wake(); else { live = {}; P.cam.zoom = 1; P.cam.clearViewOffset(); punch = false; sleep(); } }
  return { apply, mood, burst, show, step: dt => { if (X) tick(dt); }, get current() { return name; } };
})();
