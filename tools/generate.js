// node tools/generate.js  -> writes src/levels.js and tests/solutions.json. Takes a few minutes; output is deterministic only in shape, so commit the result.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { candidate, judge, rng, INTRO } from './make.js';

export const CAMPAIGN = 200, DAILY = 60;
const lerp = (v, pts) => { for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * (v - a) / (b - a); } return pts.at(-1)[1]; };
export const tierOf = lv => lv >= 10 && lv % 10 === 0 ? 2 : lv >= 8 && lv % 5 === 0 ? 1 : lv > 60 && lv % 10 === 8 ? 1 : 0;

function spec(lv, r, daily) {
  const tier = daily ? 1 + (lv % 2) : tierOf(lv), e = daily ? 90 + lv * 1.5 : lv;
  const pick = a => a[Math.floor(r() * a.length)];
  const [w, h] = daily ? pick([[7, 8], [7, 9], [8, 9]]) : lv <= 2 ? [4, 5] : lv <= 5 ? [5, 6] : lv <= 14 ? [6, 7] : lv <= 45 ? pick([[6, 7], [6, 8]]) : lv <= 90 ? pick([[6, 8], [7, 8], [7, 9]]) : pick([[7, 8], [7, 9], [8, 9], [8, 10]]);
  const known = INTRO.filter(([at]) => at < lv || daily).map(x => x[1]), now = daily ? null : INTRO.find(([at]) => at === lv)?.[1];
  let feats = [];
  if (now) feats = [now];
  else if (known.length) {
    const n = tier === 2 ? 4 : tier === 1 ? 3 : e > 60 ? 2 + (r() < .4) : e > 20 ? 1 + (r() < .6) : 1;
    if (!daily && r() < .65) feats.push(known.at(-1));
    while (feats.length < Math.min(n, known.length)) { const f = pick(known); if (!feats.includes(f)) feats.push(f); }
  }
  if (e > 40 && !feats.includes('arrow') && !now && r() < .35) feats.push('arrow');
  const small = now && lv > 10;
  return {
    tier, feats, w, h, mirror: r() < .88, fancy: lv > 8 || daily, arrows: 1 + Math.floor(e / 45),
    fill: lerp(e, [[1, .3], [3, .42], [10, .6], [40, .7], [100, .76], [200, .78]]) + tier * .025 - (small ? .1 : 0) - (w * h > 70 ? .03 : 0),
    doors: Math.round(lerp(e, [[1, 2], [3, 3], [10, 5], [60, 6], [120, 7], [200, 8]])),
    big: lerp(e, [[1, 0], [8, .1], [60, .25], [200, .3]]), ell: lv < 4 ? 0 : .28,
    want: lerp(e, [[1, 0], [6, 1], [12, 3], [40, 6], [100, 10], [200, 15]]) * [1, 1.4, 1.8][tier] * (small ? .6 : 1),
    maxFirst: e < 12 ? 9 : tier ? 3 : 5,
    pace: lerp(e, [[1, 9], [10, 6], [40, 4.8], [100, 4], [200, 3.6]]) - tier * .3, base: lerp(e, [[1, 40], [20, 28], [100, 20], [200, 15]]),
    search: { stage: 350, budget: 2200 },
  };
}
/** Early clocks are roomy and tighten to the solver's pace by level 150. */
export const ease = lv => lerp(lv, [[1, 2.4], [10, 1.7], [45, 1.4], [150, 1.05], [200, 1]]);
const enc = s => { const rows = []; for (const [x, y] of s) { rows[y] ??= []; rows[y][x] = '#'; } return rows.map(r => Array.from(r, c => c || '.').join('')).join('/'); };

