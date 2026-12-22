import * as T from './lib/three.module.min.js';
import { LEVELS, PAR, DAILY, DPAR } from './levels.js';
import { CAP, setCap, parse, full, won, movable, solve, settle, locked, isRust, pickable } from './solver.js';
import { sound, wake, play } from './sound.js';
import * as S from './scene.js';
import { TOP } from './scene.js';

const $ = id => document.getElementById(id);
const { scene, camera, renderer, slotY } = S;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY = 'gaykalar3d.v2', OLD = 'gaykalar3d.v1';
// Yordamlar soni: 100-darajagacha 2 barobar, keyin 3 barobar
const kit = l => { const k = l > 100 ? 3 : 2; return { undo: 5 * k, hint: 3 * k, extra: 2 * k }; };
const PAINT = ['#1559f5', '#d80d2c', '#0c9a48', '#7a28e8', '#ff5200', '#e83e92', '#0e8fb0', '#7d4019'];

// ---------- O'yinchilar va saqlash
const fresh = (o = {}) => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: '', paint: 0, level: 1, open: 1, done: 0, stars: {}, best: {}, seen: {}, bolts: null, cap: 4, log: [], ...kit(1), moves: 0, kit: 2, coins: 0, own: [], nut: 'metall', bolt: 'polat', bg: 'yashil', day: '', streak: 0, mode: '', ...o });
// Kun hisobi: telefonning mahalliy sanasi bo'yicha
const dayNo = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const GIFT = [100, 120, 140, 160, 180, 200, 300];
const streakNow = p => dayNo() - p.day <= 1 && p.day !== '' ? p.streak : 0;
const now = () => G.mode === 'daily' ? 'd' : G.level;
const boss = () => !G.mode && isBoss(G.level);
let D = { v: 2, free: false, cur: '', sound: true, lite: false, players: [] };
let G = fresh();            // hozirgi o'yinchi
let demo = false;           // bosh menyu ortidagi o'zi o'ynaydigan ko'rgazma
const total = p => Object.values(p.stars).reduce((a, b) => a + b, 0);
const limits = l => { const p = l === 'd' ? DPAR[dayNo() % DAILY.length] : PAR[l - 1]; return [p + Math.max(2, Math.ceil(p * .2)), p + Math.max(4, Math.ceil(p * .6))]; };
// 3 yulduz: deyarli eng qisqa yechim. Qo'shimcha bolt olinsa, ko'pi bilan 2 ta.
const rate = (l, moves, helped) => { const [a, b] = limits(l), n = moves <= a ? 3 : moves <= b ? 2 : 1; return helped ? Math.min(2, n) : n; };
let B = [];                 // ekrandagi boltlar
let clock = 0;
let picked = -1, queue = [], plan = null, tip = null, over = false, epoch = 0, chain = 0, chainAt = -9;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch {} };
const code = b => (b.lock || '') + b.nuts.map(n => n.hid ? n.c.toUpperCase() : n.rust ? String.fromCharCode(n.c.charCodeAt(0) + 12) : n.c).join('');
const isBoss = l => l % 10 === 0;
const state = () => B.map(code);

// ---------- Animatsiya
const tweens = new Set();
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeIn = k => k * k, easeOut = k => 1 - (1 - k) ** 3, easeIO = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const tw = (d, f, e = k => k) => new Promise(done => tweens.add({ t: 0, d, f, e, done }));
const wait = d => d > 0 ? tw(d, () => {}) : Promise.resolve();
const SPIN = 7.5, HEX = Math.PI / 3;
let HOVER = TOP + .42;

async function lift(n) { // tanlanganda: buralib rezbadan chiqadi
  const j = ++n.job, y0 = n.o.position.y, r0 = n.o.rotation.y, h = HOVER - y0, d = .1 + .075 * h;
  play.ratchet(d, true);
  await tw(d, k => { if (n.job === j) { n.o.position.y = y0 + h * k; n.o.rotation.y = r0 + h * k * SPIN; } }, easeIO);
  if (n.job === j) n.float = true;
}
async function screwDown(n, slot, quiet) {
  const j = n.job, y0 = n.o.position.y, y1 = slotY(slot), r0 = n.o.rotation.y, h = y0 - y1;
  const r1 = Math.floor((r0 - h * SPIN) / HEX) * HEX + S.REST, d = .12 + .085 * h;
  if (!quiet) play.ratchet(d, false);
  await tw(d, k => { if (n.job === j) { n.o.position.y = lerp(y0, y1 + .05, k); n.o.rotation.y = lerp(r0, r1 + .55, k); } }, easeIO);
  if (n.job !== j) return false;
  tw(.2, k => { // siqib qotirish
    if (n.job !== j) return;
    n.o.position.y = lerp(y1 + .05, y1, clamp(k * 3)); n.o.rotation.y = r1 + .55 * (1 - back(clamp(k * 1.6)));
    const q = Math.sin(clamp(k) * Math.PI); n.o.scale.set(1 + q * .07, 1 - q * .16, 1 + q * .07);
  }).then(() => { if (n.job === j) { n.o.rotation.y = S.REST; n.o.scale.setScalar(1); } });
  await wait(.07);
  return true;
}
function drop(b) { // tanlov bekor
  const n = b.nuts.at(-1);
  if (!n) return;
  n.float = false; n.job++; screwDown(n, b.nuts.length - 1);
}
async function fly(n, to, slot, delay) {
  const j = ++n.job; n.float = false;
  await wait(delay);
  if (n.job !== j) return;
  const p = n.o.position, y0 = p.y, r0 = n.o.rotation.y, h = HOVER - y0;
  if (h > .02) {
    const d = .06 + .06 * h; play.ratchet(d, true);
    await tw(d, k => { if (n.job === j) { p.y = y0 + h * k; n.o.rotation.y = r0 + h * k * SPIN; } }, easeIn);
    if (n.job !== j) return;
  }
  const x0 = p.x, z0 = p.z, x1 = to.g.position.x, z1 = to.g.position.z, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
  const r = n.o.rotation.y, spin = new T.Quaternion(), tilt = new T.Quaternion(), ax = new T.Vector3(dz / L, 0, -dx / L), up = new T.Vector3(0, 1, 0);
  const color = S.COLORS[n.c], arc = .7 + L * .13;
  play.fly();
  await tw(.27 + L * .016, k => {
    if (n.job !== j) return;
    p.set(x0 + dx * k, HOVER + Math.sin(k * Math.PI) * arc, z0 + dz * k);
    spin.setFromAxisAngle(up, r + k * 6); tilt.setFromAxisAngle(ax, k * Math.PI * 2);
    n.o.quaternion.copy(tilt.multiply(spin));
    if (k < .97) S.trail(p, color);
  }, easeIO);
  if (n.job !== j) return;
  n.o.rotation.set(0, r + 6, 0); p.set(x1, HOVER, z1);
  if (!await screwDown(n, slot)) return;
  play.tight(n.c.charCodeAt(0) - 97, slot);
  S.sparkle(x1, slotY(slot) - S.H / 2, z1, color); S.wave(x1, slotY(slot) - S.H / 2 + .02, z1, color);
  try { navigator.vibrate?.(12); } catch {}
}

