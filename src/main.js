import * as E from './engine.js';
import { reach, hopeless } from './solver.js';
import { Board, COLORS, tint } from './render.js';
import { CAMPAIGN, DAILY } from './levels.js';
import { INFO, obstacles, unpack } from './info.js';
import { S, save, wipe, hearts, loseHeart, today, dayNumber, HEARTS } from './save.js';
import { play, buzz, configure, music, hush } from './audio.js';
import { confetti } from './confetti.js';
import { VERSION, REPO, checkForUpdates } from './version.js';

const $ = id => document.getElementById(id), LAST = CAMPAIGN.length;
const WORLDS = [['Toy Box', '#e6eefe', '#c9dafb'], ['Frost Bay', '#e2f6fd', '#bfe3f7'], ['Key Harbor', '#efe8fe', '#d6c9fa'], ['Fuse Canyon', '#fff0df', '#fbd6b4'], ['Velvet Stage', '#fde8f1', '#f7c8dd'], ['Ivy Works', '#e6f8e6', '#c3e8c8'], ['Clock Tower', '#fdf6d9', '#f5e2a4'], ['Mirror Lake', '#e0f3fb', '#b9daf5'], ['Stone Garden', '#eef0f5', '#d0d6e4'], ['Prism Peak', '#f6e6fd', '#d3ccfb']];
const TIER = [['', ''], ['Hard', 'hard'], ['Super hard', 'super']];
const BOOST = {
  freeze: { name: 'Freeze', lv: 6, price: 80, how: 'Stops the clock for 10 seconds. Bombs stop too.', svg: '<circle cx="20" cy="22" r="13" fill="#eafaff" stroke="#1578c8" stroke-width="4"/><path d="m9 9-3 4M31 9l3 4" stroke="#1578c8" stroke-width="5"/><path d="M20 14v8l5 3" stroke="#d3142c" stroke-width="3"/><path d="M8 25c1 7 3 9 4 9s1-3 3-3 2 6 4 6 2-5 4-5 2 3 4 3 4-4 5-10c-7 4-17 4-24 0z" fill="#8fe3ff" stroke="#fff" stroke-width="1.500"/>' },
  hammer: { name: 'Hammer', lv: 10, price: 100, how: 'Tap a block: takes one off its ice, chain, rope or crate. If nothing holds it, smashes it.', svg: '<path d="M21 18 10 35" stroke="#a85200" stroke-width="9"/><path d="M21 18 10 35" stroke="#ff9a2e" stroke-width="6"/><path d="m12 8 18 10" stroke="#b64a00" stroke-width="13" stroke-linecap="butt"/><path d="m12 8 18 10" stroke="#ff7612" stroke-width="10" stroke-linecap="butt"/><path d="m8 5.500 5 3M29 17.500l5 3" stroke="#2c7306" stroke-width="17" stroke-linecap="butt"/><path d="m8.500 5.800 4 2.400M29.500 17.800l4 2.400" stroke="#5cc81d" stroke-width="13" stroke-linecap="butt"/>' },
  rocket: { name: 'Rocket', lv: 14, price: 130, how: 'Tap a block to blast it off the board, whatever is holding it.', svg: '<path d="M13 26 4 36l3-13z" fill="#ffb41f" stroke="#ff7612" stroke-width="2"/><path d="m13 18-8 3 7 5M22 27l-3 8-5-7" fill="#ff7612" stroke="#b64a00" stroke-width="1.500"/><path d="M11 23 24 9l7 7-14 13z" fill="#7a3ce2" stroke="#4c1c9e" stroke-width="2"/><path d="M23 10c3-4 8-6 13-6 0 5-2 10-6 13z" fill="#ffb41f" stroke="#c27a00" stroke-width="2"/><path d="m17 17 6 6" stroke="#ffb41f" stroke-width="3"/>' },
  vacuum: { name: 'Vacuum', lv: 18, price: 180, how: 'Tap a block to clear every block showing that color.', svg: '<path d="M18 12c0-9 14-10 15 0v14" stroke="#4c1c9e" stroke-width="6"/><path d="M18 12c0-9 14-10 15 0v14" stroke="#7a3ce2" stroke-width="3.500"/><path d="M27 27h11l2 8H25z" fill="#ffb41f" stroke="#c27a00" stroke-width="1.500"/><path d="M6 32V21c0-11 18-11 18 0v11z" fill="#1ba9ec" stroke="#0a6da6" stroke-width="2"/><path d="M5 29h20v5H5z" fill="#ffb41f" stroke="#c27a00" stroke-width="1.500"/><circle cx="15" cy="20" r="3.500" fill="#dff6ff" stroke="#0a6da6" stroke-width="1.500"/><circle cx="9" cy="35.500" r="3" fill="#1744ea"/><circle cx="21" cy="35.500" r="3" fill="#1744ea"/>' },
};
const icon = k => `<svg viewBox="0 0 40 40" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BOOST[k].svg}</svg>`;
const COIN = '<i class="ic coin"></i>', HEART = '<i class="ic heart"></i>';
const board = new Board($('board'));
board.onRow = n => play('crunch', n); board.onThrough = () => play('exit', G?.combo || 0);
let G = null;       // the level being played
let onClose = null; // what the open dialog does when dismissed
const relaxed = () => S.set.relaxed;
const clockText = t => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ---- Dialog -------------------------------------------------------------------
function sheet(html, { close = true, then = null, cls = '' } = {}) {
  $('sheet').className = cls; $('sheet').innerHTML = html; $('close').hidden = !close; onClose = then;
  if (!$('dialog').open) $('dialog').showModal(); $('dialog').scrollTop = 0; $('sheet').tabIndex = -1; $('sheet').focus({ preventScroll: true }); board.dragging = undefined; endDrag();
}
function shut(run = true) { const f = onClose; onClose = null; if ($('dialog').open) $('dialog').close(); if (run && f) f(); }
$('close').onclick = () => { play('tap'); shut(); };
$('dialog').addEventListener('cancel', e => { e.preventDefault(); if (!$('close').hidden) shut(); });
const on = (id, fn) => { const e = $(id); if (e) e.onclick = () => { play('tap'); fn(e); }; };
let toastT; function toast(t) { $('toast').innerHTML = ''; const s = document.createElement('span'); s.textContent = t; $('toast').append(s); $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2200); }

// ---- Rewards --------------------------------------------------------------------
function give(r) { if (r.coins) S.coins += r.coins; for (const k in BOOST) if (r[k]) S.boosts[k] += r[k]; if (r.hearts) { S.hearts = Math.max(S.hearts, HEARTS); S.heartAt = 0; } save(); if (r.coins) play('coin'); }
const prize = r => `<div class="prize">${r.coins ? `<div>${COIN}${r.coins}</div>` : ''}${Object.keys(BOOST).map(k => r[k] ? `<div>${icon(k)}×${r[k]}</div>` : '').join('')}${r.hearts ? `<div>${HEART}Full</div>` : ''}</div>`;

