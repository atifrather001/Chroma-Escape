// Draws the board on a canvas: bricks, frame, doors, obstacles and particles.
import * as E from './engine.js';

export const COLORS = [
  { name: 'red', c: '#ee2f43', hi: '#ff7a80', lo: '#a5102a' },
  { name: 'blue', c: '#2f6bff', hi: '#7fa9ff', lo: '#1a3bb0' },
  { name: 'yellow', c: '#ffc51f', hi: '#ffe683', lo: '#c98400' },
  { name: 'green', c: '#1fae55', hi: '#6fe093', lo: '#0b6e35' },
  { name: 'purple', c: '#8b45ec', hi: '#bf92ff', lo: '#5520a3' },
  { name: 'orange', c: '#ff7a1c', hi: '#ffb06e', lo: '#b94a05' },
  { name: 'cyan', c: '#17c3e6', hi: '#8becfb', lo: '#07809f' },
  { name: 'pink', c: '#ff66b3', hi: '#ffb3d9', lo: '#c12f7c' },
];
const STONE = { name: 'stone', c: '#8d95a8', hi: '#c3cad8', lo: '#5a6275' };
const SYM = ['●', '◆', '★', '✚', '⬟', '▲', '■', '♥'];
const TAU = Math.PI * 2;
export const tint = c => c < -1 ? STONE : COLORS[c] || STONE;

/** Outline loops of a set of cells, clockwise, with straight runs merged. */
export function trace(cells) {
  const has = new Set(cells.map(c => c.join())), out = new Map();
  const add = (a, b, c, d) => { const k = a + ',' + b; if (!out.has(k)) out.set(k, []); out.get(k).push([c, d]); };
  for (const [x, y] of cells) {
    if (!has.has(x + ',' + (y - 1))) add(x, y, x + 1, y);
    if (!has.has((x + 1) + ',' + y)) add(x + 1, y, x + 1, y + 1);
    if (!has.has(x + ',' + (y + 1))) add(x + 1, y + 1, x, y + 1);
    if (!has.has((x - 1) + ',' + y)) add(x, y + 1, x, y);
  }
  const loops = [];
  while (out.size) {
    const [k0] = out.keys(); let p = k0.split(',').map(Number), dir = null; const pts = [];
    for (;;) {
      const k = p.join(), opts = out.get(k); if (!opts) break;
      let i = 0;
      if (opts.length > 1 && dir) i = Math.max(0, opts.findIndex(q => q[0] - p[0] === -dir[1] && q[1] - p[1] === dir[0]));
      const q = opts.splice(i, 1)[0]; if (!opts.length) out.delete(k);
      const d = [q[0] - p[0], q[1] - p[1]];
      if (!dir || d[0] !== dir[0] || d[1] !== dir[1]) pts.push(p);
      dir = d; p = q;
    }
    const a = pts.at(-1), b = pts[0], c = pts[1];
    if (a && c && ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1]))) pts.shift();
    loops.push(pts);
  }
  return loops;
}
/** Adds rounded loops to a path; inset > 0 shrinks. */
function outline(p, loops, u, inset, r, ox = 0, oy = 0) {
  for (const L of loops) {
    const n = L.length, v = L.map((q, i) => {
      const a = L[(i + n - 1) % n], b = L[(i + 1) % n];
      const d1 = [Math.sign(q[0] - a[0]), Math.sign(q[1] - a[1])], d2 = [Math.sign(b[0] - q[0]), Math.sign(b[1] - q[1])];
      return [ox + q[0] * u + inset * (-d1[1] - d2[1]), oy + q[1] * u + inset * (d1[0] + d2[0])];
    });
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(v[n - 1], v[0]);
    p.moveTo(...s);
    for (let i = 0; i < n; i++) {
      const a = v[(i + n - 1) % n], b = v[(i + 1) % n], q = v[i];
      const rr = Math.min(r, Math.hypot(a[0] - q[0], a[1] - q[1]) / 2, Math.hypot(b[0] - q[0], b[1] - q[1]) / 2);
      p.arcTo(q[0], q[1], b[0], b[1], rr);
    }
    p.closePath();
  }
}
const star = (g, x, y, r, inner = .46, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };

