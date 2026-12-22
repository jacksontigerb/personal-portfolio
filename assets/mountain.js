// The home page: the Hakuba Sanzan at sunrise. The three peaks above the village, from Japan's survey heights,
// one for each side of the work. Scrolling flies between them, and at each one a lift comes up out of the
// valley with the projects on it. The projects and headings are real links in the page; this draws the world.
//
//  terrain   height grids for the shape, baked normals, sky visibility and sun horizon for the light
//  clouds    ray marched at half size against the scene's depth
//  finish    glow, tone, grain
import * as THREE from './vendor/three.module.min.js';
import { TERRAIN_V, TERRAIN_F, OBJ_V, OBJ_F, CARD_V, CARD_F, INK_F, PLUME_V, PLUME_F, ICE_V, ICE_F, QUAD_V, CLOUD_F, MIX_F, OUT_F, NOISE3_F, SKY_F } from './mountain-shaders.js';

const root = document.querySelector('.mtn');
const html = document.documentElement;
const giveUp = (e) => { if (e) console.warn('mountain:', e); html.classList.replace('gl', 'no-gl'); };
if (root && html.classList.contains('gl')) start().catch(giveUp);

async function start() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 800px), (pointer: coarse)').matches;
  const view = root.querySelector('.view');
  const canvas = root.querySelector('canvas');
  const base = new URL('./mountain/', import.meta.url);

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);

  // ------------------------------------------------------------------ the data
  const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const heights = async () => {
    const r = await fetch(new URL('range.bin', base));
    if (!r.ok) throw new Error('heights ' + r.status);
    let b = await r.arrayBuffer();
    const head = new Uint8Array(b, 0, 2);
    if (head[0] === 0x1f && head[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    let o = 0;
    const grids = [];
    while (o < b.byteLength) {
      const v = new DataView(b, o, 24), f = (i) => v.getFloat32(i * 4, true);
      const g = { x0: f(0), x1: f(1), z0: f(2), z1: f(3), nx: v.getUint32(16, true), nz: v.getUint32(20, true) };
      const n = g.nx * g.nz, lo = new Uint8Array(b, o + 24, n), hi = new Uint8Array(b, o + 24 + n, n), q = new Int32Array(n), h = new Float32Array(n);
      for (let j = 0, i = 0; j < g.nz; j++) for (let k = 0; k < g.nx; k++, i++) {
        const z = lo[i] | (hi[i] << 8), d = (z >>> 1) ^ -(z & 1);
        q[i] = d + (k ? q[i - 1] : 0) + (j ? q[i - g.nx] : 0) - (k && j ? q[i - g.nx - 1] : 0);
        h[i] = q[i] / 32;
      }
      g.h = h;
      g.at = (x, z) => {
        const u = clamp((x - g.x0) / (g.x1 - g.x0)) * (g.nx - 1), w = clamp((z - g.z0) / (g.z1 - g.z0)) * (g.nz - 1);
        const i = Math.min(g.nx - 2, u | 0), j = Math.min(g.nz - 2, w | 0), a = u - i, c = w - j, p = j * g.nx + i;
        return lerp(lerp(h[p], h[p + 1], a), lerp(h[p + g.nx], h[p + g.nx + 1], a), c);
      };
      grids.push(g);
      o += 24 + 2 * n;
    }
    return grids;
  };

  const cardsIn = [...root.querySelectorAll('.stop')].map((s) => [...s.querySelectorAll('.cards a')].map((a) => ({
    a, title: a.querySelector('b').textContent, line: a.querySelector('span').textContent, img: a.dataset.img, bg: a.dataset.bg, op: a.dataset.op || '50% 50%',
  })));
  const [[near, far], nearIm, farIm] = await Promise.all([heights(), image(new URL('near.webp', base)), image(new URL('far.webp', base)),
    document.fonts ? Promise.all([document.fonts.load('700 40px Archivo'), document.fonts.load('400 40px Archivo')]) : 0]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('no WebGL 2');
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;            // the last pass writes display values itself
  renderer.autoClear = false;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // the baked maps come stacked in one grey picture: normal x, normal z, sky, horizon
  function baked(im) {
    const w = im.naturalWidth, h = im.naturalHeight / 4, cv = document.createElement('canvas');
    cv.width = w; cv.height = h * 4;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const s = g.getImageData(0, 0, w, h * 4).data, n = w * h, d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { d[i * 4] = s[i * 4]; d[i * 4 + 1] = s[(i + n) * 4]; d[i * 4 + 2] = s[(i + 2 * n) * 4]; d[i * 4 + 3] = s[(i + 3 * n) * 4]; }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
    return t;
  }

  // tiling noise: two soft fields, one ridged, one grain
  const noise2 = (() => {
    const N = 256, d = new Uint8Array(N * N * 4);
    let s = 7;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    const field = (seed, oct, f0, ridged) => {
      const out = new Float32Array(N * N);
      let amp = 0.5;
      s = seed;
      for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= 0.5) {
        const L = Float32Array.from({ length: f * f }, rnd);
        for (let y = 0; y < N; y++) {
          const v = (y / N) * f, j = v | 0, b = v - j, bb = b * b * (3 - 2 * b), j1 = ((j + 1) % f) * f, j0 = j * f;
          for (let x = 0; x < N; x++) {
            const u = (x / N) * f, i = u | 0, a = u - i, aa = a * a * (3 - 2 * a), i1 = (i + 1) % f;
            let n = lerp(lerp(L[j0 + i], L[j0 + i1], aa), lerp(L[j1 + i], L[j1 + i1], aa), bb);
            if (ridged) n = 1 - Math.abs(n * 2 - 1);
            out[y * N + x] += n * amp;
          }
        }
      }
      return out;
    };
    const A = field(11, 6, 4), B = field(29, 5, 8), C = field(53, 5, 6, true);
    for (let i = 0; i < N * N; i++) { d[i * 4] = A[i] * 255; d[i * 4 + 1] = B[i] * 255; d[i * 4 + 2] = C[i] * 255; d[i * 4 + 3] = rnd() * 255; }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
    return t;
  })();

  // ------------------------------------------------------------------ shared light
  const AZ = (138 * Math.PI) / 180;
  const U = {
    uTime: { value: 0 }, uElev: { value: 0.12 }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() },
    uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
    uTop: { value: 298 }, uN: { value: noise2 }, uCam: { value: new THREE.Vector3() }, uExpo: { value: 1 },
  };
  // the light at four heights of the sun (radians): first light, sunrise, morning, clear day
  // sky colours are given as they should look on screen, so the finish is undone for them here
  const C = (h) => new THREE.Color(h);
  const undo = (y) => { y = Math.min(y, 0.94); const a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y, c = -0.14 * y; return (-b + Math.sqrt(Math.max(b * b - 4 * a * c, 0))) / (2 * a) / 0.78; };
  const K = (h) => { const c = C(h); return c.setRGB(undo(c.r), undo(c.g), undo(c.b)); };
  const DAY = [
    { e: -0.03, sun: C('#ff7d50'), k: 2.6, zen: K('#a6bfdf'), mid: K('#e6cfd0'), hor: K('#a7b9d4'), amb: C('#6789c0'), a: 0.80 },
    { e: 0.10, sun: C('#ff9d5c'), k: 3.9, zen: K('#9cc4e6'), mid: K('#f7e0cf'), hor: K('#b9cbe2'), amb: C('#628ecb'), a: 0.80 },
    { e: 0.26, sun: C('#ffcf9e'), k: 3.4, zen: K('#97c3ee'), mid: K('#efe6e2'), hor: K('#d3dfee'), amb: C('#6f9be0'), a: 0.86 },
    { e: 0.48, sun: C('#ffeedb'), k: 3.2, zen: K('#8fc0f0'), mid: K('#d3e7f8'), hor: K('#e0ebf5'), amb: C('#75a4e6'), a: 0.9 },
  ];
  function light(e) {
    let i = 0;
    while (i < DAY.length - 2 && e > DAY[i + 1].e) i++;
    const a = DAY[i], b = DAY[i + 1], t = clamp((e - a.e) / (b.e - a.e));
    U.uElev.value = e;
    const s = Math.max(e, 0.06);
    U.uSun.value.set(Math.cos(AZ) * Math.cos(s), Math.sin(s), Math.sin(AZ) * Math.cos(s));
    U.uSunCol.value.lerpColors(a.sun, b.sun, t).multiplyScalar(lerp(a.k, b.k, t));
    U.uZen.value.lerpColors(a.zen, b.zen, t);
    U.uMid.value.lerpColors(a.mid, b.mid, t);
    U.uHor.value.lerpColors(a.hor, b.hor, t);
    U.uAmb.value.lerpColors(a.amb, b.amb, t).multiplyScalar(lerp(a.a, b.a, t));
  }

  // ------------------------------------------------------------------ the land
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.6, 5200);
  function land(g, tex, step, inner) {
    const nx = Math.floor((g.nx - 1) / step) + 1, nz = Math.floor((g.nz - 1) / step) + 1;
    const p = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      const x = lerp(g.x0, g.x1, (k * step) / (g.nx - 1)), z = lerp(g.z0, g.z1, (j * step) / (g.nz - 1));
      let y = g.h[j * step * g.nx + k * step];
      if (inner && x > inner.x0 + 8 && x < inner.x1 - 8 && z > inner.z0 + 8 && z < inner.z1 - 8) y -= 60;   // the near land covers this
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    }
    for (let j = 0, i = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++) {
      const a = j * nx + k, b = a + nx;
      idx[i++] = a; idx[i++] = b; idx[i++] = a + 1; idx[i++] = b; idx[i++] = b + 1; idx[i++] = a + 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { ...U, uMap: { value: tex }, uBox: { value: new THREE.Vector4(g.x0, g.z0, 1 / (g.x1 - g.x0), 1 / (g.z1 - g.z0)) }, uNear: { value: inner ? 0 : 1 } },
      vertexShader: TERRAIN_V, fragmentShader: TERRAIN_F,
    }));
    m.frustumCulled = false;
    return m;
  }
  scene.add(land(near, baked(nearIm), small ? 2 : 1), land(far, baked(farIm), 1, near));
  const ground = (x, z) => (x > near.x0 && x < near.x1 && z > near.z0 && z < near.z1 ? near.at(x, z) : far.at(x, z));

  // left to right from the village: Yari, Shakushi, Shirouma
  const PEAKS = [[-136, -41], [-35, -6], [166, -13]].map(([x, z]) => {
    let best = [x, -1, z];
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const y = near.at(x + i, z + j); if (y > best[1]) best = [x + i, y, z + j]; }
    return new THREE.Vector3(...best);
  });

  // snow blowing off the tops
  const plumes = PEAKS.map((P, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), new THREE.ShaderMaterial({
      uniforms: { ...U, uSeed: { value: i * 3.7 }, uAt: { value: P }, uSize: { value: new THREE.Vector2(62, 20) } },
      vertexShader: PLUME_V, fragmentShader: PLUME_F, transparent: true, depthWrite: false,
    }));
    m.frustumCulled = false; m.renderOrder = 5;
    scene.add(m);
    return m;
  });

  // ------------------------------------------------------------------ the lifts
  // small helper: boxes and tubes gathered into one mesh, each part with a colour and a shine
  function builder() {
    const P = [], N = [], K = [];
    const put = (geo, col, shine, m) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (m) g.applyMatrix4(m);
      const c = new THREE.Color(col), p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(c.r, c.g, c.b, shine); }
      return api;
    };
    const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const api = {
      put,
      box: (w, h, d, x, y, z, col, sh = 0.1, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), col, sh, M(x, y, z, rx, ry, rz)),
      soft: (w, h, d, r, x, y, z, col, sh = 0.1, taper = 0) => {                                                     // a rounded box
        const S = 14, C = 6, g = new THREE.BoxGeometry(2, 2, 2, S, S, S), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
        // most of the grid goes to the corners, so they come out truly round
        const at = (t, size) => { const i = Math.round(((t + 1) / 2) * S), a = size / 2; return i <= C ? -a + (r * i) / C : i >= S - C ? a - (r * (S - i)) / C : 0; };
        for (let i = 0; i < p.count; i++) {
          v.set(at(p.getX(i), w), at(p.getY(i), h), at(p.getZ(i), d));
          c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
          v.sub(c); if (v.lengthSq() > 1e-9) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } v.multiplyScalar(r).add(c);
          p.setXYZ(i, v.x * (1 - taper * Math.pow(Math.abs(v.y / h) * 2, 2)), v.y, v.z);
        }
        return put(g, col, sh, M(x, y, z));
      },
      tube: (pts, r, col, sh = 0.3, seg = 24, rad = 8, closed = false) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), closed, 'centripetal'), seg, r, rad, closed), col, sh),
      cyl: (r0, r1, h, x, y, z, col, sh = 0.2, rx, ry, rz, seg = 14) => put(new THREE.CylinderGeometry(r0, r1, h, seg), col, sh, M(x, y, z, rx, ry, rz)),
      geo: () => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(K, 4));
        return g;
      },
    };
    return api;
  }
  const objMat = (o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, uAlpha: { value: o.alpha || 1 } }, vertexShader: OBJ_V, fragmentShader: OBJ_F, transparent: !!o.alpha, depthWrite: !o.alpha, side: o.alpha ? THREE.DoubleSide : THREE.FrontSide });
  const solid = objMat(), cable = objMat();
  cable.defines = { CABLE: 1 };
  const STEEL = '#8d939c', DARK = '#1b1e24', PALE = '#ccd2da';

  // local axes for everything on the rope: x runs along it, y up, z towards the viewer
  const grip = (b) => b.box(0.62, 0.2, 0.2, 0, 0, 0, DARK, 0.3).box(0.26, 0.34, 0.24, 0, -0.1, 0.06, STEEL, 0.4).cyl(0.1, 0.1, 0.12, -0.2, 0.14, 0, DARK, 0.3, Math.PI / 2).cyl(0.1, 0.1, 0.12, 0.2, 0.14, 0, DARK, 0.3, Math.PI / 2);
  // the cabin: the project's picture is its side window, and its name is painted on the body underneath
  const CW = 4.9, CH = 4.45, CD = 3.1, TOPY = 1.2, WW = 4.24, WH = 2.72, WY = TOPY + 0.4 + WH / 2;
  const round = (w, h, r) => {
    const q = new THREE.Shape(), a = w / 2, b = h / 2;
    q.moveTo(-a + r, -b).lineTo(a - r, -b).absarc(a - r, -b + r, r, -Math.PI / 2, 0).lineTo(a, b - r).absarc(a - r, b - r, r, 0, Math.PI / 2).lineTo(-a + r, b).absarc(-a + r, b - r, r, Math.PI / 2, Math.PI).lineTo(-a, -b + r).absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
    return q;
  };
  const LIVERY = [{ body: '#f1f2f5', ink: '#0b0c10', soft: '#3d414c' }, { body: '#223f94', ink: '#ffffff', soft: '#dfe6fa' }, { body: '#15171c', ink: '#ffffff', soft: '#d3d6de' }];
  function cabin(col) {
    const b = grip(builder()), mid = -TOPY - CH / 2, glass = '#0a0d14';
    b.tube([[0, -0.12, 0.05], [0, -0.38, 0.2], [0, -0.72, 0.2], [0, -1.0, 0]], 0.1, STEEL, 0.4, 20, 12);
    b.soft(1.5, 0.16, 0.5, 0.07, 0, -1.02, 0, STEEL, 0.4);
    for (const x of [-0.55, 0.55]) b.cyl(0.07, 0.07, 0.24, x, -1.12, 0, DARK, 0.3);
    b.soft(CW, CH, CD, 0.62, 0, mid, 0, col, 0.32, 0.018);
    b.soft(CW * 0.72, 0.2, CD * 0.72, 0.09, 0, -TOPY - 0.02, 0, '#0c0e13', 0.04);                     // the roof plate
    b.soft(CW * 0.66, 0.2, CD * 0.7, 0.09, 0, -TOPY - CH + 0.02, 0, DARK, 0.15);               // and the skid
    // one band of glass right round, the picture sits in the side of it
    for (const z of [CD / 2 - 0.05, -CD / 2 - 0.03]) b.put(new THREE.ExtrudeGeometry(round(WW + 0.2, WH + 0.2, 0.42), { depth: 0.08, bevelEnabled: false, curveSegments: 14 }), glass, 0.8, new THREE.Matrix4().makeTranslation(0, -WY, z));
    for (const e of [-1, 1]) b.put(new THREE.ExtrudeGeometry(round(CD - 1.05, WH, 0.36), { depth: 0.05, bevelEnabled: false, curveSegments: 14 }), glass, 0.45, M4(e * (CW / 2 - 0.045), -WY, 0, e * Math.PI / 2));
    return b.geo();
  }
  const M4 = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  function tower(gap) {                                     // stands between the two ropes, y 0 at the rope
    const b = builder(), z = -gap / 2;
    b.put(new THREE.CylinderGeometry(0.42, 0.95, 60, 24), PALE, 0.25, new THREE.Matrix4().makeTranslation(0, -30.6, z));
    for (let i = 0; i < 30; i++) b.box(0.05, 0.05, 0.42, 0.62 + i * 0.005, -1.6 - i * 0.62, z, STEEL, 0.3);
    b.box(0.05, 20, 0.05, 0.66, -10.6, z - 0.21, STEEL, 0.3).box(0.05, 20, 0.05, 0.66, -10.6, z + 0.21, STEEL, 0.3);
    b.box(0.5, 0.52, gap + 1.5, 0, -0.95, z, PALE, 0.25);
    for (const e of [0, -gap]) {
      b.box(3.6, 0.16, 0.12, 0, -0.52, e + 0.2, STEEL, 0.3).box(3.6, 0.16, 0.12, 0, -0.52, e - 0.2, STEEL, 0.3);
      for (let i = 0; i < 8; i++) b.cyl(0.2, 0.2, 0.18, -1.58 + i * 0.451, -0.27, e, DARK, 0.25, Math.PI / 2, 0, 0, 16);
      b.box(3.4, 0.05, 0.6, 0, -0.95, e + (e ? -0.75 : 0.75), STEEL, 0.2);
      for (const x of [-1.7, 0, 1.7]) b.box(0.04, 0.9, 0.04, x, -0.5, e + (e ? -1.03 : 1.03), STEEL, 0.3);
      b.box(3.4, 0.04, 0.04, 0, -0.06, e + (e ? -1.03 : 1.03), STEEL, 0.3);
    }
    return b.geo();
  }

  const TH = 1.02;                                             // the strip of body the name is painted on
  function lettering(c, L) {
    const W = 1024, S = W / WW, H = Math.round(TH * S), cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = W; cv.height = H;
    g.textBaseline = 'alphabetic';
    g.fillStyle = L.ink; g.font = '700 90px Archivo, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '-2.4px';
    g.fillText(c.title, 14, 104);
    g.fillStyle = L.soft; g.font = '500 55px Archivo, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '-0.7px';
    g.fillText(c.line, 16, 186);
    const t = texture(cv);
    t.premultiplyAlpha = true;
    return t;
  }
  function texture(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
  function windowTexture(c) {
    const W = 1024, H = Math.round((W * WH) / WW), cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = W; cv.height = H;
    g.fillStyle = c.bg || '#10141c'; g.fillRect(0, 0, W, H);
    const t = texture(cv);
    image(c.img).then((im) => {
      const [ox, oy] = c.op.split(' ').map((v) => parseFloat(v) / 100), iw = im.naturalWidth, ih = im.naturalHeight;
      const k = c.bg ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
      g.drawImage(im, (W - iw * k) * ox, (H - ih * k) * oy, iw * k, ih * k);
      t.needsUpdate = true;
    }, () => {});
    return t;
  }

  const GAP = 12, SPACE = 6.1;
  const towerGeo = tower(GAP), strip = new THREE.PlaneGeometry(WW, TH), pane = new THREE.ShapeGeometry(round(WW, WH, 0.34), 12);
  { const p = pane.attributes.position, u = pane.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / WW + 0.5, p.getY(i) / WH + 0.5); }
  const lifts = PEAKS.map((P, k) => {
    const g = new THREE.Group(), cs = cardsIn[k];
    g.visible = false; g.matrixAutoUpdate = true;
    scene.add(g);
    const LEN = 150;
    const rope = (z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, LEN * 2, 8, 60).rotateZ(Math.PI / 2), cable); m.geometry.setAttribute('aCol', new THREE.Float32BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 4).map((_, i) => (i % 4 === 3 ? 0.2 : 0.02)), 4)); m.position.z = z; g.add(m); };
    rope(0); rope(-GAP);
    const towers = [-1, 0, 1, 2, 3, 4].map((i) => { const m = new THREE.Mesh(towerGeo, solid); g.add(m); m.userData.x = i * 32; return m; });
    const shell = cabin(LIVERY[k].body);
    const unit = () => { const u = new THREE.Group(); u.add(new THREE.Mesh(shell, solid)); g.add(u); return u; };
    const back = Array.from({ length: 7 }, unit);              // the way down, on the far rope
    const ahead = Array.from({ length: 6 }, unit), behind = Array.from({ length: 3 }, unit);
    const panels = cs.map((c) => {
      const u = new THREE.Group(), m = new THREE.Mesh(pane, new THREE.ShaderMaterial({ uniforms: { ...U, uPic: { value: null }, uHot: { value: 0 } }, vertexShader: CARD_V, fragmentShader: CARD_F }));
      const t = new THREE.Mesh(strip, new THREE.ShaderMaterial({ uniforms: { uPic: { value: null } }, vertexShader: CARD_V, fragmentShader: INK_F, transparent: true, depthWrite: false }));
      m.position.set(0, -WY, CD / 2 + 0.058);
      t.position.set(0, -WY - WH / 2 - 0.12 - TH / 2, CD / 2 + 0.012); t.renderOrder = 4;
      u.add(new THREE.Mesh(shell, solid), m, t);
      g.add(u);
      const o = { c, u, m, t, hot: 0, want: 0 };
      c.a.addEventListener('pointerenter', () => { o.want = 1; }); c.a.addEventListener('pointerleave', () => { o.want = 0; });
      c.a.addEventListener('focus', () => { o.want = 1; if (c.a.matches(':focus-visible')) toStop(k); }); c.a.addEventListener('blur', () => { o.want = 0; });
      return o;
    });
    return { k, g, towers, back, ahead, behind, panels, n: cs.length, loaded: false, s: 0 };
  });
  const loadCards = (L) => { if (!L || L.loaded) return; L.loaded = true; L.panels.forEach((p) => { p.m.material.uniforms.uPic.value = windowTexture(p.c); p.t.material.uniforms.uPic.value = lettering(p.c, LIVERY[L.k]); }); };

  // ice in the air near the camera
  const ice = (() => {
    const n = small ? 260 : 620, p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); s[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPR: { value: 1 } }, vertexShader: ICE_V, fragmentShader: ICE_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.frustumCulled = false; m.renderOrder = 9;
    if (!calm) scene.add(m);
    return m;
  })();

  // ------------------------------------------------------------------ passes
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsq = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  fsq.frustumCulled = false;
  const flatScene = new THREE.Scene();
  flatScene.add(fsq);
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD_V, fragmentShader: frag, depthTest: false, depthWrite: false });
  const run = (mat, rt) => { fsq.material = mat; renderer.setRenderTarget(rt); renderer.render(flatScene, flat); };

  // billowing noise for the clouds, drawn once into a small cube
  const N3 = 64, cube = new THREE.WebGL3DRenderTarget(N3, N3, N3, { depthBuffer: false });
  Object.assign(cube.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  {
    const m = pass(NOISE3_F, { uZ: { value: 0 } });
    for (let i = 0; i < N3; i++) { m.uniforms.uZ.value = (i + 0.5) / N3; fsq.material = m; renderer.setRenderTarget(cube, i); renderer.render(flatScene, flat); }
  }

  const HF = THREE.HalfFloatType, MIST = new THREE.Color(0.905, 0.895, 0.925);
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { type: HF, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const rtCloud = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false });
  const rtMix = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const inv = new THREE.Matrix4(), res = new THREE.Vector2();
  const cloudMat = pass(CLOUD_F, { ...U, uDepth: { value: rtScene.depthTexture }, uN3: { value: cube.texture }, uInv: { value: inv }, uSteps: { value: small ? 40 : 72 }, uFrame: { value: 0 } });
  const mixMat = pass(MIX_F, { uScene: { value: rtScene.texture }, uCloud: { value: rtCloud.texture }, uDepth: { value: rtScene.depthTexture }, uCs: { value: res } });
  const outMat = pass(OUT_F, { uMix: { value: rtMix.texture }, uWhite: { value: 0 }, uVeil: { value: new THREE.Color(1, 1, 1) }, uExpo: U.uExpo, uTime: U.uTime });
  // the sky is drawn first, behind everything
  const skyMat = pass(SKY_F, { ...U, uInv: { value: inv } });

  // ------------------------------------------------------------------ where things are along the scroll
  // in screens: the wide view, then for each peak a flight and a stay, then down into the cloud
  const FLY = 0.9, STAY = 0.95, HOLD = 0.12;
  const stops = PEAKS.map((_, k) => ({ a: HOLD + FLY + k * (FLY + STAY), b: HOLD + FLY + k * (FLY + STAY) + STAY }));
  const END = stops[2].b + 0.85;
  root.style.setProperty('--screens', END + 1);
  let w = 1, h = 1, tall = false, quality = 1;
  const top = () => root.getBoundingClientRect().top + scrollY;
  const target = () => clamp((scrollY - top()) / h, 0, END);
  const rest = (k) => stops[k].a + STAY * (tall ? 0.04 : 0.42);
  function toStop(k) { scrollTo({ top: top() + (k < 0 ? 0 : rest(k)) * h, behavior: calm ? 'auto' : 'smooth' }); }

  const pose = () => ({ p: new THREE.Vector3(), yaw: 0, pitch: 0 });
  const poses = { wide: pose(), peak: [pose(), pose(), pose()], down: pose() };
  // aim so that a point lands at a chosen place on the screen
  function aim(o, P, nx, ny) {
    const d = P.clone().sub(o.p), tv = Math.tan((camera.fov * Math.PI) / 360), th = tv * camera.aspect;
    o.yaw = Math.atan2(d.x, -d.z) - Math.atan(nx * th);
    o.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan(ny * tv);
  }
  function compose() {
    tall = w / h < 0.95;
    camera.aspect = w / h;
    camera.fov = tall ? 46 : 36;
    camera.updateProjectionMatrix();
    const th = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    const mid = new THREE.Vector3((PEAKS[0].x + PEAKS[2].x) / 2, 360, -15);
    const dist = (tall ? 232 : 236) / th;
    poses.wide.p.set(mid.x, 336 + (tall ? 30 : 0), mid.z + dist);
    aim(poses.wide, mid, tall ? 0 : 0.07, tall ? -0.1 : -0.12);
    const from = [[-34, -30, 168], [72, -20, 172], [-52, -34, 196]];
    PEAKS.forEach((P, k) => {
      const o = poses.peak[k], f = from[k], m = tall ? 1.25 : 1;
      o.p.set(P.x + f[0] * m, P.y + f[1], P.z + f[2] * m);
      o.p.y = Math.max(o.p.y, ground(o.p.x, o.p.z) + 14);
      aim(o, P, tall ? 0.12 : 0.3, tall ? 0.42 : 0.56);
      // the rope: rising left to right and away from the camera, towards the top
      const L = lifts[k], f3 = new THREE.Vector3(Math.sin(o.yaw), 0, -Math.cos(o.yaw)), r3 = new THREE.Vector3(Math.cos(o.yaw), 0, Math.sin(o.yaw));
      const D = tall ? 19.5 : 25 + (L.n > 3 ? 4.5 : 0), tv = Math.tan((camera.fov * Math.PI) / 360);
      const at = o.p.clone().addScaledVector(f3, D).addScaledVector(r3, (tall ? 0.09 : 0) * D * tv * camera.aspect);
      at.y += D * (Math.tan(o.pitch) + (tall ? 0.02 : 0.05) * tv);
      const yaw = tall ? 0.22 : L.n > 3 ? 0.2 : 0.27, dir = r3.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(f3, Math.sin(yaw));
      L.g.position.copy(at);
      L.rise = tall ? 0.16 : 0.1;
      L.g.rotation.set(0, Math.atan2(-dir.z, dir.x), L.rise, 'YXZ');
      L.range = tall ? ((L.n - 1) * SPACE) / 2 : 0.6;
      L.idx = (j) => (tall ? L.n - 1 - j : j) - (L.n - 1) / 2;       // on a phone the first project leads
      L.towers.forEach((t) => { t.rotation.z = -L.rise; });
    });
    poses.down.p.copy(poses.peak[2].p); poses.down.p.y = 296; poses.down.p.z += 30;
    poses.down.yaw = poses.peak[2].yaw - 0.1; poses.down.pitch = -0.12;
  }
  const mixPose = (a, b, t, up, back) => {
    const s = Math.sin(Math.PI * t);
    cam.p.lerpVectors(a.p, b.p, t); cam.p.y += s * up; cam.p.z += s * back;
    cam.yaw = lerp(a.yaw, b.yaw, t); cam.pitch = lerp(a.pitch, b.pitch, t);
  };
  const cam = pose();

  function resize() {
    w = view.clientWidth; h = view.clientHeight;
    const pr = Math.min(devicePixelRatio || 1, 1.5) * quality;
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    rtScene.setSize(W, H); rtMix.setSize(W, H);
    const cd = pr > 1.3 ? 3 : 2;
    rtCloud.setSize(Math.ceil(W / cd), Math.ceil(H / cd)); res.set(1 / rtCloud.width, 1 / rtCloud.height);
    ice.material.uniforms.uPR.value = pr;
    compose();
  }

  // ------------------------------------------------------------------ the page's own words
  const nameEl = root.querySelector('.name'), stopEls = [...root.querySelectorAll('.stop')], tags = [...root.querySelectorAll('.tag')], tabs = root.querySelector('.tabs'), tabBs = [...tabs.querySelectorAll('button')];
  tags.forEach((t, k) => t.addEventListener('click', () => toStop(k)));
  tabBs.forEach((t, k) => t.addEventListener('click', () => toStop(k)));
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || target() >= END - 0.05 || !/^Arrow(Left|Right)$/.test(e.key)) return;
    e.preventDefault();
    const now = stops.findIndex((s) => target() < s.b + FLY / 2), on = target() < stops[0].a - FLY / 2 ? -1 : now < 0 ? 2 : now;
    toStop(clamp(on + (e.key === 'ArrowRight' ? 1 : -1), -1, 2));
  });

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!small && !calm) addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  const q = new THREE.Vector3(), corner = [[-1, 0], [1, 0], [-1, 1], [1, 1]];
  const put = (el, o, y = 0) => { el.style.opacity = o.toFixed(3); el.style.visibility = o < 0.01 ? 'hidden' : 'visible'; el.style.transform = y ? `translate3d(0,${y.toFixed(1)}px,0)` : ''; };

  // ------------------------------------------------------------------ every frame
  let s = target(), t0 = 0, last = 0, clock = 0, seen = true, frames = 0, slow = 0, cost = 16;
  let rise = calm || s > 0.05 ? 1 : 0;      // the opening: up out of the cloud as the sun comes up
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now; clock += dt;
    if (rise < 1) rise = Math.min(1, rise + (dt / 4.6) * (target() > 0.08 ? 5 : 1));
    let goal = target();
    if (calm) goal = goal < stops[0].a - FLY / 2 ? 0 : goal > stops[2].b + 0.4 ? END : (() => { const k = stops.findIndex((q1) => goal < q1.b + FLY / 2); return clamp(goal, stops[k < 0 ? 2 : k].a, stops[k < 0 ? 2 : k].b); })();
    s = calm ? goal : s + (goal - s) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(goal - s) < 0.0004) s = goal;

    // the camera
    let on = -1, white = 0;
    if (s < stops[0].a) mixPose(poses.wide, poses.peak[0], ease(clamp((s - HOLD) / FLY)), 6, 0);
    else for (let k = 0; k < 3; k++) {
      const st = stops[k];
      if (s <= st.b) { mixPose(poses.peak[k], poses.peak[k], 0, 0, 0); break; }
      if (k < 2 && s < stops[k + 1].a) { mixPose(poses.peak[k], poses.peak[k + 1], ease((s - st.b) / FLY), 14, 46); break; }
      if (k === 2) { const t = clamp((s - st.b) / 0.85); mixPose(poses.peak[2], poses.down, ease(clamp(t * 1.15)), 0, 0); white = sstep(0.42, 0.9, t); }
    }
    stops.forEach((st, k) => { if (s > st.a - FLY / 2 && s < st.b + FLY / 2) on = k; });
    const r = ease(rise);
    cam.p.y -= (1 - r) * 62; cam.pitch += (1 - r) * 0.12;
    mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 3)); mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 3));
    const still = calm ? 0 : 1, wide = 1 - sstep(HOLD, HOLD + FLY, s);
    const sway = lerp(1.1, 7, wide);
    camera.position.copy(cam.p);
    camera.position.x += (mouse.sx * 2 + Math.sin(clock * 0.11) * 0.35 * still) * sway;
    camera.position.y += (-mouse.sy * 0.9 + Math.sin(clock * 0.17) * 0.12 * still) * sway;
    camera.rotation.set(cam.pitch, -cam.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    U.uCam.value.copy(camera.position);
    U.uTime.value = clock;
    // the cloud sits higher as you come in close, so each summit stands clear of it
    const inn = PEAKS.reduce((a, P, k) => { const v = sstep(stops[k].a - FLY, stops[k].a, s) * (k < 2 ? 1 - sstep(stops[k].b, stops[k].b + FLY, s) : 1); return [a[0] + v, a[1] + v * (P.y - 57)]; }, [0, 0]);
    U.uTop.value = 298 * Math.max(0, 1 - inn[0]) + inn[1] / Math.max(1, inn[0]);
    inv.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);

    // it stays at the same low, warm light the whole way
    const day = 0.118;
    light(lerp(-0.035, day, ease(clamp(rise * 1.25 - 0.25))));

    // the lifts
    lifts.forEach((L) => {
      const st = stops[L.k], near1 = clamp((s - (st.a - FLY)) / FLY), gone = clamp((s - st.b) / FLY);
      L.g.visible = near1 > 0.3 && gone < 0.7;
      if (s > st.a - FLY * 1.6 || clock > 6 + L.k * 1.5) loadCards(L);
      if (!L.g.visible) { L.panels.forEach((p) => { p.c.a.style.visibility = 'hidden'; }); return; }
      const t = (s - st.a) / STAY;
      // scrolling runs the lift: in from the valley, past, and away up the hill
      let u0 = clamp(t);
      if (tall) { const m = u0 * (L.n - 1), i = Math.min(L.n - 2, Math.floor(m)); u0 = (i + sstep(0.18, 0.82, m - i)) / (L.n - 1); }   // on a phone each card gets its moment
      let x = lerp(-L.range, L.range, u0);
      if (t < 0) x -= Math.pow(-t * STAY / FLY, 1.6) * 46;
      if (t > 1) x += Math.pow(((t - 1) * STAY) / FLY, 1.6) * 60;
      L.s = x;
      const swing = (i, a) => Math.sin(clock * 0.9 + i * 1.9) * a * still + Math.sin(clock * 0.37 + i) * a * 0.6 * still;
      const set = (u, px, z, i) => { u.position.set(px, 0, z); u.rotation.set(swing(i, 0.02), 0, -L.rise + swing(i + 5, 0.012)); };
      L.towers.forEach((m) => { m.position.x = m.userData.x - 20.5 + (L.n > 3 ? 3 : 0) + (tall ? 0 : 0); });
      const half = (L.n - 1) / 2;
      L.panels.forEach((p, j) => {
        set(p.u, x + L.idx(j) * SPACE, 0, j);
        p.hot += (p.want - p.hot) * (1 - Math.exp(-dt * 9));
        p.m.material.uniforms.uHot.value = p.hot;
        p.u.position.z = p.hot * 0.35;
      });
      L.ahead.forEach((u, j) => set(u, x + (half + 1.35) * SPACE + j * 9.5, 0, j + 3));
      L.behind.forEach((u, j) => set(u, x - (half + 1.35) * SPACE - j * 9.5, 0, j + 11));
      const M = L.back.length * 19, dr = (((-x * 1.0 - clock * 0.7 * still) % M) + M) % M;
      L.back.forEach((u, j) => { set(u, ((j * 19 + dr) % M) - 52, -GAP, j + 20); });
      // the real links sit exactly over the drawn cards
      L.g.updateMatrixWorld(true);
      const live = near1 > 0.8 && gone < 0.25 && rise > 0.6;
      L.panels.forEach((p) => {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const [a, b] of corner) {
          q.set((a * CW) / 2, -TOPY - b * CH, CD / 2).applyMatrix4(p.u.matrixWorld).project(camera);
          const X = (q.x + 1) * 0.5 * w, Y = (1 - q.y) * 0.5 * h;
          x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
        }
        p.c.a.style.cssText = `visibility:${live ? 'visible' : 'hidden'};width:${(x1 - x0).toFixed(1)}px;height:${(y1 - y0).toFixed(1)}px;transform:translate3d(${x0.toFixed(1)}px,${y0.toFixed(1)}px,0)`;
      });
    });

    // words
    const nm = 1 - sstep(HOLD * 0.5, HOLD + FLY * 0.42, s);
    put(nameEl, nm, -(1 - nm) * 40);
    stopEls.forEach((el, k) => {
      const st = stops[k], i = sstep(st.a - FLY * 0.42, st.a - FLY * 0.02, s), o = k === 2 ? sstep(st.b + 0.05, st.b + 0.4, s) : sstep(st.b + FLY * 0.04, st.b + FLY * 0.4, s);
      put(el.querySelector('.head'), i * (1 - o), (1 - i) * 36 - o * 36);
    });
    tags.forEach((el, k) => {
      q.copy(PEAKS[k]); q.y += 3; q.project(camera);
      const o = nm * sstep(0.62, 0.9, rise);
      el.style.opacity = o.toFixed(3); el.style.visibility = o < 0.02 ? 'hidden' : 'visible';
      el.style.transform = `translate3d(${((q.x + 1) * 0.5 * w).toFixed(1)}px,${((1 - q.y) * 0.5 * h).toFixed(1)}px,0) translate(-50%,-100%)`;
    });
    const tb = sstep(HOLD + FLY * 0.6, HOLD + FLY, s) * (1 - sstep(stops[2].b, stops[2].b + 0.35, s));
    put(tabs, tb);
    tabBs.forEach((b, k) => { const v = String(k === on); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); });

    // draw
    plumes.forEach((m) => { m.visible = rise > 0.3; });
    outMat.uniforms.uWhite.value = Math.max(white, 1 - sstep(0.02, 0.36, rise));
    outMat.uniforms.uVeil.value.setRGB(1, 1, 1).lerp(MIST, white > 0 ? 0 : 1);
    cloudMat.uniforms.uFrame.value = calm ? 0 : frames % 64;
    renderer.setRenderTarget(rtScene); renderer.clear();
    fsq.material = skyMat; renderer.render(flatScene, flat);
    renderer.clearDepth();
    renderer.render(scene, camera);
    run(cloudMat, rtCloud);
    run(mixMat, rtMix);
    run(outMat, null);

    if (!frames++) root.classList.add('ready');
    // if the machine can't keep up, draw fewer pixels
    cost = lerp(cost, now - (frame.p || now - 16), 0.06); frame.p = now;
    if (frames > 40 && frames % 45 === 0) {
      if (cost > 24 && quality > 0.5 && ++slow > 1) { quality *= 0.82; slow = 0; resize(); } else if (cost < 19) slow = 0;
    }
  }
  let raf = 0;
  const loop = (now) => { if (!seen || document.hidden) return; raf = requestAnimationFrame(loop); frame(now); };
  const wake = () => { cancelAnimationFrame(raf); last = performance.now(); frame.p = 0; raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) wake(); }).observe(view);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && seen) wake(); });
  new ResizeObserver(resize).observe(view);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); giveUp('context lost'); });
  resize();
  s = target();
  const at = ['websites', 'research', 'engineering'].indexOf(location.hash.slice(1));
  if (at >= 0) { rise = 1; scrollTo(0, top() + rest(at) * h); s = target(); }
  wake();
}