// ---------- Yashirin, zanglagan, qulflangan
function mark(want) { // mantiqni darrov yangilaydi, ko'rinish uchun o'zgarishlar ro'yxatini qaytaradi
  const out = [];
  want.forEach((t, i) => {
    const b = B[i], lock = locked(t) ? +t[0] : 0, ns = lock ? t.slice(1) : t;
    if (b.lock !== lock) { b.lock = lock; out.push({ b, lock }); }
    b.nuts.forEach((n, k) => { const ch = ns[k], hid = ch < 'a', rust = isRust(ch); if (n.hid !== hid || n.rust !== rust) { out.push({ b, n, was: n.hid ? 'hid' : n.rust ? 'rust' : '', kind: hid ? 'hid' : rust ? 'rust' : '' }); n.hid = hid; n.rust = rust; } });
  });
  return out;
}
const doneCount = () => state().filter(full).length;
function reveal(n) {
  const e = epoch, c = n.c; play.reveal(c.charCodeAt(0) - 97);
  let swapped = false;
  return tw(.42, k => { if (e !== epoch) return; if (k > .45 && !swapped) { swapped = true; S.dress(n, ''); S.sparkle(n.o.position.x, n.o.position.y, n.o.position.z, S.COLORS[c], 12); } const q = Math.sin(k * Math.PI); n.o.scale.set(1 + q * .16, 1 + q * .1, 1 + q * .16); n.glint = q; }).then(() => { if (e === epoch) { n.glint = 0; n.o.scale.setScalar(1); if (!swapped) S.dress(n, ''); } });
}
function clean(n) {
  const e = epoch, p = n.o.position; play.clean(); S.flakes(p.x, p.y, p.z);
  return tw(.6, k => { if (e === epoch) { S.setRust(n, .62 * (1 - k)); n.glint = Math.sin(k * Math.PI) * .8; } }).then(() => { if (e === epoch) { n.glint = 0; S.dress(n, ''); S.star(p.x + .3, p.y + .2, p.z + .8, .55); } });
}
async function unlock(b) {
  const e = epoch, g = b.seal, x = b.g.position.x, z = b.g.position.z; if (!g) return;
  play.unlock();
  await tw(.22, k => { g.userData.bow.position.y = .5 + back(k) * .24; g.rotation.z = Math.sin(k * 20) * .12; }); if (e !== epoch) return;
  S.sparkle(x, 1.5, z + .9, 0xffb800, 26); S.wave(x, .4, z, 0xffb800);
  await tw(.6, k => { g.position.set(k * .9, 1.45 + 2.6 * k - 7.5 * k * k, 1.12 + k * 1.9); g.rotation.set(-.42 + k * 5, k * 3, k * 2); g.scale.setScalar(1.18 * (1 - k * k * .9)); });
  if (e === epoch) { g.visible = false; S.star(x, TOP + .1, z + .3, .7); }
}
const paintLocks = () => { const d = doneCount(); B.forEach(b => S.lockCount(b, b.lock - d)); };

// ---------- Yurish
async function move(i, j, n, undoing, prev) {
  const at = G.moves, a = B[i], b = B[j], e = epoch, start = b.nuts.length, nuts = a.nuts.splice(-n).reverse();
  b.nuts.push(...nuts);
  a.busy++; b.busy++;
  tip = null; S.arrow.visible = false;
  if (undoing && a.cap.visible) uncap(a);
  const news = undoing ? (prev ? mark(prev) : []) : mark(settle(state()));
  for (const c of news) if (c.was === 'hid' && c.b !== b) wait(.28).then(() => e === epoch && reveal(c.n));
  store();
  wait(.1 + n * .13).then(() => { if (e === epoch) { a.busy--; flush(); } });
  await Promise.all(nuts.map((x, k) => fly(x, b, start + k, k * .13)));
  if (e !== epoch) return;
  b.busy--;
  if (undoing) for (const c of news) { if (c.n) S.dress(c.n, c.kind); else S.setLock(c.b, c.lock, c.lock); }
  else for (const c of news) { if (c.was === 'rust') clean(c.n); else if (c.was === 'hid' && c.b === b) S.dress(c.n, ''); }
  if (!undoing && full(code(b)) && start + n === CAP) await crown(b, e, demo ? 1 : streak(at));
  if (e !== epoch) return;
  for (const c of news) if (!undoing && !c.n) unlock(c.b);
  paintLocks();
  flush();
  if (!undoing && !over) {
    if (won(state())) (demo ? wait(1.6).then(() => e === epoch && show()) : victory());
    else if (!demo && !B.some(x => x.busy) && !anyMove()) say("Yurish qolmadi. Orqaga qayting yoki bolt qo'shing.", 5);
  }
}
const anyMove = () => { const s = state(); return s.some((_, i) => s.some((_, j) => movable(s, i, j))); };

let bonus = 0; // shu darajadagi kombo tangalari
function streak(at) { // kombo: 3 yurish ichida yana bir rang yig'ildi
  chain = at - chainAt <= 3 ? chain + 1 : 1; chainAt = at;
  if (chain > 1) { bonus += 5 * (chain - 1); banner(`Kombo ×${chain}!`); play.combo(chain); }
  return chain;
}
async function crown(b, e, k = 1) { // 4 tasi yig'ildi: oltin qalpoq
  const { x, z } = b.g.position;
  play.full(k);
  b.nuts.forEach((n, k) => wait(k * .07).then(() => tw(.45, t => { n.glint = Math.sin(t * Math.PI); }).then(() => { n.glint = 0; })));
  b.cap.visible = true;
  if (!demo) S.confetti(x, TOP + .4, z, 24 + 14 * k, 1 + k * .08);
  const end = slotY(CAP - 1) + S.H / 2;
  await tw(.42, k => { b.cap.position.y = lerp(TOP + 2.2, end, k); b.cap.rotation.y = -k * 14; b.cap.scale.setScalar(clamp(k * 4, .01)); }, easeIn);
  if (e !== epoch) return;
  S.wave(x, end, z, 0xffb800); S.star(x + .25, end + .55, z + .3, .62);
  tw(.18, k => { const q = Math.sin(k * Math.PI); b.cap.scale.set(1 + q * .15, 1 - q * .25, 1 + q * .15); });
}
function uncap(b) { const y = b.cap.position.y; tw(.2, k => { b.cap.position.y = y + k * 1.5; b.cap.scale.setScalar(Math.max(.01, 1 - k)); }).then(() => { b.cap.visible = false; }); }

