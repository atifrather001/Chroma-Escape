import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../src/engine.js';
import { CAMPAIGN, DAILY } from '../src/levels.js';
import { INFO, obstacles, unpack } from '../src/info.js';
import { replay, solve } from '../src/solver.js';
import { INTRO } from '../tools/make.js';
const proof = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url)));
for (const [name, set, paths] of [['campaign', CAMPAIGN, proof.campaign], ['daily', DAILY, proof.daily]]) {
  test(`every ${name} level is well formed and its stored solution clears it without boosters`, () => {
    assert.equal(set.length, paths.length);
    set.forEach((raw, n) => {
      const L = unpack(raw), seen = new Set((L.walls || []).map(p => p.join())), where = `${name} ${n + 1}`;
      for (const b of L.blocks) for (const [x, y] of b.s) { const k = [b.x + x, b.y + y]; assert.ok(k[0] >= 0 && k[1] >= 0 && k[0] < L.w && k[1] < L.h, where); if (!b.lift) { assert.ok(!seen.has(k.join()), where + ' overlap'); seen.add(k.join()); } }
      let s; assert.doesNotThrow(() => { s = replay(L, paths[n]); }, where); assert.ok(E.won(L, s), where);
      assert.ok(L.t >= 40 && L.t <= 300, where);
      for (const b of L.blocks) if (b.bomb) assert.ok(b.bomb < L.t, where);
      for (const o of obstacles(L)) assert.ok(INFO[o], o);
    });
  });
}
test('all levels are different, and each obstacle first appears on its own introduction level', () => {
  assert.equal(new Set([...CAMPAIGN, ...DAILY].map(l => JSON.stringify(l.blocks))).size, CAMPAIGN.length + DAILY.length);
  const first = {}; CAMPAIGN.forEach((l, i) => obstacles(unpack(l)).forEach(o => { first[o] ??= i + 1; }));
  for (const [lv, id] of INTRO) assert.equal(first[id], lv, id);
});
test('tutorial boards are valid', () => { for (const id in INFO) { const L = INFO[id][2]; assert.ok(E.start(L)); assert.ok(obstacles(L).includes(id), id); } });
test('solver reports an impossible board as unsolved', () => assert.equal(solve({ w: 3, h: 3, walls: [], doors: [{ x: 0, y: 0, d: 't', n: 1, c: 0 }], blocks: [{ x: 0, y: 0, c: 0, s: [[0, 0], [1, 0]] }] }), null));