// ---- Quests -----------------------------------------------------------------------
const QUESTS = [
  ['win', 3, 'Win 3 levels', { coins: 40 }], ['win', 6, 'Win 6 levels', { coins: 80, freeze: 1 }], ['blocks', 40, 'Clear 40 blocks', { coins: 40 }], ['blocks', 90, 'Clear 90 blocks', { coins: 70, hammer: 1 }],
  ['first', 2, 'Win 2 levels on the first try', { coins: 60 }], ['quick', 2, 'Win 2 levels with 20 seconds left', { coins: 60 }], ['hard', 1, 'Beat a hard or super hard level', { coins: 60, rocket: 1 }], ['daily', 1, 'Solve the daily puzzle', { coins: 60 }],
  ['combo', 4, 'Chain 4 quick clears in a row, 4 times', { coins: 50 }], ['pure', 2, 'Win 2 levels without boosters', { coins: 50 }],
];
function quests() {
  if (S.quests?.day !== today()) { const d = dayNumber(), pick = []; for (let k = 0; pick.length < 3; k++) { const q = (d * 7 + k * 3 + (d >> 2)) % QUESTS.length; if (!pick.some(p => QUESTS[p.q][0] === QUESTS[q][0])) pick.push({ q, n: 0, paid: false }); } S.quests = { day: today(), list: pick }; save(); }
  return S.quests.list;
}
function progress(kind, n = 1) { for (const q of quests()) if (QUESTS[q.q][0] === kind) q.n = Math.min(QUESTS[q.q][1], q.n + n); }
const questReady = () => quests().some(q => !q.paid && q.n >= QUESTS[q.q][1]);
function showQuests() {
  const h = 24 - new Date().getHours();
  sheet(`<h2>Daily quests</h2><p>New set in about ${plural(h, 'hour')}.</p>${quests().map((q, i) => { const [, n, t, r] = QUESTS[q.q]; return `<div class="row"><div>${t}<small>${q.n} / ${n}</small><progress max="${n}" value="${q.n}"></progress></div><button class="buy" data-q="${i}" ${q.paid || q.n < n ? 'disabled' : ''}>${q.paid ? 'Done' : `+${r.coins}${Object.keys(BOOST).some(k => r[k]) ? ' 🎁' : ''}`}</button></div>`; }).join('')}`, { then: home });
  document.querySelectorAll('[data-q]').forEach(e => e.onclick = () => { const q = quests()[e.dataset.q], r = QUESTS[q.q][3]; q.paid = true; give(r); sheet(`<h2>Quest complete!</h2>${prize(r)}<button class="big" id="ok">Collect</button>`, { then: showQuests }); on('ok', () => shut()); });
}

// ---- Daily gift, streak, album ---------------------------------------------------------
const GIFTS = [{ coins: 40 }, { freeze: 1 }, { coins: 70 }, { hammer: 1 }, { coins: 100 }, { rocket: 1 }, { coins: 200, vacuum: 1 }];
function gift() {
  if (S.gift.day === today() || S.lv < 4) return false;
  const y = new Date(); y.setDate(y.getDate() - 1); const k = S.gift.day === today(y) ? S.gift.n % 7 : 0;
  sheet(`<h2>Daily gift</h2><p>Come back tomorrow for the next one.</p><div class="week">${GIFTS.map((g, i) => `<div class="${i < k ? 'got' : i === k ? 'cur' : ''}">Day ${i + 1}<b>${i < k ? '✓' : g.coins ? g.coins + (g.vacuum ? ' 🎁' : ' ¢') : BOOST[Object.keys(g)[0]].name}</b></div>`).join('')}</div><button class="big" id="ok">Collect</button>`, { close: false, then: home });
  on('ok', () => { S.gift = { day: today(), n: k + 1 }; give(GIFTS[k]); shut(); }); return true;
}
const STREAK = [[3, { coins: 60 }], [5, { coins: 100, hammer: 1 }], [7, { coins: 150, rocket: 1 }], [10, { coins: 300, freeze: 1, hammer: 1, rocket: 1, vacuum: 1 }]];
function head() { return relaxed() ? {} : S.streak >= 3 ? { secs: 10, rocket: 1 } : S.streak === 2 ? { secs: 10 } : S.streak === 1 ? { secs: 5 } : {}; }
function showStreak() {
  const n = S.streak % 10, loop = S.streak - n;
  sheet(`<h2>🔥 Streak: ${S.streak}</h2><p>Win levels on the first try. One loss resets it. Best so far: ${S.best}.</p><h3>Head start on every level</h3><div class="week" style="grid-template-columns:repeat(3,1fr)">${[['1 win', '+5 s'], ['2 wins', '+10 s'], ['3 wins', '+10 s & Rocket']].map(([a, b], i) => `<div style="grid-column:auto" class="${Math.min(3, S.streak) === i + 1 ? 'cur' : ''}">${a}<b>${b}</b></div>`).join('')}</div><h3>Prizes</h3>${STREAK.map(([at, r]) => `<div class="row"><div>${loop + at} in a row<small>${r.coins} coins${Object.keys(BOOST).filter(k => r[k]).map(k => ' + ' + BOOST[k].name).join('')}</small></div>${S.streak >= loop + at ? '✓' : ''}</div>`).join('')}`);
}
const SETS = [['First Bricks', [[1, 1], [2, 1], [1, 2], [2, 2], [3, 1], [1, 3]]], ['Corner Shop', ['#./##', '.#/##', '##/#.', '##/.#', '#../###', '..#/###']], ['Tall Tales', ['#./#./##', '.#/.#/##', '##/#./#.', '##/.#/.#', '#/#/#', '#/#/#/#']], ['Steps', ['##./.##', '.##/##.', '#./##/.#', '.#/##/#.', '#../##./.##', '..#/.##/##.']], ['Crosses', ['.#./###', '###/.#.', '#./##/#.', '.#/##/.#', '.#./###/.#.', '###/.#./.#.']], ['Big Six', ['###/###', '##/##/##', '###/#.#', '#.#/###', '####/#...', '####/####']]];
const shape = d => (Array.isArray(d) ? Array(d[1]).fill('#'.repeat(d[0])) : d.split('/')).flatMap((r, y) => [...r].flatMap((c, x) => c === '#' ? [[x, y]] : []));
function card(cv, id) {
  const [set, k] = [Math.floor(id / 6), id % 6], s = shape(SETS[set][1][k]), [w, h] = E.size({ s }), u = 88 / Math.max(w, h, 2), g = cv.getContext('2d'); cv.width = cv.height = 100;
  const T = COLORS[(set * 3 + k) % 8]; for (const [x, y] of s) { const X = 50 - w * u / 2 + x * u, Y = 50 - h * u / 2 + y * u; g.fillStyle = T.lo; g.fillRect(X + 1, Y + u * .1, u - 2, u * .9); g.fillStyle = T.c; g.fillRect(X + 1, Y, u - 2, u * .88); g.fillStyle = T.hi; g.beginPath(); g.arc(X + u / 2, Y + u * .43, u * .26, 0, 7); g.fill(); }
}
function showAlbum() {
  sheet(`<h2>Brick album</h2><p>Every new win finds a brick. Finish a set for 200 coins and one of each booster. ${S.album.length} / 36 found.</p>${SETS.map(([n], i) => `<div class="set"><b>${n}<span>${S.album.filter(a => Math.floor(a / 6) === i).length} / 6</span></b><div class="album">${Array.from({ length: 6 }, (_, k) => S.album.includes(i * 6 + k) ? `<canvas data-card="${i * 6 + k}"></canvas>` : '<i>?</i>').join('')}</div></div>`).join('')}`);
  document.querySelectorAll('[data-card]').forEach(c => card(c, +c.dataset.card));
}