function tap(i) {
  if (over || demo) return;
  if (B[i].busy || (picked >= 0 && B[picked].busy)) { if (queue.length < 4) queue.push(i); return; }
  act(i);
}
function flush() { while (queue.length && !over) { const i = queue[0]; if (B[i].busy || (picked >= 0 && B[picked].busy)) return; queue.shift(); act(i); } }
function refuse(i, t) { // qulf yoki zang: nega bo'lmasligini aytadi
  if (locked(t)) { play.no(); shake(B[i]); say(`Qulf: yana ${B[i].lock - doneCount()} ta rang yig'ing`, 3); return true; }
  if (t && isRust(t.at(-1))) { play.no(); shake(B[i]); say("Zanglagan: ustiga shu rangdagi gaykani qo'ying", 3.5); return true; }
  return false;
}
function act(i) {
  const s = state();
  if (picked < 0) {
    if (refuse(i, s[i])) return;
    if (!s[i] || full(s[i])) { if (s[i]) S.star(B[i].g.position.x, TOP + .5, B[i].g.position.z, .8); return; }
    picked = i; play.pick(s[i].charCodeAt(s[i].length - 1) - 97); lift(B[i].nuts.at(-1)); return;
  }
  const from = picked;
  tip = null; S.arrow.visible = false;
  if (i === from) { picked = -1; drop(B[i]); return; }
  const n = movable(s, from, i);
  picked = -1;
  if (n) {
    if (plan && plan.length && plan[0][0] === from && plan[0][1] === i) plan.shift(); else plan = null;
    if (!demo) { G.moves++; G.log.push([from, i, n, s]); if (G.log.length > 16) G.log.shift(); }
    move(from, i, n); paint();
  } else {
    drop(B[from]); if (locked(s[i])) { refuse(i, s[i]); return; }
    play.no(); shake(B[i]);
    if (pickable(s[i])) { picked = i; lift(B[i].nuts.at(-1)); }
  }
}
function shake(b) { const x = b.x; tw(.3, k => { const d = Math.sin(k * 22) * (1 - k) * .13; b.g.position.x = x + d; b.nuts.forEach(n => { if (!n.float) n.o.position.x = x + d; }); }).then(() => { b.g.position.x = b.x; b.nuts.forEach(n => { if (!b.busy) n.o.position.x = b.x; }); }); }

// ---------- Tugmalar
const idle = () => !over && !demo && !B.some(b => b.busy);
function undo() {
  if (!idle()) return;
  if (!G.log.length) return say("Hali yurish yo'q");
  if (!G.undo) return say('Orqaga qaytarish tugadi');
  if (picked >= 0) { drop(B[picked]); picked = -1; }
  const [i, j, n, prev] = G.log.pop(); G.undo--; plan = null; chain = 0; chainAt = -9; G.moves = Math.max(0, G.moves - 1);
  move(j, i, n, true, prev); paint();
}
function hint() {
  if (!idle() || tip) return;
  if (!G.hint) return say('Maslahatlar tugadi');
  if (!plan || !plan.length) plan = solve(state());
  if (!plan || !plan.length) return say("Bu holatdan yechim topilmadi. Orqaga qayting yoki bolt qo'shing.", 5);
  const [i, j] = plan[0];
  G.hint--; if (picked !== i) { if (picked >= 0) drop(B[picked]); picked = i; play.pick(2); lift(B[i].nuts.at(-1)); }
  tip = j; S.arrow.visible = true; S.arrow.position.set(B[j].g.position.x, TOP + 1.6, B[j].g.position.z);
  store(); paint();
}
function addBolt() {
  if (!idle()) return;
  if (!G.extra) return say("Qo'shimcha boltlar tugadi");
  if (picked >= 0) { drop(B[picked]); picked = -1; }
  G.extra--; plan = null; tip = null; S.arrow.visible = false;
  const b = S.makeBolt(); B.push(b); layout(); play.full();
  b.g.scale.setScalar(.01); tw(.5, k => b.g.scale.setScalar(Math.max(.01, back(k))));
  S.confetti(b.x, 1, b.g.position.z, 16, .7);
  store(); paint();
}
function store() { if (demo) return; G.bolts = state(); save(); }

