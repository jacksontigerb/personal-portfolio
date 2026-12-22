// The home page: the Hakuba Sanzan at sunrise. The three peaks above the village, from Japan's survey heights,
// one for each side of the work. A lift climbs each one with the projects on it, and every swipe brings the next
// project up to you. The names and links are real ones in the page; this draws the world.
//
//  terrain   height grids for the shape, baked normals, sky visibility and sun horizon for the light
//  lift      modelled in Blender, physical materials, real shadows and reflections (mountain-lift.js)
//  clouds    ray marched at half size against the scene's depth
//  finish    glow, tone, grain
import * as THREE from './vendor/three.module.min.js';
import { TERRAIN_V, TERRAIN_F, PLUME_V, PLUME_F, ICE_V, ICE_F, QUAD_V, CLOUD_F, MIX_F, OUT_F, NOISE3_F, SKY_F } from './mountain-shaders.js';
import { readParts, surroundings, materials, makeLine, extras, SIZE } from './mountain-lift.js';

const root = document.querySelector('.mtn');
const html = document.documentElement;
const giveUp = (e) => { if (e) console.warn('mountain:', e); html.classList.replace('gl', 'no-gl'); };
if (root && html.classList.contains('gl')) start().catch(giveUp);

async function start() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 800px), (pointer: coarse)').matches;
  const view = root.querySelector('.view');
  const stage = root.querySelector('.stage'), canvas = root.querySelector('canvas');
  const base = new URL('./mountain/', import.meta.url);

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);

  // ------------------------------------------------------------------ the data
  const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const bytes = async (name) => {
    const r = await fetch(new URL(name, base));
    if (!r.ok) throw new Error(name + ' ' + r.status);
    const b = await r.arrayBuffer(), z = new Uint8Array(b, 0, 2);
    return z[0] === 0x1f && z[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
  };
  const heights = async () => {
    const b = await bytes('range.bin');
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

  // the projects, as they are written in the page
  const projects = [...root.querySelectorAll('.stop')].map((el, i) => ({
    el, i, peak: +el.dataset.peak, title: el.querySelector('h3').textContent, img: el.dataset.img, bg: el.dataset.bg, op: el.dataset.op || '50% 50%', href: el.querySelector('a').href,
  }));
  const [[near, far], nearIm, farIm, liftBin, liftIm] = await Promise.all([heights(), image(new URL('near.webp', base)), image(new URL('far.webp', base)), bytes('lift.bin'), image(new URL('lift.webp', base)),
    document.fonts ? document.fonts.load('700 40px Archivo') : 0]);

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
    uTop: { value: 298 }, uN: { value: noise2 }, uCam: { value: new THREE.Vector3() }, uExpo: { value: 1 }, uCast: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) },
  };
  // the light at four heights of the sun (radians): first light, sunrise, morning, clear day
  // sky colours are given as they should look on screen, so the finish is undone for them here
  const C = (h) => new THREE.Color(h);
  const undo = (y) => { y = Math.min(y, 0.94); const a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y, c = -0.14 * y; return (-b + Math.sqrt(Math.max(b * b - 4 * a * c, 0))) / (2 * a) / 0.78; };
  const K = (h) => { const c = C(h); return c.setRGB(undo(c.r), undo(c.g), undo(c.b)); };
  const DAY = [
    { e: -0.03, sun: C('#ff5a34'), k: 2.6, zen: K('#8e9bb8'), mid: K('#dd9a8a'), hor: K('#b0707a'), amb: C('#5f6fae'), a: 0.80 },
    { e: 0.095, sun: C('#ff8450'), k: 4.5, zen: K('#b7a3ab'), mid: K('#f4a176'), hor: K('#e0644a'), amb: C('#4c84b4'), a: 0.92 },
    { e: 0.30, sun: C('#ff8a4e'), k: 4.4, zen: K('#c0adb2'), mid: K('#f9b48c'), hor: K('#ec7f60'), amb: C('#5a80be'), a: 0.92 },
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
  const lands = [land(near, baked(nearIm), small ? 2 : 1), land(far, baked(farIm), 1, near)];
  scene.add(...lands);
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
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const DAWN = 0.1, sun = new THREE.DirectionalLight('#fff', 1), KEY = new THREE.Vector3(Math.cos(AZ) - 0.42, 0.42, Math.sin(AZ)).normalize();
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.2;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: 1, far: 110 });
  scene.add(sun, sun.target);
  const { geo: G, bake } = await readParts(liftBin, small, aniso, liftIm);
  light(DAWN);
  const env = surroundings(renderer, U, lands, new THREE.Vector3(10, 332, 150), small ? 256 : 512);
  const M = materials(U, env, bake);

  const texture = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  function picture(c) {
    const W = small ? 768 : 1280, H = Math.round((W * (SIZE.win[3] - SIZE.win[2])) / (SIZE.win[1] - SIZE.win[0])), cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = W; cv.height = H; g.fillStyle = c.bg || '#10141c'; g.fillRect(0, 0, W, H);
    const t = texture(cv);
    c.load = () => {
      c.load = null;
      image(c.img).then((im) => {
        const [ox, oy] = c.op.split(' ').map((v) => parseFloat(v) / 100), iw = im.naturalWidth, ih = im.naturalHeight, k = c.bg ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
        g.imageSmoothingQuality = 'high'; g.drawImage(im, (W - iw * k) * ox, (H - ih * k) * oy, iw * k, ih * k); t.needsUpdate = true;
      }, () => {});
    };
    return t;
  }
  function lettering(c) {                                        // the name painted under the window
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 1024; cv.height = 190;
    g.fillStyle = '#000'; g.font = '700 104px Archivo, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '-3px'; g.textBaseline = 'alphabetic';
    g.fillText(c.title, 22, 128);
    return texture(cv);
  }
  projects.forEach((c) => { c.screen = M.screen(picture(c)); c.decal = M.decal(lettering(c)); });

  const ctx = { scene, G, M, ground, small, calm, ...extras() };
  const lifts = PEAKS.map((P, k) => Object.assign(makeLine(ctx, projects.filter((c) => c.peak === k)), { k, P }));
  const front = makeLine(ctx, projects, { loop: true, space: 9.4, single: true });      // the one that passes you at the start, with everything on it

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
  const outMat = pass(OUT_F, { uMix: { value: rtMix.texture }, uWhite: { value: 0 }, uVeil: { value: new THREE.Color(1, 1, 1) }, uExpo: U.uExpo, uTime: U.uTime, uPx: { value: new THREE.Vector2() } });
  // the sky is drawn first, behind everything
  const skyMat = pass(SKY_F, { ...U, uInv: { value: inv } });

  // ------------------------------------------------------------------ the stops: the wide view, then one for every project
  const STOPS = [{ k: -1, j: 0 }, ...projects.map((c) => ({ k: c.peak, j: lifts[c.peak].units.findIndex((p) => p.c === c), c }))], LAST = STOPS.length - 1;
  let w = 1, h = 1, tall = false, quality = 1;
  const pose = () => ({ p: new THREE.Vector3(), yaw: 0, pitch: 0 }), poses = { wide: pose(), peak: [pose(), pose(), pose()] };
  // aim so that a point lands at a chosen place on the screen
  function aim(o, P, nx, ny) {
    const d = P.clone().sub(o.p), tv = Math.tan((camera.fov * Math.PI) / 360), th = tv * camera.aspect;
    o.yaw = Math.atan2(d.x, -d.z) - Math.atan(nx * th);
    o.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan(ny * tv);
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // where in the world a place on the screen is, `D` in front of the camera
  function place(o, nx, ny, D) {
    const tv = Math.tan((camera.fov * Math.PI) / 360), f = V(Math.sin(o.yaw), 0, -Math.cos(o.yaw)), r = V(Math.cos(o.yaw), 0, Math.sin(o.yaw));
    return { p: o.p.clone().addScaledVector(f, D).addScaledVector(r, nx * D * tv * camera.aspect).add(V(0, D * (Math.tan(o.pitch) + ny * tv), 0)), f, r };
  }
  function compose() {
    tall = w / h < 0.95;
    camera.aspect = w / h; camera.fov = tall ? 44 : 34; camera.updateProjectionMatrix();
    const th = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect, mid = V((PEAKS[0].x + PEAKS[2].x) / 2, 360, -15);
    poses.wide.p.set(mid.x, 336 + (tall ? 30 : 0), mid.z + (tall ? 232 : 236) / th);
    aim(poses.wide, mid, tall ? 0 : 0.17, tall ? 0.10 : -0.13);
    // the line at the start: past you on the right and away towards the first peak
    {
      const { p, f, r } = place(poses.wide, tall ? 0.34 : 0.72, tall ? -0.42 : -0.56, tall ? 30 : 27), a = 0.60, dir = r.clone().multiplyScalar(-Math.cos(a)).addScaledVector(f, Math.sin(a));
      const on = (u, y) => p.clone().addScaledVector(dir, u).add(V(0, y - SIZE.mid, 0));
      front.route([on(-60, -6), on(-24, -1.4), on(0, 0), on(30, -0.2), on(70, -2.0), on(130, -10), on(200, -40)], on(0, 0), { tower: 33 });
    }
    const from = [[-32, -50, 142], [58, -42, 146], [-44, -56, 160]];
    PEAKS.forEach((P, k) => {
      const o = poses.peak[k], v = from[k], m = tall ? 1.25 : 1, L = lifts[k];
      o.p.set(P.x + v[0] * m, P.y + v[1], P.z + v[2] * m); o.p.y = Math.max(o.p.y, ground(o.p.x, o.p.z) + 14);
      aim(o, P, tall ? -0.06 : 0.08, tall ? 0.23 : 0.44);
      const D = tall ? 16.6 : lerp(17.5, 14.9, clamp((camera.aspect - 1.2) / 0.6)), { p, f, r } = place(o, tall ? 0.10 : 0.48, tall ? -0.47 : -0.345, D), a = tall ? 0.66 : 0.54, dir = r.clone().multiplyScalar(-Math.cos(a)).addScaledVector(f, Math.sin(a));
      const at = p.add(V(0, -SIZE.mid, 0)), on = (u, y) => at.clone().addScaledVector(dir, u).add(V(0, y, 0));
      const toCam = V(o.p.x - P.x, 0, o.p.z - P.z).normalize(), S = P.clone().addScaledVector(toCam, 8); S.y = ground(S.x, S.z) + 3.4;
      const C0 = on(48, 2.5), pts = [on(-120, -70), on(-64, -30), on(-26, -5), on(0, 0), on(16, -0.5), on(32, -0.6), C0];
      for (const t of [0.3, 0.55, 0.8]) { const q1 = C0.clone().lerp(S, t); q1.y = lerp(C0.y, S.y, Math.pow(t, 1.35)); pts.push(q1); }
      pts.push(S);
      L.route(pts, at, { climb: 38, tower: 27.5, station: true });
    });
  }

  function resize() {
    const same = w === stage.clientWidth && h === stage.clientHeight;
    w = stage.clientWidth; h = stage.clientHeight;
    const pr = Math.min(devicePixelRatio || 1, 1.5) * quality;
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    rtScene.setSize(W, H); rtMix.setSize(W, H); outMat.uniforms.uPx.value.set(1 / W, 1 / H);
    const cd = pr > 1.3 ? 3 : 2;
    rtCloud.setSize(Math.ceil(W / cd), Math.ceil(H / cd)); res.set(1 / rtCloud.width, 1 / rtCloud.height);
    ice.material.uniforms.uPR.value = pr;
    if (!same) { compose(); settle(); }
  }

  // ------------------------------------------------------------------ moving between them
  // Everything that moves is one list of numbers, each on a spring towards the current stop. A new swipe just moves the target.
  const goalOf = (i) => {
    const s = STOPS[i], o = s.k < 0 ? poses.wide : poses.peak[s.k];
    return [o.p.x, o.p.y, o.p.z, o.yaw, o.pitch, ...lifts.map((L, k) => (k === s.k ? s.j : k < s.k ? L.n - 0.1 : -0.9)), ...lifts.map((_, k) => +(k === s.k)), s.k < 0 ? 298 : PEAKS[s.k].y - 88, +(s.k < 0)];
  };
  let cur = 0, X = [], Y = [], slowT = 0.3, moved = -9999;
  const settle = () => { X = goalOf(cur); Y = X.map(() => 0); };
  const live = (i) => {
    projects.forEach((c, n) => { const on = n + 1 === i; c.el.classList.toggle('on', on); c.el.inert = !on; thumbs[n].setAttribute('aria-current', on ? 'true' : 'false'); });
    nameEl.classList.toggle('on', i === 0); nameEl.inert = i !== 0;
    groups.forEach((g, k) => g.classList.toggle('on', k === STOPS[i].k));
    tags.forEach((t, k) => t.classList.toggle('on', i === 0 || k === STOPS[i].k));
  };
  function go(i, now = false) {
    i = clamp(i, 0, LAST); if (i === cur && !now) return;
    const far = STOPS[i].k !== STOPS[cur].k; cur = i; moved = performance.now(); slowT = far ? 0.30 : 0.19;
    live(i); free(); try { history.replaceState({ ...history.state, stop: i }, ''); } catch (e) { /* fine without */ }
    if (now || calm) settle();
    [i, i + 1, i + 2, i - 1].forEach((n) => projects[n - 1]?.load?.());
  }
  const spring = (dt) => {                                        // critically damped, in small steps
    const g = goalOf(cur), n = Math.max(1, Math.ceil(dt / 0.008)), t = dt / n, k = 1 / slowT;
    for (let s = 0; s < n; s++) for (let i = 0; i < g.length; i++) { const f = i > 4 && i < 8 ? k * 1.12 : k; Y[i] += (f * f * (g[i] - X[i]) - 2 * f * Y[i]) * t; X[i] += Y[i] * t; }
  };

  // ------------------------------------------------------------------ the page's own words
  const nameEl = root.querySelector('.name'), tags = [...root.querySelectorAll('.tag')], groups = [...root.querySelectorAll('.index .group')], thumbs = [...root.querySelectorAll('.index .thumb')], links = projects.map((c) => {
    const a = document.createElement('a'); a.href = c.href; a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); a.className = 'over'; stage.append(a);
    a.addEventListener('pointerenter', () => { c.hot = 1; }); a.addEventListener('pointerleave', () => { c.hot = 0; });
    return a;
  });
  const first = (k) => STOPS.findIndex((s) => s.k === k);
  tags.forEach((t, k) => t.addEventListener('click', () => go(first(k))));
  thumbs.forEach((t, n) => t.addEventListener('click', () => go(n + 1)));
  root.querySelector('.begin').addEventListener('click', () => go(1));

  // One swipe, one project. A swipe on a trackpad keeps sending movement long after the fingers have left, so what
  // counts is a fresh push: after a pause, a change of direction, or a clear jump in strength.
  const here = () => scrollY < 2, wheel = { t: 0, used: false, dir: 0, avg: 0, sum: 0, at: 0 };
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1), dir = Math.sign(d), now = performance.now(), z = wheel;
    if (!dir) return;
    if (now - z.t > 140 || dir !== z.dir || (Math.abs(d) > z.avg * 1.7 + 6 && now - z.at > 420)) { z.used = false; z.sum = 0; z.avg = Math.abs(d); z.home = here(); }
    z.t = now; z.dir = dir; z.avg = lerp(z.avg, Math.abs(d), 0.35);
    if (!here() || !seen) { z.used = true; return; }                                  // reading the rest of the page
    if (dir > 0 && cur === LAST && !z.used && z.home) return;                         // past the last one: let the page scroll on
    if (dir < 0 && cur === 0) return;
    e.preventDefault();
    z.sum += Math.abs(d);
    if (!z.used && z.sum > 14) { z.used = true; z.at = now; go(cur + dir); } else if (z.used && z.home && now - z.at > 1300 && Math.abs(d) >= z.avg * 0.98 && Math.abs(d) > 30) { z.at = now; if (!(dir > 0 && cur === LAST)) go(cur + dir); }
  }, { passive: false });
  // the same with a finger. On the last project, or once the page has moved, a finger scrolls the page as usual.
  const free = () => { stage.style.touchAction = cur === LAST || !here() ? 'pan-y pinch-zoom' : ''; };
  addEventListener('scroll', free, { passive: true });
  let touch = null;
  stage.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 && here() ? { x: e.touches[0].clientX, y: e.touches[0].clientY, done: false } : null; }, { passive: true });
  stage.addEventListener('touchmove', (e) => {
    if (!touch || e.touches.length > 1) return;
    const dy = touch.y - e.touches[0].clientY, dx = touch.x - e.touches[0].clientX, d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
    if ((d > 0 && cur === LAST && !touch.done) || (d < 0 && cur === 0 && !touch.done)) return;
    e.preventDefault();
    if (!touch.done && Math.abs(d) > 34) { touch.done = true; go(cur + Math.sign(d)); }
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !here() || !seen || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const on = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1, Home: -99, ' ': e.shiftKey ? -1 : 1 }[e.key];
    if (!on || (e.key === ' ' && e.target.closest('button,a')) || (on > 0 && cur === LAST) || (on < 0 && cur === 0)) return;
    e.preventDefault(); if (!e.repeat || performance.now() - moved > 700) go(cur + on);
  });

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!small && !calm) addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  const q = new THREE.Vector3(), grey = new THREE.Color();

  // ------------------------------------------------------------------ every frame
  let last = 0, clock = 0, seen = true, frames = 0, slow = 0, cost = 16, ride = -0.2, rise = calm ? 1 : 0;      // the opening: up out of the cloud as the sun comes up
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now; clock += dt;
    if (rise < 1) rise = Math.min(1, rise + (dt / 4.2) * (cur > 0 ? 5 : 1));
    spring(dt);
    const wide = clamp(X[12]), r = ease(rise), still = calm ? 0 : 1;

    // the camera
    mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 3)); mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 3));
    const sway = lerp(0.42, 2.2, wide);
    camera.position.set(X[0] + (mouse.sx * 2 + Math.sin(clock * 0.21) * 0.35 * still) * sway, X[1] - (1 - r) * 50 + (-mouse.sy * 0.9 + Math.sin(clock * 0.31) * 0.14 * still) * sway, X[2]);
    camera.rotation.set(X[4] + (1 - r) * 0.10, -X[3], 0, 'YXZ');
    camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    U.uCam.value.copy(camera.position); U.uTime.value = clock; U.uTop.value = X[11];
    inv.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    light(lerp(-0.035, DAWN, ease(clamp(rise * 1.25 - 0.25))));

    // the lifts
    ride += dt * 0.055 * still;
    front.g.visible = X[12] > 0.02;
    if (front.g.visible) front.update(ride, dt, camera.position, clock);
    let lead = null, most = 0;
    lifts.forEach((L, k) => { const n = clamp(X[8 + k]); L.drift = ((L.drift || 0) + dt * 0.06 * still * (1 - n)); L.update(X[5 + k], dt, camera.position, clock); if (n > most) { most = n; lead = L; } });
    // the key light and its shadows stay with whatever is closest
    const focus = wide > 0.5 ? front : lead || front, u = focus.units.reduce((a, b) => (b.u.visible && (!a || b.d < a.d) ? b : a), null);
    if (u) { sun.target.position.copy(u.u.position); sun.target.position.y -= 3; }
    sun.position.copy(sun.target.position).addScaledVector(KEY, 60); sun.target.updateMatrixWorld();
    const c = U.uSunCol.value, day = sstep(0.25, 1, rise);
    sun.color.copy(c).lerp(grey.setScalar(c.r * 0.42 + c.g * 0.3), 0.58); sun.intensity = Math.PI * 0.52 * day;
    M.all.forEach((m) => { m.envMapIntensity = lerp(0.35, 1.0, day); }); M.shared.uGlow.value = lerp(0.5, 1, day);
    // cabins going up the face throw their shadows on it
    for (let i = 0; i < 14; i++) { const o = U.uCast.value[i], s = lead && lead.cast; if (s && i * 4 < s.length) o.set(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], most * s[i * 4 + 3]); else o.w = 0; }

    // the real links lie over the pictures
    const moving = performance.now() - moved < (slowT > 0.25 ? 1200 : 700), at = (wide > 0.9 ? front : lead)?.units || [];
    links.forEach((a, n) => {
      const P = at.find((p) => p.c === projects[n]); let ok = !moving && P && P.u.visible && rise > 0.7, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      if (ok) {
        for (let i = 0; i < 4; i++) { q.set(SIZE.w / 2 * (i & 1 ? 1 : -1), i & 2 ? -1.8 : -6.5, SIZE.front).applyMatrix4(P.u.matrixWorld).project(camera); const X1 = (q.x + 1) * 0.5 * w, Y1 = (1 - q.y) * 0.5 * h; x0 = Math.min(x0, X1); x1 = Math.max(x1, X1); y0 = Math.min(y0, Y1); y1 = Math.max(y1, Y1); }
        ok = q.z < 1 && x1 > 0 && x0 < w && x1 - x0 > 50 && x1 - x0 < w * 1.2;
      }
      a.style.cssText = ok ? `visibility:visible;z-index:${Math.round(900 - P.d)};width:${(x1 - x0).toFixed(1)}px;height:${(y1 - y0).toFixed(1)}px;transform:translate3d(${x0.toFixed(1)}px,${y0.toFixed(1)}px,0)` : 'visibility:hidden';
      const u1 = projects[n].screen.uniforms.uHot; u1.value += ((projects[n].hot || 0) - u1.value) * (1 - Math.exp(-dt * 9));
    });
    tags.forEach((el, k) => {
      q.copy(PEAKS[k]); q.y += lerp(2, 3, wide); q.project(camera);
      el.style.transform = `translate3d(${((q.x + 1) * 0.5 * w).toFixed(1)}px,${((1 - q.y) * 0.5 * h).toFixed(1)}px,0) translate(-50%,-100%)`;
    });
    if (rise > 0.62) root.classList.add('up');

    // draw
    plumes.forEach((m) => { m.visible = rise > 0.3; });
    outMat.uniforms.uWhite.value = 1 - sstep(0.02, 0.36, rise); outMat.uniforms.uVeil.value.copy(MIST);
    cloudMat.uniforms.uFrame.value = calm ? 0 : frames % 64;
    renderer.setRenderTarget(rtScene); renderer.clear();
    fsq.material = skyMat; renderer.render(flatScene, flat);
    renderer.clearDepth();
    renderer.render(scene, camera);
    run(cloudMat, rtCloud);
    run(mixMat, rtMix);
    run(outMat, null);

    if (!frames++) root.classList.add('ready');
    if (frames === 30) projects.forEach((c) => c.load?.());
    // if the machine can't keep up, draw fewer pixels
    cost = lerp(cost, now - (frame.p || now - 16), 0.06); frame.p = now;
    if (frames > 40 && frames % 45 === 0) {
      if (cost > 20.5 && quality > 0.55 && ++slow > 1) { quality *= 0.82; slow = 0; resize(); } else if (cost < 18.5) slow = 0;
    }
  }
  let raf = 0;
  const loop = (now) => { if (!seen || document.hidden) return; raf = requestAnimationFrame(loop); frame(now); };
  const wake = () => { cancelAnimationFrame(raf); last = performance.now(); frame.p = 0; raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) wake(); }).observe(view);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && seen) wake(); });
  new ResizeObserver(resize).observe(stage);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); giveUp('context lost'); });
  resize();
  // come back to where you were, or straight to a peak from a link
  const peak = ['websites', 'research', 'engineering'].indexOf(location.hash.slice(1)), was = peak >= 0 ? first(peak) : history.state?.stop || 0;
  if (was) { rise = 1; go(was, true); } else live(0);
  projects.slice(0, 4).forEach((c) => c.load?.());
  wake();
}
