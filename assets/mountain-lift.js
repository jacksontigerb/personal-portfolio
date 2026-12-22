// The lift: gondolas, towers and stations modelled in Blender (tools/mountain/models.py), lit here by the same sky
// as the mountain. Paint, metal and rubber are physical materials; the reflections are of the real scene.
import * as THREE from './vendor/three.module.min.js';
import { SKY, LIGHT, TONE } from './mountain-shaders.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const UP = new THREE.Vector3(0, 1, 0);

// colour, roughness, metal, clear coat: the same order as MAT in tools/mountain/kit.py
const PARTS = [
  ['#d6d2cf', .40, 0, 1], ['#0b0c0f', .12, 0, 1], ['#17191e', .46, .3, .15], ['#0d0d0f', .85, 0, 0], ['#9aa0a8', .34, .9, 0], ['#a9aeb5', .52, .85, 0], ['#3a3e46', .48, .7, 0], ['#b63a22', .35, .1, .6],
  ['#8e8a86', .8, 0, 0], ['#23365c', .78, 0, 0], ['#24262b', .8, 0, 0], ['#ffd9a8', 1, 0, 0], ['#f1f4f8', .92, 0, 0], ['#77787c', .9, 0, 0], ['#6b4a33', .7, 0, 0], ['#ffb066', .1, 0, 1],
];
const ID = { black: 1, steel: 4, zinc: 5, cast: 6, lamp: 11, concrete: 13, glow: 15 };
export const SIZE = { w: 5.24, h: 4.75, top: 1.75, mid: -4.22, win: [-2.08, 2.08, -.92, 1.66], front: 1.72 };
export const GAP = 10;                                          // between the rope going up and the rope coming down

// ------------------------------------------------------------------ reading the models
export async function readParts(buf, small, aniso, im) {
  const n = new DataView(buf).getUint32(0, true), heads = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), geo = {};
  let o = 4 + n;
  for (const h of heads) {
    const cols = [];
    for (let c = 0; c < 9; c++) {
      const a = new Uint8Array(buf, o, h.v), b = new Uint8Array(buf, o + h.v, h.v), d = new Uint8Array(buf, o + 2 * h.v, h.v), out = new Int32Array(h.v);
      for (let i = 0, p = 0; i < h.v; i++) { const z = a[i] | (b[i] << 8) | (d[i] << 16); p += (z >>> 1) ^ -(z & 1); out[i] = p; }
      cols.push(out); o += 3 * h.v;
    }
    const a = new Uint8Array(buf, o, h.i), b = new Uint8Array(buf, o + h.i, h.i), d = new Uint8Array(buf, o + 2 * h.i, h.i), idx = new Uint32Array(h.i);
    for (let i = 0, top = -1; i < h.i; i++) { const v = top + 1 - (a[i] | (b[i] << 8) | (d[i] << 16)); idx[i] = v; if (v > top) top = v; }
    o += 3 * h.i;
    const P = new Float32Array(h.v * 3), N = new Float32Array(h.v * 3), T = new Float32Array(h.v * 2), M = new Float32Array(h.v * 2);
    for (let i = 0; i < h.v; i++) {
      for (let k = 0; k < 3; k++) P[i * 3 + k] = h.lo[k] + (cols[k][i] / 65535) * (h.hi[k] - h.lo[k]);
      let x = (cols[3][i] / 511) * 2 - 1, y = (cols[4][i] / 511) * 2 - 1; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const q = x; x = (1 - Math.abs(y)) * Math.sign(q || 1); y = (1 - Math.abs(q)) * Math.sign(y || 1); }
      const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l;
      T[i * 2] = cols[5][i] / 16383; T[i * 2 + 1] = cols[6][i] / 16383; M[i * 2] = cols[7][i]; M[i * 2 + 1] = cols[8][i] / 248;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('aPart', new THREE.BufferAttribute(M, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    geo[h.name] = g;
  }
  // contact shadow above, lamp light below, in one grey picture
  const S = small ? 768 : im.naturalWidth, cv = document.createElement('canvas'); cv.width = S; cv.height = S * 2;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S * 2);
  const s = g.getImageData(0, 0, S, S * 2).data, m = S * S, d = new Uint8Array(m * 4);
  for (let i = 0; i < m; i++) { d[i * 4] = s[i * 4]; d[i * 4 + 1] = s[(i + m) * 4]; d[i * 4 + 3] = 255; }
  const bake = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  bake.magFilter = THREE.LinearFilter; bake.minFilter = THREE.LinearMipmapLinearFilter; bake.generateMipmaps = true; bake.anisotropy = aniso; bake.needsUpdate = true;
  return { geo, bake };
}
const tagged = (g, id, ao = 1) => { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = id; a[i * 2 + 1] = ao; } g.setAttribute('aPart', new THREE.BufferAttribute(a, 2)); return g; };