// ---------- Daraja
function load(level, resume) {
  epoch++; tweens.clear(); queue = []; picked = -1; plan = null; tip = null; over = false; chain = 0; chainAt = -9; bonus = 0; S.arrow.visible = false;
  for (const b of B) { scene.remove(b.g); b.ring.material.dispose(); for (const n of b.nuts) { scene.remove(n.o); n.o.material.dispose(); } }
  $('win').hidden = true; $('tools').hidden = $('top').hidden = demo; $('home').hidden = !demo; sound.quiet = demo;
  if (!resume) Object.assign(G, { level, bolts: null, log: [], ...kit(now() === 'd' ? 'd' : level), moves: 0 });
  const set = demo ? { cap: 4, bolts: demo } : resume && G.bolts ? { cap: G.cap || 4, bolts: G.bolts } : parse(G.mode ? DAILY[dayNo() % DAILY.length] : LEVELS[level - 1]), src = set.bolts;
  setCap(set.cap); S.wear(G.nut, G.bolt); S.setHeight(set.cap); HOVER = TOP + .42; if (!demo) G.cap = set.cap;
  document.body.dataset.bg = G.bg;
  B = src.map(t => { const b = S.makeBolt(), need = locked(t) ? +t[0] : 0; b.nuts = [...(need ? t.slice(1) : t)].map(S.makeNut); if (need) S.setLock(b, need, need); return b; });
  paintLocks(); document.body.classList.toggle('boss', !demo && boss());
  layout();
  const e = epoch;
  B.forEach((b, i) => {
    if (full(code(b))) { b.cap.visible = true; b.cap.position.y = slotY(CAP - 1) + S.H / 2; }
    if (calm) return;
    b.nuts.forEach((n, k) => { // gaykalar yuqoridan tushib joylashadi
      const y = n.o.position.y; n.o.position.y = y + 9; n.o.scale.setScalar(.01); const j = n.job;
      wait(i * .035 + k * .07).then(() => e === epoch && n.job === j && tw(.42, q => { if (n.job === j) { n.o.position.y = lerp(y + 5, y, q); n.o.scale.setScalar(clamp(q * 3, .01)); n.o.rotation.y = S.REST + (1 - q) * 5; } }, easeOut));
    });
  });
  store(); paint();
  if (demo) return;
  if (won(state())) { victory(); return; } // yutib turib yopilgan bo'lsa
  intro(level);
}
// Yangi qoida birinchi uchraganda tushuntiriladi
const NEWS = [
  ['tall', () => CAP > 4, 'Baland boltlar', "Endi har bir rangdan 5 ta gayka bor, boltga ham 5 tadan yig'iladi. Keyinroq 6, 7 va 8 tagacha ko'payadi."],
  ['hid', t => /[A-L]/.test(t), 'Yashirin gayka', "\u201c?\u201d belgili gaykaning rangi noma'lum. U eng tepada qolganda rangi ochiladi."],
  ['lock', t => /\d/.test(t), 'Qulflangan bolt', "Oltin qulfdagi raqam nechta rang yig'ish kerakligini ko'rsatadi. Yig'sangiz, bolt ochiladi."],
  ['rust', t => /[m-x]/.test(t), 'Zanglagan gayka', "Zanglagan gayka o'zi ko'chmaydi. Ustiga xuddi shu rangdagi gaykani qo'ysangiz, zangi tozalanadi."]
];
function intro(level) {
  const t = state().join('|'), n = NEWS.find(([k, f]) => !G.seen[k] && f(t)), e = epoch;
  if (n) wait(1.1).then(() => { if (e !== epoch) return; G.seen[n[0]] = 1; save(); ask({ title: n[2], text: n[3], yes: 'Tushunarli', no: '', ok: () => intro(level) }); });
  else if (boss() && !G.moves) { banner('Boss daraja!'); play.boss(); }
}
function banner(text) { const c = $('combo'); c.textContent = text; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
// Bosh menyu: orqada o'yin o'zi o'ynab turadi
const SHOWS = ['dadb|bbab|adda|', 'gfgf|fchg|cchh|fghc|', 'bfFf|abBa|FaAb|', 'eheh|bbhe|bbhe|'];
let showI = 0, homeAt = 0;
async function show() {
  if (!demo) homeAt = clock;
  leaveDaily();
  demo = SHOWS[showI++ % SHOWS.length].split('|'); home(); load(0, true);
  const e = epoch, path = solve(demo) || [];
  await wait(1.6);
  for (const [i, j] of path) {
    if (e !== epoch) return;
    act(i); await wait(.55); if (e !== epoch) return;
    act(j); await wait(2.1);
  }
}
const playLevel = (l, resume) => { leaveDaily(); demo = false; load(l, resume); };
// Kunlik daraja: asosiy o'yin holati chetga olib qo'yiladi
const RUN = ['bolts', 'cap', 'log', 'undo', 'hint', 'extra', 'moves'];
const pack = o => Object.fromEntries(RUN.map(k => [k, o[k]]));
function leaveDaily() { if (G.mode !== 'daily') return; G.dayRun = { ...pack(G), no: G.dayRun?.no }; Object.assign(G, G.keep); G.keep = null; G.mode = ''; save(); }
function playDaily(again) {
  leaveDaily(); G.keep = pack(G); const run = !again && G.dayRun?.no === dayNo() && G.dayRun.bolts ? G.dayRun : null;
  G.mode = 'daily'; Object.assign(G, run ? pack(run) : { bolts: null, log: [], ...kit('d'), moves: 0 }); G.dayRun = { no: dayNo() };
  demo = false; load(G.level, !!run);
}
async function victory() {
  over = true; const e = epoch, day = G.mode === 'daily', passed = G.level, last = passed === LEVELS.length, moves = G.moves, big = boss(), key = now();
  const got = rate(key, moves, G.extra < kit(key).extra), old = G.stars[passed] || 0; let earn = bonus, title, text;
  if (day) {
    const first = G.day !== dayNo(); if (first) { G.streak = streakNow(G) + 1; G.day = dayNo(); earn += GIFT[Math.min(G.streak, 7) - 1]; } else earn = 0;
    title = 'Kunlik daraja yechildi!'; text = first ? `Ketma-ket ${G.streak}-kun. Ertaga yana keling!` : 'Bugungi mukofot olingan. Ertaga yangi daraja.';
    G.dayRun = { no: dayNo() }; Object.assign(G, { bolts: null, log: [], ...kit('d'), moves: 0 });
  } else {
    G.open = Math.max(G.open, Math.min(LEVELS.length, passed + 1)); G.done = Math.max(G.done || 0, passed);
    const rec = !G.best[passed] || moves < G.best[passed]; if (rec) G.best[passed] = moves;
    earn += old ? 5 + Math.max(0, got - old) * 10 : (10 + got * 10) * (big ? 3 : 1);
    G.stars[passed] = Math.max(old, got);
    title = big ? 'Boss yengildi!' : got === 3 ? 'Ajoyib!' : got === 2 ? 'Barakalla!' : 'Yechildi!';
    text = `${passed}-daraja, ${moves} yurish. ` + (got < 3 ? `3 yulduz uchun: ${limits(passed)[0]} yurish` : rec ? 'Yangi rekord!' : `Rekord: ${G.best[passed]}`);
    G.level = last ? passed : passed + 1; Object.assign(G, { bolts: null, log: [], ...kit(G.level), moves: 0 });
  }
  G.coins += earn; save();
  play.win();
  for (let i = 0; i < (big || day ? 11 : 5); i++) wait(i * .16).then(() => { if (e === epoch) { const b = B[Math.floor(Math.random() * B.length)]; S.confetti(b.x, 2.5, b.g.position.z, 42, 1.15); } });
  await wait(1.15);
  if (e !== epoch) return;
  passedLevel = passed; passedDay = day;
  $('wT').textContent = title; $('wP').textContent = text; $('wC').textContent = '+0'; $('wC').hidden = !earn;
  $('bNext').textContent = day ? `${G.level}-darajaga o'tish` : last ? 'Darajalar' : 'Keyingi daraja';
  const st = [...$('wS').children]; st.forEach(x => x.classList.remove('on'));
  $('tools').hidden = true; $('win').hidden = false;
  for (let i = 0; i < got; i++) { await wait(.32); if (e !== epoch) return; st[i].classList.add('on'); play.star(i); }
  for (let i = 1; i <= 10 && earn; i++) { await wait(.07); if (e !== epoch) return; $('wC').textContent = `+${Math.round(earn * i / 10)}`; play.coin(i); }
}
let passedDay = false;
let passedLevel = 1;

// ---------- Joylashuv: ekranga eng katta sig'adigan qatorlar soni tanlanadi
const DX = 2.42, PITCH = .66, gap = () => 5.25 + (TOP - 3.18) * 1.29; // qatorlar orasi: oldingi bolt orqadagini to'smasin
const v = new T.Vector3(), dir = new T.Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
function split(n, r) { const out = []; for (let i = 0; i < r; i++) out.push(Math.ceil((n - out.reduce((a, b) => a + b, 0)) / (r - i))); return out; }
let barH = 100;
function toolsH() { const y = $(demo ? 'hAct' : 'tools').getBoundingClientRect(); if (y.height) barH = innerHeight - y.top; return barH; }
function fit(rows, dz = gap()) {
  const w = innerWidth, h = innerHeight, cs = getComputedStyle(document.documentElement);
  const top = $(demo ? 'hTop' : 'top').getBoundingClientRect().bottom + 6, bottom = toolsH() + 20;
  const y1 = 1 - 2 * top / h, y0 = -1 + 2 * bottom / h, pts = [], zs = rows.map((_, i) => (i - (rows.length - 1) / 2) * dz);
  rows.forEach((n, i) => { const x = n * DX / 2 + .08; for (const s of [-x, x]) for (const y of [-.4, TOP + (demo ? 2.3 : 1.05)]) for (const z of [-1.2, 1.4]) pts.push([s, y, zs[i] + (y > 0 ? 0 : z)]); });
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const target = new T.Vector3(0, 1.2, 0);
  let lo = 13, hi = 150;
  for (let it = 0; it < 26; it++) {
    const d = (lo + hi) / 2; let box;
    for (let q = 0; q < 3; q++) {
      camera.position.copy(target).addScaledVector(dir, d); camera.lookAt(target); camera.updateMatrixWorld();
      box = [9, -9, 9, -9];
      for (const p of pts) { v.set(...p).project(camera); box = [Math.min(box[0], v.x), Math.max(box[1], v.x), Math.min(box[2], v.y), Math.max(box[3], v.y)]; }
      const off = (box[2] + box[3]) / 2 - (y0 + y1) / 2;
      target.addScaledVector(v.set(0, 1, 0).applyQuaternion(camera.quaternion), off * d * Math.tan(camera.fov * Math.PI / 360));
    }
    if (box[1] <= .96 && box[3] - box[2] <= y1 - y0) hi = d; else lo = d;
  }
  return { d: hi, target, zs };
}
function layout() {
  const W = innerWidth, Hh = innerHeight;
  S.sun.castShadow = !D.lite;
  if (!W || !Hh) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, D.lite ? 1.25 : 2.25)); renderer.setSize(W, Hh, false); renderer.getDrawingBufferSize(S.gleam.size.value);
  let best;
  for (let r = 1; r <= Math.min(5, B.length); r++) { const rows = split(B.length, r), f = fit(rows); if (!best || f.d < best.f.d - .3) best = { rows, f }; }
  // Balandlikda joy qolsa, qatorlar orasi ochiladi
  if (best.rows.length > 1) for (let z = gap() * 1.33; z > gap(); z -= .4) { const f = fit(best.rows, z); if (f.d <= best.f.d + .6) { best.f = f; break; } }
  const { rows, f } = best, d = Math.max(f.d, 24);
  // Kichik darajalarda ham markazda tursin
  camera.position.copy(f.target).addScaledVector(dir, d); camera.lookAt(f.target); camera.updateMatrixWorld();
  if (demo) { const q = document.querySelector('#home h1').getBoundingClientRect(); S.placeTitle(q.left + q.width / 2, q.top + q.height / 2, Math.min(q.width * .97, q.height * 6.4)); }
  let i = 0;
  rows.forEach((n, r) => { for (let c = 0; c < n; c++) {
    const b = B[i++]; b.x = (c - (n - 1) / 2) * DX; b.g.position.set(b.x, 0, f.zs[r]);
    b.nuts.forEach((nut, k) => { if (!b.busy) { nut.o.position.set(b.x, nut.float ? HOVER : slotY(k), f.zs[r]); if (!nut.float) nut.o.rotation.set(0, S.REST, 0); } });
  } });
  S.setTrays(rows.map((n, r) => ({ w: n * DX + .3, z: f.zs[r] })));
  if (tip !== null && B[tip]) S.arrow.position.set(B[tip].x, TOP + 1.6, B[tip].g.position.z);
  const ext = Math.max(rows[0] * DX / 2, rows.length * gap() * 1.3 / 2) + 3, sh = S.sun.shadow.camera;
  S.sun.position.set(-7, 17, 8).multiplyScalar(Math.max(1, ext / 11)); sh.left = sh.bottom = -ext; sh.right = sh.top = ext; sh.near = 1; sh.far = 110; sh.updateProjectionMatrix();
}

