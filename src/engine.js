// Pure game rules. No DOM, no timers: shared by the game, the level generator and the tests.
//
// Level: {w,h,walls:[[x,y]],doors:[],blocks:[],paths:[[x,y,c]],bars:[[x,y,phase]],ivy:[[x,y]],boxes:[[x,y,c]],t}
// Block: {x,y,c,s:[[dx,dy]...], ...traits}. Door: {x,y,d:'t|b|l|r',n,c, ...traits} (x,y = first inside cell).
// Every "clear" (a block, one layer, or one half of a pair leaving) adds 1 to state.cleared,
// which is what ice, crates, shutters, curtains, ivy and the rest count against.

export const DIR = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] };
export const WAITING = 0, ACTIVE = 1, GONE = 2;

export function size(b) {
  let w = 0, h = 0;
  for (const [x, y] of b.s) { if (x >= w) w = x + 1; if (y >= h) h = y + 1; }
  return [w, h];
}

export function start(L) {
  const n = L.blocks.length;
  const s = {
    x: L.blocks.map(b => b.x), y: L.blocks.map(b => b.y),
    st: L.blocks.map(b => (b.lift ? WAITING : ACTIVE)),
    peel: Array(n).fill(0), cut: Array(n).fill(0),   // cut = hammer hits
    dq: L.doors.map(() => 0),
    cleared: 0, keys: 0, sci: 0, rainbow: -1,
  };
  settle(L, s);
  return s;
}
export const clone = s => ({
  ...s, x: s.x.slice(), y: s.y.slice(), st: s.st.slice(), peel: s.peel.slice(), cut: s.cut.slice(), dq: s.dq.slice(),
});
export function key(s) {
  let k = s.cleared + '|' + s.keys + '|' + s.sci + '|' + s.dq.join('') + '|';
  for (let i = 0; i < s.x.length; i++) k += s.st[i] === ACTIVE ? String.fromCharCode(65 + s.x[i] * 16 + s.y[i] + s.peel[i] * 256) : s.st[i] === GONE ? '-' : '+';
  return k;
}

export const active = (s, i) => s.st[i] === ACTIVE;
/** Current color; -1 is a rainbow block, which fits every door. */
export function color(L, s, i) {
  if (s.rainbow === i) return -1;
  const b = L.blocks[i];
  if (s.peel[i]) return b.inner;
  if (b.alt !== undefined && s.cleared % 2) return b.alt;
  return b.c;
}
export const iceLeft = (L, s, i) => Math.max(0, (L.blocks[i].ice || 0) - s.cleared - s.cut[i]);
export const chainLeft = (L, s, i) => Math.max(0, (L.blocks[i].chain || 0) - s.keys - s.cut[i]);
export const roped = (L, s, i) => { const r = L.blocks[i].rope; return r !== undefined && !(s.sci >> r & 1) && !s.cut[i]; };
export const crateLeft = (L, s, i) => Math.max(0, (L.blocks[i].crate || 0) - s.cleared - s.cut[i]);
export const curtainShut = (L, s, i) => { const c = L.blocks[i].curtain; return !!c && !s.cut[i] && (s.cleared + c) % 2 === 0; };
export const tntLeft = (L, s, i) => L.blocks[i].tnt ? L.blocks[i].tnt - s.cleared + s.cut[i] : Infinity;
export const held = (L, s, i) => iceLeft(L, s, i) > 0 || chainLeft(L, s, i) > 0 || roped(L, s, i);

/** Blocks that travel together: the block itself plus its still-attached partner. */
export function group(L, s, i) {
  const k = L.blocks[i].link;
  if (!k) return [i];
  const g = [];
  L.blocks.forEach((b, j) => { if (b.link === k && active(s, j)) g.push(j); });
  return g;
}
export const movable = (L, s, i) => active(s, i) && group(L, s, i).every(j => !held(L, s, j));

const usesColor = (b, c) => b.c === c || b.inner === c || b.alt === c;
export const boxShut = (L, s, c) => L.blocks.some((b, i) => !b.stone && s.st[i] !== GONE && usesColor(b, c));
export const barShut = (s, phase) => (s.cleared + phase) % 2 === 0;