// ------------------------------------------------------------------ the surroundings, for reflections
export function surroundings(renderer, U, lands, at, size) {
  const scene = new THREE.Scene(), homes = lands.map((l) => l.parent);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 32), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }',
    fragmentShader: `precision highp float; varying vec3 vD; ${SKY}${LIGHT}
    void main(){ vec3 d = normalize(vD), s = normalize(vec3(uSun.x, .09, uSun.z)); float m = max(dot(d, s), 0.);
      vec3 c = sky(d); vec2 q = d.xz / max(d.y + .12, .05);
      float w = texture2D(uN, q * vec2(.055, .16)).r * .6 + texture2D(uN, q * vec2(.16, .55) + .4).g * .4;
      c = mix(c, vec3(1.25, 1.02, .92), smoothstep(.46, .78, w) * smoothstep(.04, .28, d.y) * .6);
      c += uSunCol * (pow(m, 5.) * .16 + pow(m, 34.) * .55 + pow(m, 600.) * 3.);                       // the bright side of the sky
      gl_FragColor = vec4(c, 1.); }` }));
  dome.renderOrder = -1; dome.frustumCulled = false;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
    fragmentShader: `precision highp float; varying vec3 vW; ${SKY}${LIGHT}
    void main(){ vec3 V = vW - uCam; float t = length(V), n = texture2D(uN, vW.xz * .0021).r * .6 + texture2D(uN, vW.xz * .009).g * .4;
      vec3 c = uSunCol * .30 * smoothstep(.35, .75, n) + mix(uAmb * .42, uMid * .2 + uAmb * .55, n); gl_FragColor = vec4(haze(c, t, V / t, uTop), 1.); }` }));
  sea.position.set(at.x, U.uTop.value - 14, at.z);
  scene.add(dome, sea, ...lands);
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(1, 9000, rt);
  const cam = U.uCam.value.clone(), auto = renderer.autoClear; renderer.autoClear = true;
  cc.position.copy(at); U.uCam.value.copy(at); cc.update(renderer, scene); U.uCam.value.copy(cam); renderer.autoClear = auto;
  const pm = new THREE.PMREMGenerator(renderer), soft = pm.fromCubemap(rt.texture).texture; pm.dispose();
  lands.forEach((l, i) => homes[i].add(l)); dome.geometry.dispose(); sea.geometry.dispose();
  return { sharp: rt.texture, soft };
}

