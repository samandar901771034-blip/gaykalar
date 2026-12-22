// O'yin qoidalari va yechuvchi.
// Bolt = satr, pastdan tepaga. Sig'imi CAP gayka (4 dan 8 gacha).
//   a..l  oddiy gayka (12 rang)
//   A..L  yashirin gayka: rangi eng tepaga chiqqanda ochiladi
//   m..x  zanglagan gayka (a..l rangning zanglagani): ko'chmaydi, ustiga o'z rangi qo'yilsa tozalanadi
//   boshidagi raqam: qulflangan bolt, shuncha rang yig'ilganda ochiladi ("2" yoki "1abca")
export let CAP = 4;
export const setCap = n => { CAP = n; };
// Daraja matni: "6:abc...|..." (boshida sig'im) yoki sig'imi 4 bo'lsa raqamsiz
export const parse = t => { const m = /^(\d):/.exec(t); return { cap: m ? +m[1] : 4, bolts: (m ? t.slice(2) : t).split('|') }; };

export const locked = b => b !== '' && b.charCodeAt(0) < 58;
export const isHidden = c => c >= 'A' && c <= 'L';
export const isRust = c => c >= 'm' && c <= 'x';
export const color = c => isHidden(c) ? c.toLowerCase() : isRust(c) ? String.fromCharCode(c.charCodeAt(0) - 12) : c;

export function run(b) { // tepadagi bir xil, ko'rinib turgan gaykalar soni
  let n = 0;
  while (n < b.length && b[b.length - 1 - n] === b[b.length - 1]) n++;
  return n;
}
export const full = b => b.length === CAP && b[0] >= 'a' && b[0] <= 'l' && run(b) === CAP;
export const won = s => s.every(b => !b || full(b));
export const pickable = b => b !== '' && !locked(b) && !isRust(b[b.length - 1]) && !full(b);

export function movable(s, i, j) { // i dan j ga nechta gayka ko'chadi
  const a = s[i], b = s[j];
  if (i === j || !pickable(a) || b.length === CAP || (b && locked(b))) return 0;
  if (b && color(b[b.length - 1]) !== a[a.length - 1]) return 0;
  return Math.min(run(a), CAP - b.length);
}
// Yurishdan keyingi o'zgarishlar: rang ochilishi, zang tozalanishi, qulf ochilishi
export function settle(s) {
  s = s.slice();
  for (let again = true; again;) {
    again = false;
    const done = s.filter(full).length;
    for (let i = 0; i < s.length; i++) {
      let b = s[i];
      if (!b) continue;
      if (locked(b)) { if (done < +b[0]) continue; b = b.slice(1); }
      if (b) {
        const e = b.length - 1;
        if (isHidden(b[e])) b = b.slice(0, e) + color(b[e]);
        for (let k = 0; k < e; k++) if (isRust(b[k]) && b[k + 1] === color(b[k])) b = b.slice(0, k) + color(b[k]) + b.slice(k + 1);
        if (b.length === CAP && !full(b) && [...b].every(c => color(c) === color(b[0]) && !isRust(c))) b = color(b[0]).repeat(CAP);
      }
      if (b !== s[i]) { s[i] = b; again = true; }
    }
  }
  return s;
}
export function apply(s, i, j, n) {
  const r = s.slice();
  r[j] += r[i].slice(-n);
  r[i] = r[i].slice(0, -n);
  return settle(r);
}
const groups = s => {
  let g = 0;
  for (const b of s) { let p = ''; for (const ch of b) { if (ch < 'A') continue; const c = color(ch); if (c !== p) g++; p = c; } }
  return g;
};

// Yurishlar ro'yxatini [[i,j],...] qaytaradi, yechim topilmasa null
export function solve(start, limit = 60000, weight = 2) {
  if (won(start)) return [];
  const colors = new Set([...start.join('')].filter(c => c > '9').map(color)).size;
  const seen = new Set([start.slice().sort().join('|')]);
  const buckets = [];
  const push = n => { const f = Math.round(n.g + weight * (groups(n.s) - colors)); (buckets[f] ||= []).push(n); return f; };
  push({ s: start, g: 0 });
  let count = 0;
  for (let f = 0; f < buckets.length; f++) {
    while (buckets[f]?.length) {
      const n = buckets[f].pop();
      if (++count > limit) return null;
      const { s } = n;
      let low = f;
      for (let i = 0; i < s.length; i++) {
        let emptyTried = false;
        for (let j = 0; j < s.length; j++) {
          const m = movable(s, i, j);
          if (!m) continue;
          if (!s[j]) {
            if (emptyTried || run(s[i]) === s[i].length) continue;
            emptyTried = true;
          }
          const t = apply(s, i, j, m), key = t.slice().sort().join('|');
          if (seen.has(key)) continue;
          seen.add(key);
          const c = { s: t, g: n.g + 1, p: n, m: [i, j] };
          if (won(t)) {
            const path = [];
            for (let q = c; q.p; q = q.p) path.unshift(q.m);
            return path;
          }
          low = Math.min(low, push(c));
        }
      }
      if (low < f) { f = low - 1; break; }
    }
  }
  return null;
}
