// Shaders for the home mountain. Light is worked out in linear values; OUT_F turns it into screen colour.
export const SKY = `
uniform vec3 uZen, uMid, uHor;
vec3 sky(vec3 d){                                   // looking west at sunrise: blue haze, a pink band above it, pale blue
  float y = d.y;
  vec3 c = mix(uHor, uMid, smoothstep(-.02, .17, y));
  return mix(c, uZen, smoothstep(.12, .52, y));
}`;
export const LIGHT = `
uniform float uElev, uTime, uTop; uniform vec3 uSun, uSunCol, uAmb, uCam; uniform sampler2D uN;
// first light finds the summits, then works its way down
float reach(float y){ return smoothstep(-.012, .05, uElev + (y - 372.) * .0011); }
vec3 haze(vec3 c, float dist, vec3 dir, float y){
  float low = exp(-max(y - uTop, 0.) * .012);
  float f = 1. - exp(-dist * (.00026 + .00034 * low));
  vec3 a = mix(mix(uHor, sky(vec3(dir.x, .06, dir.z)), .3), uAmb * .9, .38);
  return mix(c, a, clamp(f, 0., .93));
}`;

export const TERRAIN_V = `
varying vec3 vW; varying vec2 vT; uniform vec4 uBox;
void main(){ vW = position; vT = (position.xz - uBox.xy) * uBox.zw; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const TERRAIN_F = `
precision highp float;
varying vec3 vW; varying vec2 vT; uniform sampler2D uMap; uniform float uNear; uniform vec4 uCast[14];
${SKY}${LIGHT}
void main(){
  vec4 b = texture2D(uMap, vT);
  vec3 N; N.xz = b.rg * 2. - 1.; N.y = sqrt(max(.02, 1. - dot(N.xz, N.xz))); N = normalize(N);
  float ao = b.b, hz = b.a * b.a * 1.05;
  vec3 V = uCam - vW; float dist = length(V); V /= dist;
  float close = uNear * smoothstep(700., 120., dist);

  // finer ground than the survey has: gullies down the faces, wind texture on the snow
  float fw = smoothstep(.35, .65, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4));
  float steep = smoothstep(.80, .52, N.y);
  vec4 n1 = texture2D(uN, vW.xz * .021), n2 = texture2D(uN, vW.xz * .093 + .3);
  vec2 k3 = vec2(.105, .034), k4 = vec2(.31, .12);
  vec4 n3 = mix(texture2D(uN, vW.xy * k3), texture2D(uN, vW.zy * k3), fw), n4 = mix(texture2D(uN, vW.xy * k4 + .17), texture2D(uN, vW.zy * k4 + .17), fw);
  float e = .35;
  float w0 = texture2D(uN, vW.xz * .047).g, wx = texture2D(uN, (vW.xz + vec2(e, 0.)) * .047).g, wz = texture2D(uN, (vW.xz + vec2(0., e)) * .047).g;
  float r0 = n3.b, rx = mix(texture2D(uN, (vW.xy + vec2(e, 0.)) * k3).b, texture2D(uN, (vW.zy + vec2(e, 0.)) * k3).b, fw);
  vec3 Nd = N;
  Nd.xz += (vec2(w0 - wx, w0 - wz) * 1.5) * (1. - steep) * uNear;
  vec2 along = normalize(vec2(-N.z, N.x) + 1e-4);
  Nd.xz += along * (r0 - rx) * 3.2 * steep * uNear;
  Nd = normalize(mix(N, Nd, .35 + .65 * close));

  // rock shows where snow can't hold
  float hold = N.y + (n1.r - .5) * .34 + (n2.g - .5) * .20 + (n3.b - .55) * .42 * steep + (n4.r - .5) * .16 * close - (1. - ao) * .06;
  float snow = smoothstep(.40, .50, hold);
  float strata = texture2D(uN, vec2(vW.y * .055 + n1.r * .5, .37)).g;
  vec3 rock = mix(vec3(.040, .044, .056), vec3(.098, .096, .106), strata * .7 + n4.g * .4);
  snow = max(snow, smoothstep(.56, .80, n4.b * .6 + n3.g * .55) * .55 * step(.0, hold));       // dusting caught on ledges
  vec3 alb = mix(rock, vec3(.90, .925, .955), snow);
  // birch and fir below the tree line, mostly under snow
  float tree = smoothstep(290., 250., vW.y + (n1.g - .5) * 46.) * smoothstep(.40, .62, n2.r + n1.b * .28 - .12) * smoothstep(.42, .62, N.y);
  float dots = mix(.62, smoothstep(.36, .62, textureLod(uN, vW.xz * .36, clamp(log2(dist * .012), 0., 6.)).g), smoothstep(520., 160., dist));
  alb = mix(alb, vec3(.075, .095, .105), tree * dots * .82 * uNear);

  float ndl = dot(Nd, uSun), soft = mix(max(ndl, 0.), clamp((ndl + .18) / 1.18, 0., 1.), snow * .22);
  float vis = smoothstep(-.035, .045, max(uElev, .02) + .02 - hz) * reach(vW.y);
  if (uNear > .5) for (int i = 0; i < 14; i++){
    vec3 d = vW - uCast[i].xyz; float a = -dot(d, uSun);
    vec3 r = d + uSun * a; r.y *= 1.1;
    float k = uCast[i].w; vis *= 1. - min(k * 2., .9) * step(0., a) * smoothstep(2.6 * k + a * .010, max(1.9 * k - a * .004, 0.), length(r));
  }
  float open = ao * ao;
  vec3 up = uAmb * (.62 + .38 * Nd.y) * mix(.22, 1., open);
  vec3 bounce = (uSunCol * .035 + uHor * .05) * (1. - .55 * Nd.y) * ao * (.5 + .5 * reach(vW.y));
  vec3 col = alb * (uSunCol * soft * vis * .60 + up * .56 + bounce);
  // light carried inside the snow along the edge of a shadow, and the shine of wind crust
  col += snow * uSunCol * vec3(1., .42, .30) * .02 * vis * (1. - vis) * 4. * ao;
  vec3 H = normalize(uSun + V);
  col += snow * uSunCol * pow(max(dot(Nd, H), 0.), 22.) * .10 * vis;
  if (close > .3 && dist < 260.){ float gl = textureLod(uN, vW.xz * 1.7 + V.xz * .6, 0.).a * textureLod(uN, vW.xz * 2.3 - V.xy * .5, 0.).a;
  col += snow * uSunCol * smoothstep(.90, .985, gl) * vis * close * smoothstep(260., 60., dist) * 1.4; }
  gl_FragColor = vec4(haze(col, dist, -V, vW.y), 1.);
}`;

// the pictures keep their own colours: the finish is undone for them, so they come out as they went in
export const TONE = `
vec3 tone(vec3 x){ x = max(x, 0.) * .78; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 untone(vec3 y){ y = min(y, .945); vec3 a = 2.51 - 2.43 * y, b = .03 - .59 * y, c = -.14 * y; return (-b + sqrt(max(b * b - 4. * a * c, 0.))) / (2. * a) / .78; }
vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 toS(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;
export const PLUME_V = `
uniform vec3 uAt; uniform vec2 uSize; varying vec2 vUv; varying vec3 vW;
void main(){
  vUv = uv; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 p = uAt + normalize(vec3(r.x, 0., r.z)) * (uv.x - .06) * uSize.x + vec3(0., (uv.y - .40) * uSize.y, 1.5);
  vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
export const PLUME_F = `
precision highp float; varying vec2 vUv; varying vec3 vW; uniform float uSeed;
${SKY}${LIGHT}
void main(){
  float x = vUv.x, t = uTime * .055 + uSeed;
  float drop = .40 - x * .10 + (texture2D(uN, vec2(x * .35 - t, uSeed)).r - .5) * .30 * x;
  float wide = .035 + x * .26;
  float n = texture2D(uN, vec2(x * .55 - t * 1.3, vUv.y * .30 - x * .1 + uSeed)).r * .65 + texture2D(uN, vec2(x * 1.5 - t * 2.3, vUv.y * .8 + uSeed)).g * .35;
  float gust = .55 + .45 * sin(uTime * .23 + uSeed * 2.);
  float a = exp(-pow((vUv.y - drop) / wide, 2.)) * smoothstep(.02, .10, x) * pow(1. - x, 1.5) * smoothstep(.30, .72, n) * 1.15 * gust;
  vec3 c = uSunCol * .42 * reach(vW.y) + uAmb * .5;
  gl_FragColor = vec4(c, clamp(a, 0., .8));
}`;

export const ICE_V = `
attribute float aSeed; uniform float uTime, uPR; uniform vec3 uCam; varying float vA;
void main(){
  vec3 box = vec3(70., 40., 70.);
  vec3 p = position * box + vec3(uTime * (.9 + aSeed), -uTime * (.5 + aSeed * .6), uTime * .3) + vec3(sin(uTime * .6 + aSeed * 40.), 0., cos(uTime * .5 + aSeed * 30.)) * .5;
  p = mod(p - uCam, box) - box * .5 + uCam;
  vec4 mv = viewMatrix * vec4(p, 1.);
  float d = -mv.z;
  gl_PointSize = clamp((.05 + aSeed * .07) * 900. * uPR / max(d, 1.), 1., 9. * uPR);
  vA = smoothstep(2., 8., d) * smoothstep(36., 14., d) * pow(.5 + .5 * sin(uTime * (1.4 + aSeed * 3.) + aSeed * 90.), 3.);
  gl_Position = projectionMatrix * mv;
}`;
export const ICE_F = `
precision highp float; varying float vA; uniform vec3 uSunCol;
void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uSunCol * smoothstep(.5, 0., d) * vA * .28, 1.); }`;

export const QUAD_V = `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }`;
export const SKY_F = `
precision highp float; varying vec2 vUv; uniform mat4 uInv; uniform vec3 uCam; uniform float uTime; uniform sampler2D uN;
${SKY}
void main(){
  vec4 p = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(p.xyz / p.w - uCam);
  vec3 c = sky(d);
  // a little high cirrus, combed by the wind
  vec2 q = d.xz / max(d.y + .12, .05);
  float s = texture2D(uN, q * vec2(.055, .16) + vec2(uTime * .0006, 0.)).r * .6 + texture2D(uN, q * vec2(.16, .55) + .4).g * .4;
  c = mix(c, vec3(1.02, .97, .96), smoothstep(.48, .80, s) * smoothstep(.05, .30, d.y) * .42);
  gl_FragColor = vec4(c, 1.);
}`;

export const NOISE3_F = `
precision highp float; varying vec2 vUv; uniform float uZ;
vec3 h3(vec3 p){ uvec3 q = uvec3(ivec3(p) + 64) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = q.x ^ q.y ^ q.z; return vec3(n * uvec3(1597334673u, 3812015801u, 2798796415u)) / float(0xffffffffu); }
float worley(vec3 p, float f){
  p *= f; vec3 i = floor(p), u = fract(p); float m = 9.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec3 o = vec3(x, y, z); vec3 c = o + h3(mod(i + o, f)) - u; m = min(m, dot(c, c)); }
  return 1. - clamp(sqrt(m), 0., 1.);
}
float vn(vec3 p, float f){
  p *= f; vec3 i = floor(p), u = fract(p); u = u * u * (3. - 2. * u); float r = 0.;
  for (int k = 0; k < 8; k++){ vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2); vec3 w = mix(1. - u, u, o); r += h3(mod(i + o, f)).x * w.x * w.y * w.z; }
  return r;
}
void main(){
  vec3 p = vec3(vUv, uZ);
  float a = worley(p, 4.) * .60 + worley(p, 8.) * .27 + worley(p, 16.) * .13;
  float b = vn(p, 4.) * .55 + vn(p, 8.) * .28 + vn(p, 16.) * .17;
  float d = worley(p, 8.) * .55 + worley(p, 16.) * .30 + vn(p, 32.) * .15;
  gl_FragColor = vec4(mix(a, b, .35), d, b, 1.);
}`;

export const CLOUD_F = `
precision highp float; precision highp sampler3D;
varying vec2 vUv; uniform sampler2D uDepth; uniform sampler3D uN3; uniform mat4 uInv; uniform int uSteps; uniform float uFrame;
${SKY}${LIGHT}
float topAt(vec2 xz, float t){
  float a = texture2D(uN, xz * .00115 + vec2(uTime * .00022, 0.)).r, b = texture2D(uN, xz * .0041 - vec2(uTime * .0004, .2)).g;
  return uTop + (a - .5) * 62. + (b - .5) * 22.;
}
float dens(vec3 p, float t, bool fine){
  float d = (topAt(p.xz, t) - p.y) / 15.;
  if (d < -1.1) return 0.;
  vec3 q = p * vec3(.0098, .0165, .0098) + vec3(uTime * .0030, -uTime * .0009, 0.);
  float n = texture(uN3, q).r;
  float c = d + (n - .50) * 5.2;
  if (fine) c -= (1. - texture(uN3, q * 3.7 + vec3(uTime * .004, 0., 0.)).g) * 1.25 * smoothstep(1100., 200., t);
  return clamp(c * 1.5, 0., 1.);
}
void main(){
  float z = texture2D(uDepth, vUv).r;
  vec4 far = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(far.xyz / far.w - uCam);
  vec4 hit = uInv * vec4(vec3(vUv, z) * 2. - 1., 1.); float tEnd = z >= 1. ? 4200. : length(hit.xyz / hit.w - uCam);
  float cap = uTop + 58., t = 0.;
  if (uCam.y > cap){ if (rd.y >= -.0004){ gl_FragColor = vec4(0., 0., 0., 1.); return; } t = (uCam.y - cap) / -rd.y; }
  if (t >= tEnd){ gl_FragColor = vec4(0., 0., 0., 1.); return; }
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uFrame * .61803);
  vec3 L = normalize(vec3(uSun.x, max(uSun.y, .16), uSun.z));
  float mu = dot(rd, L), ph = .85 + .5 * pow(max(mu, 0.), 3.) + .35 * pow(max(-mu, 0.), 2.);
  vec3 S = vec3(0.); float T = 1., mt = 0., mw = 0.;
  float dt = 1.;
  bool first = true; float skip = 1.;
  for (int i = 0; i < uSteps; i++){
    vec3 p = uCam + rd * t;
    if (p.y > cap + 1. && rd.y > 0.) break;
    float tp = topAt(p.xz, t), gap = p.y - tp - 24.;
    dt = 1.4 + t * .014;
    if (gap > 0.) dt = max(dt, gap / max(-rd.y, .03) * .55);
    dt *= skip;
    if (first){ t += dt * ign; first = false; p = uCam + rd * t; }
    if (t > tEnd) break;
    float d = dens(p, t, true);
    skip = d > .004 ? 1. : min(skip * 1.35, 3.5);
    if (d > .004){
      float seg = min(dt, tEnd - t);
      float ta = 0.;
      ta += dens(p + L * 4., t, false) * 4.; ta += dens(p + L * 11., t, false) * 8.; ta += dens(p + L * 26., t, false) * 14.;
      float lit = exp(-ta * .20) * .80 + exp(-ta * .03) * .20;
      float rel = clamp((p.y - tp + 34.) / 54., 0., 1.); rel *= rel;
      vec3 c = uSunCol * lit * ph * .46 * smoothstep(-.02, .13, uElev + (p.y - uTop) * .0016) + mix(uAmb * .40, uMid * .16 + uAmb * .56, rel);
      float a = 1. - exp(-d * seg * .13);
      S += T * a * c; mt += T * a * t; mw += T * a; T *= 1. - a;
      if (T < .015) { T = 0.; break; }
    }
    t += dt;
    if (t > tEnd) break;
  }
  // ran out of steps far away: what is left is solid cloud
  if (T > .015 && t < tEnd && rd.y < 0.){ vec3 c = mix(uAmb * .5, uMid * .3 + uAmb * .42, .6) + uSunCol * .22 * smoothstep(-.02, .13, uElev); S += T * c; mt += T * t; mw += T; T = 0.; }
  if (mw > 0.) S = haze(S / mw, mt / mw, rd, uTop) * mw;
  gl_FragColor = vec4(S, T);
}`;

// clouds back up to full size, holding the edges of what stands in front of them
export const MIX_F = `
precision highp float; varying vec2 vUv; uniform sampler2D uScene, uCloud, uDepth; uniform vec2 uCs;
float lin(float z){ return .6 * 5200. / (5200. - z * (5200. - .6)); }
void main(){
  vec4 c0 = texture2D(uScene, vUv); vec3 c = c0.rgb; float z = lin(texture2D(uDepth, vUv).r);
  vec4 s = vec4(0.); float w = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 o = vUv + vec2(i, j) * uCs;
    float d = lin(texture2D(uDepth, o).r), k = exp(-abs(d - z) / (z * .06 + .4)) + 1e-4;
    s += texture2D(uCloud, o) * k; w += k;
  }
  s /= w;
  gl_FragColor = vec4(c * s.a + s.rgb, c0.a);
}`;

export const OUT_F = `
precision highp float; varying vec2 vUv; uniform sampler2D uMix; uniform float uWhite, uExpo, uTime; uniform vec3 uVeil; uniform vec2 uPx;
${TONE}
vec3 g;
vec3 at(vec2 p){ return toS(tone((textureLod(uMix, p, 0.).rgb + g) * uExpo)); }
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
void main(){
  g = vec3(0.);
  float a = 0.;
  for (int i = 0; i < 4; i++){ float t = float(i) * 1.5708 + .5; vec2 o = vec2(cos(t), sin(t)); g += min(textureLod(uMix, vUv + o * .018, 5.).rgb, 1.6) * .25; }
  g = max(g - 1., 0.) * .06;
  // smooth the edges that are left, on the finished colours
  vec3 o = at(vUv); float m = lum(o), nw = lum(at(vUv + vec2(-1., -1.) * uPx)), ne = lum(at(vUv + vec2(1., -1.) * uPx)), sw = lum(at(vUv + vec2(-1., 1.) * uPx)), se = lum(at(vUv + uPx));
  float lo = min(m, min(min(nw, ne), min(sw, se))), hi = max(m, max(max(nw, ne), max(sw, se)));
  if (hi - lo > .055 && textureLod(uMix, vUv, 0.).a > .4){                       // but leave the pictures as they are
    vec2 d = vec2(sw + se - nw - ne, nw + sw - ne - se); d = clamp(d / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03, .008)), -8., 8.) * uPx;
    vec3 A = .5 * (at(vUv - d * .1667) + at(vUv + d * .1667)), B = A * .5 + .25 * (at(vUv - d * .5) + at(vUv + d * .5)); float b = lum(B); o = b < lo || b > hi ? A : B;
  }
  o = mix(o, uVeil, uWhite);
  o += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255. * 1.6;
  gl_FragColor = vec4(o, 1.);
}`;