function build(id, daily) {
  const r = rng((daily ? 900000 : 1000) + id * 7919 + (+process.env.SALT || 0));
  const t0 = Date.now(); let best = null, sp = spec(id, r, daily), miss = 1e9, eased = 0;
  while (Date.now() - t0 < 90000) {
    // Nothing solvable yet: redraw the brief, a little looser each time.
    if (!best && Date.now() - t0 > (eased + 1) * 7000) { eased++; sp = spec(id, r, daily); sp.fill -= .03 * eased; if (eased > 2) sp.feats = sp.feats.slice(0, 2); }
    const L = candidate(sp, r); const j = L && judge(L, sp);
    if (j) { const m = Math.abs(j.score - sp.want) - (j.peak > 2 ? .5 : 0); if (m < miss) { miss = m; best = { ...j, sp }; } }
    const el = Date.now() - t0;
    // Hard levels get far longer to find a board that really needs untangling.
    if (best && (miss < 1 && el > 300 || el > (sp.tier ? 26000 : 8000))) break;
  }
  if (!best) throw Error(`no level for ${id}${daily ? ' daily' : ''}`);
  const { L, path, score, peak, sp: used } = best;
  if (!daily) L.t = Math.round(L.t * ease(id) / 5) * 5;
  return { id, daily, level: { ...L, tier: used.tier, blocks: L.blocks.map(b => ({ ...b, s: enc(b.s) })) }, path, info: { score, want: Math.round(used.want), peak, n: L.blocks.length, t: L.t, f: used.feats.join('+') } };
}

if (!isMainThread) parentPort.on('message', m => parentPort.postMessage(build(m.id, m.daily)));
else {
  // `node tools/generate.js 1 2 d5` rebuilds only campaign 1 and 2 and daily 5, keeping the rest. SALT=n tries different boards.
  const only = process.argv.slice(2);
  const jobs = [...Array.from({ length: CAMPAIGN }, (_, i) => ({ id: i + 1 })), ...Array.from({ length: DAILY }, (_, i) => ({ id: i, daily: true }))].reverse().filter(j => !only.length || only.includes((j.daily ? 'd' : '') + j.id));
  const camp = [], daily = [], n = jobs.length; let done = 0;
  if (only.length) {
    const old = await import('../src/levels.js'), proof = JSON.parse(readFileSync(new URL('../tests/solutions.json', import.meta.url)));
    old.CAMPAIGN.forEach((level, i) => { camp[i] = { id: i + 1, level, path: proof.campaign[i] }; }); old.DAILY.forEach((level, i) => { daily[i] = { id: i, level, path: proof.daily[i] }; });
  }
  const workers = Array.from({ length: Math.max(1, availableParallelism() - 4) }, () => new Worker(new URL(import.meta.url)));
  const finish = () => {
    const js = a => '[\n' + a.map(x => JSON.stringify(x.level).replace(/"(\w+)":/g, '$1:')).join(',\n') + '\n]';
    writeFileSync(new URL('../src/levels.js', import.meta.url), `// Generated by tools/generate.js. Every level has a verified booster-free solution in tests/solutions.json.\nexport const CAMPAIGN = ${js(camp)};\nexport const DAILY = ${js(daily)};\n`);
    writeFileSync(new URL('../tests/solutions.json', import.meta.url), JSON.stringify({ campaign: camp.map(x => x.path), daily: daily.map(x => x.path) }));
    for (const x of camp) if (x.info) console.log(x.id, JSON.stringify(x.info));
    workers.forEach(w => w.terminate());
  };
  for (const w of workers) {
    const next = () => { const j = jobs.pop(); if (j) w.postMessage(j); };
    w.on('message', m => { const list = m.daily ? daily : camp, at = m.daily ? m.id : m.id - 1, old = list[at];
      // When rebuilding, keep whichever board needs more untangling (FORCE=1 always takes the new one).
      const knots = p => p.filter(d => d[3] < 0).length; if (!old || process.env.FORCE || knots(m.path) > knots(old.path)) list[at] = m; if (++done === n) finish(); else next(); });
    w.on('error', e => { console.error(e); process.exit(1); });
    next();
  }
}
