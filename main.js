// Pojawianie się elementów + kropkowana trasa rysowana podczas przewijania.
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- pojawianie się ---
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.reveal, .menu').forEach((el) => io.observe(el));
  document.querySelectorAll('.dish').forEach((d, i) => d.style.setProperty('--i', i));
  // to, co widać od razu, pokazujemy od razu
  setTimeout(() => document.querySelectorAll('.hero .reveal').forEach((el, i) => {
    el.style.transitionDelay = `${i * 0.12}s`; el.classList.add('in'); io.unobserve(el);
  }), 60);

  // --- trasa ---
  const main = document.getElementById('route');
  const svg = document.getElementById('trail');
  const base = document.getElementById('trail-base');
  const done = document.getElementById('trail-done');
  const reveal = document.getElementById('trail-reveal');
  const mask = document.getElementById('trail-mask');
  const walker = document.getElementById('walker');

  let total = 0, samples = [], current = 0, target = 0, raf = 0;

  const rel = (el) => {
    const m = main.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height };
  };

  // linia łamana z zaokrąglonymi rogami
  function rounded(pts, rad) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
      const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y);
      const r = Math.min(rad, l1 / 2, l2 / 2);
      const ax = x - (x - px) / l1 * r, ay = y - (y - py) / l1 * r;
      const bx = x + (nx - x) / l2 * r, by = y + (ny - y) / l2 * r;
      d += ` L${ax},${ay} Q${x},${y} ${bx},${by}`;
    }
    const last = pts[pts.length - 1];
    return d + ` L${last[0]},${last[1]}`;
  }

  function build() {
    const W = main.clientWidth, H = main.scrollHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    mask.setAttribute('x', 0); mask.setAttribute('y', 0);
    mask.setAttribute('width', W); mask.setAttribute('height', H);

    const cue = rel(document.querySelector('.cue'));
    const cards = [...document.querySelectorAll('.card')].map(rel);
    const end = rel(document.querySelector('.end-dot'));
    const cx = W / 2;

    const pts = [[cx, cue.y + cue.h / 2], [cx, cue.y + cue.h + 26]];
    let left = true;
    for (const c of cards) {
      const sideIn = left ? c.x : c.x + c.w;
      const sideOut = left ? c.x + c.w : c.x;
      const prev = pts[pts.length - 1];
      if (prev[0] !== sideIn) pts.push([sideIn, prev[1]]);
      pts.push([sideIn, c.y], [cx, c.y], [sideOut, c.y]);
      left = !left;
    }
    const lastSide = pts[pts.length - 1][0];
    const ey = end.y + end.h / 2;
    pts.push([lastSide, ey], [cx, ey]);

    const d = rounded(pts, 24);
    for (const p of [base, done, reveal]) p.setAttribute('d', d);
    total = base.getTotalLength();
    reveal.style.strokeDasharray = `0 ${total + 10}`;

    samples = [];
    for (let l = 0; l <= total; l += 6) samples.push([l, base.getPointAtLength(l).y]);
    samples.push([total, base.getPointAtLength(total).y]);
    if (reduce) { current = total; draw(); } else onScroll();
  }

  function targetLength() {
    const m = main.getBoundingClientRect();
    const y = innerHeight * 0.62 - m.top;
    let best = 0;
    for (const [l, sy] of samples) { if (sy <= y) best = l; else break; }
    // na końcu strony pokaż całą trasę
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) best = total;
    return best;
  }

  function draw() {
    reveal.style.strokeDasharray = `${current} ${total + 10}`;
    const p = base.getPointAtLength(Math.max(current, 0.01));
    walker.setAttribute('transform', `translate(${p.x},${p.y})`);
  }

  function tick() {
    const diff = target - current;
    current += Math.abs(diff) < 0.5 ? diff : diff * 0.09;
    draw();
    raf = Math.abs(target - current) > 0.5 ? requestAnimationFrame(tick) : 0;
  }

  function onScroll() {
    if (reduce || !total) return;
    target = targetLength();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  addEventListener('scroll', onScroll, { passive: true });
  const ro = new ResizeObserver(() => build());
  ro.observe(main);
  addEventListener('load', build);
  if (document.fonts) document.fonts.ready.then(build);
  build();
}
