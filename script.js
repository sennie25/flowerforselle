// 3D bouquet: particle intro -> wrapped bouquet -> flowers bloom -> camera orbit + zoom
(function () {
  const T = THREE, TAU = Math.PI * 2, Y = new T.Vector3(0, 1, 0);
  const LOOP = 24; // seconds per loop

  // ---------- helpers ----------
  let sd = 11;
  const rnd = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lin = x => Math.pow(Math.max(0, Math.min(1, x)), 2.2);
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const backOut = t => { if (t <= 0) return 0; if (t >= 1) return 1; const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // ---------- renderer, scene, lights (dark mood, bright flowers) ----------
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .98;
  document.body.appendChild(renderer.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .05, 50);
  scene.add(new T.HemisphereLight(0xffe6f0, 0x120610, .4));       // low ambient = dark scene
  const key = new T.DirectionalLight(0xfff0e4, 2.1); key.position.set(2.5, 4, 3.5); scene.add(key);
  const fill = new T.DirectionalLight(0xff9cc4, .5); fill.position.set(-3, 1, 2.5); scene.add(fill);
  const rim = new T.DirectionalLight(0xa8ccff, 1.5); rim.position.set(-2, 2.5, -4); scene.add(rim);

  // ---------- petal builder ----------
  function petal(o) {
    const sx = o.sx || 8, sy = o.sy || 12, P = [], C = [], U = [], I = [], cy = [0], cz = [0];
    for (let j = 1; j <= sy; j++) { const v = (j - .5) / sy, th = o.th1 * v; cy[j] = cy[j - 1] + Math.cos(th) * o.h / sy; cz[j] = cz[j - 1] + Math.sin(th) * o.h / sy; }
    for (let j = 0; j <= sy; j++) {
      const v = j / sy;
      for (let i = 0; i <= sx; i++) {
        const u = -1 + 2 * i / sx, au = Math.abs(u), wv = o.w * o.wid(v);
        P.push(u * wv,
          cy[j] - (o.round || 0) * au * au * au * v * v * o.h * .25,
          cz[j] - o.cup * u * u * o.w * (.4 + v) + (o.wave || 0) * Math.sin(v * (o.wf || 12) + u * 1.7) * au * au * v);
        const c = o.col ? o.col(u, v) : [1, 1, 1];
        C.push(lin(c[0]), lin(c[1]), lin(c[2])); U.push((u + 1) / 2, v);
      }
    }
    for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const a = j * (sx + 1) + i; I.push(a, a + 1, a + sx + 1, a + 1, a + sx + 2, a + sx + 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I); return g;
  }
  function place(g, ang, r, tilt) {
    const m = new T.Matrix4().makeRotationY(ang);
    m.multiply(new T.Matrix4().makeTranslation(0, 0, r));
    m.multiply(new T.Matrix4().makeRotationX(tilt));
    g.applyMatrix4(m); return g;
  }
  function merge(gs) {
    const P = [], C = [], U = [], I = []; let o = 0;
    for (const g of gs) {
      const p = g.attributes.position.array, c = g.attributes.color ? g.attributes.color.array : null, u = g.attributes.uv ? g.attributes.uv.array : null, n = p.length / 3;
      for (let i = 0; i < p.length; i++) P.push(p[i]);
      for (let i = 0; i < n; i++) { if (c) C.push(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]); else C.push(1, 1, 1); if (u) U.push(u[i * 2], u[i * 2 + 1]); else U.push(0, 0); }
      const ix = g.index.array; for (let i = 0; i < ix.length; i++) I.push(ix[i] + o); o += n;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function tint(g, hex) { const c = new T.Color(hex), n = g.attributes.position.count, a = []; for (let i = 0; i < n; i++) a.push(c.r, c.g, c.b); g.setAttribute('color', new T.Float32BufferAttribute(a, 3)); return g; }

  // ---------- roses ----------
  const roseW = v => .35 + .65 * Math.sin(Math.PI * (.1 + .8 * v));
  function roseGeo() {
    const gs = [];
    for (let k = 0; k < 7; k++) {
      const n = 3 + (k > 1 ? k - 1 : k), kk = k / 6;
      for (let i = 0; i < n; i++) {
        const g = petal({
          w: .085 + .012 * k + rnd() * .012, h: .16 + .03 * k + rnd() * .02,
          th1: k < 2 ? -.5 + .4 * k : .1 + .12 * (k - 1), cup: .65 - .05 * k, round: 1, wid: roseW, wave: .02, wf: 10,
          col: (u, v) => { const s = (.58 + .5 * Math.pow(v, .8) + .2 * Math.pow(Math.abs(u), 3)) * (.5 + .55 * kk); return [s, s, s]; }
        });
        gs.push(place(g, i * TAU / n + k * .9 + rnd() * .25, .016 + .03 * k, k < 2 ? -.3 + .1 * k : -.35 + .21 * k));
      }
    }
    return merge(gs);
  }
  const roseGeos = [roseGeo(), roseGeo(), roseGeo()];
  // lighter, brighter rose colours (change these hex values to recolour)
  // palette: red-pink roses. Lilies stay hot pink so they still stand out.
  const RED_PINK = 0xd63a5c, CRIMSON = 0xc2264a, RASPBERRY = 0xb81e48, DEEP_RED = 0x9c1a3a, CORAL = 0xe0566f, ROSY = 0xd9728a;
  const palette = [RED_PINK, CRIMSON, CORAL, RASPBERRY, ROSY, RED_PINK, DEEP_RED, CORAL, CRIMSON, RASPBERRY];
  const roseTints = palette.map(c =>
    new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .03, vertexColors: true, roughness: .5, side: T.DoubleSide }));

  // ---------- lilies ----------
  function lilyTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
    let g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#b3125a'); g.addColorStop(.3, '#d9387c'); g.addColorStop(.65, '#ee82b0'); g.addColorStop(.85, '#fadce6'); g.addColorStop(1, '#bcd48a');
    x.fillStyle = g; x.fillRect(0, 0, 256, 512);
    g = x.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, 'rgba(255,235,242,.7)'); g.addColorStop(.28, 'rgba(255,245,248,0)'); g.addColorStop(.72, 'rgba(255,245,248,0)'); g.addColorStop(1, 'rgba(255,235,242,.7)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 512);
    x.strokeStyle = 'rgba(255,240,245,.55)'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 512); x.lineTo(128, 20); x.stroke();
    x.strokeStyle = 'rgba(190,20,100,.35)'; x.lineWidth = 2;
    for (const o of [-50, 50]) { x.beginPath(); x.moveTo(128 + o * .4, 500); x.quadraticCurveTo(128 + o * 1.1, 250, 128 + o * .5, 40); x.stroke(); }
    for (let i = 0; i < 130; i++) { const px = 128 + (rnd() + rnd() + rnd() - 1.5) * 110, py = 512 * (.38 + rnd() * .5), r = 1.5 + rnd() * 4; x.fillStyle = 'rgba(85,4,38,.9)'; x.beginPath(); x.ellipse(px, py, r, r * 1.2, 0, 0, TAU); x.fill(); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  const lilyMat = new T.MeshStandardMaterial({ map: lilyTex(), roughness: .5, emissive: 0xb3125a, emissiveIntensity: .03, side: T.DoubleSide });
  const lilyW = v => Math.pow(Math.sin(Math.PI * Math.pow(v, .75)), .7) * .97 + .03 * (1 - v);
  const lilyGeo = (() => {
    const gs = [];
    for (let p = 0; p < 6; p++) {
      const inner = p % 2 === 0;
      gs.push(place(petal({ w: inner ? .2 : .15, h: .66, th1: inner ? 1.5 : 1.3, cup: .35, wid: lilyW, wave: .04, wf: 16, sx: 10, sy: 16 }), p * TAU / 6 + (inner ? 0 : .1), .02, inner ? .42 : .55));
    }
    return merge(gs);
  })();
  const stamenGeo = (() => {
    const gs = [];
    for (let s = 0; s < 6; s++) {
      const a = s * TAU / 6 + .3, tl = .25 + rnd() * .15;
      const f = new T.CylinderGeometry(.004, .004, .42, 5); f.translate(0, .21, 0); tint(f, 0xe8efc4);
      const an = new T.SphereGeometry(.026, 8, 6); an.scale(.55, 1.8, .55); an.translate(0, .42, 0); tint(an, 0xc2521a);
      const m = new T.Matrix4().makeRotationY(a); m.multiply(new T.Matrix4().makeTranslation(0, .02, 0)); m.multiply(new T.Matrix4().makeRotationX(tl));
      f.applyMatrix4(m); an.applyMatrix4(m); gs.push(f, an);
    }
    const pi = new T.CylinderGeometry(.006, .006, .5, 5); pi.translate(0, .27, 0); pi.rotateX(.15); tint(pi, 0xe8f2c0);
    const st = new T.SphereGeometry(.022, 8, 6); st.translate(0, .52, .04); tint(st, 0xa6d060); gs.push(pi, st);
    return merge(gs);
  })();
  const stamenMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 });

  // ---------- leaves ----------
  const leafGeo = merge([petal({
    w: .13, h: .6, th1: .9, cup: .4, wid: v => Math.pow(Math.sin(Math.PI * Math.pow(v, .8)), .8), wave: .02, wf: 9, sx: 6, sy: 12,
    col: (u, v) => { const m = Math.abs(u) < .1 ? 1.25 : 1, s = (.32 + .3 * v) * m; return [s * .3, s * .85, s * .35]; }
  })]);
  const leafMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide });

  // ---------- wrapping paper + ribbon ----------
  const bouquet = new T.Group(); scene.add(bouquet);
  const paperMats = [];
  function cone(rt, rb, y0, y1, color, ph, amp, lift) {
    amp = amp || 1; lift = lift || 0;
    const g = new T.CylinderGeometry(rt, rb, y1 - y0, 96, 28, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i), t = (y + (y1 - y0) / 2) / (y1 - y0), a = Math.atan2(z, x) + ph;
      const k = 1 + amp * (.06 * Math.sin(5 * a + t * 2) + .12 * t * t * t * Math.sin(8 * a) + .03 * Math.sin(13 * a + t * 4) * t);
      p.setXYZ(i, x * k, y + amp * .06 * t * t * t * Math.sin(8 * a + 1) + lift * Math.pow(t, 4) * Math.max(0, Math.cos(2 * a)) + (y0 + y1) / 2, z * k);
    }
    g.computeVertexNormals();
    const mat = new T.MeshStandardMaterial({ color, roughness: .7, side: T.DoubleSide, emissive: color, emissiveIntensity: .06, transparent: true, opacity: 0 });
    paperMats.push(mat); return new T.Mesh(g, mat);
  }
  bouquet.add(
    cone(1.22, .15, -1.3, .3, 0xc58597, 1.1, 1, .3),   // back paper layer (lighter)
    cone(1.12, .15, -1.3, .2, 0xa5566c, 0, 1, .22),    // front paper layer, flared funnel
    cone(.16, .11, -1.75, -1.3, 0xa5566c, 0, .5),      // wrapped stem
    cone(.13, .36, -2.0, -1.7, 0xb56a7f, 0, 2.5));     // bunched paper at the bottom
  const ribMat = new T.MeshStandardMaterial({ color: 0xf1e3d3, roughness: .35, transparent: true, opacity: 0, side: T.DoubleSide });
  paperMats.push(ribMat);
  const ribbon = new T.Group(); bouquet.add(ribbon);
  const rib = new T.Mesh(new T.TorusGeometry(.19, .03, 10, 64), ribMat); rib.rotation.x = Math.PI / 2; rib.position.y = -1.36; ribbon.add(rib);
  for (const sgn of [-1, 1]) {
    const l = new T.Mesh(new T.TorusGeometry(.1, .024, 10, 32), ribMat); l.scale.set(1, 1.5, .6); l.position.set(sgn * .1, -1.36, .22); l.rotation.z = sgn * .7; ribbon.add(l);
    const tl = new T.Mesh(new T.PlaneGeometry(.06, .3), ribMat); tl.position.set(sgn * .08, -1.56, .24); tl.rotation.z = sgn * .2; ribbon.add(tl);
  }
  const knot = new T.Mesh(new T.SphereGeometry(.05, 12, 10), ribMat); knot.position.set(0, -1.36, .22); ribbon.add(knot);

  // ---------- flower dome ----------
  const dome = new T.Group(); dome.position.y = .05; bouquet.add(dome);
  const flowers = [], R = .95, BLOOM = 3.2;
  const dir = (phi, th) => new T.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
  function put(o, n, s, spin, rad) { o.position.copy(n).multiplyScalar(rad || R); o.quaternion.setFromUnitVectors(Y, n); o.rotateY(spin); o.userData.s = s; dome.add(o); }
  // 1) roses fill the whole dome (dusty pink, cream, dark rose)
  const KR = 72;
  for (let k = 0; k < KR; k++) {
    const n = dir(Math.acos(1 - (k + .5) / KR * .88), k * 2.39996), f = new T.Group();
    f.add(new T.Mesh(roseGeos[k % 3], roseTints[(k * 3 + (k >> 2)) % roseTints.length]));
    put(f, n, .4 + rnd() * .12, rnd() * TAU); f.userData.d = BLOOM + (1 - n.y) * 2 + rnd() * .4; f.scale.setScalar(0); flowers.push(f);
  }
  // 2) big hot-pink lilies: one on top, then rings around the sides  [phi, theta, size]
  const lilySpots = [[.1, 0, .95]];
  for (let i = 0; i < 4; i++) lilySpots.push([.62, i * TAU / 4 + .4, .9]);
  for (let i = 0; i < 5; i++) lilySpots.push([1.02, i * TAU / 5 + .9, .85]);
  for (let i = 0; i < 4; i++) lilySpots.push([1.32, i * TAU / 4 + .2, .8]);
  for (const [phi, th, sz] of lilySpots) {
    const n = dir(phi, th); if (phi > .9) { n.y += .3; n.normalize(); }
    const f = new T.Group(); f.add(new T.Mesh(lilyGeo, lilyMat), new T.Mesh(stamenGeo, stamenMat));
    put(f, n, sz, rnd() * TAU, R + .05); f.userData.d = BLOOM + .3 + (1 - n.y) * 2; f.scale.setScalar(0); flowers.push(f);
  }
  // 3) dark green leaves tucked between the flowers
  for (let k = 0; k < 26; k++) {
    const n = dir(1 + rnd() * .5, k * TAU / 26 + rnd() * .3), f = new T.Group();
    f.add(new T.Mesh(leafGeo, leafMat)); put(f, n, .9 + rnd() * .4, rnd() * TAU, R - .08); f.rotateX(.6);
    f.userData.d = BLOOM - .4 + rnd() * 1.2; f.scale.setScalar(0); flowers.push(f);
  }

  // ---------- butterflies (fly in from the left) ----------
  const wingS = new T.Shape();
  wingS.moveTo(0, 0); wingS.bezierCurveTo(.05, .16, .3, .26, .4, .1); wingS.bezierCurveTo(.44, -.02, .3, -.08, .16, -.04);
  wingS.bezierCurveTo(.3, -.14, .3, -.28, .14, -.26); wingS.bezierCurveTo(.04, -.24, .01, -.1, 0, 0);
  const wingG = new T.ShapeGeometry(wingS, 14); wingG.rotateX(Math.PI / 2);
  const wingMat = new T.MeshStandardMaterial({ color: 0x3c96ff, emissive: 0x0a3aa0, emissiveIntensity: .8, roughness: .35, side: T.DoubleSide });
  const edgeMat = new T.MeshStandardMaterial({ color: 0x0a1430, roughness: .6, side: T.DoubleSide });
  const flies = [];
  for (let b = 0; b < 3; b++) {
    const B = new T.Group(), pv = [new T.Group(), new T.Group()];
    pv.forEach((p, i) => { const w = new T.Mesh(wingG, wingMat), e = new T.Mesh(wingG, edgeMat); e.scale.set(1.12, 1, 1.12); e.position.y = -.003; if (i) p.scale.x = -1; p.add(w, e); B.add(p); });
    const body = new T.Mesh(new T.SphereGeometry(.025, 8, 6), edgeMat); body.scale.set(.6, .6, 3.2); B.add(body);
    B.scale.setScalar(.34); B.visible = false; scene.add(B); flies.push({ B, pv });
  }

  // ---------- intro: particle swarm drifts in from the left and forms the bouquet ----------
  const NS = 9000, sp = new Float32Array(NS * 3), sc = new Float32Array(NS * 3), st = new Float32Array(NS * 3), sdl = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    let x, y, z, c;
    if (rnd() < .75) { const a = rnd() * TAU, s = Math.pow(rnd(), .8), r = s < .25 ? .14 : .14 + (s - .25) / .75 * .98; x = Math.cos(a) * r; y = -1.75 + s * 2.0; z = Math.sin(a) * r; const pk = [[.85, .55, .62], [.78, .32, .48], [.72, .1, .32]][Math.floor(rnd() * 3)], tn = .8 + rnd() * .2; c = [pk[0] * tn, pk[1] * tn, pk[2] * tn]; }
    else { const a = rnd() * TAU, ph = Math.acos(1 - rnd()), r = .95; x = Math.sin(ph) * Math.cos(a) * r; y = .12 + Math.cos(ph) * r; z = Math.sin(ph) * Math.sin(a) * r; c = [[.85, .55, .62], [.78, .32, .48], [.72, .1, .32]][Math.floor(rnd() * 3)]; }
    st[i * 3] = x; st[i * 3 + 1] = y; st[i * 3 + 2] = z; sc.set(c, i * 3);
    sp[i * 3] = -4 - rnd() * 3; sp[i * 3 + 1] = (rnd() - .35) * 3.5; sp[i * 3 + 2] = (rnd() - .5) * 3;
    sdl[i] = (y + 1.7) * .3 + rnd() * .5;
  }
  const swarmStart = sp.slice(), swarmGeo = new T.BufferGeometry();
  swarmGeo.setAttribute('position', new T.BufferAttribute(sp, 3)); swarmGeo.setAttribute('color', new T.BufferAttribute(sc, 3));
  const swarmMat = new T.PointsMaterial({ size: .028, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending });
  const swarm = new T.Points(swarmGeo, swarmMat); scene.add(swarm);

  // floating dust (stays all the time)
  const NP = 420, pp = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 2; pp[i * 3] = Math.cos(a) * r; pp[i * 3 + 1] = -1.8 + rnd() * 4; pp[i * 3 + 2] = Math.sin(a) * r; }
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
  scene.add(new T.Points(pg, new T.PointsMaterial({ color: 0xffd6e6, size: .02, transparent: true, opacity: .6, depthWrite: false, blending: T.AdditiveBlending })));

  // ---------- camera ----------
  let yawOff = 0, drag = false, lx = 0;
  addEventListener('pointerdown', e => { drag = true; lx = e.clientX; });
  addEventListener('pointerup', () => drag = false);
  addEventListener('pointermove', e => { if (drag) { yawOff -= (e.clientX - lx) * .008; lx = e.clientX; } });
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  const mix = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e);
  // [distance, height, look-at y]
  const A = [5.8, .5, -.45], B = [2.5, 1.6, .7], C = [1.9, 1.3, .6];
  function kf(t) { if (t < 6) return A; if (t < 10) return mix(A, B, ease((t - 6) / 4)); if (t < 14) return mix(B, C, ease((t - 10) / 4)); if (t < 18) return mix(C, A, ease((t - 14) / 4)); return A; }

  // ---------- main loop ----------
  let t0 = performance.now(); let last = t0;
  addEventListener('bouquet-start', () => { t0 = performance.now(); }); // tap-to-open restarts the intro
  function frame(now) {
    const t = ((now - t0) / 1000) % LOOP, dt = Math.min(.05, (now - last) / 1000); last = now;
    const k = kf(t), asp = cam.aspect, rm = Math.max(1, (2.6 / (asp * .689)) / 5.6), r = k[0] * rm, yaw = .5 + t * .38 + yawOff;
    cam.position.set(Math.sin(yaw) * r, k[1], Math.cos(yaw) * r); cam.lookAt(0, k[2], 0);

    // swarm -> bouquet shape
    const arr = swarmGeo.attributes.position.array;
    for (let i = 0; i < NS; i++) {
      const p = ease((t - .2 - sdl[i]) / 1.4), q = 1 - p, w = q * q * Math.sin(t * 2 + i) * .3;
      arr[i * 3] = swarmStart[i * 3] * q + st[i * 3] * p + w;
      arr[i * 3 + 1] = swarmStart[i * 3 + 1] * q + st[i * 3 + 1] * p + w * .5;
      arr[i * 3 + 2] = swarmStart[i * 3 + 2] * q + st[i * 3 + 2] * p;
    }
    swarmGeo.attributes.position.needsUpdate = true;
    swarmMat.opacity = 1 - ease((t - 3.2) / 1.2); swarm.visible = swarmMat.opacity > .01 && t < 5;

    // paper + ribbon fade in as the swarm settles
    const po = ease((t - 2.2) / 1.2); paperMats.forEach(m => m.opacity = po);
    ribbon.visible = po > .05;

    // flowers bloom
    for (const f of flowers) { const e = backOut((t - f.userData.d) / 1.1); f.scale.setScalar(Math.max(.0001, e * f.userData.s)); }

    // butterflies
    flies.forEach((f, i) => {
      const a = t * .5 + i * 2.1, P = a => new T.Vector3(1.4 * Math.cos(a), .9 + .35 * Math.sin(1.3 * t + i), 1.25 * Math.sin(a));
      const q = ease((t - 1.2 - i * .5) / 3), pos = new T.Vector3(-4.5, 1.8 + i * .3, .5).lerp(P(a), q);
      f.B.position.copy(pos); f.B.lookAt(q < 1 ? P(a) : P(a + .1)); f.B.visible = t > 1;
      const fl = Math.sin(t * 16 + i) * .9; f.pv[0].rotation.z = fl; f.pv[1].rotation.z = -fl;
    });

    // dust
    const p = pg.attributes.position; for (let i = 0; i < NP; i++) { let y = p.getY(i) + dt * .07; if (y > 2.2) y = -1.8; p.setY(i, y); } p.needsUpdate = true;

    renderer.render(scene, cam); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();