// ---------- Interfeys
let sayT;
function say(t, sec = 2.2) { const e = $('say'); e.firstElementChild.textContent = t; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), sec * 1000); }
const STAR = $('hud').innerHTML;
function stars(n) { const e = document.createElement('span'); e.className = 'st'; e.innerHTML = STAR; [...e.children].forEach((x, i) => x.classList.toggle('on', i < n)); return e; }
function paint() {
  if (demo) return;
  $('num').textContent = G.mode ? 'Kunlik daraja' : `${G.level}-daraja`; $('mv').textContent = G.moves ? `${G.moves} yurish` : '';
  const n = rate(now(), G.moves, G.extra < kit(now()).extra); [...$('hud').children].forEach((x, i) => x.classList.toggle('on', i < n));
  for (const [id, k] of [['bUndo', G.undo], ['bHint', G.hint], ['bBolt', G.extra]]) { $(id).dataset.n = k; $(id).lastElementChild.textContent = k; }
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const badge = p => { const h = el('i', 'hex', [...(p.name || '?')][0].toUpperCase()); h.style.background = PAINT[p.paint % 8]; return h; };
function card(p, note) { // o'yinchi kartasi
  const t = el('span'); t.append(el('b', '', p.name || "O'yinchi"), `${p.level}-daraja, ${total(p)} ★`);
  return [badge(p), t, ...(note ? [el('em', '', note)] : [])];
}
function home() {
  $('bWho').replaceChildren(...card(G), el('span', 'coin', G.coins)); $('bWho').lastElementChild.style.flex = 'none';
  $('bDaily').classList.toggle('dot', G.day !== dayNo());
  const fresh = G.done === 0 && !G.log.length;
  $('bPlay').replaceChildren(fresh ? "O'yinni boshlash" : 'Davom etish', el('small', '', `${G.level}-daraja`));
}
let tab = 0;
function openLevels(to) {
  tab = to ?? Math.floor((G.level - 1) / 100);
  $('tabs').replaceChildren(...Array.from({ length: LEVELS.length / 100 }, (_, i) => { const b = el('button', i === tab ? 'on' : '', `${i * 100 + 1}–${i * 100 + 100}`); b.onclick = () => { play.tap(); openLevels(i); }; return b; }));
  $('gSum').textContent = `${total(G)} / ${LEVELS.length * 3} yulduz`;
  $('grid').replaceChildren(...Array.from({ length: 100 }, (_, i) => {
    const n = tab * 100 + i + 1, b = el('button', (n === G.level ? 'now' : n <= G.done ? 'done' : '') + (isBoss(n) ? ' boss' : ''), n); b.disabled = n > G.open && !D.free;
    if (n <= G.open) b.append(stars(G.stars[n] || 0));
    b.onclick = () => { $('menu').hidden = true; if (n === G.level && G.bolts) playLevel(n, true); else playLevel(n); };
    return b;
  }));
  $('menu').hidden = false; const now = $('grid').querySelector('.now'); if (now) now.scrollIntoView({ block: 'center' }); else $('grid').scrollTop = 0;
}
// Do'kon
const SKY = [['yashil', 'Yashil', 0, '#fbfffc,#a4e6bb'], ['osmon', 'Osmon', 200, '#fbfeff,#94d2f2'], ['shaftoli', 'Shaftoli', 200, '#fffdfa,#ffbd9b'], ['limon', 'Limon', 200, '#fffef5,#f8df76'], ['siren', 'Siren', 300, '#fefcff,#cdb0ee']];
const RACKS = [['nut', 'Gaykalar', S.NUTS], ['bolt', 'Boltlar', S.BOLTS], ['bg', 'Fonlar', SKY]];
function openShop(k = 0) {
  $('sC').textContent = G.coins;
  $('sTabs').replaceChildren(...RACKS.map(([, t], i) => { const b = el('button', i === k ? 'on' : '', t); b.onclick = () => { play.tap(); openShop(i); }; return b; }));
  const [slot, , list] = RACKS[k];
  $('goods').replaceChildren(...list.map(([id, name, price, sky]) => {
    const key = `${slot}:${id}`, mine = !price || G.own.includes(key), on = G[slot] === id, c = el('div', 'item' + (on ? ' on' : '')), b = el('button');
    let pic;
    if (sky) { pic = el('i'); pic.style.background = `radial-gradient(circle at 50% 40%,${sky})`; } else { pic = el('img'); pic.alt = ''; pic.src = S.thumb(slot === 'nut' ? id : 'metall', slot === 'bolt' ? id : 'polat', CAP); }
    if (on) { b.textContent = 'Tanlangan'; b.disabled = true; }
    else if (mine) { b.textContent = 'Tanlash'; b.onclick = () => { G[slot] = id; play.tap(); dressed(k); }; }
    else { b.className = 'coin ' + (G.coins >= price ? 'buy' : 'poor'); b.textContent = price; b.setAttribute('aria-label', `${name}, ${price} tanga`);
      b.onclick = () => { if (G.coins < price) { play.no(); say(`Yana ${price - G.coins} tanga kerak`); return; } G.coins -= price; G.own.push(key); G[slot] = id; play.buy(); dressed(k); }; }
    c.append(pic, name, b); return c;
  }));
  layout(); $('shop').hidden = false;
}
function dressed(k) { save(); openShop(k); show(); }
// Kunlik daraja oynasi
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
function openDaily() {
  const t = new Date(), done = G.day === dayNo(), n = streakNow(G);
  $('dDay').textContent = `${t.getDate()}-${OY[t.getMonth()]}`;
  $('dMsg').textContent = done ? `Bugungi daraja yechildi. Ketma-ket ${n} kun. Ertaga yangi daraja keladi.` : n ? `Ketma-ket ${n} kun o'ynadingiz. Bugun ham yechsangiz, mukofot oshadi.` : "Har kuni bitta maxsus daraja. Ketma-ket kelsangiz, mukofot oshib boradi.";
  $('week').replaceChildren(...GIFT.map((g, i) => { const c = el('div', i < Math.min(n, 7) ? 'ok' : i === Math.min(n, 6) && !done ? 'next' : ''); c.append(`${i + 1}-kun`, el('span', 'coin', g)); return c; }));
  $('bDay').textContent = done ? "Yana o'ynash" : G.dayRun?.no === dayNo() && G.dayRun.bolts ? 'Davom etish' : "O'ynash";
  $('daily').hidden = false;
}
function openCrew() {
  const list = D.players.slice().sort((a, b) => total(b) - total(a) || b.done - a.done);
  $('people').replaceChildren(...list.map((p, i) => {
    const r = el('div', 'man'), c = el('button', 'who' + (p === G ? ' me' : '')), k = el('button', 'key');
    c.append(...card(p, `${i + 1}-o'rin`)); c.onclick = () => { play.tap(); choose(p); };
    k.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500"/></svg>'; k.setAttribute('aria-label', `${p.name}: tahrirlash`);
    k.onclick = () => { play.tap(); person(p); };
    r.append(c, k); return r;
  }));
  $('crew').hidden = false;
}
function choose(p) { G = p; D.cur = p.id; save(); $('crew').hidden = true; show(); }

// Ism so'rash va tasdiqlash oynasi
let onYes = null, onNo = null, tint = 0;
function ask({ title, text = '', name, yes, no = 'Bekor', red, ok, cancel }) {
  $('dT').textContent = title; $('dP').textContent = text; $('dP').hidden = !text; $('dYes').textContent = yes; $('dYes').className = 'go' + (red ? ' red' : '');
  $('dNo').textContent = no; $('dNo').hidden = !no; $('dN').hidden = $('dC').hidden = name === undefined; $('dN').value = name || '';
  $('dC').replaceChildren(...PAINT.map((c, i) => { const b = el('button', 'hex' + (i === tint ? ' on' : '')); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', `${i + 1}-rang`); b.onclick = () => { tint = i; [...$('dC').children].forEach((x, k) => x.classList.toggle('on', k === i)); }; return b; }));
  onYes = ok; onNo = cancel; $('dlg').hidden = false;
  if (name === '') $('dN').focus();
}
$('dlg').firstElementChild.addEventListener('submit', e => {
  e.preventDefault(); wake();
  const name = $('dN').value.trim();
  if (!$('dN').hidden && !name) { $('dN').focus(); return; }
  $('dN').blur(); $('dlg').hidden = true; play.tap(); onYes?.(name); scrollTo(0, 0);
});
$('dNo').onclick = () => { $('dN').blur(); $('dlg').hidden = true; play.tap(); onNo?.(); };
function person(p) { // yangi (p yo'q) yoki tahrirlash
  tint = p ? p.paint : D.players.length % 8;
  const only = D.players.length < 2;
  ask({
    title: p ? "O'yinchini tahrirlash" : "Yangi o'yinchi", name: p ? p.name : '', yes: p ? 'Saqlash' : 'Boshlash', no: p && !only ? "O'chirish" : 'Bekor',
    ok: name => {
      if (p) { p.name = name; p.paint = tint; save(); home(); openCrew(); return; }
      const q = fresh({ name, paint: tint }); D.players.push(q); choose(q);
    },
    cancel: () => {
      if (!p || only) return;
      ask({ title: `${p.name} o'chirilsinmi?`, text: `${p.level}-daraja va ${total(p)} yulduz butunlay yo'qoladi.`, yes: "O'chirish", red: true, ok: () => {
        D.players = D.players.filter(x => x !== p); if (G === p) { G = D.players[0]; D.cur = G.id; } save(); openCrew(); show();
      } });
    }
  });
}
function opts() {
  for (const [id, v] of [['bSound', D.sound], ['bLite', D.lite], ['bFree', D.free]]) { const e = $(id).lastElementChild; e.textContent = v ? 'Yoqilgan' : "O'chirilgan"; e.className = v ? '' : 'off'; }
}
const on = (id, f) => $(id).addEventListener('click', () => { wake(); play.tap(); f(); });
on('bUndo', undo); on('bHint', hint); on('bBolt', addBolt);
on('bAgain', () => { if (!over) load(G.level); });
on('bHome', show); on('bWinHome', show);
on('bPlay', () => playLevel(G.level, true));
on('bLevels', () => openLevels()); on('bPeople', openCrew); on('bWho', openCrew); on('bNew', () => person());
on('bOpts', () => { opts(); $('setup').hidden = false; });
on('bRetry', () => passedDay ? playDaily(true) : playLevel(passedLevel));
on('bNext', () => { if (passedDay) playLevel(G.level, true); else if (passedLevel === LEVELS.length) openLevels(); else playLevel(passedLevel + 1); });
on('bSound', () => { D.sound = sound.on = !D.sound; save(); opts(); play.tap(); });
on('bFree', () => { D.free = !D.free; save(); opts(); });
on('bDaily', openDaily); on('bShop', () => openShop()); on('bDay', () => { $('daily').hidden = true; playDaily(G.day === dayNo()); });
on('bLite', () => { D.lite = !D.lite; save(); opts(); layout(); });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { play.tap(); b.closest('.page').hidden = true; if (demo) home(); }));

// Barmoqqa ekranda eng yaqin turgan bolt tanlanadi (oldingi bolt orqadagini to'smaydi)
const px = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
function boltAt(x, y) {
  let hit = -1, near = 1;
  B.forEach((b, i) => {
    const z = b.g.position.z, [ax, ay] = px(b.x, .1, z), [bx, by] = px(b.x, TOP, z), [cx] = px(b.x + 1.45, .1, z);
    const k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
    const d = Math.hypot(x - lerp(ax, bx, k), y - lerp(ay, by, k)) / Math.max(30, cx - ax);
    if (d < near) { near = d; hit = i; }
  });
  return hit;
}
$('c').addEventListener('pointerdown', e => {
  wake();
  if (demo) return;
  const i = boltAt(e.clientX, e.clientY);
  if (i >= 0) tap(i);
  else if (picked >= 0 && !B[picked].busy) { drop(B[picked]); picked = -1; tip = null; S.arrow.visible = false; }
});
for (const t of ['pointerup', 'touchend']) addEventListener(t, wake, { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
addEventListener('resize', () => layout());

// ---------- Kadr
let last = 0, nextStar = 1.5;
export function step(dt) {
  clock += dt;
  for (const t of [...tweens]) { if (!tweens.has(t)) continue; t.t += dt; const k = clamp(t.t / t.d); t.f(t.e(k)); if (k >= 1) { tweens.delete(t); t.done(); } }
  const s = picked >= 0 ? state() : null;
  // Yaltirash: chapdan o'ngga, keyin orqaga (tugmalar bilan bir maromda)
  const sweep = (p, len, go) => { const q = p % len / go; return q < 1 ? lerp(-.35, 2.1, q) : -9; }, c1 = clock % 3.6;
  if (!calm) {
    S.gleam.board.value = clock % 10 < 5 ? sweep(clock % 10, 5, 1.5) : lerp(2.1, -.35, clamp((clock % 10 - 5) / 1.5));
    S.gleam.title.value = c1 < 1.6 ? lerp(-.1, 1.9, clamp(c1 / 1.1)) : lerp(1.9, -.1, clamp((c1 - 1.6) / 1.1));
  }
  S.look.time.value = clock;
  S.title.visible = demo !== false; if (demo) S.moveTitle(clock - homeAt, calm);
  B.forEach((b, i) => {
    const want = s && !b.busy && (tip === null ? movable(s, picked, i) > 0 : tip === i) ? 1 : 0;
    b.glow += (want - b.glow) * Math.min(1, dt * 12); b.ring.visible = b.glow > .02;
    b.ring.material.opacity = b.glow * (.75 + .25 * Math.sin(clock * 6));
    b.nuts.forEach(n => {
      if (n.float) { n.o.position.y = HOVER + Math.sin(clock * 4) * .06; n.o.rotation.y += dt * 1.3; }
      n.o.material.emissiveIntensity = n.base + n.glint * .9;
    });
  });
  if (S.arrow.visible) { S.arrow.position.y = TOP + 1.25 + Math.abs(Math.sin(clock * 4.5)) * .5; S.arrow.rotation.y = clock * 2; }
  if (!calm) { // aks yorug'lik sekin suriladi, metall jilolanib turadi
    scene.environmentRotation.y = Math.sin(clock * .45) * .55;
    if (clock > nextStar && B.length) {
      nextStar = clock + .7 + Math.random() * 1.4; const b = B[Math.floor(Math.random() * B.length)], z = b.g.position.z;
      if (b.nuts.length && !b.busy && Math.random() < .6) S.star(b.x + (Math.random() - .5) * .9, slotY(Math.floor(Math.random() * b.nuts.length)) + .15, z + .8, .42); else S.star(b.x - .15, TOP - .05, z + .25, .4);
    }
  }
  S.stepEffects(dt);
}
export const draw = () => renderer.render(scene, camera);
// ---------- Telefonga o'rnatish (o'z saytimizda ochilganda) va Android ilovasi
const APP = /GaykalarApp/.test(navigator.userAgent), IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
const canInstall = !APP && !installed && location.protocol === 'https:' && !/claude/.test(location.hostname);
let later = null;
$('bHow').hidden = !canInstall;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); later = e; $('bAdd').hidden = false; });
function openHow() {
  const safari = !/CriOS|FxiOS|EdgiOS|OPiOS|Telegram|Instagram/.test(navigator.userAgent);
  const s = IOS ? [...(safari ? [] : ['Bu sahifani Safari brauzerida oching']), "\u201cПоделиться\u201d tugmasini bosing: kvadrat ichidan tepaga chiqqan strelka. Ko'rinmasa, avval uchta nuqtani bosing", "Ro'yxatdan \u201cНа экран \u00abДомой\u00bb\u201d ni tanlang", "Yuqoridagi \u201cДобавить\u201d ni bosing", "Endi o'yinni ekrandagi ikonkadan oching. U internetsiz ham ishlaydi"]
    : later ? ["Pastdagi \u201cO'rnatish\u201d tugmasini bosing", "Chiqqan oynada tasdiqlang", "O'yin ikonkasi ekranda paydo bo'ladi"] : ['Chrome menyusini (uchta nuqta) oching', "\u201cУстановить приложение\u201d yoki \u201cДобавить на гл. экран\u201d ni bosing", "O'yin ikonkasi ekranda paydo bo'ladi"];
  $('steps').replaceChildren(...s.map(t => { const li = document.createElement('li'), sp = document.createElement('span'); sp.textContent = t; li.append(sp); return li; })); $('how').hidden = false;
}
$('bHow').addEventListener('click', () => { play.tap(); openHow(); });
$('bAdd').addEventListener('click', async () => { if (!later) return; later.prompt(); await later.userChoice.catch(() => {}); later = null; $('bAdd').hidden = true; });
// Android'dagi "orqaga" tugmasi: ochiq oynani yopadi, o'yindan menyuga qaytadi, menyuda chiqib ketadi
window.gaykaBack = () => {
  if (!$('dlg').hidden) { if (!$('dNo').hidden) $('dNo').click(); return 'ok'; }
  const p = PAGES.filter(x => !x.hidden).pop();
  if (p) { p.querySelector('[data-close]').click(); return 'ok'; }
  if (!demo) { show(); return 'ok'; }
  return 'exit';
};
const PAGES = [...document.querySelectorAll('.page')];
function frame(t) {
  if (!window.__stop) requestAnimationFrame(frame); else return;
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  if (document.hidden || PAGES.some(p => !p.hidden)) return;
  step(dt); draw();
}

// ---------- Boshlash
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
function start(hot) {
  let d = hot?.players ? hot : read(KEY);
  if (!d?.players?.length) { // 1-versiyadagi natija birinchi o'yinchiga o'tadi
    const o = read(OLD) || (hot?.level ? hot : null); d = { players: [fresh(o ? { level: o.level, open: o.open, done: o.done || Math.max(0, o.open - 1), bolts: o.bolts, log: o.log, undo: o.undo, hint: o.hint, extra: o.extra, moves: o.moves } : {})] };
    if (o) for (let i = 1; i <= d.players[0].done; i++) d.players[0].stars[i] = 1;
  }
  Object.assign(D, d); D.players = D.players.map(p => { // eski saqlovdagi boshlangan darajaga ham yangi yordamlar qo'shiladi
    if (!p.kit) { const k = kit(p.level); p.undo += k.undo - 5; p.hint += k.hint - 3; p.extra += k.extra - 2; p.kit = 2; }
    if (p.coins === undefined) p.coins = total(p) * 10; // oldingi yulduzlar uchun tanga
    return fresh(p);
  });
  for (const p of D.players) { p.level = clamp(p.level | 0, 1, LEVELS.length); p.open = clamp(Math.max(p.open | 0, (p.done | 0) + 1), 1, LEVELS.length); }
  G = D.players.find(p => p.id === D.cur) || D.players[0]; D.cur = G.id; sound.on = D.sound;
  $('wait').hidden = true; show(); requestAnimationFrame(frame);
  if (canInstall && G.name && !D.told) { D.told = 1; save(); openHow(); }
  if (!G.name) { tint = G.paint; ask({ title: 'Xush kelibsiz!', text: 'Ismingizni yozing va rangingizni tanlang.', name: '', yes: 'Tayyor', no: '', ok: name => { G.name = name; G.paint = tint; save(); home(); if (canInstall && !D.told) { D.told = 1; save(); openHow(); } } }); }
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => D);
document.fonts?.ready.then(() => { if (B.length) layout(); });
if (hot?.ready) hot.ready(start); else start(hot?.data);
window.gayka = { playDaily, cap: () => CAP, openShop, dayNo, tap, load: playLevel, show, D: () => D, step, draw, state, B: () => B, G: () => G, solve, S, boltAt, busy: () => B.some(b => b.busy) || tweens.size, tryHint: hint, undo, addBolt };

// Internetsiz ishlash (telefonga o'rnatilganda)
if ('serviceWorker' in navigator && isSecureContext && document.querySelector('link[rel=manifest]') && !window.claude) navigator.serviceWorker.register('./sw.js').catch(() => {});