/** The single glyph that explains a block's obstacle. Also used by the tutorial cards. */
function glyph(g, kind, x, y, r, n, col) {
  g.save(); g.translate(x, y); g.lineCap = g.lineJoin = 'round';
  const text = (t, dy = 0, s = 1) => { g.font = `900 ${r * s}px ui-rounded,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = r * .28; g.strokeStyle = '#101833'; g.strokeText(t, 0, dy); g.fillStyle = '#fff'; g.fillText(t, 0, dy); };
  if (kind === 'x' || kind === 'y') {
    if (kind === 'y') g.rotate(Math.PI / 2);
    const path = () => { g.beginPath(); g.moveTo(-r, 0); g.lineTo(-r * .45, -r * .5); g.lineTo(-r * .45, -r * .18); g.lineTo(r * .45, -r * .18); g.lineTo(r * .45, -r * .5); g.lineTo(r, 0); g.lineTo(r * .45, r * .5); g.lineTo(r * .45, r * .18); g.lineTo(-r * .45, r * .18); g.lineTo(-r * .45, r * .5); g.closePath(); };
    path(); g.strokeStyle = '#0d143066'; g.lineWidth = r * .22; g.stroke(); g.fillStyle = '#fff'; g.fill();
  } else if (kind === 'num') text(n, 0, 1.25);
  else if (kind === 'star') { star(g, 0, 0, r * .95); g.lineWidth = r * .2; g.strokeStyle = '#7a4b00'; g.stroke(); g.fillStyle = '#ffe14d'; g.fill(); }
  else if (kind === 'key') {
    const d = () => { g.beginPath(); g.arc(0, -r * .42, r * .36, 0, TAU); g.moveTo(0, -r * .05); g.lineTo(0, r * .85); g.moveTo(0, r * .8); g.lineTo(r * .38, r * .8); g.moveTo(0, r * .42); g.lineTo(r * .3, r * .42); g.stroke(); };
    g.strokeStyle = '#6b4200'; g.lineWidth = r * .46; d(); g.strokeStyle = '#ffd945'; g.lineWidth = r * .23; d();
  } else if (kind === 'lock') {
    g.strokeStyle = '#2b3350'; g.lineWidth = r * .42; g.beginPath(); g.arc(0, -r * .3, r * .42, Math.PI, 0); g.stroke(); g.strokeStyle = '#dfe6f5'; g.lineWidth = r * .22; g.stroke();
    g.fillStyle = '#ffc933'; g.strokeStyle = '#7a4b00'; g.lineWidth = r * .12; g.beginPath(); g.roundRect(-r * .72, -r * .3, r * 1.44, r * 1.15, r * .25); g.fill(); g.stroke(); text(n, r * .3, .95);
  } else if (kind === 'sci') {
    const d = () => { g.beginPath(); g.moveTo(-r * .35, r * .3); g.lineTo(r * .4, -r * .9); g.moveTo(r * .35, r * .3); g.lineTo(-r * .4, -r * .9); g.stroke(); g.beginPath(); g.arc(-r * .42, r * .55, r * .28, 0, TAU); g.stroke(); g.beginPath(); g.arc(r * .42, r * .55, r * .28, 0, TAU); g.stroke(); };
    g.strokeStyle = '#17203f'; g.lineWidth = r * .42; d(); g.strokeStyle = '#fff'; g.lineWidth = r * .2; d();
  } else if (kind === 'bomb') {
    g.strokeStyle = '#d9b26b'; g.lineWidth = r * .16; g.beginPath(); g.moveTo(r * .4, -r * .55); g.quadraticCurveTo(r * .65, -r * 1.05, r * .95, -r * .85); g.stroke();
    g.fillStyle = '#ffb300'; star(g, r * .98, -r * .88, r * .3, .4, 6); g.fill();
    g.fillStyle = '#161b2e'; g.strokeStyle = '#ffffff70'; g.lineWidth = r * .08; g.beginPath(); g.arc(0, r * .08, r * .82, 0, TAU); g.fill(); g.stroke(); text(n, r * .1, .85);
  } else if (kind === 'tnt') {
    for (const k of [-1, 0, 1]) { g.fillStyle = '#e0332d'; g.strokeStyle = '#6d0f12'; g.lineWidth = r * .1; g.beginPath(); g.roundRect(k * r * .52 - r * .24, -r * .8, r * .48, r * 1.6, r * .1); g.fill(); g.stroke(); }
    g.fillStyle = '#1d2238'; g.fillRect(-r * .85, -r * .42, r * 1.7, r * .84); text(n, 0, .95);
  } else if (kind === 'time') {
    g.fillStyle = '#fff'; g.strokeStyle = '#12355f'; g.lineWidth = r * .18; g.beginPath(); g.arc(0, -r * .15, r * .72, 0, TAU); g.fill(); g.stroke(); g.lineWidth = r * .14; g.beginPath(); g.moveTo(0, -r * .55); g.lineTo(0, -r * .15); g.lineTo(r * .3, 0); g.stroke(); text('+' + n, r * .72, .8);
  } else if (kind === 'swap') {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * .8, 0, TAU); g.fill(); g.fillStyle = tint(col).c; g.beginPath(); g.arc(0, 0, r * .6, 0, TAU); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = r * .16; g.beginPath(); g.arc(0, 0, r * .28, .5, 4.6); g.stroke(); g.beginPath(); g.moveTo(-r * .12, -r * .45); g.lineTo(r * .06, -r * .27); g.lineTo(-r * .16, -r * .1); g.stroke();
  } else if (kind === 'sym') { g.font = `${r * 1.1}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffffe0'; g.strokeStyle = '#0006'; g.lineWidth = r * .16; g.strokeText(SYM[col], 0, 0); g.fillText(SYM[col], 0, 0); }
  g.restore();
}

const sprites = new Map();
function brick(b, col, u, dpr, stone, rainbow, inner) {
  const k = [b.s.join(';'), col, u, dpr, stone, rainbow, inner].join('|');
  if (sprites.has(k)) return sprites.get(k);
  if (sprites.size > 500) sprites.clear();
  const [w, h] = E.size(b), cv = document.createElement('canvas'), pad = u * .2;
  cv.width = Math.ceil((w * u + pad * 2) * dpr); cv.height = Math.ceil((h * u + pad * 2) * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.translate(pad, pad);
  const T = stone ? STONE : tint(col), loops = trace(b.s), D = u * .1, gap = u * .035, R = u * .2;
  const P = (inset, r, dy = 0) => { const p = new Path2D(); outline(p, loops, u, inset, r, 0, dy); return p; };
  g.save(); g.shadowColor = '#050a1f99'; g.shadowBlur = u * .1 * dpr; g.shadowOffsetY = u * .05 * dpr; g.fillStyle = T.lo; g.fill(P(gap, R, D * .35)); g.restore();
  g.fillStyle = T.lo; g.fill(P(gap, R, D * .3));
  const top = P(gap, R, -D * .7);
  let fill = g.createLinearGradient(0, 0, w * u * .35, h * u); fill.addColorStop(0, T.hi); fill.addColorStop(.28, T.c); fill.addColorStop(1, T.c);
  if (rainbow) { fill = g.createLinearGradient(0, 0, w * u, h * u); COLORS.slice(0, 7).forEach((c, i) => fill.addColorStop(i / 6, COLORS[[0, 5, 2, 3, 6, 1, 4][i]].c)); }
  g.fillStyle = fill; g.fill(top);
  g.save(); g.clip(top); g.strokeStyle = '#ffffff8c'; g.lineWidth = u * .07; g.stroke(P(gap, R, -D * .7 + u * .02)); g.restore();
  if (inner !== undefined) { const q = P(gap + u * .17, R * .7, -D * .7), I = tint(inner); g.fillStyle = I.c; g.fill(q); g.strokeStyle = '#ffffffb0'; g.lineWidth = u * .035; g.stroke(q); }
  const face = inner !== undefined ? tint(inner) : T;
  for (const [x, y] of b.s) {
    if (stone) { g.strokeStyle = '#4d556a70'; g.lineWidth = u * .04; g.beginPath(); g.moveTo((x + .25) * u, (y + .3) * u); g.lineTo((x + .5) * u, (y + .45) * u); g.lineTo((x + .42) * u, (y + .7) * u); g.stroke(); continue; }
    const cx = (x + .5) * u, cy = (y + .5) * u - D * .7, r = u * .27;
    g.fillStyle = '#00000038'; g.beginPath(); g.arc(cx, cy + u * .05, r, 0, TAU); g.fill();
    const s = g.createRadialGradient(cx - r * .4, cy - r * .5, r * .1, cx, cy, r * 1.1); s.addColorStop(0, rainbow ? '#fff' : face.hi); s.addColorStop(.75, rainbow ? '#ffffff70' : face.c); s.addColorStop(1, rainbow ? '#ffffff30' : face.c);
    g.fillStyle = s; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.strokeStyle = '#ffffff45'; g.lineWidth = u * .025; g.beginPath(); g.arc(cx, cy, r * .93, Math.PI * 1.05, Math.PI * 1.85); g.stroke();
  }
  const sp = { cv, pad }; sprites.set(k, sp); return sp;
}
/** Where a block's glyph goes: its middle, or the cell nearest the middle for bent shapes. */
export function anchor(b) {
  const [w, h] = E.size(b);
  if (b.s.length === w * h) return [w / 2, h / 2];
  const c = b.s.map(([x, y]) => [x + .5, y + .5]), m = [w / 2, h / 2];
  return c.sort((p, q) => Math.hypot(p[0] - m[0], p[1] - m[1]) - Math.hypot(q[0] - m[0], q[1] - m[1]))[0];
}

export class Board {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.symbols = false; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.reset(); }
  reset() { this.L = this.s = null; this.sel = -1; this.pos = new Map(); this.parts = []; this.ghosts = []; this.pops = []; this.born = new Map(); this.shake = 0; this.dirty = true; this.aim = false; }
  load(L, s) {
    this.reset(); this.L = L; this.s = s;
    const wall = new Set((L.walls || []).map(p => p.join())); this.floor = [];
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (!wall.has(x + ',' + y)) this.floor.push([x, y]);
    this.loops = trace(this.floor); this.intro = performance.now(); this.fit();
  }
  fit(maxW = this.maxW, maxH = this.maxH) {
    this.maxW = maxW; this.maxH = maxH; if (!this.L || !maxW) return;
    const pad = .62, u = Math.max(18, Math.floor(Math.min(maxW / (this.L.w + pad * 2), maxH / (this.L.h + pad * 2), 84)));
    this.u = u; this.pad = pad * u; this.dpr = Math.min(3, devicePixelRatio || 1);
    const W = Math.round(this.L.w * u + this.pad * 2), H = Math.round(this.L.h * u + this.pad * 2);
    this.cv.width = W * this.dpr; this.cv.height = H * this.dpr; this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px'; this.dirty = true;
  }
  /** Pointer position in cells. */
  cell(e) { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left - this.pad) / this.u, (e.clientY - r.top - this.pad) / this.u]; }
  hit([x, y], slack = .3) {
    let best = -1, near = slack;
    this.L.blocks.forEach((b, i) => { if (!E.active(this.s, i)) return; for (const [cx, cy] of b.s) { const dx = Math.max(this.s.x[i] + cx - x, 0, x - this.s.x[i] - cx - 1), dy = Math.max(this.s.y[i] + cy - y, 0, y - this.s.y[i] - cy - 1), d = Math.hypot(dx, dy); if (d < near) { near = d; best = i; } } });
    return best;
  }
  place(i, x, y) { this.pos.set(i, [x, y]); this.dirty = true; }
  at(i) { return this.pos.get(i) || [this.s.x[i], this.s.y[i]]; }
  burst(x, y, col, n = 16, power = 1) {
    if (this.calm) n = Math.min(n, 4);
    for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = (1 + Math.random() * 4) * power; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2 * power, r: .05 + Math.random() * .1, c: col === -1 ? COLORS[k % 8].c : tint(col).c, t: 0, life: .5 + Math.random() * .4, spin: Math.random() * 6 }); }
    this.dirty = true;
  }
  exit(i, col, dir) {
    const [x, y] = this.at(i), b = this.L.blocks[i], [dx, dy] = E.DIR[dir], [w, h] = E.size(b);
    this.ghosts.push({ b, col, x, y, dx, dy, t: 0, len: dx ? w : h, dir }); this.pos.delete(i);
    this.burst(x + w / 2 + dx * w / 2, y + h / 2 + dy * h / 2, col, 10 + b.s.length * 4); this.dirty = true;
  }
  pop(text, x, y, big) { this.pops.push({ text, x, y, t: 0, big }); this.dirty = true; }

  frame(now) {
    const dt = Math.min(.05, (now - (this.last || now)) / 1000); this.last = now;
    if (!this.L) return;
    const s = this.s; let live = now - this.intro < 700;
    for (const [i, p] of this.pos) {
      if (i === this.dragging || this.dragging !== undefined && E.group(this.L, s, this.dragging).includes(i)) { live = true; continue; }
      const k = this.calm ? 1 : 1 - Math.pow(.000001, dt); p[0] += (s.x[i] - p[0]) * k; p[1] += (s.y[i] - p[1]) * k; live = true;
      if (Math.abs(p[0] - s.x[i]) + Math.abs(p[1] - s.y[i]) < .01) this.pos.delete(i);
    }
    for (const a of [this.parts, this.ghosts, this.pops]) for (let k = a.length; k--;) { const q = a[k]; q.t += dt; live = true; if (q.t > (q.life || (a === this.ghosts ? .3 : 1))) a.splice(k, 1); }
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 9 * dt; }
    for (const [i, t] of this.born) if (now - t > 400) this.born.delete(i); else live = true;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.5); live = true; }
    if (live || this.dirty || this.aim) { this.dirty = false; this.draw(now); if (live) this.dirty = true; }
  }

  draw(now) {
    const { g, L, s, u, pad } = this, dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    const j = this.calm ? 0 : this.shake * u * .15; g.translate(pad + (Math.random() - .5) * j, pad + (Math.random() - .5) * j);
    const P = (inset, r, dy = 0) => { const p = new Path2D(); outline(p, this.loops, u, inset, r, 0, dy); return p; };
    // Frame
    const F = u * .34;
    g.fillStyle = '#0a1030'; g.fill(P(-F, u * .4, u * .12), 'evenodd');
    const fr = g.createLinearGradient(0, -F, 0, L.h * u + F); fr.addColorStop(0, '#5b6cae'); fr.addColorStop(1, '#35427c'); g.fillStyle = fr; g.fill(P(-F, u * .4), 'evenodd');
    g.strokeStyle = '#a9b8f255'; g.lineWidth = u * .04; g.stroke(P(-F + u * .03, u * .38));
    const floor = P(-u * .02, u * .12); g.fillStyle = '#1b2348'; g.fill(floor, 'evenodd');
    for (const [x, y] of this.floor) { g.fillStyle = (x + y) % 2 ? '#262f5c' : '#2b3566'; g.beginPath(); g.roundRect(x * u + u * .03, y * u + u * .03, u * .94, u * .94, u * .12); g.fill(); }
    this.features(now);
    L.doors.forEach((D, d) => this.door(D, d, now));
    // Blocks, back to front; the held one last.
    const order = L.blocks.map((_, i) => i).filter(i => E.active(s, i)).sort((a, b) => (a === this.sel) - (b === this.sel) || this.at(a)[1] - this.at(b)[1]);
    for (const i of order) this.block(i, now);
    this.links();
    for (const q of this.ghosts) {
      const k = q.t / .3, e = k * k, sp = brick(q.b, q.col, u, dpr, false, q.col === -1), [w, h] = E.size(q.b);
      g.save(); g.beginPath();
      const far = 50 * u; // clip at the door line so the brick slides into the slot
      if (q.dx > 0) g.rect(-far, -far, far + (q.x + w) * u + F, 2 * far); else if (q.dx < 0) g.rect(q.x * u - F, -far, 2 * far, 2 * far); else if (q.dy > 0) g.rect(-far, -far, 2 * far, far + (q.y + h) * u + F); else g.rect(-far, q.y * u - F, 2 * far, 2 * far);
      g.clip(); g.drawImage(sp.cv, (q.x + q.dx * e * (q.len + .4)) * u - sp.pad, (q.y + q.dy * e * (q.len + .4)) * u - sp.pad, sp.cv.width / dpr, sp.cv.height / dpr); g.restore();
    }
    for (const q of this.parts) { g.save(); g.globalAlpha = 1 - q.t / q.life; g.translate(q.x * u, q.y * u); g.rotate(q.spin + q.t * 8); g.fillStyle = q.c; g.beginPath(); g.roundRect(-q.r * u, -q.r * u, q.r * 2 * u, q.r * 2 * u, q.r * u * .4); g.fill(); g.restore(); }
    for (const q of this.pops) { g.save(); g.globalAlpha = Math.min(1, (1 - q.t) * 2); const z = (q.big ? .8 : .5) * u * Math.min(1, .5 + q.t * 5); g.font = `900 ${z}px ui-rounded,system-ui,sans-serif`; g.textAlign = 'center'; g.lineWidth = z * .25; g.lineJoin = 'round'; g.strokeStyle = '#2a1258'; const X = Math.max(1, Math.min(L.w - 1, q.x)) * u, Y = (Math.max(.6, q.y) - q.t * .8) * u; g.strokeText(q.text, X, Y); g.fillStyle = '#ffe25a'; g.fillText(q.text, X, Y); g.restore(); }
  }

  features(now) {
    const { g, L, s, u } = this, cellBox = (x, y, m, r = .14) => { g.beginPath(); g.roundRect((x + m) * u, (y + m) * u, (1 - 2 * m) * u, (1 - 2 * m) * u, r * u); };
    for (const [x, y, c] of L.paths || []) { g.fillStyle = tint(c).c + '77'; cellBox(x, y, .04); g.fill(); g.strokeStyle = tint(c).hi; g.lineWidth = u * .05; g.setLineDash([u * .14, u * .1]); cellBox(x, y, .1); g.stroke(); g.setLineDash([]); if (this.symbols) glyph(g, 'sym', (x + .5) * u, (y + .5) * u, u * .25, 0, c); }
    for (const [x, y, p] of L.bars || []) {
      const shut = E.barShut(s, p); g.fillStyle = shut ? '#c4354a' : '#25304f'; cellBox(x, y, .06); g.fill(); g.strokeStyle = shut ? '#ffd2d8' : '#57c98a'; g.lineWidth = u * .05; g.stroke();
      if (shut) { g.save(); cellBox(x, y, .08); g.clip(); g.strokeStyle = '#ffffffcc'; g.lineWidth = u * .11; for (let k = -1; k < 3; k++) { g.beginPath(); g.moveTo((x + k * .4) * u, (y + 1) * u); g.lineTo((x + k * .4 + .8) * u, y * u); g.stroke(); } g.restore(); }
      else { g.strokeStyle = '#57c98a'; g.lineWidth = u * .07; g.lineCap = 'round'; g.beginPath(); g.moveTo((x + .32) * u, (y + .52) * u); g.lineTo((x + .45) * u, (y + .65) * u); g.lineTo((x + .7) * u, (y + .36) * u); g.stroke(); }
    }
    L.doors.forEach((D, d) => { if (!D.plate) return; const [x, y] = D.plate, down = E.plateDown(L, s, d), T = tint(E.doorColor(L, s, d)); g.fillStyle = '#10173a'; cellBox(x, y, .08); g.fill(); g.fillStyle = down ? T.hi : T.c; g.beginPath(); g.arc((x + .5) * u, (y + .5 + (down ? .03 : -.03)) * u, u * .3, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = u * .05; g.stroke(); });
    const lifts = new Map(); L.blocks.forEach((b, i) => { if (b.lift && s.st[i] === E.WAITING) { if (!lifts.has(b.lift)) lifts.set(b.lift, []); lifts.get(b.lift).push(b); } });
    this.lifts = lifts;
    for (const q of lifts.values()) { const [w, h] = E.size(q[0]); g.fillStyle = '#0c1230'; g.strokeStyle = '#ffc933'; g.lineWidth = u * .06; g.setLineDash([u * .2, u * .12]); g.beginPath(); g.roundRect((q[0].x + .04) * u, (q[0].y + .04) * u, (w - .08) * u, (h - .08) * u, u * .12); g.fill(); g.stroke(); g.setLineDash([]); }
    (L.ivy || []).forEach(([x, y], i) => {
      if (i < s.cleared) return; g.fillStyle = '#123f2a'; cellBox(x, y, .02); g.fill();
      for (let k = 0; k < 7; k++) { const a = k * 2.4 + i, r = k ? .27 : 0; g.fillStyle = k % 2 ? '#35b75a' : '#259447'; g.beginPath(); g.ellipse((x + .5 + Math.cos(a) * r) * u, (y + .5 + Math.sin(a) * r) * u, u * .22, u * .13, a, 0, TAU); g.fill(); }
      if (i === s.cleared) { g.fillStyle = '#ff8ac2'; g.beginPath(); g.arc((x + .5) * u, (y + .5) * u, u * .12, 0, TAU); g.fill(); }
    });
    for (const [x, y, c] of L.boxes || []) {
      if (!E.boxShut(L, s, c)) continue; const T = tint(c); g.fillStyle = T.lo; cellBox(x, y, .03); g.fill(); g.fillStyle = T.c; g.beginPath(); g.roundRect((x + .05) * u, (y + .02) * u, u * .9, u * .84, u * .1); g.fill();
      g.strokeStyle = '#ffffffa0'; g.lineWidth = u * .07; g.strokeRect((x + .16) * u, (y + .13) * u, u * .68, u * .62); g.beginPath(); g.moveTo((x + .16) * u, (y + .13) * u); g.lineTo((x + .84) * u, (y + .75) * u); g.moveTo((x + .84) * u, (y + .13) * u); g.lineTo((x + .16) * u, (y + .75) * u); g.stroke(); if (this.symbols) glyph(g, 'sym', (x + .5) * u, (y + .45) * u, u * .25, 0, c);
    }
  }

  door(D, d, now) {
    const { g, L, s, u } = this, col = E.doorColor(L, s, d), T = col === -2 ? STONE : tint(col), F = u * .34;
    g.save(); g.translate(D.x * u, D.y * u);
    // Work in a frame where the door runs along +x and "outside" is -y.
    if (D.d === 'b') { g.translate(D.n * u, u); g.rotate(Math.PI); } else if (D.d === 'l') { g.translate(0, D.n * u); g.rotate(-Math.PI / 2); } else if (D.d === 'r') { g.translate(u, 0); g.rotate(Math.PI / 2); }
    const w = D.n * u, open = E.doorOpen(L, s, d), m = u * .04;
    g.fillStyle = T.lo; g.beginPath(); g.roundRect(m, -F - u * .08, w - 2 * m, F + u * .1, u * .1); g.fill();
    const f = g.createLinearGradient(0, -F, 0, 0); f.addColorStop(0, T.hi); f.addColorStop(.35, T.c); f.addColorStop(1, T.c); g.fillStyle = f; g.beginPath(); g.roundRect(m, -F - u * .04, w - 2 * m, F, u * .09); g.fill();
    const mid = -F / 2 - u * .04;
    if (open) { g.strokeStyle = '#ffffffd0'; g.lineWidth = u * .055; g.lineCap = g.lineJoin = 'round'; for (let k = 0; k < D.n; k++) { const x = (k + .5) * u; if (D.star || this.symbols) break; g.beginPath(); g.moveTo(x - u * .11, mid + u * .05); g.lineTo(x, mid - u * .06); g.lineTo(x + u * .11, mid + u * .05); g.stroke(); } }
    if (Array.isArray(D.c)) D.c.slice(E.queueAt(L, s, d) + 1, E.queueAt(L, s, d) + 7).forEach((c, k) => { g.fillStyle = tint(c).c; g.strokeStyle = '#fff'; g.lineWidth = u * .025; g.beginPath(); g.arc(w / 2 + (k - (Math.min(6, D.c.length - E.queueAt(L, s, d) - 1) - 1) / 2) * u * .23, -F - u * .15, u * .09, 0, TAU); g.fill(); g.stroke(); });
    if (D.alt !== undefined) { const o = tint(s.cleared % 2 ? D.c : D.alt); g.fillStyle = o.c; g.strokeStyle = '#fff'; g.lineWidth = u * .03; g.beginPath(); g.roundRect(w * .22, -F - u * .17, w * .56, u * .13, u * .06); g.fill(); g.stroke(); }
    const up = (x, y, fn) => { g.save(); g.translate(x, y); g.rotate({ t: 0, b: Math.PI, l: Math.PI / 2, r: -Math.PI / 2 }[D.d]); fn(); g.restore(); };
    if (this.symbols && col >= 0) for (let k = 0; k < D.n; k++) up((k + .5) * u, mid, () => glyph(g, 'sym', 0, 0, u * .2, 0, col));
    if (D.star) for (let k = 0; k < D.n; k++) up((k + .5) * u, mid, () => glyph(g, 'star', 0, 0, u * .19));
    const ice = E.doorIce(L, s, d), keys = E.doorKeys(L, s, d);
    if (ice) { g.fillStyle = '#d5f4ffc8'; g.strokeStyle = '#fff'; g.lineWidth = u * .04; g.beginPath(); g.roundRect(0, -F - u * .08, w, F + u * .1, u * .1); g.fill(); g.stroke(); up(w / 2, mid, () => glyph(g, 'num', 0, 0, u * .3, ice)); }
    if (keys) { g.strokeStyle = '#2b3350'; g.lineWidth = u * .16; g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke(); g.strokeStyle = '#d2daee'; g.lineWidth = u * .08; g.setLineDash([u * .13, u * .06]); g.stroke(); g.setLineDash([]); up(w / 2, mid, () => glyph(g, 'lock', 0, 0, u * .3, keys)); }
    if (D.shut || D.plate) {
      const shut = D.shut ? E.doorShut(L, s, d) : !E.plateDown(L, s, d);
      if (shut) { g.fillStyle = '#39415f'; g.beginPath(); g.roundRect(m + u * .06, -F + u * .03, w - 2 * m - u * .12, F - u * .1, u * .05); g.fill(); g.strokeStyle = '#8b97bf'; g.lineWidth = u * .05; for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(u * .15, -F + k * F / 3 - u * .02); g.lineTo(w - u * .15, -F + k * F / 3 - u * .02); g.stroke(); } g.fillStyle = T.c; g.strokeStyle = '#fff'; g.lineWidth = u * .03; g.beginPath(); g.arc(w / 2, mid, u * .13, 0, TAU); g.fill(); g.stroke(); }
      for (const x of [0, w]) { g.fillStyle = shut ? '#ff5468' : '#4ee08a'; g.strokeStyle = '#141a33'; g.lineWidth = u * .04; g.beginPath(); g.arc(x, mid, u * .09, 0, TAU); g.fill(); g.stroke(); }
    }
    g.restore();
  }

  block(i, now) {
    const { g, L, s, u, dpr } = this, b = L.blocks[i], [x, y] = this.at(i), col = E.color(L, s, i), [w, h] = E.size(b), crate = E.crateLeft(L, s, i);
    g.save(); g.translate(x * u, y * u);
    let z = 1; const born = this.born.get(i), held = this.dragging !== undefined && E.group(L, s, this.dragging).includes(i);
    if (born) z = Math.min(1, (now - born) / 260); else { const t = (now - this.intro - (x + y) * 25) / 260; if (t < 1 && !this.calm) z = Math.max(0, t); }
    z = z < 1 ? z * (1 + .35 * (1 - z)) : held ? 1.03 : 1;
    if (z !== 1) { g.translate(w * u / 2, h * u / 2); g.scale(z, z); g.translate(-w * u / 2, -h * u / 2); }
    const sp = brick(b, crate ? -3 : col, u, dpr, !!b.stone, col === -1, !s.peel[i] && !crate ? b.inner : undefined);
    if (held) { g.shadowColor = '#0009'; g.shadowBlur = u * .3 * dpr; g.shadowOffsetY = u * .14 * dpr; }
    g.drawImage(sp.cv, -sp.pad, -sp.pad, sp.cv.width / dpr, sp.cv.height / dpr); g.shadowColor = 'transparent';
    const shape = (inset = u * .035) => { const p = new Path2D(); outline(p, trace(b.s), u, inset, u * .2, 0, -u * .07); return p; };
    const [ax, ay] = anchor(b), X = ax * u, Y = ay * u - u * .07, R = u * .36;
    if (crate) {
      const p = shape(); g.save(); g.clip(p); g.fillStyle = '#a8703a'; g.fillRect(0, -u, w * u, (h + 2) * u); g.strokeStyle = '#6f4319'; g.lineWidth = u * .05;
      for (let k = 0; k < h * 3; k++) { g.beginPath(); g.moveTo(0, k * u / 3); g.lineTo(w * u, k * u / 3); g.stroke(); } g.restore(); g.strokeStyle = '#d79a59'; g.lineWidth = u * .1; g.stroke(shape(u * .1)); g.strokeStyle = '#5b3513'; g.lineWidth = u * .03; g.stroke(p); glyph(g, 'num', X, Y, R, '?' + crate);
    }
    const ice = E.iceLeft(L, s, i), chain = E.chainLeft(L, s, i);
    if (this.symbols && !crate && !b.stone && col >= 0) for (const [cx, cy] of b.s) if (Math.hypot(cx + .5 - ax, cy + .5 - ay) > .8 || (!b.ax && !b.key && !b.sci && !b.bomb && !b.tnt && !b.time && !b.star && !ice && !chain && b.alt === undefined)) glyph(g, 'sym', (cx + .5) * u, (cy + .43) * u, u * .26, 0, b.inner !== undefined && !s.peel[i] ? b.inner : col);
    if (b.ax) glyph(g, b.ax, X, Y, Math.min(R * 1.15, u * .46));
    if (b.star) glyph(g, 'star', X, Y, R);
    if (b.key) glyph(g, 'key', X, Y, R);
    if (b.sci) glyph(g, 'sci', X, Y, R);
    if (b.time) glyph(g, 'time', X, Y, R, b.time);
    if (b.alt !== undefined && col !== -1) glyph(g, 'swap', X, Y, R, 0, col === b.c ? b.alt : b.c);
    if (b.bomb) glyph(g, 'bomb', X, Y, R * 1.05, Math.max(0, Math.ceil(b.bomb - (this.elapsed || 0))));
    if (b.tnt) glyph(g, 'tnt', X, Y, R, E.tntLeft(L, s, i));
    if (b.rope !== undefined && E.roped(L, s, i)) {
      const T = tint(b.rope); g.save(); g.clip(shape()); for (const [c, lw] of [['#fff', .2], [T.c, .14]]) { g.strokeStyle = c; g.lineWidth = u * lw; for (const [cx, cy] of b.s) { g.beginPath(); g.moveTo(cx * u, (cy + .1) * u); g.lineTo((cx + 1) * u, (cy + .8) * u); g.moveTo(cx * u, (cy + .8) * u); g.lineTo((cx + 1) * u, (cy + .1) * u); g.stroke(); } } g.restore();
      g.fillStyle = T.c; g.strokeStyle = '#fff'; g.lineWidth = u * .05; g.beginPath(); g.arc(X, Y, u * .2, 0, TAU); g.fill(); g.stroke(); glyph(g, 'sci', X, Y, u * .15);
    }
    if (chain) { g.save(); g.clip(shape()); g.lineCap = 'round'; for (const [c, lw, ds] of [['#1c2440', .2, 0], ['#cfd8ec', .11, 1]]) { g.strokeStyle = c; g.lineWidth = u * lw; g.setLineDash(ds ? [u * .1, u * .15] : []); g.beginPath(); g.moveTo(0, 0); g.lineTo(w * u, h * u); g.moveTo(w * u, 0); g.lineTo(0, h * u); g.stroke(); } g.restore(); glyph(g, 'lock', X, Y, R, chain); }
    if (ice) { const p = shape(u * .02); g.save(); g.clip(p); const f = g.createLinearGradient(0, 0, w * u, h * u); f.addColorStop(0, '#f2fcffa8'); f.addColorStop(.5, '#a9e4ff66'); f.addColorStop(1, '#d9f5ff90'); g.fillStyle = f; g.fillRect(-u, -u, (w + 2) * u, (h + 2) * u); g.strokeStyle = '#ffffffd0'; g.lineWidth = u * .035; for (const [cx, cy] of b.s) { g.beginPath(); g.moveTo((cx + .1) * u, (cy + .25) * u); g.lineTo((cx + .35) * u, (cy + .1) * u); g.moveTo((cx + .6) * u, (cy + .9) * u); g.lineTo((cx + .72) * u, (cy + .7) * u); g.lineTo((cx + .92) * u, (cy + .66) * u); g.stroke(); } g.restore(); g.strokeStyle = '#fff'; g.lineWidth = u * .05; g.stroke(p); glyph(g, 'num', X, Y, R, ice); }
    if (b.curtain && !s.cut[i]) { const shut = E.curtainShut(L, s, i), p = shape(); g.save(); g.clip(p); const hh = shut ? h * u : u * .2; for (let k = 0; k < w * 4; k++) { g.fillStyle = k % 2 ? '#7a1f3d' : '#a62d55'; g.fillRect(k * u / 4, -u * .1, u / 4 + 1, hh); } g.fillStyle = '#ffd24a'; g.fillRect(0, hh - u * .16, w * u, u * .06); g.restore(); if (shut) glyph(g, 'sym', X, Y, R, 0, col < 0 ? 2 : col); if (shut) { g.fillStyle = tint(col).c; g.strokeStyle = '#fff'; g.lineWidth = u * .05; g.beginPath(); g.arc(X, Y, u * .2, 0, TAU); g.fill(); g.stroke(); } }
    if (this.lifts) { const q = b.lift || L.blocks.some(o => o.lift && o.x === b.x && o.y === b.y) ? [...this.lifts.values()].find(a => a[0].x === s.x[i] && a[0].y === s.y[i]) : null; if (q) { const px = w * u - u * .2, py = h * u - u * .26; g.fillStyle = '#101833'; g.strokeStyle = '#ffc933'; g.lineWidth = u * .05; g.beginPath(); g.arc(px, py, u * .19, 0, TAU); g.fill(); g.stroke(); glyph(g, 'num', px, py, u * .18, '+' + q.length); } }
    if (i === this.sel || this.aim) { g.strokeStyle = this.aim ? `rgba(255,226,90,${.5 + .5 * Math.sin(now / 160)})` : '#fff'; g.lineWidth = u * .06; g.stroke(shape(0)); }
    g.restore();
  }
  links() {
    const { g, L, s, u } = this;
    for (let i = 0; i < L.blocks.length; i++) for (let j = i + 1; j < L.blocks.length; j++) {
      const a = L.blocks[i], b = L.blocks[j]; if (!a.link || a.link !== b.link || !E.active(s, i) || !E.active(s, j)) continue;
      const [ax, ay] = this.at(i), [bx, by] = this.at(j);
      out: for (const [x, y] of a.s) for (const [p, q] of b.s) {
        const dx = bx + p - ax - x, dy = by + q - ay - y; if (Math.abs(Math.abs(dx) + Math.abs(dy) - 1) > .05) continue;
        const mx = (ax + x + .5 + dx / 2) * u, my = (ay + y + .43 + dy / 2) * u; g.save(); g.translate(mx, my); if (Math.abs(dy) > .5) g.rotate(Math.PI / 2);
        g.fillStyle = '#e8edf8'; g.strokeStyle = '#1b2345'; g.lineWidth = u * .05; g.beginPath(); g.roundRect(-u * .32, -u * .13, u * .64, u * .26, u * .13); g.fill(); g.stroke(); g.fillStyle = '#5b678e'; for (const k of [-1, 1]) { g.beginPath(); g.arc(k * u * .19, 0, u * .06, 0, TAU); g.fill(); } g.restore(); break out;
      }
    }
  }
}