/** 0 = free, 1 = solid, for everything except the blocks in `skip`. */
export function grid(L, s, skip = []) {
  const g = new Uint8Array(L.w * L.h);
  for (const [x, y] of L.walls || []) g[y * L.w + x] = 1;
  if (L.ivy) for (let i = s.cleared; i < L.ivy.length; i++) g[L.ivy[i][1] * L.w + L.ivy[i][0]] = 1;
  if (L.boxes) for (const [x, y, c] of L.boxes) if (boxShut(L, s, c)) g[y * L.w + x] = 1;
  for (let i = 0; i < L.blocks.length; i++) {
    if (s.st[i] !== ACTIVE || skip.includes(i)) continue;
    for (const [cx, cy] of L.blocks[i].s) g[(s.y[i] + cy) * L.w + s.x[i] + cx] = 1;
  }
  return g;
}

/** Can group `g` sit shifted by (dx,dy), arriving from shift (fx,fy)? */
export function fits(L, s, g, occ, dx, dy, fx, fy) {
  for (const i of g) {
    const c = color(L, s, i);
    for (const [cx, cy] of L.blocks[i].s) {
      const x = s.x[i] + cx + dx, y = s.y[i] + cy + dy;
      if (x < 0 || y < 0 || x >= L.w || y >= L.h || occ[y * L.w + x]) return false;
      if (L.paths && c !== -1) for (const p of L.paths) if (p[0] === x && p[1] === y && p[2] !== c) return false;
      if (L.bars) for (const p of L.bars) {
        if (p[0] !== x || p[1] !== y || !barShut(s, p[2])) continue;
        // A block already standing on a barrier may stay or leave, never enter.
        const was = g.some(j => L.blocks[j].s.some(([qx, qy]) => s.x[j] + qx + fx === x && s.y[j] + qy + fy === y));
        if (!was) return false;
      }
    }
  }
  return true;
}
export function axisOf(L, s, g) {
  let ax = '';
  for (const i of g) { const a = L.blocks[i].ax; if (a) ax = ax && ax !== a ? 'none' : a; }
  return ax;
}

/** Position in a queue door's list, passing over colors that no remaining block can supply (boosters may have removed them). */
export function queueAt(L, s, d) {
  const q = L.doors[d].c;
  let k = s.dq[d];
  while (k < q.length && !L.blocks.some((b, i) => !b.stone && s.st[i] !== GONE && s.rainbow !== i && usesColor(b, q[k]))) k++;
  return k;
}
export function doorColor(L, s, d) {
  const door = L.doors[d];
  if (Array.isArray(door.c)) { const k = queueAt(L, s, d); return k < door.c.length ? door.c[k] : -2; }
  if (door.alt !== undefined && s.cleared % 2) return door.alt;
  return door.c;
}
export const doorIce = (L, s, d) => Math.max(0, (L.doors[d].ice || 0) - s.cleared);
export const doorKeys = (L, s, d) => Math.max(0, (L.doors[d].keys || 0) - s.keys);
export const doorShut = (L, s, d) => { const p = L.doors[d].shut; return !!p && (s.cleared + p) % 2 === 0; };
export function plateDown(L, s, d) {
  const p = L.doors[d].plate;
  // The last block on the board has nobody left to press the plate for it.
  return !p || s.st.filter(v => v === ACTIVE).length === 1 || L.blocks.some((b, i) => active(s, i) && b.s.some(([x, y]) => s.x[i] + x === p[0] && s.y[i] + y === p[1]));
}
export const doorOpen = (L, s, d) => doorColor(L, s, d) !== -2 && !doorIce(L, s, d) && !doorKeys(L, s, d) && !doorShut(L, s, d) && plateDown(L, s, d);

/** Why block i cannot use door d right now ('' = it can), ignoring position. */
export function refusal(L, s, i, d) {
  const b = L.blocks[i], c = color(L, s, i);
  if (b.stone) return 'stone';
  if (crateLeft(L, s, i)) return 'crate';
  if (c !== -1 && c !== doorColor(L, s, d)) return 'color';
  if (b.star && !L.doors[d].star) return 'star';
  if (curtainShut(L, s, i)) return 'curtain';
  if (!doorOpen(L, s, d)) return 'closed';
  return '';
}
/** Is block i lined up with door d with nothing between them? */
export function atDoor(L, s, i, d) {
  const b = L.blocks[i], D = L.doors[d], [w, h] = size(b), x = s.x[i], y = s.y[i];
  const vert = D.d === 't' || D.d === 'b';
  if (vert ? (x < D.x || x + w > D.x + D.n) : (y < D.y || y + h > D.y + D.n)) return false;
  if (D.d === 't' ? y !== D.y : D.d === 'b' ? y + h - 1 !== D.y : D.d === 'l' ? x !== D.x : x + w - 1 !== D.x) return false;
  const occ = grid(L, s, [i]), [dx, dy] = DIR[D.d];
  for (const [cx, cy] of b.s) {
    let px = x + cx, py = y + cy;
    while (vert ? py !== D.y : px !== D.x) { px += dx; py += dy; if (occ[py * L.w + px]) return false; }
  }
  return true;
}
/** First usable [block, door] for the group containing i; `dir` limits it to one side. */
export function exitFor(L, s, i, dir) {
  if (!movable(L, s, i)) return null;
  const g = group(L, s, i), ax = axisOf(L, s, g);
  for (const j of g) for (let d = 0; d < L.doors.length; d++) {
    const side = L.doors[d].d;
    if (dir && side !== dir) continue;
    if (ax === 'none' || (ax === 'x' && (side === 't' || side === 'b')) || (ax === 'y' && (side === 'l' || side === 'r'))) continue;
    if (atDoor(L, s, j, d) && !refusal(L, s, j, d)) return [j, d];
  }
  return null;
}