// ---- Shop and hearts ---------------------------------------------------------------------
function shop(back = home, only) {
  const h = hearts();
  sheet(`<h2>Shop</h2><p>Coins only, earned by playing. You have ${COIN.replace('ic coin', 'ic coin" style="width:20px;height:20px;vertical-align:-4px')} <b>${S.coins}</b></p>${Object.entries(BOOST).filter(([k]) => !only || k === only).map(([k, b]) => `<div class="row">${icon(k)}<div>${b.name} <span style="color:#c27a00">×${S.boosts[k]}</span><small>${b.how}</small></div><button class="buy" data-buy="${k}" ${S.lv < b.lv || S.coins < b.price ? 'disabled' : ''}>${S.lv < b.lv ? 'Lv ' + b.lv : b.price + ' ¢'}</button></div>`).join('')}${only ? '' : `<div class="row">${HEART}<div>Refill hearts<small>${h.n} of ${HEARTS}. One comes back every 20 minutes.</small></div><button class="buy" id="refill" ${h.n >= HEARTS || S.coins < 100 ? 'disabled' : ''}>100 ¢</button></div>`}`, { then: back });
  document.querySelectorAll('[data-buy]').forEach(e => e.onclick = () => { const k = e.dataset.buy; if (S.coins < BOOST[k].price) return; S.coins -= BOOST[k].price; S.boosts[k]++; save(); play('coin'); shop(back, only); });
  on('refill', () => { if (S.coins < 100) return; S.coins -= 100; give({ hearts: 1 }); shop(back); });
}
function noHearts() {
  sheet(`<h2>Out of hearts</h2><p>Next one in <b id="wait">${clockText(hearts().wait / 1000)}</b>. You can refill with coins, or play in Relaxed mode, which needs no hearts.</p><button class="big" id="fill" ${S.coins < 100 ? 'disabled' : ''}>Refill for 100 coins</button><button class="big alt" id="calm">Turn on Relaxed mode</button>`, { then: home });
  on('fill', () => { S.coins -= 100; give({ hearts: 1 }); shut(); }); on('calm', () => { S.set.relaxed = true; save(); shut(); });
}

// ---- Home ----------------------------------------------------------------------------------
const worldOf = lv => Math.min(WORLDS.length - 1, Math.floor((lv - 1) / 20));
function theme(lv) { const [, a, b] = WORLDS[worldOf(lv)]; document.documentElement.style.setProperty('--a', a); document.documentElement.style.setProperty('--b', b); }
const STEP = 82, yOf = lv => (LAST - lv) * STEP + 90 + (worldOf(LAST) - worldOf(lv)) * 56, xOf = lv => 50 + 31 * Math.sin(lv * .8);
function buildMap() {
  const H = yOf(1) + 130, p = $('path'); p.style.height = H + 'px'; let d = '';
  for (let l = 1; l <= LAST; l++) d += `${l === 1 ? 'M' : 'L'}${xOf(l).toFixed(1)} ${yOf(l)}`;
  p.innerHTML = `<svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="#ffffff30" stroke-width="12" stroke-dasharray="1 20" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>` + WORLDS.map(([n], w) => `<div class="world" style="top:${yOf(w * 20 + 1) + 46}px"><span>${w + 1}. ${n}</span></div>`).join('') + CAMPAIGN.map((L, i) => `<button class="node" data-lv="${i + 1}" style="left:${xOf(i + 1)}%;top:${yOf(i + 1)}px">${i + 1}</button>`).join('');
  p.onclick = e => { const n = e.target.closest('.node'); if (!n) return; const lv = +n.dataset.lv; play('tap'); if (lv > S.lv && !DEV) return; ask(lv); };
}
const DEV = new URLSearchParams(location.search).has('dev');
function home() {
  if (G) { G = null; board.reset(); } $('game').hidden = true; $('home').hidden = false; theme(Math.min(S.lv, LAST)); bars();
  document.querySelectorAll('.node').forEach(n => { const l = +n.dataset.lv, t = CAMPAIGN[l - 1].tier; n.className = `node ${l < S.lv ? 'done' : l === S.lv ? 'now' : 'far'} ${TIER[t][1]}`; n.disabled = l > S.lv && !DEV; n.setAttribute('aria-label', `Level ${l}${t ? ', ' + TIER[t][0] : ''}${l < S.lv ? ', done' : l > S.lv ? ', locked' : ''}`); });
  const dl = S.daily.day === today(), tile = (id, ic, t, s, dot) => `<button class="tile ${dot ? 'dot' : ''}" id="${id}"><span>${ic}</span>${t}<small>${s}</small></button>`;
  document.querySelector('.tiles').innerHTML = tile('t-daily', '📅', 'Daily', S.lv < 20 ? 'Level 20' : dl ? 'Solved ✓' : 'New puzzle', S.lv >= 20 && !dl) + tile('t-quest', '🎯', 'Quests', `${quests().filter(q => q.paid).length} / 3`, questReady()) + tile('t-streak', '🔥', 'Streak', S.streak) + tile('t-album', '🧱', 'Album', `${S.album.length} / 36`);
  on('t-daily', daily); on('t-quest', showQuests); on('t-streak', showStreak); on('t-album', showAlbum);
  const lv = Math.min(S.lv, LAST), t = CAMPAIGN[lv - 1].tier; $('play').className = 'big ' + TIER[t][1]; $('play').innerHTML = S.lv > LAST ? 'All 200 cleared!<small>Replay any level from the map</small>' : `Level ${lv}${t ? `<small>${TIER[t][0]}</small>` : ''}`;
  $('map').scrollTop = yOf(lv) - $('map').clientHeight * .6;
}
$('play').onclick = () => { play('tap'); music(); ask(Math.min(S.lv, LAST)); };
function bars() { const h = hearts(); $('hearts').querySelector('b').textContent = h.n; $('hearts').querySelector('small').textContent = relaxed() ? 'relaxed' : h.wait ? clockText(h.wait / 1000) : 'full'; $('coins').querySelector('b').textContent = S.coins; if ($('wait')) { $('wait').textContent = clockText(h.wait / 1000); if (h.n) shut(); } }
$('hearts').onclick = $('coins').onclick = () => { play('tap'); shop(); };
$('about').onclick = () => { play('tap'); about(); }; $('settings').onclick = () => { play('tap'); settings(); };
function daily() {
  if (S.lv < 20) return sheet('<h2>Daily puzzle</h2><p>A tough extra puzzle, new every day. Opens when you reach level 20.</p>');
  if (S.daily.day === today()) return sheet(`<h2>Solved!</h2><p>You are on a ${S.daily.run}-day run. The next puzzle arrives at midnight.</p>`);
  const L = DAILY[dayNumber() % DAILY.length]; sheet(`<h2>Daily puzzle</h2><p>${TIER[L.tier][0]}. ${relaxed() ? 'Relaxed: no clock.' : clockText(L.t) + ' on the clock.'} No hearts at stake; try as often as you like.</p>${prize({ coins: 100, hammer: S.daily.run % 3 === 2 ? 1 : 0 })}<button class="big" id="go">Play</button>`); on('go', () => { shut(false); begin(0); });
}
function ask(lv) {
  if (!relaxed() && !hearts().n) return noHearts();
  const L = CAMPAIGN[lv - 1], h = head(), rb = lv === S.lv && S.rain >= 10; if (!L.tier && !h.secs && !rb) return begin(lv);
  const lines = []; if (h.secs) lines.push(`🔥 Streak bonus: +${h.secs} seconds${h.rocket ? ' and a free Rocket' : ''}`); if (rb) lines.push('🌈 Rainbow block ready: it fits any door');
  sheet(`<h2>Level ${lv}</h2>${L.tier ? `<p><b style="color:${L.tier > 1 ? '#d3142c' : '#7a3ce2'}">${TIER[L.tier][0]} level.</b> Pays ${L.tier > 1 ? 'triple' : 'double'}.</p>` : ''}${lines.map(l => `<div class="row"><div>${l}</div></div>`).join('')}<button class="big ${TIER[L.tier][1]}" id="go">Play</button>`); on('go', () => { shut(false); begin(lv); });
}