// ------------------------------------------------------------------ materials
export function materials(U, env, bake) {
  const shared = { ...U, uBake: { value: bake }, uCol: { value: PARTS.map((p) => new THREE.Color(p[0])) }, uPar: { value: PARTS.map((p) => new THREE.Vector4(p[1], p[2], p[3], 0)) }, uEnv: { value: env.sharp }, uGlow: { value: 1 } };
  const solid = (def = {}, own = {}) => {
    const m = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .04, envMap: env.soft, envMapIntensity: 1, transparent: !!def.DECAL, polygonOffset: !!def.DECAL, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.defines = { ...m.defines, ...def };
    m.customProgramCacheKey = () => Object.keys(def).join();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aPart; flat varying int vId; varying float vAo; varying vec3 vWp; varying vec2 vT;
        #ifdef ROPE
        attribute vec3 aAxis; varying vec3 vAx;
        #endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef ROPE
        transformed += normal * max(0., distance((modelMatrix * vec4(transformed, 1.)).xyz, cameraPosition) * .00062 - .052);     // never thinner than a pixel
        vAx = normalMatrix * aAxis;
        #endif
        vId = int(aPart.x + .5); vAo = aPart.y; vT = uv; vec4 wp0 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
        wp0 = instanceMatrix * wp0;
        #endif
        vWp = (modelMatrix * wp0).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        flat varying int vId; varying float vAo; varying vec3 vWp; varying vec2 vT; uniform vec3 uCol[16]; uniform vec4 uPar[16]; uniform sampler2D uBake; uniform float uGlow;
        #ifdef ROPE
        varying vec3 vAx;
        #endif
        #ifdef DECAL
        uniform sampler2D uTxt; uniform float uInk;
        #endif
        ${SKY}${LIGHT}`)
        .replace('#include <color_fragment>', `vec4 par = uPar[vId]; diffuseColor.rgb = uCol[vId]; vec2 baked = vec2(vAo, 0.);
        #ifdef BAKED
        baked = texture2D(uBake, vT, -.5).rg; baked.g *= baked.g;
        #endif
        #ifdef DECAL
        par = vec4(.5, 0., 0., 0.); diffuseColor = vec4(.006, .007, .010, texture2D(uTxt, vT, -.6).a * uInk);
        #endif`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = par.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = par.y;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef ROPE
        float ph = (vT.y * 6. + vT.x * 1.5) * 6.2832, kk = smoothstep(2.6, .6, fwidth(ph));
        normal = normalize(normal + cross(normalize(vAx), normal) * cos(ph) * .8 * kk); diffuseColor.rgb *= mix(.30, .18 + .45 * sqrt(abs(sin(ph * .5))), kk);
        #endif`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat = par.z;')
        .replace('#include <aomap_fragment>', `float ao = baked.r;
        reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= .45 + .55 * ao;
        float so = computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), ao, material.roughness); reflectedLight.indirectSpecular *= so; reflectedLight.directSpecular *= smoothstep(.1, .6, ao); clearcoatSpecularIndirect *= smoothstep(.05, .8, ao);`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = uCol[vId] * vec3(1., .60, .30) * baked.g * 5.2 * uGlow;
        if (vId == 11) totalEmissiveRadiance = vec3(2.9, 1.75, .86) * uGlow;
        if (vId == 15) totalEmissiveRadiance = vec3(1.6, .74, .26) * uGlow;`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { vec3 vv = vWp - uCam; float dd = length(vv); gl_FragColor.rgb = haze(gl_FragColor.rgb, dd * .5, vv / dd, vWp.y); }`);
    };
    return m;
  };
  const V = `varying vec3 vW, vN, vNo; varying vec2 vT;
  void main(){ mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = M * instanceMatrix;
  #endif
  vec4 p = M * vec4(position, 1.); vW = p.xyz; vN = mat3(M) * normal; vNo = normal; vT = uv; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const REF = `precision highp float; varying vec3 vW, vN, vNo; varying vec2 vT; uniform samplerCube uEnv; uniform float uGlow; ${SKY}${LIGHT}
  vec4 mirror(vec3 N, vec3 V){ vec3 R = reflect(-V, N); float F = .042 + .958 * pow(1. - max(dot(N, V), 0.), 5.); vec3 c = min(textureCube(uEnv, R).rgb, vec3(9.));
    return vec4(c * F * mix(.35, 1., uGlow), F); }`;
  const glass = new THREE.ShaderMaterial({ uniforms: shared, vertexShader: V, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: `${REF} void main(){ vec3 V = uCam - vW; float d = length(V); V /= d; vec4 m = mirror(normalize(vN), V); float a = 1. - (1. - m.a) * .74;
      gl_FragColor = vec4(haze(m.rgb / a, d * .5, -V, vW.y) * a, a); }` });
  const screen = (pic) => new THREE.ShaderMaterial({ uniforms: { ...shared, uPic: { value: pic }, uLit: { value: 1 }, uHot: { value: 0 } }, vertexShader: V,
    fragmentShader: `${REF}${TONE} uniform sampler2D uPic; uniform float uLit, uHot;
    void main(){ vec3 V = uCam - vW; float d = length(V); V /= d; vec3 N = normalize(vN); vec4 m = mirror(N, V); vec3 c = vec3(.004);
      if (vNo.z > .3){ vec2 e = min(vT, 1. - vT) * vec2(4.16, 2.58); float in1 = smoothstep(0., .16, min(e.x, e.y));
        c = untone(toLin(min(texture2D(uPic, vT, -.7).rgb, 1.))) * mix(.72, 1., in1) * uLit * (1. + .08 * uHot); }
      gl_FragColor = vec4(haze(c * (1. - m.a) + m.rgb * .28, d * .35, -V, vW.y), vNo.z > .3 ? 0. : 1.); }` });
  const plain = solid(), baked = solid({ BAKED: 1 }), rope = solid({ ROPE: 1 });
  const decal = (txt) => solid({ DECAL: 1 }, { uTxt: { value: txt }, uInk: { value: 1 } });
  return { shared, plain, baked, rope, glass, screen, decal, all: [plain, baked, rope] };
}

// ------------------------------------------------------------------ one lift line with its cabins, towers and station
export function makeLine(ctx, projects, opt = {}) {
  const { scene, G, M, ground, small, calm } = ctx, g = new THREE.Group(); scene.add(g);
  const inst = (geo, mat, n, cast) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = !!cast; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(m); return m; };
  const near = [inst(G.cabin, M.baked, 6, true), inst(G['cabin.ends'], M.glass, 6), inst(G['cabin.front'], M.glass, 6)], far = [inst(G.cabinlo, M.plain, 64, true), inst(G['cabinlo.ends'], M.glass, 64), inst(G['cabinlo.front'], M.glass, 64)];
  const head = inst(G.tower, M.plain, 3, true), headLo = inst(G.towerlo, M.plain, 24), mast = inst(G.mast, M.plain, 24, true), pole = inst(ctx.pole, M.plain, 24), foot = inst(ctx.foot, M.plain, 24);
  const hall = new THREE.Mesh(G.station, M.plain); hall.visible = false; hall.receiveShadow = true; g.add(hall);
  const units = projects.map((c, j) => {
    const u = new THREE.Group(), body = new THREE.Mesh(G.cabin, M.baked), ends = new THREE.Mesh(G['cabin.ends'], M.glass), scr = new THREE.Mesh(G['cabin.screen'], c.screen), name = new THREE.Mesh(G['cabin.decal'], c.decal);
    body.castShadow = body.receiveShadow = scr.castShadow = name.receiveShadow = true;
    u.add(body, ends, scr, name); u.children.forEach((m) => { m.frustumCulled = false; }); g.add(u);
    return { c, u, body, ends, scr, name, v: 0 };
  });
  const L = { g, units, n: projects.length, cast: [], sp: opt.space || 11, th: 0, om: 0, vx: 0, px: null, hall };
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), m1 = new THREE.Matrix4();
  let raw = [], step = 1, u0 = 0, u1 = 1, T = [], ropes = [];

  L.pos = (u, o) => { const f = clamp((u - u0) / step, 0, raw.length - 1.001), i = f | 0; return o.lerpVectors(raw[i], raw[i + 1], f - i); };
  // the way the cabins face: x runs back down the rope, so the picture side looks at you
  L.yaw = (u) => { const f = clamp((u - u0) / step, 2, raw.length - 4) | 0, a = raw[f + 3], b = raw[f - 2]; return Math.atan2(-(b.z - a.z), b.x - a.x); };

  // `pts` run from below, through the front, and up the hill; `at` is where the nearest cabin stops
  L.route = (pts, at, o = {}) => {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = c.getLength(), N = Math.max(40, Math.round(len));
    raw = c.getSpacedPoints(N); step = len / N;
    let zero = 0, best = 1e9;
    raw.forEach((p, i) => { const d = p.distanceToSquared(at); if (d < best) { best = d; zero = i; } });
    if (o.climb) for (let r = 0, from = zero + Math.round(o.climb / step); r < 26; r++) {          // clear of the ground on the way up
      for (let i = from; i < N - 3; i++) raw[i].y = Math.max(raw[i].y, ground(raw[i].x, raw[i].z) + 5);
      const y = raw.map((p) => p.y); for (let i = from; i < N; i++) raw[i].y = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
    }
    u0 = -zero * step; u1 = u0 + len; L.u1 = u1;
    L.sc = (u) => (o.climb ? lerp(1, .4, sstep(o.climb, o.climb + 60, u)) : 1);                    // smaller up the hill, so the hill is bigger
    T = [];
    for (let u = o.tower ?? 16, k = 0; u < u1 - (o.climb ? 14 : 4); u += k++ ? 36 : 40) T.push(u);
    for (let u = (o.tower ?? 16) - 52; u > u0 + 4; u -= 40) T.push(u);
    L.towers = T.map((u) => {
      L.pos(u, v1); const ry = L.yaw(u), k = L.sc(u), b = v1.clone().add(new THREE.Vector3(-Math.sin(ry), 0, -Math.cos(ry)).multiplyScalar((GAP / 2) * k));
      return { p: v1.clone(), ry, k, b, gy: Math.min(ground(b.x, b.z), b.y - 4) };
    });
    hall.visible = !!o.station;
    if (o.station) { L.pos(u1 - 1.5, hall.position); hall.rotation.y = L.yaw(u1 - 6); hall.scale.set(-.42, .42, .42); hall.updateMatrix(); }
    ropes.forEach((r) => { g.remove(r); r.geometry.dispose(); }); ropes = [];
    for (const side of [0, 1]) {
      const line = [], Ts = [...T].sort((a, b) => a - b);
      for (let u = u0; u <= u1; u += 1.4) {
        L.pos(u, v1); const ry = L.yaw(u), k = Ts.findIndex((t) => t > u), a = Ts[k - 1], b = Ts[k], f = k > 0 ? (u - a) / (b - a) : 0;
        line.push(new THREE.Vector3(v1.x - Math.sin(ry) * GAP * L.sc(u) * side, v1.y - (u > 24 ? 1.6 * f * (1 - f) : 0), v1.z - Math.cos(ry) * GAP * L.sc(u) * side));
      }
      const curve = new THREE.CatmullRomCurve3(line), geo = new THREE.TubeGeometry(curve, line.length * 2, .055, 10), P = geo.attributes.position, uv = geo.attributes.uv, ax = new Float32Array(P.count * 3), R = 11, S = P.count / R;
      for (let i = 0; i < S; i++) { const t = curve.getTangent(i / (S - 1)); for (let j = 0; j < R; j++) { ax.set([t.x, t.y, t.z], (i * R + j) * 3); uv.setX(i * R + j, uv.getX(i * R + j) * len); } }
      geo.setAttribute('aAxis', new THREE.BufferAttribute(ax, 3));
      const mesh = new THREE.Mesh(tagged(geo, ID.steel), M.rope); mesh.frustumCulled = false; mesh.castShadow = true; g.add(mesh); ropes.push(mesh);
    }
  };

  const U1 = new THREE.Vector3();
  // x: which cabin stands at the front. The first few are `sp` apart, those up the hill further.
  const W = (v) => (v < 3.4 ? v * L.sp : 3.4 * L.sp + (v - 3.4) * (opt.far || 19));
  L.update = (x, dt, cam, clock, o = {}) => {
    // cabins swing back as the rope pulls away and settle when it stops
    if (L.px === null) L.px = x;
    const vx = dt > 0 ? (x - L.px) / dt : 0, acc = dt > 0 ? (vx - L.vx) / dt : 0; L.px = x; L.vx = vx;
    const w = 2.5, push = calm ? 0 : clamp(-acc * L.sp * .0042, -.13, .13);
    L.om += (w * w * (push * 1.6 - L.th) - 2 * .17 * w * L.om) * dt; L.th += L.om * dt;
    const sway = (i, a) => (calm ? 0 : (Math.sin(clock * .8 + i * 1.9) + .6 * Math.sin(clock * .37 + i)) * a), near2 = small ? 28 : 46;
    L.cast.length = 0;
    const set = (u, side, i, m) => {
      L.pos(u, v1); const ry = L.yaw(u), k = L.sc(u);
      v1.x -= Math.sin(ry) * GAP * k * side; v1.z -= Math.cos(ry) * GAP * k * side;
      q1.setFromEuler(e1.set(sway(i + 5, .009), ry + (side ? Math.PI : 0), (side ? -1 : 1) * L.th + sway(i, .008), 'YXZ'));
      m.compose(v1, q1, v2.setScalar(k));
      if (u > 14 && L.cast.length < 56) L.cast.push(v1.x, v1.y - 4.6 * k, v1.z, k);
      return v1.distanceTo(cam);
    };
    let a = 0, b = 0;
    const cabin = (u, side, i) => {
      if (u < u0 + 2 || u > u1 - 4) return;
      const d = set(u, side, i, m1);
      if (d < near2 && a < 6) near.forEach((m) => m.setMatrixAt(a, m1)), a++; else if (b < 64) far.forEach((m) => m.setMatrixAt(b, m1)), b++;
    };
    const n = L.n, wrapped = opt.loop;
    units.forEach((p, i) => {
      let v = i - x; if (wrapped) v = ((((v + 1.6) % n) + n) % n) - 1.6;
      p.v = v; const u = W(v), ok = u > u0 + 1 && u < u1 - 2; p.u.visible = ok; if (!ok) return;
      const d = set(u, 0, i, m1); m1.decompose(p.u.position, p.u.quaternion, p.u.scale); p.u.updateMatrixWorld(true); p.d = d;
      const hi = d < near2 * 1.1, G1 = hi ? 'cabin' : 'cabinlo';
      if (p.hi !== hi) { p.hi = hi; p.body.geometry = G[G1]; p.body.material = hi ? M.baked : M.plain; p.ends.geometry = G[G1 + '.ends']; p.scr.geometry = G[G1 + '.screen']; }
      p.name.visible = d < near2 * 1.8;
    });
    if (!wrapped) {
      for (let i = n; i < n + 26; i++) cabin(W(i - x), 0, i);
      for (let i = -1; i > -9; i--) cabin(W(i - x), 0, i + 40);
    }
    if (!opt.single) { const off = (((x * L.sp + clock * (calm ? 0 : .7)) % 19) + 19) % 19; for (let i = -5; i < 26; i++) cabin(i * 19 + off + 5, 1, i + 60); }
    near.forEach((m) => { m.count = a; m.instanceMatrix.needsUpdate = true; }); far.forEach((m) => { m.count = b; m.instanceMatrix.needsUpdate = true; });
    // towers: every bolt close to, plain further off
    let h1 = 0, h2 = 0, s1 = 0, s2 = 0, f1 = 0;
    for (const t of L.towers) {
      q1.setFromAxisAngle(UP, t.ry); m1.compose(t.p, q1, v2.setScalar(t.k));
      const hi = t.p.distanceTo(cam) < near2 * 1.5 && h1 < 3; (hi ? head : headLo).setMatrixAt(hi ? h1++ : h2++, m1);
      let y = t.b.y - 2.58 * t.k;
      if (hi) for (let i = 0; i < 4 && y > t.gy; i++) { mast.setMatrixAt(s1++, m1.compose(U1.set(t.b.x, y, t.b.z), q1, v2.setScalar(t.k))); y -= 12 * t.k; }
      if (y > t.gy) pole.setMatrixAt(s2++, m1.compose(U1.set(t.b.x, y, t.b.z), q1, v2.set(t.k, y - t.gy + 1, t.k)));
      foot.setMatrixAt(f1++, m1.compose(U1.set(t.b.x, t.gy, t.b.z), q1, v2.setScalar(t.k)));
    }
    head.count = h1; headLo.count = h2; mast.count = s1; pole.count = s2; foot.count = f1;
    for (const m of [head, headLo, mast, pole, foot]) m.instanceMatrix.needsUpdate = true;
  };
  return L;
}
export const extras = () => ({ pole: tagged(new THREE.CylinderGeometry(.66, .66, 1, 32, 1, true).translate(0, -.5, 0), ID.zinc), foot: tagged(new THREE.CylinderGeometry(1.25, 1.7, 3.4, 28).translate(0, -.9, 0), ID.concrete, .8) });