/** Raise any lift whose platform is empty. Returns the blocks that appeared. */
export function settle(L, s) {
  const up = [];
  for (let i = 0; i < L.blocks.length; i++) {
    const b = L.blocks[i];
    if (!b.lift || s.st[i] !== WAITING) continue;
    if (L.blocks.some((q, j) => j < i && q.lift === b.lift && s.st[j] === WAITING)) continue;
    const occ = grid(L, s);
    if (b.s.every(([x, y]) => !occ[(b.y + y) * L.w + b.x + x])) { s.st[i] = ACTIVE; up.push(i); }
  }
  return up;
}
function countClear(L, s, i) {
  const b = L.blocks[i];
  s.cleared++;
  if (b.inner !== undefined && !s.peel[i] && s.rainbow !== i) { s.peel[i] = 1; return false; }
  s.st[i] = GONE;
  if (b.key) s.keys++;
  if (b.sci) s.sci |= 1 << b.c;
  return true;
}
/** Mutates s. Returns {gone, up}: whether the block left entirely, and lift arrivals. */
export function leave(L, s, i, d) {
  if (Array.isArray(L.doors[d].c)) s.dq[d] = queueAt(L, s, d) + (s.rainbow === i ? 0 : 1);
  const gone = countClear(L, s, i);
  return { gone, up: settle(L, s) };
}
export const won = (L, s) => L.blocks.every((b, i) => b.stone || s.st[i] === GONE);
export const exploded = (L, s) => L.blocks.findIndex((b, i) => active(s, i) && tntLeft(L, s, i) <= 0);
export const total = L => L.blocks.reduce((n, b) => n + (b.stone ? 0 : b.inner !== undefined ? 2 : 1), 0);
export const left = (L, s) => L.blocks.reduce((n, b, i) => n + (b.stone || s.st[i] === GONE ? 0 : b.inner !== undefined && !s.peel[i] ? 2 : 1), 0);

// ---- Boosters ---------------------------------------------------------------
/** Hammer takes one step off a block's obstacle, or smashes it if nothing is holding it. */
export function hammer(L, s, i) {
  if (!active(s, i)) return null;
  const n = clone(s);
  if (held(L, s, i) || crateLeft(L, s, i) || curtainShut(L, s, i)) { n.cut[i]++; return { s: n, gone: [] }; }
  return rocket(L, s, i);
}
export function rocket(L, s, i) {
  if (!active(s, i)) return null;
  const n = clone(s);
  smash(L, n, i);
  return { s: n, gone: [i], up: settle(L, n) };
}
export function vacuum(L, s, i) {
  if (!active(s, i) || L.blocks[i].stone || crateLeft(L, s, i)) return null;
  const c = color(L, s, i), n = clone(s), gone = [];
  L.blocks.forEach((b, j) => { if (active(s, j) && !b.stone && !crateLeft(L, s, j) && (j === i || color(L, s, j) === c)) gone.push(j); });
  for (const j of gone) smash(L, n, j);
  return { s: n, gone, up: settle(L, n) };
}
function smash(L, s, i) {
  const b = L.blocks[i];
  const n = b.stone ? 0 : b.inner !== undefined && !s.peel[i] ? 2 : 1; // keeps shutter and curtain timing on track
  s.st[i] = GONE; s.cleared += n;
  L.blocks.forEach((q, j) => { if (q.tnt) s.cut[j] += n; }); // boosters never burn a fuse
  if (b.key) s.keys++;
  if (b.sci) s.sci |= 1 << b.c;
}