// ---- Playing ---------------------------------------------------------------------------------
function begin(lv) {
  const L = unpack(lv ? CAMPAIGN[lv - 1] : DAILY[dayNumber() % DAILY.length]), h = lv ? head() : {};
  $('home').hidden = true; $('game').hidden = false; theme(lv || S.lv);
  G = { lv, L, s: E.start(L), t: relaxed() ? Infinity : L.t + (h.secs || 0), elapsed: 0, running: false, over: false, frozen: 0, used: 0, moves: 0, combo: 0, comboAt: 0, chains: 0, free: { rocket: h.rocket || 0 }, arm: null, total: E.total(L), conts: 0, lost: false, relaxed: relaxed() };
  if (lv && lv === S.lv && S.rain >= 10) { const o = L.blocks.map((_, i) => i).filter(i => E.active(G.s, i) && !L.blocks[i].stone && !L.blocks[i].link && !L.blocks[i].inner && !L.blocks[i].key && !L.blocks[i].sci); if (o.length) { G.s.rainbow = o[Math.floor(Math.random() * o.length)]; G.rainbow = true; } }
  $('level').textContent = lv || 'Daily'; $('level').classList.toggle('word', !lv); $('tag').textContent = G.relaxed ? 'Relaxed' : TIER[L.tier][0]; $('tag').className = TIER[L.tier][1];
  $('dialog').open && shut(false); $('stage').classList.remove('hide'); $('frost').classList.remove('on'); $('toast').classList.remove('on');
  for (const k in BOOST) if (S.lv >= BOOST[k].lv && !S.given[k]) { S.given[k] = 1; S.boosts[k] += 2; G.gave = k; } save();
  size(); board.symbols = S.set.symbols; board.elapsed = 0; board.load(L, G.s); boosts(); hud(); teach();
}
function size() { const st = $('stage'), r = st.getBoundingClientRect(); board.fit(r.width, r.height - 6); }
function teach() {
  const id = obstacles(G.L).find(o => !S.seen[o]);
  if (id) { S.seen[id] = 1; save(); return lesson(id, teach); }
  if (G.gave) { const k = G.gave; G.gave = null; sheet(`<h2>New booster: ${BOOST[k].name}</h2><div class="prize"><div>${icon(k)}×2</div></div><p>${BOOST[k].how}</p><button class="big" id="ok">Got it</button>`); on('ok', () => shut()); return; }
  if (G.lv === 1) { toast('Swipe each block to its gate'); if (!G.moves) board.hint = 0; }
}
let demoStop; function lesson(id, then) {
  const [name, text] = INFO[id]; sheet(`<h2>${name}</h2><div class="demo"><canvas id="demo"></canvas></div><p>${text}</p><button class="big" id="ok">Got it</button>`, { then }); demo($('demo'), id); on('ok', () => shut());
}
function demo(cv, id) {
  demoStop?.(); const L = structuredClone(INFO[id][2]), b = new Board(cv, true); b.symbols = S.set.symbols; b.load(L, E.start(L)); b.fit(300, 200); let n = 0;
  const t = setInterval(() => { if (!cv.isConnected || !$('dialog').open) return stop(); n = (n + 1) % 6; b.s = E.start(L); b.s.cleared = Math.min(n, 5); if (id === 'layer' && n % 2) b.s.peel[0] = 1; if (['chain', 'lockdoor'].includes(id) && n % 4 > 1) { b.s.keys = 1; b.s.st[1] = E.GONE; } if (id === 'rope' && n % 4 > 1) { b.s.sci = 4; b.s.st[1] = E.GONE; } if (id === 'queue') b.s.dq[0] = n % 3; if (id === 'plate' && n % 2) { b.s.x[0] = 3; } if (id === 'lift') { const k = n % 3; for (let i = 0; i < k; i++) { b.s.st[i] = E.GONE; b.s.st[i + 1] = E.ACTIVE; } } if (id === 'box' && n % 4 > 1) b.s.st[0] = E.GONE; if (id === 'arrow') { b.s.x[0] = [1, 2, 1, 0, 0, 1][n]; b.s.y[1] = [0, 1, 1, 0, 0, 0][n]; } b.dirty = true; }, 900);
  let raf = requestAnimationFrame(function f(now) { b.frame(now); raf = requestAnimationFrame(f); }); const stop = () => { clearInterval(t); cancelAnimationFrame(raf); }; demoStop = stop;
}
function hud() {
  if (!G) return; const left = G.t - G.elapsed; $('clock').querySelector('b').textContent = G.relaxed ? '∞' : clockText(left);
  $('clock').classList.toggle('low', !G.relaxed && left <= 15 && !G.over); $('clock').classList.toggle('iced', G.frozen > 0); $('meter').style.width = (1 - E.left(G.L, G.s) / G.total) * 100 + '%';
}
function boosts() {
  $('boosts').innerHTML = Object.entries(BOOST).map(([k, b]) => { const lock = S.lv < b.lv, n = S.boosts[k] + (G.free[k] || 0); return `<button class="boost ${lock ? 'locked' : n ? '' : 'empty'} ${G.arm === k ? 'on' : ''}" data-b="${k}" aria-label="${b.name}, ${lock ? 'unlocks at level ' + b.lv : n + ' left'}" aria-pressed="${G.arm === k}">${icon(k)}${lock ? 'Lv ' + b.lv : ''}${lock ? '' : `<em>${n || '+'}</em>`}</button>`; }).join('');
}
$('boosts').onclick = e => {
  const k = e.target.closest('[data-b]')?.dataset.b; if (!k || !G || G.over) return; play('tap');
  if (S.lv < BOOST[k].lv) return toast(`${BOOST[k].name} unlocks at level ${BOOST[k].lv}`);
  if (!S.boosts[k] && !G.free[k]) return shop(boosts, k);
  if (k === 'freeze') { if (G.relaxed) return toast('No clock to freeze in Relaxed mode'); if (G.frozen > 0) return toast('Already frozen'); spend(k); G.frozen = 10; G.running = true; $('frost').classList.add('on'); play('freeze'); buzz(30); boosts(); hud(); return; }
  G.arm = G.arm === k ? null : k; board.aim = !!G.arm; board.dirty = true; boosts(); if (G.arm) toast(`Tap a block to use the ${BOOST[k].name}`);
};
function spend(k) { if (G.free[k]) G.free[k]--; else S.boosts[k]--; G.used++; save(); }
function fire(i) {
  const k = G.arm, r = E[k](G.L, G.s, i); if (!r) { play('no'); return toast('That will not work on this block'); }
  spend(k); G.arm = null; board.aim = false; G.running = true; const before = snapshot();
  for (const j of r.gone) { const b = G.L.blocks[j], [w, h] = E.size(b); board.burst(G.s.x[j] + w / 2, G.s.y[j] + h / 2, b.stone ? -3 : E.color(G.L, G.s, j), 24, 1.5); board.pos.delete(j); }
  if (!r.gone.length) board.burst(G.s.x[i] + .5, G.s.y[i] + .5, 6, 14); play(k === 'hammer' ? 'smash' : k); buzz([20, 30, 40]); board.shake = .8;
  G.s = board.s = r.s; progress('blocks', r.gone.length); S.stats.blocks += r.gone.length; after(before, r.up || []); boosts();
}

