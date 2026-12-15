const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Home: scrolling finishes the backflip. The cutout in the film photo hands over to the same flip filmed
// on a phone (graded to match), which carries on out past the name and down into the lake. The page scrolls
// the photo up as he falls, the way the phone followed him down, and where he goes in, the lake splashes:
// the splash from that same video, played at its own speed.
const leap = document.querySelector('.leap');
const diver = leap && leap.querySelector('.diver');
if (diver && !calm) {
  const stage = leap.querySelector('.stage'), me = leap.querySelector('.me'), splash = leap.querySelector('.splash');
  const list = (s) => s.split(',').map(Number);
  const d = diver.dataset, N = +d.frames, COLS = +d.cols, ROWS = +d.rows, CELL = +d.cell / 100;
  const FX = +d.x / 100, FY = +d.y / 100;                       // the cutout's centre, shares of the photo
  const WY = +d.water / 100, SY = +d.shore / 100;              // the water line and the far shore (shares of the height)
  const TOP = list(d.top), BOT = list(d.bottom);                // per frame: his top and bottom, from the centre
  const FADE = 0.01;                                            // film to video over the first 1% of the fall
  const s = splash.dataset, SN = +s.frames, SC = +s.cols, SR = +s.rows, ST = list(s.t);
  diver.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
  splash.style.backgroundSize = `${SC * 100}% ${SR * 100}%`;
  let L, cur = 0, target = 0, raf = 0, last = 0, splashed = false, t0 = 0, sraf = 0;

  const frame = (el, i, cols, rows) => {
    el.style.backgroundPosition = `${((i % cols) / (cols - 1)) * 100}% ${(Math.floor(i / cols) / (rows - 1)) * 100}%`;
  };
  const measure = () => {
    const w = stage.offsetWidth, h = stage.offsetHeight, size = w * CELL, water = h * WY;
    const ex = (w * +getComputedStyle(stage).getPropertyValue('--ex')) / 1600;   // where he goes in (site.css)
    const top = leap.getBoundingClientRect().top + scrollY + stage.offsetTop;
    L = {
      size, water, sx: w * FX, sy: h * FY, ex,
      ey: water - TOP[N - 1] * size + 4,                        // by the end he is all the way under
      end: Math.max(1, innerHeight * 0.3, top + water - innerHeight * 0.7),   // scrolled till the water is 70% down
      pe: 1,
    };
    // once his hands are below the far shore he looks to be in the water: from there he goes in by himself,
    // so he is never left hanging half in
    for (let q = 0; q <= 1; q += 0.004) {
      if (at(q).y + BOT[Math.round(q * (N - 1))] * size > h * SY) { L.pe = q; break; }
    }
    diver.style.width = diver.style.height = size + 'px';
  };
  const at = (p) => ({
    x: L.sx + (L.ex - L.sx) * (1 - (1 - p) ** 2.5),           // out from the rock, past the name
    y: L.sy + (L.ey - L.sy) * p * p,                           // and falling ever faster
  });
  const progress = () => {
    const p = Math.min(1, Math.max(0, scrollY / L.end));
    return p >= L.pe ? 1 : p;
  };

  const play = (now) => {
    const t = now - t0, end = ST[SN];
    if (t >= end) { splash.classList.remove('on'); sraf = 0; return; }
    let i = 0;
    while (i < SN - 1 && ST[i + 1] <= t) i++;
    frame(splash, i, SC, SR);
    splash.style.opacity = Math.min(1, (end - t) / 350);        // the foam fades out at the end
    sraf = requestAnimationFrame(play);
  };
  const splashIn = (quiet) => {
    splashed = true;
    if (quiet) return;                                         // already past it when the page opened
    t0 = performance.now();
    frame(splash, 0, SC, SR);
    splash.style.opacity = 1;
    splash.classList.add('on');
    if (!sraf) sraf = requestAnimationFrame(play);
  };
  const splashOut = () => {
    splashed = false;
    cancelAnimationFrame(sraf);
    sraf = 0;
    splash.classList.remove('on');
  };
  const render = (p, quiet) => {
    const f = Math.round(p * (N - 1));
    frame(diver, f, COLS, ROWS);
    const { x, y } = at(p);
    diver.style.transform = `translate3d(${x - L.size / 2}px, ${y - L.size / 2}px, 0)`;
    diver.style.clipPath = `inset(0 0 ${Math.max(0, y + L.size / 2 - L.water)}px 0)`;   // below the water he's gone
    const a = Math.min(1, p / FADE);
    diver.style.opacity = a;
    me.style.opacity = 1 - a;
    leap.classList.toggle('diving', p > 0 && p < 1);
    const low = y + BOT[f] * L.size;                           // his lowest point
    if (!splashed && low > L.water + 2) splashIn(quiet);
    else if (splashed && low < L.water - 24) splashOut();
  };
  // ease towards the scroll position, so a mouse wheel's steps become a smooth fall
  const tick = (t) => {
    const dt = last ? Math.min(50, t - last) : 16;
    last = t;
    cur += (target - cur) * (1 - Math.exp(-dt / 80));
    if (Math.abs(target - cur) < 0.0005) cur = target;
    render(cur, false);
    if (cur !== target) raf = requestAnimationFrame(tick);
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
  render(cur, true);                                           // opened part way down: no splash to replay
}


// Cards, rows and text rise in as they reach the screen.
const rv = document.querySelectorAll('.rv');
if (rv.length) {
  if (calm || !('IntersectionObserver' in window)) rv.forEach((el) => el.classList.add('in'));
  else {
    const io = new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      const sibs = [...e.target.parentElement.children];
      e.target.style.transitionDelay = (Math.max(0, sibs.indexOf(e.target)) % 3) * 80 + 'ms';
      e.target.classList.add('in');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -6% 0px' });
    rv.forEach((el) => io.observe(el));
  }
}

// Home work list: the row's picture follows the pointer, easing behind it.
const peek = document.querySelector('.peek');
if (peek && matchMedia('(hover: hover) and (min-width: 801px)').matches) {
  const img = peek.querySelector('img');
  let x = 0, y = 0, px = 0, py = 0, raf = 0;
  const step = () => {
    px += (x - px) * (calm ? 1 : 0.16);
    py += (y - py) * (calm ? 1 : 0.16);
    peek.style.translate = `${px - peek.offsetWidth / 2}px ${py - peek.offsetHeight / 2}px`;
    raf = Math.abs(x - px) + Math.abs(y - py) > 0.5 ? requestAnimationFrame(step) : 0;
  };
  document.querySelectorAll('.row').forEach((row) => {
    row.addEventListener('mouseenter', (e) => {
      const r = row.dataset.img;
      if (!img.src.endsWith(r)) img.src = r;
      img.style.objectPosition = row.style.getPropertyValue('--op');
      if (!peek.classList.contains('on')) { px = x = e.clientX; py = y = e.clientY; }
      peek.classList.add('on');
    });
    row.addEventListener('mouseleave', () => peek.classList.remove('on'));
  });
  addEventListener('mousemove', (e) => {
    x = e.clientX; y = e.clientY;
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: true });
}

// The local time where he is, in the footer.
const clock = document.querySelector('.clock time');
if (clock) {
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: clock.parentElement.dataset.zone });
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick();
  setInterval(tick, 15000);
}

// The round button leans towards the pointer.
const round = document.querySelector('.round');
if (round && !calm && matchMedia('(hover: hover)').matches) {
  round.addEventListener('mousemove', (e) => {
    const r = round.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    round.style.transform = `translate(${dx * 0.25}px, ${dy * 0.25}px)`;
  });
  round.addEventListener('mouseleave', () => { round.style.transform = ''; });
}
