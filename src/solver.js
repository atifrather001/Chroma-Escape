// Finds a full solution, one drag at a time. Used to prove every shipped level can be beaten without boosters.
import * as E from './engine.js';

/** Every place block i can be dragged to in one gesture, as [dx,dy] shifts. */
export function reach(L, s, i) {
  if (!E.movable(L, s, i)) return [];
  const g = E.group(L, s, i), ax = E.axisOf(L, s, g), occ = E.grid(L, s, g);
  const steps = ax === 'none' ? [] : ax === 'x' ? [[1, 0], [-1, 0]] : ax === 'y' ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const seen = new Set([0]), out = [[0, 0]];
  for (let q = 0; q < out.length; q++) {
    const [ox, oy] = out[q];
    for (const [dx, dy] of steps) {
      const nx = ox + dx, ny = oy + dy, k = nx * 64 + ny;
      if (seen.has(k) || !E.fits(L, s, g, occ, nx, ny, ox, oy)) continue;
      seen.add(k); out.push([nx, ny]);
    }
  }
  return out;
}
export function shift(L, s, i, dx, dy) {
  const n = E.clone(s);
  for (const j of E.group(L, s, i)) { n.x[j] += dx; n.y[j] += dy; }
  return n;
}
/** All drags from s: exits and plain repositionings. Drag = [block, x, y, leavingBlock, door]; the last two are -1 for a plain move. */
function drags(L, s) {
  const exits = [], moves = [], done = new Set();
  for (let i = 0; i < L.blocks.length; i++) {
    if (!E.active(s, i) || done.has(i)) continue;
    for (const j of E.group(L, s, i)) done.add(j);
    for (const [dx, dy] of reach(L, s, i)) {
      const at = dx || dy ? shift(L, s, i, dx, dy) : s;
      for (const j of E.group(L, s, i)) for (let d = 0; d < L.doors.length; d++) {
        const side = L.doors[d].d, ax = E.axisOf(L, s, E.group(L, s, i));
        if (ax === 'none' || (ax === 'x' && (side === 't' || side === 'b')) || (ax === 'y' && (side === 'l' || side === 'r'))) continue;
        if (E.refusal(L, at, j, d) || !E.atDoor(L, at, j, d)) continue;
        const n = E.clone(at); E.leave(L, n, j, d);
        if (E.exploded(L, n) < 0) exits.push([n, [i, at.x[i], at.y[i], j, d]]);
      }
      if (dx || dy) { const n = E.clone(at); E.settle(L, n); moves.push([n, [i, at.x[i], at.y[i], -1, -1]]); }
    }
  }
  return { exits, moves };
}

/**
 * Stage by stage: search breadth-first for the nearest clears, then go on from each, backtracking when stuck.
 * Returns null, or {path, depths, first}: the drags, drags needed for each clear, and clears available at the start.
 */
export function solve(L, { stage = 1500, budget = 12000, from = null } = {}) {
  let used = 0, first = 0;
  solve.gaveUp = false;
  const dead = new Set();
  const go = (s, path, depths) => {
    if (E.won(L, s)) return { path, depths };
    const k = E.key(s);
    if (used > budget) solve.gaveUp = true;
    if (dead.has(k) || used > budget) return null;
    dead.add(k);
    const seen = new Set([k]);
    let layer = [[s, null]], depth = 0, nodes = 0;
    while (layer.length && depth < 9) {
      depth++;
      const next = [], found = new Map();
      for (const node of layer) {
        if (nodes++ > stage || used++ > budget) { solve.gaveUp = true; break; }
        const { exits, moves } = drags(L, node[0]);
        for (const [n, m] of exits) { const q = E.key(n); if (!found.has(q)) found.set(q, [n, m, node]); }
        if (found.size) continue;
        for (const [n, m] of moves) { const q = E.key(n); if (!seen.has(q)) { seen.add(q); next.push([n, m, node]); } }
      }
      if (!path.length && depth === 1) first = new Set([...found.values()].map(f => f[1][3])).size;
      if (found.size) {
        const opts = [...found.values()];
        let tries = 0;
        for (const f of opts) {
          if (tries++ > 5) { solve.gaveUp = true; break; }
          const seg = []; for (let n = f; n && n[1]; n = n[2]) seg.unshift(n[1]);
          const r = go(f[0], [...path, ...seg], [...depths, depth]);
          if (r) return r;
          if (used > budget) return null;
        }
        // Fall through: every nearest clear led to a dead end, so look for ones further away.
        if (nodes > stage) return null;
        for (const node of layer) { const { moves } = drags(L, node[0]); for (const [n, m] of moves) { const q = E.key(n); if (!seen.has(q)) { seen.add(q); next.push([n, m, node]); } } if (next.length > stage) break; }
      }
      if (nodes > stage) return null;
      layer = next;
    }
    if (layer.length) solve.gaveUp = true;
    return null;
  };
  const r = go(from || E.start(L), [], []);
  return r && { ...r, first };
}

/** True only when the search was exhaustive and found no way to finish. */
export const hopeless = (L, s) => !E.won(L, s) && !solve(L, { from: s, stage: 400, budget: 700 }) && !solve.gaveUp;

/** Replays a solution through the real rules, one cell at a time. Throws on any illegal step. */
export function replay(L, path) {
  let s = E.start(L);
  for (const [i, x, y, out, d] of path) {
    if (!reach(L, s, i).some(([dx, dy]) => s.x[i] + dx === x && s.y[i] + dy === y)) throw Error(`block ${i} cannot reach ${x},${y}`);
    s = shift(L, s, i, x - s.x[i], y - s.y[i]);
    if (out < 0) { E.settle(L, s); continue; }
    if (E.refusal(L, s, out, d) || !E.atDoor(L, s, out, d)) throw Error(`block ${out} cannot leave by door ${d}`);
    E.leave(L, s, out, d);
    if (E.exploded(L, s) >= 0) throw Error('dynamite went off');
  }
  return s;
}