// Dragging: the block follows the finger freely between cells and slides along whatever it touches.
let drag = null;
function endDrag() { if (!drag || !G) { drag = null; return; } const d = drag; drag = null; board.dragging = undefined; $('board').classList.remove('grab'); const rx = Math.round(d.fx), ry = Math.round(d.fy); for (const j of d.g) { board.place(j, G.s.x[j] + d.fx, G.s.y[j] + d.fy); G.s.x[j] += rx; G.s.y[j] += ry; } if (rx || ry) { G.moves++; play('drop'); const up = E.settle(G.L, G.s); rise(up); } board.dirty = true; }
$('board').addEventListener('pointerdown', e => {
  if (!G || G.over || drag || $('dialog').open) return; e.preventDefault(); const p = board.cell(e), i = board.hit(p, e.pointerType === 'mouse' ? .05 : .35); if (i < 0) return;
  if (G.arm) return fire(i); board.sel = i; board.dirty = true; if (!grab(i, p, e.pointerId)) return; try { $('board').setPointerCapture(e.pointerId); } catch { /* gone */ }
});
function grab(i, p, id) {
  const { L, s } = G; if (!E.movable(L, s, i)) { play('no'); buzz(20); const j = E.group(L, s, i).find(q => E.held(L, s, q)); toast(why(j)); return false; }
  const g = E.group(L, s, i); drag = { i, g, p, id, fx: 0, fy: 0, occ: E.grid(L, s, g), ax: E.axisOf(L, s, g), told: '' };
  board.dragging = i; for (const j of g) board.place(j, s.x[j], s.y[j]); $('board').classList.add('grab'); play('tap'); if (!G.running) G.running = true; return true;
}
function why(i) { const { L, s } = G, n = E.iceLeft(L, s, i), c = E.chainLeft(L, s, i); return n ? `Frozen: ${plural(n, 'more clear')} to melt` : c ? `Chained: ${plural(c, 'key')} needed` : `Tied up: send out the ${tint(L.blocks[i].rope).name} scissors`; }
const EPS = 1e-4;
const around = v => [...new Set([Math.floor(v + EPS), Math.ceil(v - EPS)])];
function free(x, y) {
  // Between cells the block covers up to four grid positions; all must be legal, reached from any it covers now.
  const d = drag, from = around(d.fx).flatMap(a => around(d.fy).map(b => [a, b]));
  return around(x).every(a => around(y).every(b => from.some(([p, q]) => E.fits(G.L, G.s, d.g, d.occ, a, b, p, q))));
}
function slide(axis, by) {
  const d = drag, o = axis === 'fx' ? 'fy' : 'fx', test = (m, n) => axis === 'fx' ? free(m, n) : free(n, m), to = d[axis] + by;
  if (test(to, d[o])) { d[axis] = to; return true; }
  // Nearly lined up with a gap? Ease into it instead of catching on the corner.
  const r = Math.round(d[o]), off = r - d[o]; if (Math.abs(off) > EPS && Math.abs(off) < .42 && test(to, r) && test(d[axis], r)) { d[o] += Math.sign(off) * Math.min(Math.abs(off), .14); if (test(to, d[o])) d[axis] = to; return true; }
  const wall = by > 0 ? Math.ceil(d[axis] - EPS) : Math.floor(d[axis] + EPS); if (Math.abs(wall - d[axis]) <= Math.abs(by) + EPS && test(wall, d[o])) d[axis] = wall; return false;
}
function pull(tx, ty) {
  const d = drag; if (d.ax === 'x') ty = 0; if (d.ax === 'y') tx = 0; if (d.ax === 'none') return;
  const cx = Math.round(d.fx), cy = Math.round(d.fy);
  for (let n = 0; n < 90; n++) { const dx = tx - d.fx, dy = ty - d.fy, m = Math.max(Math.abs(dx), Math.abs(dy)); if (m < .01) break; const k = Math.min(1, .12 / m), ox = d.fx, oy = d.fy; if (Math.abs(dx) > EPS) slide('fx', dx * k); if (Math.abs(dy) > EPS) slide('fy', dy * k); if (Math.abs(d.fx - ox) + Math.abs(d.fy - oy) < 1e-3) break; }
  if (cx !== Math.round(d.fx) || cy !== Math.round(d.fy)) { play('step'); board.dirty = true; }
  for (const j of d.g) board.place(j, G.s.x[j] + d.fx, G.s.y[j] + d.fy);
  // Pushing against the edge: leave if a door there will take us.
  const px = tx - d.fx, py = ty - d.fy, push = .22; if (Math.max(Math.abs(px), Math.abs(py)) < push) return;
  const dirs = [px > push && 'r', px < -push && 'l', py > push && 'b', py < -push && 't'].filter(Boolean).sort((a) => (Math.abs(px) > Math.abs(py)) === (a === 'l' || a === 'r') ? -1 : 1);
  const rx = Math.round(d.fx), ry = Math.round(d.fy), at = E.clone(G.s); for (const j of d.g) { at.x[j] += rx; at.y[j] += ry; }
  for (const dir of dirs) {
    const x = E.exitFor(G.L, at, d.i, dir); if (x) return depart(x, at);
    for (const j of d.g) G.L.doors.forEach((D, k) => { if (D.d !== dir || !E.atDoor(G.L, at, j, k)) return; const w = E.refusal(G.L, at, j, k); if (w && w !== 'color' && w !== 'stone' && d.told !== w + k) { d.told = w + k; play('no'); toast({ crate: `Crate opens after ${plural(E.crateLeft(G.L, at, j), 'more clear')}`, star: 'Star blocks need a star door', curtain: 'The curtain is down. Clear something else first', closed: closed(at, k) }[w]); } });
  }
}
function closed(s, k) { const { L } = G; return E.doorIce(L, s, k) ? `Door frozen: ${plural(E.doorIce(L, s, k), 'more clear')}` : E.doorKeys(L, s, k) ? `Door locked: ${plural(E.doorKeys(L, s, k), 'key')} needed` : E.doorShut(L, s, k) ? 'Shutter closed. It opens after the next clear' : 'Rest a block on the plate to open this door'; }
const snapshot = () => ({ held: G.L.blocks.map((_, i) => E.active(G.s, i) && (E.held(G.L, G.s, i) || E.crateLeft(G.L, G.s, i) > 0)), doors: G.L.doors.map((_, d) => E.doorIce(G.L, G.s, d) + E.doorKeys(G.L, G.s, d) > 0), ivy: G.s.cleared });
function depart([i, d], at) {
  const { L } = G, before = snapshot(), col = E.color(L, at, i), dir = L.doors[d].d, b = L.blocks[i], [w, h] = E.size(b), g = drag.g;
  drag = null; board.dragging = undefined; $('board').classList.remove('grab'); G.s = board.s = at; G.moves++;
  const { gone, up } = E.leave(L, at, i, d); board.exit(i, col, dir, d); if (gone) board.sel = -1; for (const j of g) if (j !== i) board.place(j, at.x[j], at.y[j]);
  const now = performance.now(); G.combo = now - G.comboAt < 3200 ? G.combo + 1 : 0; G.comboAt = now; board.hint = null;
  // Phones that allow it get one short knock per row of studs, then a thump as the block is through.
  buzz([...Array.from({ length: (dir === 'l' || dir === 'r' ? w : h) * 2 }, () => [22, 38]).flat(), 55]);
  if (G.combo >= 1) { board.pop(['', 'Nice!', 'Sweet!', 'Super!', 'Amazing!', 'Unreal!'][Math.min(5, G.combo)], at.x[i] + w / 2, at.y[i] + h / 2, G.combo > 2); if (G.combo === 3) progress('combo'); }
  if (b.time && gone && !G.relaxed) { G.t += b.time; board.pop(`+${b.time}s`, at.x[i] + w / 2, at.y[i], true); play('unlock'); }
  S.stats.blocks++; progress('blocks'); after(before, up);
}
function rise(up) { for (const i of up) { board.born.set(i, performance.now()); board.dirty = true; } if (up.length) play('unlock'); }
function after(before, up) {
  const { L, s } = G; rise(up); let freed = false;
  L.blocks.forEach((b, i) => { if (before.held[i] && E.active(s, i) && !E.held(L, s, i) && !E.crateLeft(L, s, i)) { const [w, h] = E.size(b); board.burst(s.x[i] + w / 2, s.y[i] + h / 2, b.ice ? 6 : b.crate ? 5 : 2, 14); freed = true; } });
  L.doors.forEach((D, d) => { if (before.doors[d] && !(E.doorIce(L, s, d) + E.doorKeys(L, s, d))) { board.burst(D.x + .5, D.y + .5, 6, 14); freed = true; } }); if (freed) play('crack');
  save(); hud(); board.dirty = true; if (E.won(L, s)) return win(); const boom = E.exploded(L, s); if (boom >= 0) return explode(boom);
  const g = G; if (E.left(L, s) <= 3) setTimeout(() => { if (G === g && !g.over && !drag && hopeless(L, g.s)) toast('Dead end from here. Use a booster or restart'); }, 900);
}

