const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Home: scrolling finishes the backflip. The cutout in the film photo hands over to the same flip filmed
// on a phone (graded to match), which falls as the page scrolls up and dives into a project photo.
const diver = document.querySelector('.diver');
if (diver && !calm) {
  const d = diver.dataset;
  const N = +d.frames, COLS = +d.cols, ROWS = +d.rows, CELL = +d.cell / 100;
  const FX = +d.x / 100, FY = +d.y / 100;                       // the cutout's centre in the photo
  const list = (s) => s.split(',').map(Number);
  const TOP = list(d.top), BOT = list(d.bottom), BX = list(d.bx);   // per frame: his top, bottom and lowest point
  const GROW = 1.35;                                           // he comes towards you a little as he falls
  const FADE = 0.01;                                           // film to video over the first 1% of the fall
  // when he lands the photo gives: down about 6 px, a pixel past level on the way back, still by 0.9 s
  const give = (t) => (t > 0 && t < 900 ? 12 * Math.exp(-t / 170) * Math.sin((Math.PI * t) / 300) : 0);
  const leap = document.querySelector('.leap'), stage = leap.querySelector('.stage'), me = leap.querySelector('.me');
  const doors = [...document.querySelectorAll('.door')];
  const stacked = matchMedia('(max-width: 800px)');            // where the three photos stack (site.css)
  diver.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
  let L, door, cur = 0, target = 0, raf = 0, last = 0, splashed = false, t0 = -1e4;

  const measure = () => {
    const next = doors[stacked.matches ? 0 : 1];               // the middle photo; the first where they stack
    if (door && next !== door) { clearSplash(); splashed = false; }
    door = next;
    const ph = door.querySelector('.ph');
    // the link's box, not the photo's: the photo moves when he lands, the link stays put
    const s = stage.getBoundingClientRect(), p = door.getBoundingClientRect(), y = scrollY;
    const size = s.width * CELL;
    const edge = p.top + y;                                    // the photo's top edge is the water
    L = {
      size, ph, edge, left: p.left, width: p.width,
      sx: s.left + s.width * FX, sy: s.top + y + s.height * FY,
      ex: p.left + p.width / 2,
      ey: edge - TOP[N - 1] * size * GROW + 4,                 // by the end he is all the way in
      end: Math.max(1, edge - leap.offsetHeight * 0.5),        // scrolled far enough that the photo's top is mid screen
    };
    diver.style.width = diver.style.height = size + 'px';
  };
  const progress = () => Math.min(1, Math.max(0, scrollY / L.end));
  const clearSplash = () => {
    door.classList.remove('splash');
    t0 = -1e4;
    for (const o of doors) o.querySelector('.ph').style.transform = '';
  };
  const splash = (x, quiet) => {
    splashed = true;
    if (quiet) return;                                         // already past it when the page opened
    L.ph.style.setProperty('--sx', `${((x - L.left) / L.width) * 100}%`);
    clearSplash();
    void door.offsetWidth;                                     // restart the rings
    door.classList.add('splash');
    t0 = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  };
  // the photo he lands in gives under him, and the others after it, a little less
  const settle = (now) => {
    const s = now - t0;
    for (const o of doors) {
      const y = o === door ? give(s) : 0.4 * give(s - 90);
      o.querySelector('.ph').style.transform = y ? `translateY(${y.toFixed(2)}px)` : '';
    }
    return give(s);
  };
  const render = (p, quiet, sink = 0) => {
    const f = Math.round(p * (N - 1));
    diver.style.backgroundPosition = `${((f % COLS) / (COLS - 1)) * 100}% ${(Math.floor(f / COLS) / (ROWS - 1)) * 100}%`;
    const k = 1 + (GROW - 1) * p;
    const x = L.sx + (L.ex - L.sx) * (1 - (1 - p) ** 2);       // drifts across early
    const y = L.sy + (L.ey - L.sy) * p ** 1.4;                 // and falls faster as he goes
    diver.style.transform = `translate3d(${x - L.size / 2}px, ${y - L.size / 2}px, 0) scale(${k})`;
    // below the photo's top edge he is in the water: cut him off there (in his own, unscaled pixels)
    diver.style.clipPath = `inset(0 0 ${Math.max(0, y + (L.size * k) / 2 - L.edge - sink) / k}px 0)`;
    const a = Math.min(1, p / FADE);
    diver.style.opacity = a;
    me.style.opacity = 1 - a;
    document.body.classList.toggle('diving', p > 0 && p < 1);
    const hands = y + BOT[f] * L.size * k;
    if (!splashed && hands > L.edge + 2) splash(x + BX[f] * L.size * k, quiet);
    else if (splashed && hands < L.edge - 24) { splashed = false; clearSplash(); }
  };
  // ease towards the scroll position, so a mouse wheel's steps become a smooth fall
  const tick = (t) => {
    const dt = last ? Math.min(50, t - last) : 16;
    last = t;
    cur += (target - cur) * (1 - Math.exp(-dt / 80));
    if (Math.abs(target - cur) < 0.0005) cur = target;
    render(cur, false, settle(performance.now()));
    if (cur !== target || performance.now() - t0 < 1000) raf = requestAnimationFrame(tick);
    else { raf = 0; last = 0; }
  };
  const go = () => {
    target = progress();
    if (Math.abs(target - cur) > 0.5) { cur = target; render(cur, true); }   // a jump (a link, the End key)
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const refit = () => { measure(); go(); };
  addEventListener('scroll', go, { passive: true });
  addEventListener('resize', refit);
  addEventListener('load', refit);
  if (document.fonts) document.fonts.ready.then(refit);
  new ResizeObserver(refit).observe(document.body);
  measure();
  target = cur = progress();
  render(cur, true);                                           // opened part way down: no landing to replay
}

// Cards: the text fills with white from wherever the mouse comes in, and drains to where it leaves.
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
