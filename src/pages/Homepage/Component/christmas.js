// Keep the existing seasonal file paths so this is a drop-in Home update.
// India time, inclusive start and exclusive end. No annual recurrence.
export const newYear = {
  enabled: true,
  from: "2026-12-31T00:00:00+05:30",
  until: "2027-01-02T00:00:00+05:30",
  duration: 3000,
};

// A single short-lived canvas for the opening greeting. No React work per frame.
export function playFireworks(canvas) {
  if (!canvas || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const gold = ["#ffe096", "#ffe9ab", "#ffb438", "#fffce3"];
  const colors = [...gold, "#ff777e", "#63e4ff", "#ffa9d4", "#91a5ff"];
  const tau = 2 * Math.PI;
  const bursts = [
    // Time (s), position, radius and accent
    [-0.13, .18, .21, .22, "#ff8660"],
    [0.18, .85, .74, .21, "#76dcff"],
    [0.57, .84, .24, .25, "#ff93bc"],
    [0.94, .12, .79, .26, "#ffb350"],
    [1.38, .37, .15, .21, "#91dfff"],
    [1.78, .72, .83, .23, "#ffa691"],
    [2.09, .91, .28, .17, "#ffda77"],
  ];
  const paper = Array.from({ length: 76 }, (_, i) => ({
    x: Math.random(), phase: Math.random() * tau,
    start: Math.random() * 2.5 - 1.2, speed: .29 + Math.random() * .23,
    size: 3 + Math.random() * 3, color: colors[i % colors.length],
  }));

  let width, height, unit, frame;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    unit = Math.min(width, height, 630);
    const scale = Math.min(1.5, window.devicePixelRatio || 1, 1600 / Math.max(width, height, 1));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = "round";
  }
  function firework(t, x, y, radius, accent) {
    if (t < -.36 || t > 1.36) return;
    ctx.save();
    ctx.translate(x * width, y * height);
    if (t < 0) {
      const lift = t * t * unit * 2;
      ctx.globalAlpha = 1 + t * 2.75;
      ctx.strokeStyle = "#ffe6a0";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-lift * .17, lift);
      ctx.lineTo(-lift * .17 - 3, lift + 18);
      ctx.stroke();
    } else {
      const distance = radius * unit * (1 - Math.exp(-3.15 * t));
      const fall = unit * t * t * .063;
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(2, unit * .125));
      glow.addColorStop(0, "#fff9de");
      glow.addColorStop(.24, accent);
      glow.addColorStop(1, "transparent");
      ctx.globalAlpha = Math.max(0, .8 - t * 1.64);
      ctx.fillStyle = glow;
      ctx.fillRect(-unit * .13, -unit * .13, unit * .26, unit * .26);
      for (let i = 0; i < 62; i++) {
        const angle = i * 2.4;
        const reach = distance * (.48 + ((i * 41) % 61) / 116);
        const dx = Math.cos(angle) * reach;
        const dy = Math.sin(angle) * reach;
        const fade = Math.max(0, 1 - t * (.74 + (i % 5) * .085));
        const streak = .035 + .39 * Math.exp(-4.4 * t);
        ctx.globalAlpha = fade * (.8 + .2 * Math.sin(t * 25 + angle));
        ctx.strokeStyle = i % 3 ? gold[i % 4] : accent;
        ctx.lineWidth = i % 3 ? 1.25 : 1.85;
        ctx.beginPath();
        ctx.moveTo(dx * (1 - streak), dy * (1 - streak) + fall * .86);
        ctx.lineTo(dx, dy + fall);
        ctx.stroke();
        ctx.fillStyle = "#fff6ca";
        ctx.fillRect(dx - .85, dy + fall - .85, 1.7, 1.7);
        ctx.globalAlpha *= .52;
        ctx.fillRect(dx * .81, dy * .81 + fall * .62, 1.25, 1.25);
      }
    }
    ctx.restore();
  }
  const started = performance.now();
  function draw(now) {
    const t = (now - started) / 1000;
    ctx.clearRect(0, 0, width, height);
    for (const [at, x, y, size, accent] of bursts) firework(t - at, x, y, size, accent);
    for (const p of paper) {
      const age = t - p.start;
      const y = (p.speed * age + .03 * age * age) * height;
      if (y < -10 || y > height + 10) continue;
      const x = width * p.x + Math.sin(p.phase + age * 3) * unit * .08;
      const spin = p.phase + age * 6;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spin * .6);
      ctx.scale(Math.cos(spin), 1);
      ctx.globalAlpha = .91;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * .36, -p.size, p.size * .72, p.size * 1.9);
      ctx.fillStyle = "#ffffff99";
      ctx.fillRect(-p.size * .36, -p.size, 1, p.size * 1.75);
      ctx.restore();
    }
    if (now - started < newYear.duration) frame = requestAnimationFrame(draw);
  }
  resize();
  window.addEventListener("resize", resize);
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
  };
}