// ---- Winning and losing --------------------------------------------------------------------------
function win() {
  G.over = true; G.running = false; const g = G, first = g.lv === S.lv, daily = !g.lv, left = g.relaxed ? 0 : Math.max(0, Math.floor(g.t - g.elapsed)); let r = {}, extra = '';
  if (g.relaxed) r = first || daily ? { coins: 5 } : {};
  else if (daily) { r = { coins: 100 }; if (S.daily.run % 3 === 2) r.hammer = 1; }
  else if (first) r = { coins: 20 * (g.L.tier + 1) + Math.min(20, Math.floor(left / 5)) };
  if (daily) { const y = new Date(); y.setDate(y.getDate() - 1); S.daily = { day: today(), run: S.daily.day === today(y) ? S.daily.run + 1 : 1 }; progress('daily'); }
  if (first) {
    if (!g.relaxed) { if (!S.tries && !g.lost) { S.streak++; S.stats.first++; progress('first'); S.best = Math.max(S.best, S.streak); const m = STREAK.find(([at]) => (S.streak - 1) % 10 + 1 === at); if (m) { for (const k in m[1]) r[k] = (r[k] || 0) + m[1][k]; extra += `<p>🔥 ${S.streak} in a row! Streak prize included.</p>`; } } if (g.L.tier) progress('hard'); if (left >= 20) progress('quick'); }
    S.tries = 0; S.lv++; if (S.lv > 40) S.rain = g.rainbow ? 0 : Math.min(10, S.rain + 1); extra += find(r); if (!g.used) progress('pure');
  }
  S.stats.wins++; progress('win'); give(r); setTimeout(() => { if (G === g) { play('win'); confetti(); } }, 480);
  const more = first && S.lv <= LAST; setTimeout(() => { if (G !== g) return; sheet(`<h2>${['Well done!', 'Hard level beaten!', 'Super hard, super done!'][g.L.tier]}</h2><p>${daily ? 'Daily puzzle' : `Level ${g.lv}`} cleared in ${plural(g.moves, 'move')}${g.relaxed ? '' : `, ${plural(left, 'second')} to spare`}.</p>${prize(r)}${extra}<button class="big ${more ? TIER[CAMPAIGN[S.lv - 1].tier][1] : ''}" id="next">${more ? `Level ${S.lv}` : 'Continue'}</button>${more ? '<button class="link" id="map-b">Back to map</button>' : ''}`, { close: false, then: () => home() }); document.querySelectorAll('[data-card]').forEach(c => card(c, +c.dataset.card)); on('next', () => { if (more) { shut(false); ask(S.lv); if ($('dialog').open) onClose = home; } else shut(); }); on('map-b', () => shut()); }, 1050);
}
function find(r) {
  if (S.album.length >= 36) return ''; const id = Math.floor(Math.random() * 36); if (S.album.includes(id) && Math.random() < .5) { r.coins = (r.coins || 0) + 5; return ''; }
  let pick = id; while (S.album.includes(pick)) pick = (pick + 1) % 36; S.album.push(pick); const set = Math.floor(pick / 6), full = S.album.filter(a => Math.floor(a / 6) === set).length === 6;
  if (full) { r.coins = (r.coins || 0) + 200; for (const k in BOOST) r[k] = (r[k] || 0) + 1; } return `<div class="row"><canvas data-card="${pick}" style="width:52px;height:52px;background:#dbe6fb;border-radius:12px"></canvas><div>New brick for your album<small>${SETS[set][0]}${full ? ': set complete!' : ''}</small></div></div>`;
}
function explode(i) { const [w, h] = E.size(G.L.blocks[i]); board.burst(G.s.x[i] + w / 2, G.s.y[i] + h / 2, 5, 60, 2.2); board.shake = 2; play('boom'); buzz([80, 40, 120]); fail('Boom!', G.L.blocks[i].tnt ? 'The dynamite counted down to zero.' : 'The bomb went off.', i); }
function fail(title, text, bomb = -1) {
  G.over = true; endDrag(); G.running = false; const g = G, price = 60 + 60 * g.conts; if (bomb < 0) play('lose');
  setTimeout(() => { if (G !== g) return; sheet(`<h2>${title}</h2><p>${text} ${plural(E.left(g.L, g.s), 'block')} left.</p><button class="big" id="cont" ${S.coins < price ? 'disabled' : ''}>${bomb >= 0 ? 'Remove it and play on' : 'Keep going: +20 seconds'}<small>${price} coins (you have ${S.coins})</small></button><button class="big alt" id="quit">${g.lv ? 'Give up (lose a heart)' : 'Try again'}</button>`, { close: false });
    on('cont', () => { if (S.coins < price) return; S.coins -= price; g.conts++; g.lost = true; save(); shut(false); g.over = false; g.running = true; if (bomb >= 0) { const r = E.rocket(g.L, g.s, bomb), b4 = snapshot(); g.s = board.s = r.s; g.t = Math.max(g.t, g.elapsed + 10); after(b4, r.up); } else g.t = g.elapsed + 20; hud(); });
    on('quit', () => { shut(false); defeat(); });
  }, bomb >= 0 ? 700 : 100);
}
function defeat() {
  const lv = G.lv; if (!lv) return begin(0); charge(lv);
  if (!hearts().n) return noHearts(); sheet(`<h2>So close</h2><p>${plural(hearts().n, 'heart')} left. Every level can be beaten without boosters.</p><button class="big" id="retry">Try again</button>`, { then: home }); on('retry', () => { shut(false); begin(lv); });
}
function charge(lv) { if (G.relaxed) return; loseHeart(); if (lv === S.lv) { S.tries++; S.streak = 0; } save(); }
function leaveLevel(go) { // Walking away after starting costs a heart, like losing.
  if (!G.lv || G.relaxed || !G.moves) return go(); sheet('<h2>Give up this try?</h2><p>You have already started, so it costs a heart and ends your streak.</p><button class="big" id="stay">Keep playing</button><button class="big alt" id="leave">Give up</button>', { then: resume }); on('stay', () => shut()); on('leave', () => { charge(G.lv); shut(false); if (relaxed() || hearts().n) go(); else noHearts(); });
}
function resume() { $('stage').classList.remove('hide'); }
function pause() {
  if (!G || G.over) return; $('stage').classList.add('hide'); sheet(`<h2>Paused</h2><p>${G.lv ? 'Level ' + G.lv : 'Daily puzzle'}. The clock is stopped.</p><button class="big" id="res">Resume</button><button class="big alt" id="rules">What's on this board</button><button class="big alt" id="opt">Settings</button><button class="big alt" id="out">Leave level</button>`, { then: resume });
  on('res', () => shut()); on('rules', () => guide(obstacles(G.L), pause)); on('opt', () => settings(pause)); on('out', () => leaveLevel(home));
}
$('pause').onclick = () => { play('tap'); pause(); };
$('again').onclick = () => { if (!G || G.over) return; play('tap'); leaveLevel(() => begin(G.lv)); };

