// Browser check: plays every stored solution through the real page with pointer events.
// Open /?dev and run: (await import('/tests/playtest.js')).run()
export async function run(from = 1, to = 200) {
  const { dev } = window, { E, board, S } = dev, proof = await (await fetch('/tests/solutions.json')).json(), cv = document.getElementById('board'), bad = [];
  const keep = JSON.stringify(S), dlg = document.getElementById('dialog');
  const { INFO } = await import('/src/info.js'); for (const k in INFO) S.seen[k] = 1; S.given = { freeze: 1, hammer: 1, rocket: 1, vacuum: 1 };
  for (let lv = from; lv <= to; lv++) {
    S.rain = 0; S.lv = 999; dev.begin(lv); if (dlg.open) dlg.close(); const { L } = dev.G; let step = 0;
    for (const [i, x, y, out, d] of proof.campaign[lv - 1]) {
      const s = dev.G.s, g = E.group(L, s, i), occ = E.grid(L, s, g), ax = E.axisOf(L, s, g), goal = [x - s.x[i], y - s.y[i]];
      const seen = new Map([['0,0', null]]), q = [[0, 0]];
      while (q.length && !seen.has(goal.join())) { const [a, b] = q.shift(); for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (ax === 'x' && r || ax === 'y' && p) continue; const k = (a + p) + ',' + (b + r); if (!seen.has(k) && E.fits(L, s, g, occ, a + p, b + r, a, b)) { seen.set(k, [a, b]); q.push([a + p, b + r]); } } }
      const way = []; for (let k = goal; k; k = seen.get(k.join())) way.unshift(k); if (out >= 0) { const [p, r] = E.DIR[L.doors[d].d]; way.push([goal[0] + p * .8, goal[1] + r * .8]); }
      const r = cv.getBoundingClientRect(), c = L.blocks[i].s[0], at = (a, b) => ({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: r.left + board.pad + (s.x[i] + c[0] + .5 + a) * board.u, clientY: r.top + board.pad + (s.y[i] + c[1] + .5 + b) * board.u });
      const points = way.map(([a, b]) => at(a, b)), clears = s.cleared;
      cv.dispatchEvent(new PointerEvent('pointerdown', at(0, 0))); for (const p of points) cv.dispatchEvent(new PointerEvent('pointermove', p)); cv.dispatchEvent(new PointerEvent('pointerup', points.at(-1)));
      const n = dev.G.s; if (out >= 0 ? n.cleared !== clears + 1 : n.x[i] !== x || n.y[i] !== y) { bad.push(`level ${lv} step ${step}: block ${i} to ${x},${y} ${out >= 0 ? 'out door ' + d : ''} got ${n.x[i]},${n.y[i]} cleared ${n.cleared - clears}`); break; } step++;
    }
    if (!E.won(L, dev.G.s) && !bad.at(-1)?.startsWith(`level ${lv} `)) bad.push(`level ${lv}: not won`);
  }
  Object.assign(S, JSON.parse(keep)); dev.save(); dev.home(); return bad.length ? bad : `all ${to - from + 1} levels cleared`;
}
