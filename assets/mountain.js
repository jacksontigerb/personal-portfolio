// The home mountain. Three peaks in flat overcast light, each with its own lift: Research on a bubble chair
// to the left, Websites on a gondola in the middle, Engineering on an open chair to the right. Each chair
// on the way up carries one project as an HTML card, so the work stays real links. A small park sits on the
// lower slope, where a skier drops in and spins off the kicker; the features open ski clips.
import * as THREE from './vendor/three.module.min.js';

const root = document.querySelector('.mtn');
const html = document.documentElement;
if (root && html.classList.contains('gl')) start();

function start() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 800px), (pointer: coarse)').matches;
  const canvas = root.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    html.classList.replace('gl', 'no-gl');
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));

  // ---------------------------------------------------------------- noise and the shape of the land
  const hsh = (i, j) => {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const vnoise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, o = 5) => {
    let s = 0, a = 0.5, f = 1;
    for (let k = 0; k < o; k++) { s += a * vnoise(x * f + k * 17.1, y * f); f *= 2.03; a *= 0.5; }
    return s;
  };
  const ridged = (x, y, o = 5) => {
    let s = 0, a = 0.5, f = 1;
    for (let k = 0; k < o; k++) { const n = 1 - Math.abs(vnoise(x * f, y * f + k * 9.3) * 2 - 1); s += a * n * n; f *= 2.1; a *= 0.5; }
    return s;
  };
  const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const PEAKS = [
    { x: -255, z: -235, h: 158, r: 205 },
    { x: 0, z: -285, h: 196, r: 220 },
    { x: 255, z: -230, h: 166, r: 205 },
  ];
  const PARK = { x: 106, z: -22, h: 24, r: 34 };
  const PZ = -22;                                        // the line the skier rides, across the slope          // the little hill the park is cut into

  function height(x, z) {
    let m = 0;
    for (const p of PEAKS) {
      const d = Math.hypot(x - p.x, (z - p.z) * 1.08);
      const t = Math.max(0, 1 - d / p.r);
      m = smax(m, p.h * Math.pow(t, 1.55), 26);
    }
    const back = sstep(-300, -470, z);                      // the range behind, mostly lost in the cloud
    if (back > 0) m = smax(m, back * (120 + 130 * fbm(x * 0.0045 + 3.1, 7.7)) * (0.55 + 0.6 * ridged(x * 0.007, z * 0.007)), 40);
    const valley = Math.max(0, -z) * 0.05 + 3 * fbm(x * 0.02, z * 0.02, 3);
    const hill = PARK.h * Math.exp(-((x - PARK.x) ** 2 + ((z - PARK.z) * 1.6) ** 2) / (2 * PARK.r * PARK.r));
    const rough = ridged(x * 0.016, z * 0.016) * Math.min(1, m / 120) * 30;
    return smax(valley, m, 18) + rough + hill;
  }

  // ---------------------------------------------------------------- scene, light, fog
  const scene = new THREE.Scene();
  const FOG_HEX = '#e6e7e9';
  const FOG_FAR = 1050;
  scene.fog = new THREE.Fog(FOG_HEX, 160, FOG_FAR);
  scene.background = new THREE.Color(FOG_HEX);
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 4000);
  scene.add(new THREE.HemisphereLight('#f6f7fa', '#7f8898', 1.9));
  const sun = new THREE.DirectionalLight('#ffffff', 1.7);
  sun.position.set(-0.55, 0.75, 0.35);
  scene.add(sun);

  // the sky: smoky white marble, slowly moving, thinning into the haze at the horizon
  const skyU = { uTime: { value: 0 }, uFog: { value: new THREE.Vector3(0xe6 / 255, 0xe7 / 255, 0xe9 / 255) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uFog; varying vec3 vDir;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a * noise(p); p = p * 2.02 + vec2(1.7, 9.2); a *= .5; } return s; }
      void main(){
        vec3 d = normalize(vDir);
        vec2 p = vec2(atan(d.x, -d.z) * 2.4, d.y * 4.2);
        float t = uTime * .010;
        vec2 q = vec2(fbm(p + vec2(0., t)), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + 3. * q + vec2(1.7, 9.2) + t * .7), fbm(p + 3. * q + vec2(8.3, 2.8)));
        float n = fbm(p + 3.2 * r);
        float vein = smoothstep(.035, 0., abs(n - .53)) * .6 + smoothstep(.09, 0., abs(r.x - .52)) * .25;
        vec3 col = mix(vec3(.962, .961, .955), vec3(.875, .878, .886), smoothstep(.28, .78, n));
        col = mix(col, vec3(.70, .715, .74), vein * .38);
        col = mix(uFog, col, smoothstep(-.02, .30, d.y));
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  // ---------------------------------------------------------------- the land
  const W = 1300, D = 900, ZC = -230;
  const SX = small ? 200 : 340, SZ = small ? 140 : 240;
  const land = new THREE.PlaneGeometry(W, D, SX, SZ);
  land.rotateX(-Math.PI / 2);
  land.translate(0, 0, ZC);
  const pos = land.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  land.computeVertexNormals();
  const nrm = land.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  const snow = new THREE.Color('#f7f8fa'), shade = new THREE.Color('#dfe4ec'), rock = new THREE.Color('#5d626b'), rock2 = new THREE.Color('#434750');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), slope = 1 - nrm.getY(i);
    c.copy(snow).lerp(shade, fbm(x * 0.03, z * 0.03, 3) * 0.4);
    const r = sstep(0.33, 0.5, slope + (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 0.25) * sstep(25, 70, y);
    if (r > 0) c.lerp(c.clone().copy(rock).lerp(rock2, fbm(x * 0.08, z * 0.08, 2)), r * 0.85);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  land.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(land, new THREE.MeshLambertMaterial({ vertexColors: true })));

  const MAT = {
    dark: new THREE.MeshLambertMaterial({ color: '#1d2026' }),
    steel: new THREE.MeshLambertMaterial({ color: '#3a3e46' }),
    white: new THREE.MeshLambertMaterial({ color: '#f4f5f7' }),
    glass: new THREE.MeshLambertMaterial({ color: '#2a3140' }),
    blue: new THREE.MeshLambertMaterial({ color: '#1f3cff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    ramp: new THREE.MeshLambertMaterial({ color: '#d3dae4' }),
    tree: new THREE.MeshLambertMaterial({ color: '#34403c' }),
    tree2: new THREE.MeshLambertMaterial({ color: '#465350' }),
  };
  const box = (w, h, d, mat, x = 0, y = 0, z = 0, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (parent) parent.add(m);
    return m;
  };

  // ---------------------------------------------------------------- lifts
  // base and top in x, z; the kind of carrier; the cards come from the page
  const LIFTS = [
    { b: [-190, -20], t: [-246, -196], kind: 'bubble' },
    { b: [-58, -8], t: [-10, -240], kind: 'gondola' },
    { b: [196, -22], t: [252, -192], kind: 'chair' },
  ];
  const SIDE = 1.9, TOWER = 11, HANG = 3.8;

  function carrier(kind) {
    const g = new THREE.Group();
    box(0.22, kind === 'gondola' ? 2.2 : HANG, 0.22, MAT.steel, 0, kind === 'gondola' ? -1.1 : -HANG / 2, 0, g);
    box(0.7, 0.45, 0.9, MAT.dark, 0, 0, 0, g);                                   // the grip
    if (kind === 'gondola') {
      box(2.9, 2.7, 2.6, MAT.white, 0, -3.6, 0, g);
      box(2.96, 1.05, 2.66, MAT.glass, 0, -3.15, 0, g);
      box(3.0, 0.22, 2.7, MAT.dark, 0, -2.2, 0, g);
    } else {
      box(3.3, 0.22, 1.15, MAT.dark, 0, -HANG, 0.35, g);                         // seat
      box(3.3, 1.1, 0.16, MAT.dark, 0, -HANG + 0.6, -0.2, g);                    // back
      box(3.3, 0.09, 0.09, MAT.steel, 0, -HANG + 0.95, 1.25, g);                 // bar
      if (kind === 'bubble') {
        const hood = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 3.4, 20, 1, true, -0.2, Math.PI * 0.95), MAT.blue);
        hood.rotation.z = Math.PI / 2;
        hood.rotation.x = -0.35;
        hood.position.set(0, -HANG + 0.75, 0.25);
        g.add(hood);
      }
    }
    return g;
  }

  function polyline(pts) {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return {
      pts, len, total: len[len.length - 1],
      at(s, out) {                                  // s: 0..1 along the line
        const L = s * this.total;
        let i = 1;
        while (i < this.len.length - 1 && this.len[i] < L) i++;
        const f = (L - this.len[i - 1]) / (this.len[i] - this.len[i - 1] || 1);
        return out.copy(this.pts[i - 1]).lerp(this.pts[i], f);
      },
    };
  }

  const lifts = LIFTS.map((spec, k) => {
    const el = root.querySelector(`.lift[data-peak="${k}"]`);
    const cards = [...el.querySelectorAll('.cc')];
    const n = cards.length;
    const B = new THREE.Vector3(spec.b[0], 0, spec.b[1]), T = new THREE.Vector3(spec.t[0], 0, spec.t[1]);
    B.y = height(B.x, B.z); T.y = height(T.x, T.z);
    const dir = new THREE.Vector3().subVectors(T, B).setY(0).normalize();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x);
    const yaw = Math.atan2(dir.x, dir.z);
    const group = new THREE.Group();
    scene.add(group);

    // towers along the line, then the two cables over their arms
    const span = Math.hypot(T.x - B.x, T.z - B.z);
    const towers = Math.max(3, Math.round(span / 30));
    const up = [], down = [];
    for (let i = 0; i <= towers; i++) {
      const f = i / towers, x = lerp(B.x, T.x, f), z = lerp(B.z, T.z, f);
      const end = i === 0 || i === towers;
      let gy = height(x, z), top = gy + (end ? 6.5 : TOWER);
      if (!end) {                                     // keep the cable clear of any bump before the next tower
        for (let s = 1; s < 6; s++) {
          const g2 = height(lerp(x, lerp(B.x, T.x, (i + 1) / towers), s / 6), lerp(z, lerp(B.z, T.z, (i + 1) / towers), s / 6));
          top = Math.max(top, g2 + 9);
        }
      }
      const t = new THREE.Group();
      t.position.set(x, gy, z);
      t.rotation.y = yaw;
      if (end) {
        box(9, 5.5, 8, MAT.steel, 0, 2.75, 0, t);
        box(10.5, 0.6, 9.5, MAT.white, 0, 5.8, 0, t);
        box(5, 0.5, 5, MAT.dark, 0, 6.5, 0, t);
      } else {
        box(0.75, top - gy, 0.75, MAT.steel, 0, (top - gy) / 2, 0, t);
        box(SIDE * 2 + 1.2, 0.35, 0.4, MAT.dark, 0, top - gy, 0, t);           // the arm runs across the line
      }
      group.add(t);
      up.push(new THREE.Vector3(x, top, z).addScaledVector(perp, SIDE));
      down.unshift(new THREE.Vector3(x, top, z).addScaledVector(perp, -SIDE));
    }
    const lineMat = new THREE.LineBasicMaterial({ color: '#22252b' });
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(up), lineMat));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(down), lineMat));

    // twice as many carriers as projects, evenly round the loop, so every project is on the way up at once
    const carriers = [];
    for (let i = 0; i < n * 2; i++) {
      const m = carrier(spec.kind);
      group.add(m);
      carriers.push(m);
    }
    const peak = PEAKS[k];
    return {
      k, el, cards, n, carriers, yaw,
      up: polyline(up), down: polyline(down),
      t: calm ? 0.03 : Math.random(), speed: calm ? 0 : 1, hold: 0,
      period: small ? 150 : 130,                       // seconds round the whole loop
      view: (peak.x + (B.x + T.x) / 2) / 2,
      summit: new THREE.Vector3(peak.x, peak.h + 18, peak.z + 4),
    };
  });

  // a card on the chair pauses its lift while you look at it
  lifts.forEach((L) => L.cards.forEach((card) => {
    const on = () => { L.hold++; }, off = () => { L.hold = Math.max(0, L.hold - 1); };
    card.addEventListener('pointerenter', on);
    card.addEventListener('pointerleave', off);
    card.addEventListener('focus', on);
    card.addEventListener('blur', off);
  }));

  // ---------------------------------------------------------------- trees
  {
    const want = small ? 650 : 1500;
    const lower = new THREE.ConeGeometry(2.5, 6.2, 7).translate(0, 3.1, 0);
    const upper = new THREE.ConeGeometry(1.7, 4.6, 7).translate(0, 6.6, 0);
    const a = new THREE.InstancedMesh(lower, MAT.tree, want), b = new THREE.InstancedMesh(upper, MAT.tree2, want);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const nearLift = (x, z) => LIFTS.some((L) => {
      const ax = L.b[0], az = L.b[1], bx = L.t[0], bz = L.t[1];
      const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      return Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t)) < 9;
    });
    let placed = 0, tries = 0;
    while (placed < want && tries < want * 40) {
      tries++;
      const x = (Math.random() - 0.5) * 1000, z = -330 + Math.random() * 440;
      const y = height(x, z);
      if (y > 70 + fbm(x * 0.02, z * 0.02) * 30) continue;
      if (fbm(x * 0.012 + 40, z * 0.012) < 0.47) continue;      // trees grow in patches
      if (x > -30 && x < 145 && z > PZ - 26 && z < PZ + 40) continue;   // the park
      if (z > 45 && Math.abs(x) < 220) continue;                 // keep the foreground open
      if (nearLift(x, z)) continue;
      const e = 0.6, sl = Math.abs(height(x + e, z) - height(x - e, z)) + Math.abs(height(x, z + e) - height(x, z - e));
      if (sl > 1.4) continue;
      const k = 0.7 + Math.random() * 0.8;
      q.setFromAxisAngle(p.set(0, 1, 0), Math.random() * 6.28);
      m.compose(p.set(x, y - 0.4, z), q, s.set(k, k * (0.9 + Math.random() * 0.3), k));
      a.setMatrixAt(placed, m);
      b.setMatrixAt(placed, m);
      placed++;
    }
    a.count = b.count = placed;
    scene.add(a, b);
  }

  // ---------------------------------------------------------------- the park
  const gy = (x, z = PZ) => height(x, z);
  const KICK = { toe: 71, lip: 57, h: 5.4 };
  const prof = (x) => KICK.h * Math.pow(clamp((KICK.toe - x) / (KICK.toe - KICK.lip), 0, 1), 1.8);
  function ramp(toe, lip, hgt, z, width) {
    const N = 14, verts = [], idx = [];
    const ground = (x) => gy(x, z) - 0.4;
    const top = (x) => gy(x, z) + hgt * Math.pow(clamp((toe - x) / (toe - lip), 0, 1), 1.8);
    for (let i = 0; i <= N; i++) {
      const x = lerp(toe, lip, i / N);
      verts.push(x, top(x), z - width / 2, x, top(x), z + width / 2, x, ground(x), z - width / 2, x, ground(x), z + width / 2);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 4, b = (i + 1) * 4;
      idx.push(a, b, a + 1, b, b + 1, a + 1);                // the run in
      idx.push(a, a + 2, b, b, a + 2, b + 2);                // one side
      idx.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3);    // the other
    }
    const e = N * 4;
    idx.push(e, e + 2, e + 1, e + 1, e + 2, e + 3);           // the lip face
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, MAT.ramp);
    const lipLine = box(0.3, 0.3, width, MAT.dark, lip, top(lip) + 0.05, z);
    const group = new THREE.Group();
    group.add(mesh, lipLine);
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6, 6), MAT.dark);
      pole.position.set(lip + 1, gy(lip, z) + 3, z + side * (width / 2 + 0.9));
      group.add(pole);
    }
    return group;
  }
  const kicker = ramp(KICK.toe, KICK.lip, KICK.h, PZ, 8);
  const kicker2 = ramp(18, 10, 2.8, PZ + 18, 6);
  const rail = new THREE.Group();
  {
    const x0 = 102, x1 = 80, z = PZ + 26, y0 = gy(x0, z) + 2.4, y1 = gy(x1, z) + 2.4;
    const bar = box(Math.hypot(x0 - x1, y0 - y1), 0.45, 0.45, MAT.dark, (x0 + x1) / 2, (y0 + y1) / 2, z, rail);
    bar.rotation.z = Math.atan2(y0 - y1, x0 - x1);
    for (const x of [x0 - 2, x1 + 2]) box(0.3, 2.4, 0.3, MAT.steel, x, gy(x, z) + 1.2, z, rail);
  }
  scene.add(kicker, kicker2, rail);
  const features = [{ obj: kicker, clip: 0 }, { obj: rail, clip: 1 }, { obj: kicker2, clip: 0 }];

  // the skier: a small figure in a blue jacket
  const skier = new THREE.Group();
  const skiMat = MAT.dark.clone(), jacket = new THREE.MeshLambertMaterial({ color: '#1f3cff' }), pants = MAT.dark.clone(), head = MAT.white.clone();
  [skiMat, jacket, pants, head].forEach((m) => { m.transparent = true; });
  {
    const body = new THREE.Group();
    for (const s of [-0.32, 0.32]) {
      box(0.14, 0.08, 3.6, skiMat, s, 0.05, 0, body);                             // skis, along +z before turning
      box(0.3, 1.25, 0.34, pants, s, 0.75, 0.05, body);                           // legs
    }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.85, 4, 8), jacket);
    torso.position.set(0, 1.95, 0.08);
    torso.rotation.x = 0.25;
    body.add(torso);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), head);
    h.position.set(0, 2.85, 0.28);
    body.add(h);
    box(0.06, 0.06, 1.6, pants, 0.62, 1.6, 0.2, body).rotation.x = -0.9;          // poles
    box(0.06, 0.06, 1.6, pants, -0.62, 1.6, 0.2, body).rotation.x = -0.9;
    body.scale.setScalar(2.3);
    skier.add(body);
    skier.userData.body = body;
  }
  scene.add(skier);
  const LOOP = 11;
  const lipY = gy(KICK.lip) + KICK.h, landX = 22, landY = gy(landX) + 0.1;
  function skierAt(t) {
    const body = skier.userData.body;
    let x, y, spin = 0, lean = 0, zOff = 0, a = 1, yaw = 0;
    if (t < 3.2) {                                     // drop in and ride down to the kicker
      const s = clamp(t / 3.2, 0, 1);
      x = lerp(132, KICK.toe, s * s); y = gy(x); a = sstep(0, 0.5, t);
      zOff = Math.sin(s * Math.PI * 2) * 2.5 * (1 - s);
    } else if (t < 3.55) {                              // up the kicker
      const s = (t - 3.2) / 0.35;
      x = lerp(KICK.toe, KICK.lip, s); y = gy(x) + prof(x); lean = -0.35 * s;
    } else if (t < 4.95) {                              // the air, a 360
      const s = (t - 3.55) / 1.4;
      x = lerp(KICK.lip, landX, s); y = lerp(lipY, landY, s) + 15 * 4 * s * (1 - s);
      spin = ease(clamp((s - 0.08) / 0.8, 0, 1)) * Math.PI * 2; lean = -0.35 * (1 - s) + 0.1 * Math.sin(s * Math.PI);
    } else if (t < 7.2) {                               // ride out and stop sideways
      const s = (t - 4.95) / 2.25;
      x = lerp(landX, -12, 1 - (1 - s) * (1 - s)); y = gy(x);
      yaw = sstep(0.55, 1, s) * Math.PI * 0.5; lean = sstep(0.55, 0.85, s) * 0.3 - sstep(0.85, 1, s) * 0.3;
      a = 1 - sstep(6.6, 7.2, t);
    } else { x = -12; y = gy(x); a = 0; yaw = Math.PI * 0.5; }
    skier.position.set(x, y, PZ + zOff);
    skier.rotation.set(0, -Math.PI / 2 + yaw + spin, 0);
    body.rotation.x = lean;
    [skiMat, jacket, pants, head].forEach((m) => { m.opacity = a; });
    skier.visible = a > 0.01;
  }

  // ---------------------------------------------------------------- snow, mist, the opening cloud
  const puff = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const mist = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: '#f1f2f3', transparent: true, opacity: 0.55, depthWrite: false }));
    s.position.set(-420 + i * 105 + Math.random() * 40, 60 + Math.random() * 70, -170 - Math.random() * 120);
    s.scale.set(260 + Math.random() * 140, 50 + Math.random() * 30, 1);
    s.userData.v = 1.5 + Math.random() * 2;
    scene.add(s);
    mist.push(s);
  }
  const clouds = [];                                     // the ones the camera rises through at the start
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: '#f4f4f5', transparent: true, opacity: 0, depthWrite: false, fog: false }));
    s.position.set((Math.random() - 0.5) * 260, 60 + Math.random() * 140, 40 + Math.random() * 200);
    const k = 90 + Math.random() * 140;
    s.scale.set(k * 1.6, k, 1);
    s.userData.o = 0.65 + Math.random() * 0.35;
    scene.add(s);
    clouds.push(s);
  }

  const FLAKES = small ? 1400 : 3600;
  const snowU = { uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(520, 260, 420) }, uPR: { value: renderer.getPixelRatio() } };
  {
    const g = new THREE.BufferGeometry(), p = new Float32Array(FLAKES * 3), seed = new Float32Array(FLAKES);
    for (let i = 0; i < FLAKES; i++) { p.set([Math.random() * 520, Math.random() * 260, Math.random() * 420], i * 3); seed[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const flakes = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: snowU, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float uTime, uPR; uniform vec3 uOrigin, uBox; attribute float aSeed; varying float vA;
        void main(){
          vec3 p = position;
          p.y = mod(p.y - uTime * (5. + aSeed * 7.), uBox.y);
          p.x = mod(p.x + uTime * 2.2 + sin(uTime * .7 + aSeed * 40.) * 2.5, uBox.x);
          p.z = mod(p.z + cos(uTime * .5 + aSeed * 30.) * 1.5, uBox.z);
          vec4 mv = modelViewMatrix * vec4(uOrigin + p - uBox * .5, 1.);
          gl_PointSize = (90. + aSeed * 110.) * uPR / -mv.z;
          vA = smoothstep(900., 120., -mv.z) * smoothstep(4., 30., -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA;
        void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .1, d) * vA * .8;
          gl_FragColor = vec4(vec3(.78, .8, .84), a); }`,
    }));
    flakes.frustumCulled = false;
    if (!calm) scene.add(flakes);
  }

  // ---------------------------------------------------------------- the camera and the three views
  const ui = root.querySelector('.ui');
  const peaks = [...root.querySelectorAll('.peak')];
  const tabs = [...root.querySelectorAll('.tabs button')];
  const pill = root.querySelector('.tabs .pill');
  const prevB = root.querySelector('.step.l'), nextB = root.querySelector('.step.r');
  const parkB = root.querySelector('.park');
  const keys = ['research', 'websites', 'engineering'];
  let view = Math.max(0, keys.indexOf(location.hash.slice(1)));
  if (location.hash === '' || view < 0) view = 1;
  let camX = lifts[view].view, from = camX, to = camX, t0 = 0, dur = 1;
  const camY = () => (small ? 84 : 80), camZ = () => (small ? 215 : 200);
  const shift = (k) => (w / h > 1.2 && k === 0 ? -50 : 0);  // on wide screens the left peak sits right of centre, clear of the name
  const look = new THREE.Vector3();
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

  const nearest = (x) => lifts.reduce((b, L, k) => (Math.abs(L.view - x) < Math.abs(lifts[b].view - x) ? k : b), 0);
  function go(i, instant) {
    i = clamp(i, 0, 2);
    if (i === view && !instant) return;
    view = i;
    from = camX; to = lifts[i].view; t0 = performance.now(); dur = calm || instant ? 1 : 1700;
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    peaks.forEach((p, k) => p.classList.toggle('on', k === i));
    prevB.disabled = i === 0; nextB.disabled = i === 2;
    const b = tabs[i];
    pill.style.width = b.offsetWidth + 'px';
    pill.style.transform = `translateX(${b.offsetLeft}px)`;
    history.replaceState(null, '', i === 1 ? location.pathname : '#' + keys[i]);
  }
  tabs.forEach((b, k) => b.addEventListener('click', () => go(k)));
  peaks.forEach((p, k) => p.querySelector('button').addEventListener('click', () => go(k)));
  prevB.addEventListener('click', () => go(view - 1));
  nextB.addEventListener('click', () => go(view + 1));
  addEventListener('keydown', (e) => {
    if (scrollY > innerHeight * 0.6 || clipsOpen()) return;
    if (e.key === 'ArrowLeft') go(view - 1);
    if (e.key === 'ArrowRight') go(view + 1);
  });
  // swipe across, or a sideways trackpad stroke
  let sx = null, sy = 0;
  root.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  root.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(view + (dx < 0 ? 1 : -1));
    sx = null;
  });
  let wx = 0, wlock = 0;
  root.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (performance.now() < wlock) return;
    wx += e.deltaX;
    if (Math.abs(wx) > 60) { go(view + Math.sign(wx)); wx = 0; wlock = performance.now() + 900; }
  }, { passive: false });
  root.addEventListener('pointermove', (e) => {
    const r = root.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width - 0.5;
    mouse.y = (e.clientY - r.top) / r.height - 0.5;
    hover(e);
  });

  // ---------------------------------------------------------------- the clips
  const clips = document.querySelector('.clips');
  const list = JSON.parse(clips.dataset.clips);
  const fig = clips.querySelector('figure');
  let cur = 0;
  const clipsOpen = () => clips.classList.contains('on');
  function show(i) {
    cur = (i + list.length) % list.length;
    const c = list[cur];
    fig.querySelectorAll('video,img').forEach((m) => m.remove());
    let m;
    if (c.video) {
      m = document.createElement('video');
      Object.assign(m, { src: c.video, poster: c.poster || '', autoplay: true, loop: true, muted: true, playsInline: true, controls: false });
    } else {
      m = document.createElement('img');
      m.src = c.poster; m.alt = c.title;
    }
    fig.prepend(m);
    fig.querySelector('figcaption').textContent = c.title;
  }
  function openClip(i) { show(i); clips.classList.add('on'); clips.querySelector('.x').focus(); }
  function closeClip() { clips.classList.remove('on'); fig.querySelector('video')?.pause(); parkB.focus({ preventScroll: true }); }
  clips.querySelector('.x').addEventListener('click', closeClip);
  clips.querySelector('.cp').addEventListener('click', () => show(cur - 1));
  clips.querySelector('.cn').addEventListener('click', () => show(cur + 1));
  clips.addEventListener('click', (e) => { if (e.target === clips) closeClip(); });
  addEventListener('keydown', (e) => {
    if (!clipsOpen()) return;
    if (e.key === 'Escape') closeClip();
    if (e.key === 'ArrowLeft') show(cur - 1);
    if (e.key === 'ArrowRight') show(cur + 1);
  });
  parkB.addEventListener('click', () => openClip(0));

  // the park's features open their own clip
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hot = null;
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const f of features) if (ray.intersectObject(f.obj, true).length) return f;
    return null;
  }
  function hover(e) {
    if (e.target !== canvas) { if (hot) { hot = null; canvas.style.cursor = ''; parkB.classList.remove('hot'); } return; }
    hot = pick(e);
    canvas.style.cursor = hot ? 'pointer' : '';
    parkB.classList.toggle('hot', !!hot);
  }
  canvas.addEventListener('click', (e) => { const f = pick(e); if (f) openClip(f.clip); });

  // ---------------------------------------------------------------- sizing
  let w = 1, h = 1;
  const nameEl = root.querySelector('.sky');
  const nameBox = { r: 0, t: 0, b: 0 };
  function resize() {
    w = root.clientWidth; h = root.clientHeight;
    const nr = nameEl.getBoundingClientRect(), rr = root.getBoundingClientRect();
    Object.assign(nameBox, { r: nr.right - rr.left, t: nr.top - rr.top, b: nr.bottom - rr.top });
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const deg = (2 * Math.atan(Math.tan((24 * Math.PI) / 180) / camera.aspect) * 180) / Math.PI;
    camera.fov = clamp(deg, 42, 70);
    camera.updateProjectionMatrix();
    go(view, true);
  }
  addEventListener('resize', resize);

  // ---------------------------------------------------------------- the opening: up out of the cloud
  const intro = { on: false, t0: 0, len: 2600 };
  const seen = (() => { try { return sessionStorage.getItem('jb-mtn'); } catch (e) { return '1'; } })();
  if (!calm && !seen) {
    intro.on = true;
    root.classList.add('cloud');
    try { sessionStorage.setItem('jb-mtn', '1'); } catch (e) { /* private mode */ }
    const skip = () => { if (intro.on) intro.t0 = performance.now() - intro.len * 0.92; };
    addEventListener('pointerdown', skip, { once: true });
    addEventListener('keydown', skip, { once: true });
    addEventListener('wheel', skip, { once: true, passive: true });
  }

  // ---------------------------------------------------------------- every frame
  const v = new THREE.Vector3(), seat = new THREE.Vector3(), q = new THREE.Vector3();
  const toScreen = (p) => {
    q.copy(p).project(camera);
    return { x: (q.x + 1) * 0.5 * w, y: (1 - q.y) * 0.5 * h, on: q.z < 1 };
  };
  let last = performance.now(), running = true, clock = 0, introP = 1;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;

    // the camera glides between peaks, rising a little on the way
    const s = clamp((now - t0) / dur, 0, 1), e = ease(s);
    camX = lerp(from, to, e);
    const sh = lerp(shift(from === camX ? view : nearest(from)), shift(view), e);
    const arc = Math.sin(Math.PI * s) * (dur > 1 ? 10 : 0);
    mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 2.5));
    mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 2.5));
    let cy = camY() + arc - mouse.sy * 4, cz = camZ(), cx = camX + sh + mouse.sx * 10 + Math.sin(clock * 0.07) * 2;
    look.set(camX + sh + mouse.sx * 4, small ? 118 : 86, -200);
    if (intro.on) {
      if (!intro.t0) intro.t0 = now;
      const p = clamp((now - intro.t0) / intro.len, 0, 1);
      introP = ease(p);
      cy += (1 - introP) * 120; cz += (1 - introP) * 120;
      look.y += (1 - introP) * 70;
      scene.fog.near = lerp(0, 160, introP);
      scene.fog.far = lerp(60, FOG_FAR, Math.pow(introP, 1.6));
      clouds.forEach((c) => { c.material.opacity = c.userData.o * (1 - sstep(0.15, 0.85, p)); });
      if (p > 0.18) root.classList.remove('cloud');
      if (p > 0.55) root.classList.add('ready');
      if (p >= 1) { intro.on = false; clouds.forEach((c) => scene.remove(c)); }
    }
    camera.position.set(cx, cy, cz);
    camera.lookAt(look);
    sky.position.copy(camera.position);
    skyU.uTime.value = clock;
    snowU.uTime.value = clock;
    snowU.uOrigin.value.set(camX, 90, 20);
    mist.forEach((m) => { m.position.x += m.userData.v * dt; if (m.position.x > 560) m.position.x = -560; });

    // the lifts run, and the cards ride the chairs on the way up
    for (const L of lifts) {
      L.speed += ((L.hold ? 0 : calm ? 0 : 1) - L.speed) * (1 - Math.exp(-dt * 3));
      L.t = (L.t + (dt * L.speed) / L.period) % 1;
      const near = Math.max(0, 1 - Math.abs(camX - L.view) / 150);
      const shown = near * (intro.on ? sstep(0.6, 1, introP) : 1);
      L.el.style.visibility = shown < 0.02 ? 'hidden' : '';
      L.el.inert = shown < 0.5;
      const N = L.n * 2;
      L.carriers.forEach((m, i) => {
        const u = (L.t + i / N) % 1;
        const goingUp = u < 0.5;
        const line = goingUp ? L.up : L.down, f = goingUp ? u / 0.5 : (u - 0.5) / 0.5;
        line.at(f, v);
        m.position.copy(v);
        line.at(Math.min(1, f + 0.01), seat);
        m.rotation.y = Math.atan2(seat.x - v.x, seat.z - v.z);
      });
      L.cards.forEach((card, j) => {
        const i = (L.t + j / N) % 1 < 0.5 ? j : j + L.n;
        const u = (L.t + i / N) % 1, f = u / 0.5;
        const a = sstep(0, 0.07, f) * (1 - sstep(0.88, 0.97, f)) * shown;
        seat.copy(L.carriers[i].position);
        seat.y -= L.k === 1 ? 5.1 : HANG + 0.3;
        const sp = toScreen(seat);
        const dist = camera.position.distanceTo(seat);
        const k = clamp(300 / dist, 0.62, 1.12) * (small ? 0.95 : 1);
        card.style.opacity = sp.on ? a.toFixed(3) : 0;
        card.style.pointerEvents = a > 0.4 ? '' : 'none';
        card.style.zIndex = String(Math.round(5000 - dist));
        card.style.transform = `translate3d(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px,0) translate(-50%,12px) scale(${k.toFixed(3)})`;
      });
    }
    // peak names at the summits, the park label over the kicker
    lifts.forEach((L, k) => {
      const sp = toScreen(L.summit);
      peaks[k].style.transform = `translate3d(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px,0) translate(-50%,-100%)`;
      const clash = sp.x - 110 < nameBox.r && sp.y > nameBox.t - 40 && sp.y - 70 < nameBox.b;
      const edge = sp.x < 110 || sp.x > w - 110;
      peaks[k].style.visibility = sp.on && !edge && !(clash && k !== view) ? '' : 'hidden';
    });
    v.set(KICK.lip + 4, lipY + 16, PZ);
    const pk = toScreen(v);
    parkB.style.transform = `translate3d(${pk.x.toFixed(1)}px,${pk.y.toFixed(1)}px,0) translate(-50%,-100%)`;
    parkB.style.opacity = String(clamp(1 - Math.abs(camX - lifts[1].view) / 160, 0, 1));
    parkB.style.visibility = parkB.style.opacity === '0' ? 'hidden' : '';

    skierAt(calm ? 4.2 : clock % LOOP);
    renderer.render(scene, camera);
    if (running) requestAnimationFrame(frame);
  }

  resize();
  if (!intro.on) root.classList.add('ready');
  new IntersectionObserver(([en]) => {
    const was = running;
    running = en.isIntersecting && !document.hidden;
    if (running && !was) { last = performance.now(); requestAnimationFrame(frame); }
  }).observe(root);
  document.addEventListener('visibilitychange', () => {
    const was = running;
    running = !document.hidden && root.getBoundingClientRect().bottom > 0;
    if (running && !was) { last = performance.now(); requestAnimationFrame(frame); }
  });
  requestAnimationFrame(frame);
}
