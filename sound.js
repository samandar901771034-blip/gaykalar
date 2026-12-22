// Barcha ovozlar shu yerda sintez qilinadi, audio fayl yo'q.
let ac, out, wet, noise;
export const sound = { on: true, quiet: false }; // quiet: bosh menyudagi ko'rgazma ovozsiz

export function wake() { // iPhone ovozni faqat barmoq tekkanda ochadi
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ac) {
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    out = ac.createGain(); out.gain.value = .85;
    out.connect(comp).connect(ac.destination);
    const n = ac.sampleRate, ir = ac.createBuffer(2, n * 1.6, n);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2;
    }
    const rev = ac.createConvolver(); rev.buffer = ir;
    wet = ac.createGain(); wet.gain.value = .22;
    wet.connect(rev).connect(out);
    noise = ac.createBuffer(1, n, n);
    const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
const live = () => sound.on && ac && ac.state === 'running';

const ready = () => !sound.quiet && live();

function tone(f, t, dur, vol, type = 'sine', slide = 1) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + .003);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(out); g.connect(wet);
  o.start(t); o.stop(t + dur + .02);
}
function hiss(t, dur, vol, f0, f1, q = 1) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; b.type = 'bandpass'; b.Q.value = q;
  b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * .3);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(b).connect(g); g.connect(out); g.connect(wet);
  s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
// Metall jarangi: garmonik bo'lmagan obertonlar
function metal(f, t, vol, dur) {
  [[1, 1], [2.76, .5], [5.4, .28], [8.93, .13]].forEach(([k, v], i) => tone(f * k, t, dur / (1 + i * .8), vol * v));
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];

export const play = {
  pick(c) { if (ready()) { const t = ac.currentTime; metal(SCALE[c % 8], t, .16, .5); hiss(t, .05, .12, 5000, 3000); } },
  // Rezbada buralish: tez-tez chiqillash, ohangi ko'tariladi yoki tushadi
  ratchet(dur, up) {
    if (!ready()) return;
    const t = ac.currentTime, n = Math.max(3, Math.round(dur * 34));
    for (let i = 0; i < n; i++) {
      const k = i / n, p = up ? k : 1 - k, at = t + k * dur;
      hiss(at, .022, .16, 2600 + p * 2600, 1800 + p * 2000, 5);
      tone(1500 + p * 1300, at, .03, .03, 'triangle');
    }
  },
  fly() { if (ready()) { const t = ac.currentTime; hiss(t, .32, .13, 500, 2600, 1.4); tone(420, t, .28, .035, 'sine', 2.2); } },
  tight(c, slot) { // qotirilish: "tir-tiq" va jarang
    if (!ready()) return;
    const t = ac.currentTime;
    hiss(t, .02, .35, 3800, 2600, 3); hiss(t + .055, .03, .45, 2800, 1500, 3);
    tone(170, t + .055, .13, .42, 'sine', .45);
    metal(SCALE[(c + slot) % 8] * 1.5, t + .06, .17, .8);
  },
  reveal(c) { if (ready()) { const t = ac.currentTime; hiss(t, .22, .1, 900, 5200, 1.5); tone(SCALE[c % 8], t + .06, .16, .14, 'triangle', 1.5); metal(SCALE[c % 8] * 1.5, t + .16, .12, .7); } },
  clean() { if (ready()) { const t = ac.currentTime; for (let i = 0; i < 9; i++) hiss(t + i * .035, .05, .26, 1400 + i * 260, 2600 + i * 300, 1.2); [0, 4, 7].forEach((s, i) => metal(880 * 2 ** (s / 12), t + .3 + i * .06, .13, .9)); } },
  unlock() { if (ready()) { const t = ac.currentTime; hiss(t, .02, .5, 3000, 2000, 4); tone(240, t, .07, .4, 'square', .6); hiss(t + .13, .03, .55, 2200, 1200, 3); tone(150, t + .13, .16, .45, 'sine', .5); [0, 5, 9, 12].forEach((s, i) => metal(587.33 * 2 ** (s / 12), t + .26 + i * .07, .15, 1.1)); } },
  coin(i = 0) { if (live()) { const t = ac.currentTime; metal(1318.5 * 2 ** (Math.min(i, 9) / 12), t, .1, .45); } },
  buy() { if (live()) { const t = ac.currentTime; [0, 4, 7, 12, 16].forEach((s, i) => metal(783.99 * 2 ** (s / 12), t + i * .06, .15, .9)); hiss(t + .1, .4, .07, 5000, 9000); } },
  boss() { if (ready()) { const t = ac.currentTime; [[196, 0], [196, .16], [196, .32], [311.1, .48], [261.6, .8], [392, .96]].forEach(([f, d]) => { tone(f, t + d, .3, .2, 'triangle'); tone(f / 2, t + d, .34, .22, 'sine'); metal(f * 4, t + d, .05, .5); }); } },
  no() { if (ready()) { const t = ac.currentTime; tone(150, t, .12, .3, 'triangle', .7); tone(120, t + .1, .16, .3, 'triangle', .7); } },
  full(k = 1) { if (ready()) { const t = ac.currentTime; [0, 2, 4, 7, 9].forEach((s, i) => metal(659.25 * 2 ** ((s + (k - 1) * 2) / 12) * (i > 3 ? 1.12 : 1), t + i * .075, .15, 1.1)); hiss(t + .3, .7, .05, 6000, 9000, 1); } },
  win() {
    if (!ready()) return;
    const t = ac.currentTime + .1;
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) => { metal(f, t + i * .11, .16, 1.3); tone(f / 2, t + i * .11, .3, .1, 'triangle'); });
    [261.6, 329.6, 392, 523.25].forEach(f => tone(f, t + .8, 1.9, .09, 'triangle'));
  },
  star(i) { if (ready()) { const t = ac.currentTime; metal([783.99, 987.77, 1318.5][i], t, .24, 1.2); hiss(t, .25, .08, 4000, 9000); } },
  combo(n) { if (ready()) { const t = ac.currentTime; for (let i = 0; i < 3 + n; i++) tone(523.25 * 2 ** ([0, 4, 7, 12, 16, 19, 24, 28][i % 8] / 12), t + .3 + i * .055, .28, .16, 'triangle'); } },
  tap() { if (live()) tone(700, ac.currentTime, .06, .12, 'triangle', 1.4); }
};