// ---- Settings, guide, about ------------------------------------------------------------------------
function settings(back = home) {
  const row = (k, t, s) => `<label class="row"><div>${t}<small>${s}</small></div><input class="switch" type="checkbox" data-s="${k}" ${S.set[k] ? 'checked' : ''}></label>`;
  sheet(`<h2>Settings</h2>${row('sound', 'Sound', 'Block and booster effects')}${row('music', 'Music', 'Soft background tune')}${row('haptics', 'Vibration', 'Android phones. iPhone browsers do not allow it')}${row('symbols', 'Color symbols', 'Adds a shape to every color, for color-blind play')}${row('relaxed', 'Relaxed mode', 'No clock or hearts, fewer coins, no streak. Applies from the next level')}<button class="big alt" id="guide">Obstacle guide</button><button class="big alt" id="classic">Play the original 48 levels</button><button class="link" id="wipe">Erase all progress</button>`, { then: back });
  document.querySelectorAll('[data-s]').forEach(e => e.onchange = () => { S.set[e.dataset.s] = e.checked; configure(S.set); board.symbols = S.set.symbols; board.dirty = true; music(); save(); play('tap'); });
  on('guide', () => guide(Object.keys(INFO), () => settings(back))); on('classic', () => { location.href = 'classic/index.html'; });
  on('wipe', () => { sheet('<h2>Erase everything?</h2><p>Levels, coins, boosters and album go back to the start. This cannot be undone.</p><button class="big" id="no">Keep my progress</button><button class="big alt" id="yes">Erase it</button>', { then: back }); on('no', () => shut()); on('yes', () => { wipe(); shut(false); home(); }); });
}
function guide(ids, back) {
  sheet(`<h2>Obstacles</h2>${ids.length ? '' : '<p>None on this board. Just match the colors.</p>'}${ids.map(id => `<button class="row" style="width:100%" data-o="${id}"><div>${INFO[id][0]}<small>${INFO[id][1]}</small></div>›</button>`).join('')}`, { then: back, cls: 'guide' }); document.querySelectorAll('[data-o]').forEach(e => e.onclick = () => lesson(e.dataset.o, () => guide(ids, back)));
}
function about() {
  const facts = `Chroma Escape ${VERSION}\nLevels: ${LAST} + ${DAILY.length} daily\nSystem: ${navigator.platform || 'unknown'}, ${innerWidth}×${innerHeight} @${devicePixelRatio}x\nBuilt with: plain JavaScript and Canvas, no libraries`;
  sheet(`<img class="app" src="icon.svg" alt=""><h2>Chroma Escape</h2><p style="margin-top:0">Version ${VERSION}</p><button class="big alt" id="upd">Check for Updates</button><p id="upd-r" role="status"></p><p class="by">An App by NexaSecure Cloud and AI</p><p>Slide every block out through the door of its color before the clock runs out. No ads, no purchases, no account.</p><div class="trio"><a href="https://github.com/${REPO}" target="_blank" rel="noopener">GitHub</a><a href="https://github.com/${REPO}/issues/new" target="_blank" rel="noopener">Report issue</a><button id="lic">License</button></div><div class="mono">${facts}</div><button class="link" id="copy">Copy details</button><div class="company"><img src="assets/company-logo.png" alt="NexaSecureAI: Intelligence, Innovation, Impact"></div><p class="fine">© 2026 NexaSecure Cloud and AI Inc. All artwork, sound and levels are original. Inspired by the color-block genre; not affiliated with Rollic or Color Block Jam. No bundled open-source software.</p>`, { cls: 'about' });
  on('upd', async e => { e.disabled = true; $('upd-r').textContent = 'Checking…'; const m = await checkForUpdates(); if (!$('upd-r')) return; e.disabled = false; $('upd-r').textContent = m.text; if (m.newer) { e.textContent = 'Update now'; e.onclick = () => location.reload(); } });
  on('lic', () => { sheet('<h2>License</h2><p>© 2026 NexaSecure Cloud and AI Inc. All rights reserved. The source is public to read; no open-source license has been chosen for it.</p>', { then: about }); });
  on('copy', async e => { try { await navigator.clipboard.writeText(facts); e.textContent = 'Copied'; } catch { e.textContent = 'Select the text to copy it'; } });
}

