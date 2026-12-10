(() => {
  const canvas = document.querySelector('.a4-photos .a4-flow, .cmp .compare-flow');
  const gallery = document.querySelector('.a4-more .a4-flow');
  const galleryContext = gallery?.getContext('2d');
  if (!canvas) return;
  const context = canvas.getContext('2d');
  if (!context) return;

  const width = 164;
  const height = 132;
  canvas.width = width;
  canvas.height = height;
  if (galleryContext) {
    gallery.width = width;
    gallery.height = height;
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const jade = canvas.dataset.palette === 'jade';
  const colors = jade
    ? ['0, 187, 119', '73, 197, 151', '106, 210, 170', '42, 191, 135']
    : ['98, 154, 236', '132, 180, 241', '146, 191, 242', '120, 167, 238'];
  const visible = new Set();
  let frame = 0;
  let lastPaint = 0;
  let elapsed = 0;

  function between(min, max) {
    return min + Math.random() * (max - min);
  }

  function edgePoint(edge) {
    const offset = between(-.40, .40);
    switch (edge) {
      case 0: return [offset, -.86];
      case 1: return [.86, offset];
      case 2: return [offset, .86];
      default: return [-.86, offset];
    }
  }

  function makePass(edge, startTime, color) {
    const exit = (edge + Math.floor(between(1, 4))) % 4;
    const bottomToTop = edge !== 2;
    const startY = bottomToTop ? .88 : -.88;
    return {
      start: jade ? [between(-.38, .38), startY] : edgePoint(edge),
      end: jade ? [between(-.38, .38), -startY] : edgePoint(exit),
      bend: [between(-.34, .34), between(-.34, .34)],
      angle: jade ? Math.PI / 2 + between(-.25, .25) : between(-Math.PI, Math.PI),
      turn: jade ? between(-.34, .34) : between(-.65, .65),
      radius: jade ? between(.39, .51) : between(.28, .40),
      roundness: jade ? between(.48, .68) : between(.76, 1),
      strength: between(.36, .56),
      duration: jade ? between(10, 17) : between(7, 12),
      startTime,
      color,
      edge
    };
  }

  // Stagger the first arrivals, then keep choosing new edges and curved paths.
  let nextJadeStart = .8;
  const passes = colors.map((color, edge) => {
    if (!jade) return makePass(edge, -2.1 * edge, color);
    if (edge === 0) return makePass(edge, -3, color);
    const pass = makePass(edge, nextJadeStart, color);
    nextJadeStart += between(.95, 2.65);
    return pass;
  });

  function paint(time) {
    context.clearRect(0, 0, width, height);
    const startup = Math.min(time / 1.2, 1);

    passes.forEach((previous, i) => {
      let pass = previous;
      if (time - pass.startTime >= pass.duration) {
        const edge = (pass.edge + Math.floor(between(1, 4))) % 4;
        const start = jade
          ? Math.max(time + between(.45, 2.1), nextJadeStart)
          : time + between(0, 1.2);
        if (jade) nextJadeStart = start + between(.95, 2.65);
        pass = passes[i] = makePass(edge, start, pass.color);
      }
      const t = (time - pass.startTime) / pass.duration;
      if (t <= 0) return;
      const rest = 1 - t;
      const blend = 2 * rest * t;
      const x = rest * rest * pass.start[0] + blend * pass.bend[0] + t * t * pass.end[0];
      const y = rest * rest * pass.start[1] + blend * pass.bend[1] + t * t * pass.end[1];
      const radius = pass.radius * (.88 + .24 * blend);

      context.save();
      context.scale(width, height);
      context.translate(x + .5, y + .5);
      context.rotate(pass.angle + t * pass.turn);
      const swell = jade ? Math.sin(t * Math.PI) : 0;
      context.scale(radius * (jade ? 1.06 - .16 * swell : 1), radius * pass.roundness * (1 + .36 * swell));
      // Fade out at the far edge so a new pass can start anywhere.
      context.globalAlpha = startup * pass.strength * Math.min(1, 8 * t, 8 * rest);
      const cloud = context.createRadialGradient(0, 0, 0, 0, 0, 1);
      cloud.addColorStop(0, 'rgba(' + pass.color + ', ' + (jade ? .64 : 1) + ')');
      cloud.addColorStop(.32, 'rgba(' + pass.color + ', ' + (jade ? .57 : .79) + ')');
      cloud.addColorStop(.64, 'rgba(' + pass.color + ', .28)');
      cloud.addColorStop(1, 'rgba(' + pass.color + ', 0)');
      context.fillStyle = cloud;
      context.fillRect(-1, -1, 2, 2);
      context.restore();
    });

    if (galleryContext && visible.has(gallery)) {
      galleryContext.clearRect(0, 0, width, height);
      galleryContext.drawImage(canvas, 0, 0);
    }
  }

  function tick(now) {
    frame = 0;
    if (!visible.size || document.hidden || motion.matches) return;
    if (!lastPaint || now - lastPaint >= 50) { // 20 fps is plenty for these slow clouds (10 Dec 2026)
      if (lastPaint) elapsed += Math.min(now - lastPaint, 65) / 1000;
      lastPaint = now;
      paint(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    if (!visible.size || document.hidden || motion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastPaint = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    });
    sync();
  });
  observer.observe(canvas);
  if (galleryContext) observer.observe(gallery);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
})();
