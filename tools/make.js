// Builds one candidate level from a spec. Everything is original and random-seeded; generate.js keeps the best solvable ones.
import * as E from '../src/engine.js';
import { solve } from '../src/solver.js';

/** Obstacles in the order the campaign introduces them: [level, id]. */
export const INTRO = [
  [6, 'arrow'], [11, 'ice'], [17, 'layer'], [23, 'star'], [29, 'chain'], [35, 'link'], [41, 'icedoor'], [47, 'shutter'],
  [53, 'rope'], [59, 'bomb'], [65, 'time'], [71, 'crate'], [77, 'curtain'], [83, 'switchdoor'], [89, 'ivy'], [95, 'lift'],
  [101, 'lockdoor'], [107, 'queue'], [113, 'tnt'], [119, 'path'], [125, 'barrier'], [131, 'box'], [137, 'chameleon'], [143, 'stone'], [149, 'plate'],
];
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const box = (w, h) => Array.from({ length: w * h }, (_, i) => [i % w, i / w | 0]);
const S = rows => rows.flatMap((r, y) => [...r].flatMap((c, x) => c === '#' ? [[x, y]] : []));
const SHAPES = {
  small: [box(1, 1), box(2, 1), box(1, 2)],
  mid: [box(2, 1), box(1, 2), box(3, 1), box(1, 3), box(2, 2), box(2, 2)],
  ell: [S(['#.', '##']), S(['.#', '##']), S(['##', '#.']), S(['##', '.#'])],
  big: [box(3, 2), box(2, 3), S(['#..', '###']), S(['..#', '###']), S(['#.', '#.', '##']), S(['.#', '.#', '##']), S(['.#.', '###']), S(['###', '.#.']), S(['#.', '##', '#.']), S(['.#', '##', '.#']), S(['##.', '.##']), S(['#.', '##', '.#']), S(['.#.', '###', '.#.']), S(['#..', '#..', '###']), S(['###', '#..', '#..']), box(4, 1), box(1, 4)],
};

function outline(w, h, r, fancy) {
  const walls = [], add = (x, y) => { for (const X of new Set([x, w - 1 - x])) walls.push([X, y]); };
  const kind = fancy ? Math.floor(r() * 9) : 0;
  if (kind === 1) { add(0, 0); add(0, h - 1); }
  if (kind === 2) { add(0, h >> 1); add(0, (h >> 1) - 1); }
  if (kind === 3) { add(0, 0); add(0, 1); }
  if (kind === 4) { add(0, h - 1); add(0, h - 2); }
  if (kind === 5 && w > 5) { add((w - 1) >> 1, h >> 1); }
  if (kind === 6 && w > 6) { add(2, 2); add(2, h - 3); }
  if (kind === 7) { add((w - 1) >> 1, 0); }
  if (kind === 8) { add((w - 1) >> 1, h - 1); add(0, 0); }
  const seen = new Set();
  return walls.filter(([x, y]) => !seen.has(x + ',' + y) && seen.add(x + ',' + y));
}

