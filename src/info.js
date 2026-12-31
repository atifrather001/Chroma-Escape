// Names, rules and little demo boards for every obstacle, used by the tutorial cards and the guide.
/** Levels store shapes as rows ("##/#."); the rules want cell lists. */
export function unpack(L) { return ({ ...L, blocks: L.blocks.map(q => ({ ...q, s: q.s.split('/').flatMap((r, y) => [...r].flatMap((c, x) => c === '#' ? [[x, y]] : [])) })) }); }
const b = (x, y, c, s, o = {}) => ({ x, y, c, s, ...o });
const D = (x, y, d, n, c, o = {}) => ({ x, y, d, n, c, ...o });
const one = '#', two = '##', tall = '#/#', sq = '##/##';
const demo = (blocks, doors, o = {}) => unpack({ w: 5, h: 3, walls: [], blocks, doors, t: 99, ...o });
export const INFO = {
  arrow: ['Arrow blocks', 'These slide only along their arrow. Plan the lane they need.', demo([b(1, 1, 1, two, { ax: 'x' }), b(4, 0, 5, tall, { ax: 'y' })], [D(4, 1, 'r', 1, 1), D(4, 2, 'b', 1, 5)])],
  ice: ['Ice', 'Frozen solid. The number is how many clears it takes to melt.', demo([b(1, 0, 6, sq, { ice: 3 })], [D(1, 2, 'b', 2, 6)])],
  layer: ['Layered blocks', 'Two colors, two trips. The outer layer comes off at its door, then the inner color needs its own.', demo([b(1, 0, 0, sq, { inner: 3 })], [D(1, 0, 't', 2, 0), D(1, 2, 'b', 2, 3)])],
  star: ['Star blocks', 'A star block only fits a star door of its color. Ordinary blocks may use star doors too.', demo([b(1, 1, 4, two, { star: 1 })], [D(1, 0, 't', 2, 4, { star: 1 }), D(4, 0, 'r', 2, 4)])],
  chain: ['Chains and keys', 'Chained blocks cannot move. Send key blocks out to open the padlock.', demo([b(0, 0, 0, sq, { chain: 1 }), b(3, 1, 2, two, { key: 1 })], [D(0, 2, 'b', 2, 0), D(4, 1, 'r', 1, 2)])],
  link: ['Joined blocks', 'Two blocks bolted together move as one. Get one half out and the other is free.', demo([b(1, 1, 1, two, { link: 1 }), b(3, 0, 2, tall, { link: 1 })], [D(1, 2, 'b', 2, 1), D(3, 0, 't', 1, 2)])],
  icedoor: ['Frozen doors', 'The door stays shut until enough clears have cracked the ice.', demo([b(1, 1, 3, two)], [D(1, 0, 't', 3, 3, { ice: 3 })])],
  shutter: ['Shutter doors', 'These flip between open and shut every time anything is cleared. Count your turns.', demo([b(1, 1, 5, two)], [D(1, 0, 't', 3, 5, { shut: 2 })])],
  rope: ['Ropes and scissors', 'A roped block is stuck until the scissors block of the rope’s color leaves.', demo([b(0, 0, 4, sq, { rope: 2 }), b(3, 1, 2, two, { sci: 1 })], [D(0, 2, 'b', 2, 4), D(4, 1, 'r', 1, 2)])],
  bomb: ['Bombs', 'A bomb has its own clock, in seconds. Get it out before it hits zero.', demo([b(1, 0, 0, sq, { bomb: 30 })], [D(1, 2, 'b', 2, 0)])],
  time: ['Time blocks', 'Clear one to add its seconds to the clock.', demo([b(1, 1, 6, two, { time: 15 })], [D(1, 0, 't', 2, 6)])],
  crate: ['Mystery crates', 'You can push a crate around, but its color stays hidden until the count runs out.', demo([b(1, 0, 7, sq, { crate: 3 })], [D(1, 2, 'b', 2, 7)])],
  curtain: ['Curtain blocks', 'Can always move, but only leave while the curtain is up. It flips with every clear.', demo([b(1, 0, 1, sq, { curtain: 2 })], [D(1, 2, 'b', 2, 1)])],
  switchdoor: ['Switching doors', 'The door swaps between two colors with every clear. The strip on top shows what comes next.', demo([b(0, 1, 0, two), b(3, 1, 1, two)], [D(1, 0, 't', 3, 0, { alt: 1 })])],
  ivy: ['Ivy', 'Fills part of the board. One tile withers with every clear, starting at the flower.', demo([b(0, 0, 3, two)], [D(0, 2, 'b', 2, 3)], { ivy: [[4, 0], [3, 0], [3, 1], [2, 1]] })],
  lift: ['Lifts', 'More blocks wait below. Move the top one off and the next rises. The badge shows how many are left.', demo([b(1, 0, 5, sq), b(1, 0, 1, sq, { lift: 1 }), b(1, 0, 3, sq, { lift: 1 })], [D(1, 2, 'b', 2, 5)])],
  lockdoor: ['Locked doors', 'A padlocked door opens after enough key blocks have left through their own doors.', demo([b(0, 1, 7, two), b(3, 1, 2, two, { key: 1 })], [D(0, 0, 't', 2, 7, { keys: 1 }), D(4, 1, 'r', 1, 2)])],
  queue: ['Color-queue doors', 'This door asks for one color at a time. The dots show what it wants next.', demo([b(0, 1, 0, two), b(3, 1, 2, two)], [D(1, 0, 't', 3, [0, 2, 0], {})])],
  tnt: ['Dynamite', 'The number drops with every other clear. If it reaches zero, it blows.', demo([b(1, 0, 5, sq, { tnt: 4 })], [D(1, 2, 'b', 2, 5)])],
  path: ['Color paths', 'Only blocks of the path’s color may stand on it.', demo([b(0, 1, 6, two)], [D(4, 1, 'r', 1, 6)], { paths: [[2, 0, 6], [2, 1, 6], [2, 2, 6]] })],
  barrier: ['Barriers', 'Barrier tiles flip between open and shut with every clear.', demo([b(0, 1, 4, two)], [D(4, 1, 'r', 1, 4)], { bars: [[2, 0, 1], [2, 1, 2], [2, 2, 1]] })],
  box: ['Color boxes', 'A box disappears once every block of its color is gone.', demo([b(0, 1, 2, two)], [D(0, 0, 't', 2, 2)], { boxes: [[3, 1, 2]] })],
  chameleon: ['Chameleons', 'This block swaps between two colors with every clear. The badge shows its other color.', demo([b(1, 1, 7, two, { alt: 3 })], [D(1, 0, 't', 2, 7), D(1, 2, 'b', 2, 3)])],
  stone: ['Stones', 'No door fits a stone. Shuffle it out of the way; you do not need to clear it.', demo([b(1, 1, -3, two, { stone: 1 }), b(4, 0, 1, tall)], [D(4, 2, 'b', 1, 1)])],
  plate: ['Pressure plates', 'The door is open only while a block rests on the plate.', demo([b(1, 1, 5, two)], [D(1, 0, 't', 2, 5, { plate: [4, 1] })])],
};
/** Which obstacles a level contains. */
export function obstacles(L) {
  const f = new Set(), any = k => L.blocks.some(q => q[k] !== undefined), door = k => L.doors.some(d => d[k]);
  for (const [k, id] of [['ax', 'arrow'], ['ice', 'ice'], ['inner', 'layer'], ['star', 'star'], ['chain', 'chain'], ['link', 'link'], ['rope', 'rope'], ['bomb', 'bomb'], ['time', 'time'], ['crate', 'crate'], ['curtain', 'curtain'], ['lift', 'lift'], ['tnt', 'tnt'], ['alt', 'chameleon'], ['stone', 'stone']]) if (any(k)) f.add(id);
  if (door('ice')) f.add('icedoor'); if (door('shut')) f.add('shutter'); if (door('keys')) f.add('lockdoor'); if (door('plate')) f.add('plate');
  if (L.doors.some(d => d.alt !== undefined)) f.add('switchdoor'); if (L.doors.some(d => Array.isArray(d.c))) f.add('queue');
  if (L.ivy) f.add('ivy'); if (L.paths) f.add('path'); if (L.bars) f.add('barrier'); if (L.boxes) f.add('box');
  return [...f];
}
