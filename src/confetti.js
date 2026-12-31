import { COLORS } from './render.js';
/** One burst over the whole page. */
export function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cv = document.getElementById('confetti'), d = Math.min(2, devicePixelRatio), W = cv.width = innerWidth * d, H = cv.height = innerHeight * d, g = cv.getContext('2d');
  const p = Array.from({ length: 130 }, (_, i) => { const l = i % 2; return { x: l ? 0 : W, y: H * .75, vx: (l ? 1 : -1) * (.2 + Math.random() * .9) * W, vy: -(.7 + Math.random() * .9) * H, r: (5 + Math.random() * 7) * d, a: Math.random() * 6, c: COLORS[i % 8].c }; });
  let t0 = performance.now(), last = t0;
  requestAnimationFrame(function f(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; g.clearRect(0, 0, W, H); if (now - t0 > 2600) return;
    for (const q of p) { q.vx *= .985; q.vy += H * 1.5 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += dt * 7; g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.scale(1, Math.cos(q.a * 1.7)); g.fillStyle = q.c; g.fillRect(-q.r, -q.r * .6, q.r * 2, q.r * 1.2); g.restore(); }
    requestAnimationFrame(f);
  });
}
