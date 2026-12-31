// All sound is synthesised here; there are no audio files.
let ac, master, musicBus, loop; const on = { sound: true, music: true, haptics: true };
function ready() {
  if (!ac) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return false; ac = new A(); master = ac.createDynamicsCompressor(); master.connect(ac.destination); musicBus = ac.createGain(); musicBus.gain.value = .16; musicBus.connect(master); }
  if (ac.state === 'suspended') ac.resume(); return true;
}
function tone(f, t = 0, d = .15, { type = 'sine', v = .2, to, bus } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, a); if (to) o.frequency.exponentialRampToValueAtTime(to, a + d);
  g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .008); g.gain.exponentialRampToValueAtTime(.0001, a + d); o.connect(g).connect(bus || master); o.start(a); o.stop(a + d + .02);
}
function noise(t = 0, d = .2, f = 1200, v = .2) {
  const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.buffer = b; s.connect(q).connect(g).connect(master); s.start(ac.currentTime + t);
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
const FX = {
  tap: () => tone(420, 0, .06, { v: .12, type: 'triangle' }), step: () => noise(0, .035, 2200, .1), drop: () => { noise(0, .06, 700, .25); tone(180, 0, .08, { v: .14, to: 110 }); },
  no: () => { tone(170, 0, .1, { type: 'square', v: .06 }); tone(130, .09, .13, { type: 'square', v: .06 }); },
  exit: n => { const f = SCALE[Math.min(n, SCALE.length - 1)]; noise(0, .16, 2400, .28); tone(95, 0, .16, { v: .4, to: 45 }); tone(f, 0, .22, { type: 'triangle', v: .22 }); tone(f * 1.5, .07, .28, { v: .14 }); },
  // One row of studs going through the gate: a dry crunch over a low knock, rising as it goes.
  crunch: n => { noise(0, .055, 1500 + n * 170, .55); noise(.012, .04, 420, .5); tone(120 + n * 14, 0, .06, { type: 'square', v: .09, to: 70 }); },
  crack: () => { noise(0, .12, 4200, .3); tone(2100, .02, .12, { v: .08 }); }, unlock: () => { tone(700, 0, .08, { type: 'triangle' }); tone(1050, .08, .18, { type: 'triangle' }); },
  tick: () => tone(980, 0, .05, { type: 'square', v: .05 }), freeze: () => [0, 1, 2, 3].forEach(i => tone(1600 - i * 230, i * .06, .3, { v: .1 })),
  smash: () => { noise(0, .3, 500, .5); tone(140, 0, .25, { v: .3, to: 50 }); }, rocket: () => { noise(0, .5, 1500, .35); tone(200, 0, .45, { type: 'sawtooth', v: .08, to: 1200 }); }, vacuum: () => { noise(0, .7, 600, .4); tone(150, 0, .6, { type: 'sawtooth', v: .07, to: 700 }); },
  boom: () => { noise(0, .8, 180, .9); tone(90, 0, .7, { v: .45, to: 30 }); }, coin: () => { tone(1319, 0, .07, { type: 'square', v: .05 }); tone(1760, .07, .22, { type: 'square', v: .05 }); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * .1, .4, { type: 'triangle', v: .2 }); tone(f / 2, i * .1, .4, { v: .1 }); }), lose: () => [440, 392, 330, 247].forEach((f, i) => tone(f, i * .16, .35, { type: 'triangle', v: .16 })),
};
export function play(n, arg) { if (on.sound && ready()) FX[n]?.(arg || 0); }
export function buzz(p) { if (on.haptics && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(p); } catch { /* unsupported */ } }
const CH = [[262, 330, 392, 494], [220, 262, 330, 392], [175, 220, 262, 330], [196, 247, 294, 349]]; let bar = 0, next = 0;
function schedule() {
  if (!on.music || document.hidden) { next = 0; return; } if (ac.currentTime > next) next = ac.currentTime + .05;
  while (next < ac.currentTime + 1.2) { const c = CH[(bar / 2 | 0) % 4], t = next - ac.currentTime; if (bar % 2 === 0) { tone(c[0] / 2, t, 3.4, { bus: musicBus, v: .5 }); c.forEach(f => tone(f, t, 3.2, { bus: musicBus, v: .13, type: 'triangle' })); } for (let k = 0; k < 4; k++) if (Math.random() < .7) tone(c[Math.random() * 4 | 0] * 2, t + k * .42, .5, { bus: musicBus, v: .22 }); next += 1.68; bar++; }
}
export function configure(o) { Object.assign(on, o); }
export function music() { if (on.music && ready() && !loop) loop = setInterval(schedule, 400); }
export function hush(q) { if (ac) q ? ac.suspend() : ac.resume(); }
