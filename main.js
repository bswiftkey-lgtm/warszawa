// Śnieg, zdjęcia wskakujące na miejsce, przewijane menu i kropkowana trasa z pętlami.
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const main = document.getElementById('route');

  // --- śnieg na okładce ---
  const snow = document.querySelector('.snow');
  if (snow && !reduce) {
    snow.innerHTML = Array.from({ length: 28 }, (_, i) => {
      const s = 3 + (i * 7) % 6, left = (i * 37) % 100, dur = 9 + (i * 13) % 10, delay = -((i * 29) % 18), dx = (i * 17) % 50 - 25;
      return `<i style="left:${left}%;width:${s}px;height:${s}px;animation-duration:${dur}s;animation-delay:${delay}s;--dx:${dx}px"></i>`;
    }).join('');
  }

  // --- zdjęcia wskakują na miejsce, gdy się pojawią ---
  const popper = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.remove('wait'); popper.unobserve(e.target); }
  }, { threshold: 0.3 });
  if (!reduce) {
    document.querySelectorAll('.card .frame, .poster').forEach((f) => {
      if (f.getBoundingClientRect().top > innerHeight) { f.classList.add('wait'); popper.observe(f); }
    });
  }

  // --- menu: strzałki i klawiatura ---
  const menu = document.getElementById('menu');
  const slide = (dir) => {
    const d = menu.querySelector('.dish');
    menu.scrollBy({ left: dir * (d.offsetWidth + 12), behavior: reduce ? 'auto' : 'smooth' });
  };
  document.getElementById('menu-prev').addEventListener('click', () => slide(-1));
  document.getElementById('menu-next').addEventListener('click', () => slide(1));
  menu.addEventListener('keydown', (e) => {
    if (e.target !== menu) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); slide(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); slide(1); }
  });

  // --- trasa ---
  const svg = document.getElementById('trail');
  const base = document.getElementById('trail-base');
  const done = document.getElementById('trail-done');
  const reveal = document.getElementById('trail-reveal');
  const mask = document.getElementById('trail-mask');
  const walker = document.getElementById('walker');
  const cueEl = document.querySelector('.cue');
  const endEl = document.querySelector('.end-dot');

  const starPts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5.2 : 12.5;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join('L');
  walker.innerHTML = `<circle class="halo" r="17"/><path class="star" d="M${starPts}Z"/>`;

  let pts = [], cum = [], total = 0, current = 0, target = 0, raf = 0;

  const rel = (el) => {
    const m = main.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height };
  };

  // Łamana z zaokrąglonymi rogami, lekko falująca, z pętlami w wolnych miejscach.
  function trace(nodes, loops, R) {
    const out = [nodes[0].slice()];
    const at = () => out[out.length - 1];
    const line = (to, wob) => {
      const [x0, y0] = at(), dx = to[0] - x0, dy = to[1] - y0, L = Math.hypot(dx, dy);
      if (L < 0.5) return;
      const n = Math.max(1, Math.ceil(L / 8)), k = Math.max(1, Math.round(L / 150)), nx = -dy / L, ny = dx / L;
      for (let j = 1; j <= n; j++) {
        const u = j / n, w = wob * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * k * u);
        out.push([x0 + dx * u + nx * w, y0 + dy * u + ny * w]);
      }
    };
    // pętla w dół: zaczyna i kończy pionowo w tym samym x, wychodzi na bok o 2b
    const loop = (b, s) => {
      const [x0, y0] = at(), a = b / 2.4;
      for (let j = 1; j <= 64; j++) {
        const t = -Math.PI + 2 * Math.PI * j / 64;
        out.push([x0 + s * b * (1 + Math.cos(t)), y0 + a * (t + Math.PI) - b * Math.sin(t)]);
      }
    };
    for (let i = 1; i < nodes.length; i++) {
      const p = nodes[i - 1], c = nodes[i], n = nodes[i + 1];
      const l1 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1;
      let entry = c, exit = null;
      if (n) {
        const l2 = Math.hypot(n[0] - c[0], n[1] - c[1]) || 1, r = Math.min(R, l1 / 2, l2 / 2);
        entry = [c[0] - (c[0] - p[0]) / l1 * r, c[1] - (c[1] - p[1]) / l1 * r];
        exit = [c[0] + (n[0] - c[0]) / l2 * r, c[1] + (n[1] - c[1]) / l2 * r];
      }
      const lp = loops[i - 1];
      if (lp) {
        const top = Math.max(lp.y0, at()[1]), room = Math.min(lp.y1, entry[1]) - top;
        const b = Math.min(lp.b, (room - 6) / 2.62);
        if (b >= 16) { line([at()[0], top + (room - 2.62 * b) / 2], 0); loop(b, lp.s); }
        line(entry, 0);
      } else {
        line(entry, Math.abs(c[1] - p[1]) > Math.abs(c[0] - p[0]) ? 3 : 2);
      }
      if (exit) for (let k = 1; k <= 8; k++) {
        const t = k / 8, u = 1 - t;
        out.push([u * u * entry[0] + 2 * u * t * c[0] + t * t * exit[0], u * u * entry[1] + 2 * u * t * c[1] + t * t * exit[1]]);
      }
    }
    return out;
  }

  function build() {
    const W = main.clientWidth, H = main.scrollHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    mask.setAttribute('x', 0); mask.setAttribute('y', 0);
    mask.setAttribute('width', W); mask.setAttribute('height', H);

    const cue = rel(cueEl), end = rel(endEl), firstDay = rel(document.querySelector('.day'));
    const cx = W / 2, sizes = [42, 50, 34, 56, 44, 38];
    const nodes = [[cx, cue.y + cue.h / 2]], loops = {};
    let li = 0;
    const addLoop = (y0, y1, s) => { loops[nodes.length - 1] = { y0, y1, s, b: sizes[li++ % sizes.length] }; };

    // spod strzałki: pętla, potem w bok
    const turnY = firstDay.y - 8;
    addLoop(cue.y + cue.h + 4, turnY - 30, 1);
    nodes.push([cx, turnY]);

    let left = true;
    for (const el of main.querySelectorAll('.card')) {
      const c = rel(el);
      const sideIn = left ? c.x : c.x + c.w, sideOut = left ? c.x + c.w : c.x;
      const prev = nodes[nodes.length - 1];
      if (prev[0] !== sideIn) nodes.push([sideIn, prev[1]]);
      nodes.push([sideIn, c.y], [cx, c.y], [sideOut, c.y]);
      // pętla w przerwie pod kartą, jeśli dalej jest karta albo koniec
      const nx = el.nextElementSibling;
      const below = nx && nx.classList.contains('card') ? rel(nx).y : nx && nx.classList.contains('outro') ? end.y : null;
      if (below !== null) addLoop(c.y + c.h + 8, below - 30, left ? -1 : 1);
      left = !left;
    }
    const ey = end.y + end.h / 2;
    nodes.push([nodes[nodes.length - 1][0], ey], [cx, ey]);

    pts = trace(nodes, loops, 26);
    cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    total = cum[cum.length - 1];
    const d = 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L');
    for (const p of [base, done, reveal]) p.setAttribute('d', d);
    current = Math.min(current, total);
    if (reduce) { current = total; draw(); } else { draw(); onScroll(); }
  }

  function pointAt(l) {
    l = Math.max(0, Math.min(total, l));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= l) lo = mid; else hi = mid; }
    const span = cum[hi] - cum[lo] || 1, u = (l - cum[lo]) / span;
    return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * u, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * u];
  }

  function targetLength() {
    const y = innerHeight * 0.6 - main.getBoundingClientRect().top;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) return total;
    let best = 0;
    for (let i = 0; i < pts.length; i++) { if (pts[i][1] <= y) best = cum[i]; else break; }
    return best;
  }

  function draw(moving) {
    reveal.style.strokeDasharray = `${current} ${total + 10}`;
    const [x, y] = pointAt(current);
    const hop = moving ? Math.abs(Math.sin(current / 13)) * 5 : 0;
    walker.setAttribute('transform', `translate(${x.toFixed(1)},${(y - hop).toFixed(1)}) rotate(${(current * 1.1) % 360})`);
  }

  // Gwiazdka nie jedzie równo: przyspiesza w dół, zwalnia pod górę i trochę się waha.
  function tick(now) {
    const diff = target - current;
    if (Math.abs(diff) < 0.5) { current = target; draw(false); raf = 0; return; }
    const dir = Math.sign(diff);
    const p = pointAt(current), q = pointAt(current + dir * 4);
    const down = Math.max(-1, Math.min(1, (q[1] - p[1]) / 4));
    const mood = 1 + 0.5 * Math.sin(now / 230) * Math.sin(now / 110 + 1);
    const v = Math.min(Math.abs(diff) * 0.055 + 0.6, 15) * (0.4 + 0.8 * (down + 1)) * mood;
    current += dir * Math.min(Math.max(v, 0.3), Math.abs(diff));
    draw(true);
    raf = requestAnimationFrame(tick);
  }

  function onScroll() {
    if (reduce || !total) return;
    target = targetLength();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  addEventListener('scroll', onScroll, { passive: true });
  const sizer = new ResizeObserver(() => build());
  sizer.observe(main);
  addEventListener('load', build);
  if (document.fonts) document.fonts.ready.then(build);
  build();
}
