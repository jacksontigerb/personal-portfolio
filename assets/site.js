document.documentElement.classList.add('js');

// Hook: swap project keywords, two full rounds, then stop (WCAG 2.2.2).
const rot = document.querySelector('.rotator');
if (rot) {
  const words = [...rot.children];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0, steps = 0;
  words[0].classList.add('on');
  const max = words.length * 2;
  const tick = () => {
    const cur = words[i];
    i = (i + 1) % words.length;
    const nxt = words[i];
    cur.classList.remove('on'); cur.classList.add('off');
    nxt.classList.remove('off'); nxt.classList.add('on');
    // park the old word below again with no transition, so it never passes back through the line
    setTimeout(() => {
      cur.style.transition = 'none';
      cur.classList.remove('off');
      void cur.offsetWidth;
      cur.style.transition = '';
    }, 650);
    if (++steps < max) setTimeout(tick, calm ? 2800 : 1700);
  };
  setTimeout(tick, 1600);
}

// Fade sections in as they arrive.
const els = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => io.observe(el));
} else {
  els.forEach((el) => el.classList.add('in'));
}
