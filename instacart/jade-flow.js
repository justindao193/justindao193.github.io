// Soft moving backgrounds for case-study figures.
// The blur is drawn into the small canvas itself, so the browser no longer blurs a
// full-size layer every frame (10 Dec 2026, smoother on Mac).
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const palettes = {
    jade: ['231, 252, 242', '248, 255, 251', '205, 245, 226', '224, 250, 237', '217, 248, 233', '242, 254, 248'],
    blue: ['224, 244, 255', '246, 253, 255', '198, 235, 252', '213, 240, 252', '202, 232, 249', '238, 249, 255'],
    orange: ['255, 228, 210', '255, 246, 239', '252, 205, 176', '255, 221, 198', '253, 212, 186', '255, 240, 230']
  };
  const W = 164, H = 132;
  const r = (a, b) => a + Math.random() * (b - a);
  document.querySelectorAll('canvas.jade-flow').forEach(canvas => {
    const colors = palettes[canvas.dataset.palette] || palettes.jade;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = W; canvas.height = H;
    canvas.style.setProperty('filter', 'none', 'important');
    let next = -.9, frame = 0, last = 0, t0 = 6, on = false;
    function edgePoint(edge) {
      const offset = r(-.38, .38);
      if (edge === 0) return [offset, .88];
      if (edge === 1) return [-.88, offset];
      if (edge === 2) return [offset, -.88];
      return [.88, offset];
    }
    const make = (startTime, color, edge) => {
      const start = edgePoint(edge);
      const end = edgePoint((edge + Math.floor(r(1, 4))) % 4);
      const angle = Math.atan2(end[1] - start[1], end[0] - start[0]) + r(-.25, .25);
      return {start, end, edge, bend: [r(-.34, .34), r(-.34, .34)],
        angle, turn: r(-.34, .34), radius: r(.36, .49), round: r(.48, .68),
        strength: r(.49, .69), dur: r(10, 17), startTime, color};
    };
    const passes = colors.map((color, i) => {
      if (i === 0) return make(-3, color, 0);
      const pass = make(next, color, i % 4);
      next += r(.75, 2.2);
      return pass;
    });
    function paint(time) {
      ctx.clearRect(0, 0, W, H);
      ctx.filter = 'blur(2px)';
      const startup = Math.min(time / 1.2, 1);
      passes.forEach((p, i) => {
        if (time - p.startTime >= p.dur) {
          const s = Math.max(time + r(.45, 2.1), next);
          next = s + r(.75, 2.2);
          p = passes[i] = make(s, p.color, (p.edge + Math.floor(r(1, 4))) % 4);
        }
        const t = (time - p.startTime) / p.dur;
        if (t <= 0) return;
        const q = 1 - t, b = 2 * q * t;
        const x = q * q * p.start[0] + b * p.bend[0] + t * t * p.end[0];
        const y = q * q * p.start[1] + b * p.bend[1] + t * t * p.end[1];
        const rad = p.radius * (.88 + .24 * b), sw = Math.sin(t * Math.PI);
        ctx.save(); ctx.scale(W, H); ctx.translate(x + .5, y + .5); ctx.rotate(p.angle + t * p.turn);
        ctx.scale(rad * (1.06 - .16 * sw), rad * p.round * (1 + .36 * sw));
        ctx.globalAlpha = startup * p.strength * Math.min(1, 8 * t, 8 * q);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(${p.color},1)`); g.addColorStop(.32, `rgba(${p.color},.79)`);
        g.addColorStop(.64, `rgba(${p.color},.28)`); g.addColorStop(1, `rgba(${p.color},0)`);
        ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
      });
    }
    function tick(now) {
      frame = 0;
      if (!on || document.hidden || motion.matches) return;
      if (!last || now - last >= 50) { if (last) t0 += Math.min(now - last, 65) * 1.35 / 1000; last = now; paint(t0); }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (!on || document.hidden || motion.matches) { cancelAnimationFrame(frame); frame = 0; last = 0; }
      else if (!frame) frame = requestAnimationFrame(tick);
    }
    new IntersectionObserver(([e]) => { on = e.isIntersecting; sync(); }).observe(canvas);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    paint(t0);
  });
})();
