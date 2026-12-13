// The old GitHub Pages address forwards to the real domain, keeping the page and anchor.
if (location.hostname.endsWith('github.io')) {
  location.replace('https://jacksontigerbrocklebank.com' + location.pathname.replace(/^\/personal-portfolio/, '') + location.search + location.hash);
}

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Hook: swap project keywords, two full rounds, then stop (WCAG 2.2.2).
// A word squeezes shut where it stands and the next stretches open, so nothing crosses the line.
const rot = document.querySelector('.rotator');
if (rot) {
  const words = [...rot.children];
  let i = 0, steps = 0;
  words[0].classList.add('on');
  const max = words.length * 2;
  const tick = () => {
    words[i].classList.remove('on');
    i = (i + 1) % words.length;
    words[i].classList.add('on');
    if (++steps < max) setTimeout(tick, calm ? 2800 : 1900);
  };
  setTimeout(tick, 2000);
}

// Home: the dot grid lights up blue behind the mouse, then fades. A tap lights it on touch screens.
if (document.body.classList.contains('home') && !calm) {
  const S = 24, R = 130, TAU = 560;
  const cv = document.createElement('canvas');
  cv.className = 'dots';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const ctx = cv.getContext('2d');
  const lit = new Map();
  let raf = 0, last = 0, W = 0, H = 0;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#6ec8ff';
  };
  const frame = (t) => {
    const f = Math.exp(-(t - last) / TAU);
    last = t;
    ctx.clearRect(0, 0, W, H);
    for (const [k, v] of lit) {
      const n = v * f;
      if (n < 0.03) { lit.delete(k); continue; }
      lit.set(k, n);
      const i = Math.floor(k / 1000) - 100, j = (k % 1000) - 100;
      ctx.globalAlpha = Math.min(1, n * 1.5);
      ctx.beginPath();
      ctx.arc(i * S + S / 2, j * S + S / 2, 1.3 + 1.7 * n, 0, 6.2832);
      ctx.fill();
    }
    raf = lit.size ? requestAnimationFrame(frame) : 0;
  };
  const light = (x, y, r) => {
    for (let i = Math.floor((x - r) / S); i <= Math.ceil((x + r) / S); i++) {
      for (let j = Math.floor((y - r) / S); j <= Math.ceil((y + r) / S); j++) {
        const d = Math.hypot(i * S + S / 2 - x, j * S + S / 2 - y);
        if (d >= r || i < -99 || j < -99) continue;
        const v = (1 - d / r) ** 1.6, k = (i + 100) * 1000 + (j + 100);
        if ((lit.get(k) || 0) < v) lit.set(k, v);
      }
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  size();
  addEventListener('resize', size);
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') light(e.clientX, e.clientY, R); }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') light(e.clientX, e.clientY, R * 1.4); }, { passive: true });
}

// Cards: the text fills with blue from wherever the mouse comes in, and drains to where it leaves.
for (const txt of document.querySelectorAll('.tile .txt, .case .txt')) {
  const fill = txt.cloneNode(true);
  fill.classList.add('fill');
  fill.setAttribute('aria-hidden', 'true');
  txt.append(fill);
  const at = (e) => {
    const r = txt.getBoundingClientRect();
    fill.style.setProperty('--fx', Math.min(Math.max(e.clientX - r.left, 0), r.width) + 'px');
    fill.style.setProperty('--fy', Math.min(Math.max(e.clientY - r.top, 0), r.height) + 'px');
  };
  const card = txt.closest('a');
  card.addEventListener('pointerenter', at);
  card.addEventListener('pointerleave', at);
}