// ---- Input plumbing and main loop --------------------------------------------------------------------
$('board').addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id || !G || G.over) return; const p = board.cell(e); pull(p[0] - drag.p[0], p[1] - drag.p[1]); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('board').addEventListener(t, e => { if (drag && e.pointerId === drag.id) endDrag(); });
$('board').addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (!G || G.over || $('dialog').open || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(), v = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (k === 'p' || k === 'escape') { e.preventDefault(); return pause(); }
  const live = G.L.blocks.map((_, i) => i).filter(i => E.active(G.s, i));
  if (k === 'q' || k === 'e') { const n = live.indexOf(board.sel); board.sel = live[(n + (k === 'e' ? 1 : live.length - 1 + (n < 0)) + live.length) % live.length]; board.dirty = true; const i = board.sel, b = G.L.blocks[i]; return toast(`${E.crateLeft(G.L, G.s, i) ? 'Crate' : b.stone ? 'Stone' : E.color(G.L, G.s, i) < 0 ? 'Rainbow block' : tint(E.color(G.L, G.s, i)).name + ' block'}, row ${G.s.y[i] + 1}, column ${G.s.x[i] + 1}`); }
  if (k === 'enter' && G.arm && live.includes(board.sel)) { e.preventDefault(); return fire(board.sel); }
  if (!v || drag || !live.includes(board.sel)) return; e.preventDefault(); if (!grab(board.sel, [0, 0], -1)) return; pull(v[0], v[1]); if (drag && !Math.round(drag.fx) && !Math.round(drag.fy)) pull(v[0] * 1.3, v[1] * 1.3); endDrag();
});
let last = performance.now(), beep = 0;
function tick(now) {
  const dt = Math.min(1, (now - last) / 1000); last = now;
  if (G?.running && !G.over && !$('dialog').open && !document.hidden && !G.relaxed) {
    if (G.frozen > 0) { G.frozen -= dt; if (G.frozen <= 0) { G.frozen = 0; $('frost').classList.remove('on'); } }
    else {
      const was = Math.ceil(G.elapsed); G.elapsed += dt; board.elapsed = G.elapsed;
      if (Math.ceil(G.elapsed) !== was) { if (G.L.blocks.some(b => b.bomb)) board.dirty = true; const l = G.t - G.elapsed; if (l <= 10 && l > 0 && beep !== Math.ceil(l)) { beep = Math.ceil(l); play('tick'); } }
      const b = G.L.blocks.findIndex((q, i) => q.bomb && E.active(G.s, i) && G.elapsed >= q.bomb); hud();
      if (b >= 0) explode(b); else if (G.elapsed >= G.t) fail('Time’s up!', 'The clock beat you this time.');
    }
    hud();
  }
  if (!$('game').hidden) board.frame(now); requestAnimationFrame(tick);
}
new ResizeObserver(() => { if (G) size(); }).observe($('stage'));
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && G?.running && !$('dialog').open) pause(); });
setInterval(() => { if (!$('home').hidden) bars(); }, 1000);
configure(S.set); buildMap(); home(); requestAnimationFrame(tick);
addEventListener('pointerdown', () => music(), { once: true });
if (!DEV) gift();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (DEV) { window.dev = { get G() { return G; }, board, E, S, begin, reach, save, home, win, fail, explode, lesson }; const l = +new URLSearchParams(location.search).get('level'); if (l) begin(l); }
