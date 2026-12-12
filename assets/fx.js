// Design options on trial: fx-dots, fx-blue, fx-stretch, as classes on <html>.
// The switcher only shows on localhost. Whatever is chosen moves into site.js and this file goes.
(() => {
  const root = document.documentElement;
  const has = (c) => root.classList.contains('fx-' + c);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Dots: the grid lights up blue behind the mouse, then fades. A tap lights it on touch screens.
  if (has('dots') && !calm) {
    const S = 24, R = 130, TAU = 560;
    const cv = document.createElement('canvas');
    cv.className = 'dots-fx';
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

  // Blue: card text fills with blue from wherever the mouse comes in, and drains to where it leaves.
  if (has('blue')) {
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
  }

  // The switcher, localhost only
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const on = new Set((localStorage.fx || '').split(' ').filter(Boolean));
    const bar = document.createElement('div');
    bar.className = 'fx-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Design options');
    bar.innerHTML = ['Dots', 'Blue', 'Stretch'].map((n) =>
      `<button type="button" data-o="${n.toLowerCase()}" aria-pressed="${on.has(n.toLowerCase())}">${n}</button>`).join('');
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const o = b.dataset.o;
      on.has(o) ? on.delete(o) : on.add(o);
      localStorage.fx = [...on].join(' ');
      location.reload();
    });
    document.body.append(bar);
  }
})();
