// Everything the game remembers, in this browser only.
const KEY = 'chroma-escape-5';
export const HEARTS = 5, HEART_MS = 20 * 60e3;
const fresh = () => ({ lv: 1, coins: 200, hearts: HEARTS, heartAt: 0, boosts: { freeze: 0, hammer: 0, rocket: 0, vacuum: 0 }, given: {}, streak: 0, best: 0, tries: 0, rain: 0, seen: {}, album: [], quests: null, daily: { day: '', run: 0 }, gift: { day: '', n: 0 }, stats: { wins: 0, blocks: 0, first: 0 }, set: { sound: true, music: true, haptics: true, symbols: false, relaxed: false } });
export let S = fresh();
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') { const f = fresh(); S = { ...f, ...o }; for (const k of ['boosts', 'given', 'seen', 'daily', 'gift', 'stats', 'set']) S[k] = { ...f[k], ...o[k] }; } } catch { /* start fresh */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } }
export function wipe() { const set = S.set; S = fresh(); S.set = set; save(); }
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayNumber = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
export function hearts(now = Date.now()) {
  if (S.hearts >= HEARTS) { S.heartAt = 0; return { n: S.hearts, wait: 0 }; }
  if (!S.heartAt || S.heartAt > now + HEART_MS) S.heartAt = now;
  const got = Math.floor((now - S.heartAt) / HEART_MS);
  if (got > 0) { S.hearts = Math.min(HEARTS, S.hearts + got); S.heartAt = S.hearts >= HEARTS ? 0 : S.heartAt + got * HEART_MS; save(); }
  return { n: S.hearts, wait: S.hearts >= HEARTS ? 0 : HEART_MS - (now - S.heartAt) };
}
export function loseHeart() { hearts(); if (S.hearts > 0) S.hearts--; if (!S.heartAt) S.heartAt = Date.now(); save(); }