export function candidate(spec, r) {
  const pick = a => a[Math.floor(r() * a.length)], int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const { w, h, feats } = spec, has = f => feats.includes(f);
  const L = { w, h, walls: outline(w, h, r, spec.fancy), doors: [], blocks: [] };
  const wall = new Set(L.walls.map(p => p.join()));
  const solid = (x, y) => x < 0 || y < 0 || x >= w || y >= h || wall.has(x + ',' + y);
  // --- doors on outward-facing edges
  const palette = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => r() - .5);
  const spots = [];
  for (const d of 'tblr') {
    const [dx, dy] = E.DIR[d], vert = d === 't' || d === 'b';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const n of [1, 2, 2, 3, 3]) {
      let ok = true;
      for (let k = 0; k < n && ok; k++) {
        const cx = x + (vert ? k : 0), cy = y + (vert ? 0 : k);
        if (solid(cx, cy)) ok = false;
        for (let q = 1; q <= 9 && ok; q++) { const X = cx + dx * q, Y = cy + dy * q; if (X < 0 || Y < 0 || X >= w || Y >= h) break; if (!solid(X, Y)) ok = false; }
      }
      if (ok) spots.push({ x, y, d, n });
    }
  }
  const used = new Set();
  const edge = D => Array.from({ length: D.n }, (_, k) => D.d + (D.d === 't' || D.d === 'b' ? D.x + k : D.y + k));
  const perSide = { t: 0, b: 0, l: 0, r: 0 };
  for (let tries = 0; L.doors.length < spec.doors && tries < 200; tries++) {
    const D = pick(spots), es = edge(D);
    if (es.some(e => used.has(e)) || perSide[D.d] > spec.doors / 3) continue;
    es.forEach(e => used.add(e)); perSide[D.d]++;
    L.doors.push({ ...D, c: palette[L.doors.length] });
    // Pair it with its mirror image so boards look composed rather than scattered.
    if (!spec.mirror || L.doors.length >= spec.doors) continue;
    const M = { ...D, d: { l: 'r', r: 'l' }[D.d] || D.d, x: D.d === 't' || D.d === 'b' ? w - D.x - D.n : w - 1 - D.x }, ms = edge(M);
    if (ms.some(e => used.has(e))) continue;
    ms.forEach(e => used.add(e)); perSide[M.d]++; L.doors.push({ ...M, c: palette[L.doors.length] });
  }
  if (L.doors.length < 2) return null;
  if (!L.doors.some(d => d.n > 1)) return null;
  if (has('star')) { if (L.doors.length < 3) return null; L.doors[1].c = L.doors[0].c; L.doors[0].star = 1; }
  if (has('switchdoor')) { const i = L.doors.length - 1, o = int(0, i - 1); L.doors[i].alt = L.doors[o].c; if (L.doors[i].alt === L.doors[i].c) return null; }

  const occ = new Set(wall);
  const freeCells = () => box(w, h).filter(([x, y]) => !occ.has(x + ',' + y));
  if (has('box')) { L.boxes = []; const c = pick(L.doors).c; for (let k = int(1, 2); k--;) { const p = pick(freeCells()); L.boxes.push([...p, c]); occ.add(p.join()); } }
  if (has('ivy')) {
    let p = pick(freeCells()); L.ivy = [];
    for (let k = int(3, 5); k-- && p;) {
      L.ivy.push(p); occ.add(p.join());
      const [x, y] = p; p = pick([[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => !solid(a, b) && !occ.has(a + ',' + b)));
    }
    L.ivy.reverse();
  }
  const cells = w * h - wall.size, goal = Math.round(cells * spec.fill);
  let filled = 0;
  const fitsDoor = (s, c, star) => L.doors.some(D => (D.c === c || D.alt === c) && (!star || D.star) && (D.d === 't' || D.d === 'b' ? E.size({ s })[0] : E.size({ s })[1]) <= D.n);
  const put = (s, extra = {}, at) => {
    const [bw, bh] = E.size({ s });
    const x = at ? at[0] : int(0, w - bw), y = at ? at[1] : int(0, h - bh);
    if (s.some(([a, b]) => occ.has((x + a) + ',' + (y + b)) || solid(x + a, y + b))) return null;
    const b = { x, y, c: 0, s, ...extra };
    s.forEach(([a, b]) => occ.add((x + a) + ',' + (y + b))); filled += s.length; L.blocks.push(b); return b;
  };
  const colorFor = (s, star) => { const o = [...new Set(L.doors.flatMap(D => D.alt === undefined ? [D.c] : [D.c, D.alt]))].filter(c => fitsDoor(s, c, star)); return o.length ? pick(o) : null; };
  if (has('lift')) for (let id = 1; id <= (spec.fill > .7 && r() < .4 ? 2 : 1); id++) {
    const s = pick([box(2, 2), box(2, 1), box(1, 2), box(2, 2)]); let b;
    for (let t = 0; t < 40 && !b; t++) b = put(s, {});
    if (!b || (b.c = colorFor(s)) === null) return null;
    for (let k = int(1, 3); k--;) { const q = r() < .6 ? s : pick([box(1, 1), box(1, 2), box(2, 1)].filter(z => z.every(c => s.some(o => o.join() === c.join())))); const c = colorFor(q); if (c === null) return null; L.blocks.push({ x: b.x, y: b.y, c, s: q, lift: id }); }
  }
  if (has('stone')) for (let k = int(1, 2); k--;) for (let t = 0; t < 30; t++) if (put(pick(SHAPES.small), { stone: 1, c: -3 })) break;
  if (has('star')) { const s = pick(SHAPES.mid.filter(z => fitsDoor(z, L.doors[0].c, true))) || box(1, 1); if (!fitsDoor(s, L.doors[0].c, true)) return null; for (let t = 0; t < 30; t++) if (put(s, { c: L.doors[0].c, star: 1 })) break; }
  for (let t = 0; t < 900 && filled < goal; t++) {
    const kind = t > 600 ? 'small' : r() < spec.big ? 'big' : r() < spec.ell ? 'ell' : r() < .8 ? 'mid' : 'small', s = pick(SHAPES[kind]);
    if (filled + s.length > goal + 1) continue;
    const c = colorFor(s); if (c === null) continue;
    const b = put(s, { c }); if (!b || !spec.mirror || t > 750) continue;
    const [bw] = E.size({ s }), mx = w - bw - b.x; if (mx === b.x) continue;
    const m = s.map(([x, y]) => [bw - 1 - x, y]).sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    const mc = r() < .55 && fitsDoor(m, c) ? c : colorFor(m); if (mc !== null) put(m, { c: mc }, [mx, b.y]);
  }
  if (filled < goal - 2) return null;
  // Drop doors nothing uses.
  L.doors = L.doors.filter(D => D.star || L.blocks.some(b => b.c === D.c || b.c === D.alt));
  if (L.doors.length < (spec.doors < 5 ? spec.doors : 3)) return null;

  // --- traits
  const n = L.blocks.length, plain = (more = () => true) => {
    const o = L.blocks.filter(b => !b.stone && !b.lift && !b.busy && more(b));
    if (!o.length) return null; const b = pick(o); b.busy = 1; return b;
  };
  const doorFree = (more = () => true) => { const o = L.doors.filter(D => !D.busy && more(D)); if (!o.length) return null; const D = pick(o); D.busy = 1; return D; };
  const count = f => feats.filter(x => x === f).length;
  for (let k = 0; k < count('arrow') * spec.arrows; k++) { const b = plain(); if (!b) break; const sides = L.doors.filter(D => D.c === b.c || D.alt === b.c).map(D => D.d === 't' || D.d === 'b' ? 'y' : 'x'); b.ax = pick(sides); }
  const need = [];
  const want = (f, fn) => { if (has(f)) need.push(fn()); };
  want('ice', () => { let ok = 0; for (let k = int(1, 1 + (n > 9) + (n > 14)); k--;) { const b = plain(); if (b) { b.ice = int(2, Math.max(2, Math.min(9, n * .55 | 0))); ok = 1; } } return ok; });
  want('layer', () => { let ok = 0; for (let k = int(1, n > 10 ? 3 : 2); k--;) { const b = plain(); if (!b) break; const o = [...new Set(L.doors.map(D => D.c))].filter(c => c !== b.c && fitsDoor(b.s, c)); if (o.length) { b.inner = pick(o); ok = 1; } } return ok; });
  want('chain', () => { const b = plain(); if (!b) return 0; b.chain = int(1, n > 9 ? 3 : 2); for (let k = b.chain; k--;) { const q = plain(); if (!q) return 0; q.key = 1; } return 1; });
  want('link', () => {
    const touch = (a, b) => a.s.some(([x, y]) => b.s.some(([u, v]) => Math.abs(a.x + x - b.x - u) + Math.abs(a.y + y - b.y - v) === 1));
    let made = 0;
    for (let k = int(1, n > 10 ? 2 : 1); k--;) { const a = plain(q => !q.ax); if (!a) break; const b = plain(q => q !== a && !q.ax && q.c !== a.c && touch(a, q)); if (b) a.link = b.link = ++made; }
    return made;
  });
  want('icedoor', () => { const D = doorFree(); if (!D) return 0; D.ice = int(2, Math.max(2, Math.min(9, n * .5 | 0))); return 1; });
  want('shutter', () => { const D = doorFree(); if (!D) return 0; D.shut = int(1, 2); if (n > 9 && r() < .5) { const Q = doorFree(); if (Q) Q.shut = int(1, 2); } return 1; });
  want('rope', () => { const q = plain(); if (!q) return 0; q.sci = 1; let ok = 0; for (let k = int(1, n > 10 ? 3 : 1); k--;) { const b = plain(); if (b) { b.rope = q.c; ok = 1; } } return ok; });
  want('bomb', () => { const b = plain(); if (!b) return 0; b.bomb = 1; return 1; });
  want('tnt', () => { const b = plain(); if (!b) return 0; b.tnt = 99; return 1; });
  want('time', () => { const b = plain(); if (!b) return 0; b.time = pick([10, 15]); return 1; });
  want('crate', () => { let ok = 0; for (let k = int(1, n > 9 ? 3 : 2); k--;) { const b = plain(); if (b) { b.crate = int(2, Math.max(2, Math.min(9, n * .5 | 0))); ok = 1; } } return ok; });
  want('curtain', () => { let ok = 0; for (let k = int(1, 2); k--;) { const b = plain(); if (b) { b.curtain = int(1, 2); ok = 1; } } return ok; });
  want('lockdoor', () => { const D = doorFree(); if (!D) return 0; D.keys = int(1, n > 9 ? 3 : 2); const has = L.blocks.filter(b => b.key).length; for (let k = D.keys - has; k-- > 0;) { const q = plain(b => b.c !== D.c); if (!q) return 0; q.key = 1; } return 1; });
  want('queue', () => {
    const D = doorFree(q => q.alt === undefined && !q.star && L.doors.filter(o => o.c === q.c || o.alt === q.c).length === 1 && L.blocks.filter(b => b.c === q.c).length > 1 && !L.blocks.some(b => b.inner === q.c || b.rope === q.c || (b.sci && b.c === q.c)));
    if (!D || (L.boxes || []).some(b => b[2] === D.c)) return 0;
    const bs = L.blocks.filter(b => b.c === D.c), free = palette.filter(c => !L.doors.some(q => q.c === c || q.alt === c) && !L.blocks.some(b => b.inner === c || b.c === c));
    if (!free.length) return 0; const extra = free[0];
    bs.forEach((b, k) => { if (k % 2) b.c = extra; }); D.c = bs.map(b => b.c).sort(() => r() - .5); return 1;
  });
  want('chameleon', () => { const b = plain(q => !L.doors.some(D => Array.isArray(D.c) && D.c.includes(q.c))); if (!b) return 0; const o = L.doors.filter(D => !Array.isArray(D.c) && D.c !== b.c && fitsDoor(b.s, D.c)); if (!o.length) return 0; b.alt = pick(o).c; return 1; });
  const open = () => pick(freeCells());
  want('path', () => { L.paths = []; const c = pick(L.blocks.filter(b => !b.stone)).c; for (let k = int(2, 3); k--;) { const p = open(); if (p) { L.paths.push([...p, c]); occ.add(p.join()); } } return L.paths.length; });
  want('barrier', () => { L.bars = []; for (let k = int(1, 3); k--;) { const p = open(); if (p) { L.bars.push([...p, int(1, 2)]); occ.add(p.join()); } } return L.bars.length; });
  want('plate', () => { const D = doorFree(); const p = open(); if (!D || !p) return 0; D.plate = p; return 1; });
  if (need.some(x => !x)) return null;
  for (const b of L.blocks) delete b.busy; for (const D of L.doors) delete D.busy;
  if (has('star') && !L.blocks.some(b => b.star)) return null;
  if (has('box') && !L.boxes.every(b => E.boxShut(L, E.start(L), b[2]))) return null;
  for (const k of ['ivy', 'boxes', 'paths', 'bars']) if (L[k] && !L[k].length) delete L[k];
  return L;
}

/** Solve, score, and fill in the clocks. */
export function judge(L, spec) {
  const r = solve(L, spec.search);
  if (!r) return null;
  const drags = r.path.length, shuffles = drags - r.depths.length;
  if (r.first > spec.maxFirst) return null;
  const outs = r.path.filter(p => p[3] >= 0);
  const pace = spec.pace;
  L.blocks.forEach((b, i) => {
    if (b.bomb) b.bomb = Math.ceil((12 + (r.path.findIndex(p => p[3] === i) + 1) * pace * 1.05) / 5) * 5;
    if (b.tnt) b.tnt = outs.findIndex(p => p[3] === i) + 1 + (spec.tier ? 0 : 1);
  });
  L.t = Math.ceil((spec.base + drags * pace) / 5) * 5;
  // Bombs that outlast the clock are decoration.
  if (L.blocks.some(b => b.bomb && b.bomb >= L.t)) return null;
  L.par = drags;
  return { L, path: r.path, score: shuffles, peak: Math.max(...r.depths), drags };
}
