// 3D qismlar: bolt, gayka, taglik, yorug'lik va zarrachalar.
import * as T from './lib/three.module.min.js';
import { LETTERS } from './letters.js';

export const H = .62, STEP = .635, BASE = .34;      // gayka balandligi, qadami, asos
export let TOP = BASE + STEP * 4 + .3;              // bolt uchi (sig'imga qarab o'zgaradi)
export const slotY = i => BASE + H / 2 + STEP * i;
export const COLORS = {
  a: 0xd80d2c, b: 0x1559f5, c: 0x0c9a48, d: 0xffdc00, e: 0x7a28e8, f: 0xff5200,
  g: 0x12c4ea, h: 0xff5cab, i: 0x7d4019, j: 0xa4e01c, k: 0x2a3040, l: 0xf4f6f8
};

export const renderer = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(24, 1, 1, 200);

// --- Metall ustidan suzib o'tadigan yaltiroq chiziq (ekran bo'ylab, 0 chap, 1 o'ng)
export const gleam = { size: { value: new T.Vector2(1, 1) }, board: { value: -1 }, title: { value: -1 } };
// Bezaklar: gayka 0 metall, 1 oltin qirra, 2 marmar, 3 konfet, 4 shisha, 5 neon; bolt 0 oddiy, 9 kamalak
export const look = { nut: { value: 0 }, bolt: { value: 0 }, none: { value: 0 }, time: { value: 0 } };
function shiny(m, which, power, skin = 'none') {
  m.userData.rust = { value: 0 }; // 1: zang bosgan, 0: toza
  m.onBeforeCompile = sh => {
    sh.uniforms.gSize = gleam.size; sh.uniforms.gAt = gleam[which]; sh.uniforms.gPow = { value: power }; sh.uniforms.gRust = m.userData.rust; sh.uniforms.gSkin = look[skin]; sh.uniforms.gTime = look.time;
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position;');
    sh.fragmentShader = `uniform vec2 gSize;uniform float gAt,gPow,gRust,gSkin,gTime;varying vec3 vObj;
      float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
       float rs = 0., rn = 0., au = 0., soft = 0., glow = 0.;
       if (gSkin > .5) {
         float rr = length(vObj.xz), hy = abs(vObj.y), lum = dot(diffuseColor.rgb, vec3(.33));
         if (gSkin < 1.5) { au = max(smoothstep(.735, .755, rr) * smoothstep(.155, .175, hy), 1. - smoothstep(.475, .495, rr)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .56, .07), au); }
         else if (gSkin < 2.5) { float q = n3(vObj * 2.6 + n3(vObj * 5.) * 1.3); float ve = pow(1. - abs(q * 2. - 1.), 7.) + .35 * pow(1. - abs(n3(vObj * 7.) * 2. - 1.), 9.); soft = 1.; diffuseColor.rgb = mix(diffuseColor.rgb, lum > .7 ? vec3(.33, .37, .42) : vec3(1.), clamp(ve, 0., 1.) * .85); }
         else if (gSkin < 3.5) { float a = fract(atan(vObj.z, vObj.x) / 6.28318 * 6. + vObj.y * 1.25), w = fwidth(vObj.y * 2.) + .02; soft = 1.; diffuseColor.rgb = mix(diffuseColor.rgb, lum > .7 ? vec3(.62, .72, .8) : vec3(1.), smoothstep(.56, .56 + w, a) * (1. - smoothstep(.98 - w, .98, a))); }
         else if (gSkin > 4.5 && gSkin < 5.5) { float b1 = 1. - smoothstep(.025, .06, hy); glow = .5 + .18 * sin(gTime * 3. + vObj.y * 5.) + b1 * 1.6; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), b1 * .8 * step(.7, rr)); }
         else if (gSkin > 8.5) { diffuseColor.rgb = .62 + .38 * cos(6.28318 * (vObj.y * .32 + gTime * .06 + vec3(0., .33, .67))); }
       }
       if (gRust > 0.) { rn = n3(vObj * 14.); rs = smoothstep(.0, .12, gRust * 1.05 - (n3(vObj * 3.6) * .62 + rn * .3 + .12)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.13,.035,.01), vec3(.46,.15,.035), rn), rs); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .95, rs);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(mix(metalnessFactor, .04, soft), .1, rs); metalnessFactor = max(metalnessFactor, au * (1. - rs));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = (totalEmissiveRadiance * (1. - au) + diffuseColor.rgb * glow) * (1. - rs);')
      .replace('#include <opaque_fragment>',
      `float gd = (gl_FragCoord.x + gl_FragCoord.y * .35) / gSize.x - gAt;
       float gb = exp(-gd * gd * 900.) + .45 * exp(-pow(gd + .075, 2.) * 6000.);
       outgoingLight += gb * gPow * (1. - rs) * (diffuseColor.rgb * .9 + vec3(.55));
       #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'shiny';
  return m;
}

// --- Studiya yorug'ligi: metall aynan shu lampalarni aks ettiradi
{
  const env = new T.Scene();
  const wall = new T.Mesh(new T.SphereGeometry(30, 32, 16), new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float h=p.y*.5+.5;vec3 c=mix(mix(vec3(.34,.42,.40),vec3(.10,.15,.17),smoothstep(.12,.46,h)),vec3(.50,.60,.62),smoothstep(.6,1.,h));gl_FragColor=vec4(c,1.);}'
  }));
  env.add(wall);
  const lamp = (x, y, z, w, h, power, tint = 0xffffff) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  lamp(-12, 14, 10, 9, 12, 9);
  lamp(14, 9, 8, 3, 16, 8, 0xfff1dc);
  lamp(2, 20, -6, 16, 5, 6);
  lamp(-17, 3, -3, 3, 14, 5, 0xdff4ff);
  lamp(6, 3, 18, 2, 9, 3.5);
  lamp(-3, 15, -17, 15, 7, 2.1);            // gayka usti va bolt boshi uchun
  lamp(9, 9, -20, 4, 9, 4.5, 0xfff4e0);
  lamp(-6, -9, 15, 2, 13, 2);             // yon yuzalarda yaltiroq chiziqlar
  lamp(4, -10, 15, 1, 13, 2.2);
  lamp(15, -6, 9, 5, 8, 2.4, 0xe4fff0);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, .015).texture;
  pm.dispose();
}
export const sun = new T.DirectionalLight(0xffffff, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 5;
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);

// --- Gayka: olti qirrali, yoylari kesilgan haqiqiy shakl
function nutGeometry() {
  const N = 144, a = .8, hole = .395, rc = .765, h = H / 2;
  const R = t => { // qirralari biroz silliqlangan oltiburchak
    let s = 0;
    for (let k = 0; k < 3; k++) s += Math.abs(Math.cos(t - k * Math.PI / 3)) ** 44;
    return a / s ** (1 / 44);
  };
  const cut = r => h - Math.max(0, r - rc) * .85;
  const rings = [
    [() => [hole, -h + .05], () => [hole, h - .05]],
    [() => [hole, h - .05], () => [hole + .06, h]],
    [() => [hole + .06, h], () => [rc, h]],
    [() => [rc, h], t => [(rc + R(t)) / 2, cut((rc + R(t)) / 2)], t => [R(t) - .012, cut(R(t))]],
    [t => [R(t) - .012, cut(R(t))], t => [R(t), cut(R(t)) - .025]],
    [t => [R(t), cut(R(t)) - .025], t => [R(t), -cut(R(t)) + .025]],
    [t => [R(t), -cut(R(t)) + .025], t => [rc, -h]],
    [() => [rc, -h], () => [hole, -h]]
  ];
  const parts = [];
  for (const band of rings) {
    const pos = [], idx = [], m = band.length;
    for (let i = 0; i <= N; i++) {
      const t = i / N * Math.PI * 2;
      for (const f of band) { const [r, y] = f(t); pos.push(Math.cos(t) * r, y, Math.sin(t) * r); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < m - 1; j++) {
      const p = i * m + j, q = p + m;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; // chokni birlashtirish
    for (let j = 0; j < m; j++) {
      const e = N * m + j, v = new T.Vector3(n.getX(j) + n.getX(e), n.getY(j) + n.getY(e), n.getZ(j) + n.getZ(e)).normalize();
      n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(e, v.x, v.y, v.z);
    }
    parts.push(g);
  }
  return merge(parts);
}
function merge(list) {
  const pos = [], nor = [], idx = [];
  for (const g of list) {
    const o = pos.length / 3;
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    for (const v of g.index.array) idx.push(v + o);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
// Vint rezbasi: haqiqiy spiral
function threadGeometry() {
  const seg = 28, pitch = .17, y0 = BASE - .04, y1 = TOP - .16, rows = Math.round((y1 - y0) / pitch * 6);
  const pos = [], idx = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) {
    const y = y0 + (y1 - y0) * i / rows, t = j / seg * Math.PI * 2;
    const f = (((y - y0) / pitch - j / seg) % 1 + 1) % 1, r = .325 + .05 * (1 - Math.abs(f * 2 - 1));
    pos.push(Math.cos(t) * r, y, Math.sin(t) * r);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) {
    const p = i * (seg + 1) + j, q = p + seg + 1;
    idx.push(p, q, p + 1, q, q + 1, p + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const lathe = (pts, n = 48) => { // har bir qirra o'tkir qolsin
  const parts = [];
  for (let i = 0; i < pts.length - 1; i++) parts.push(new T.LatheGeometry([new T.Vector2(...pts[i]), new T.Vector2(...pts[i + 1])], n));
  return merge(parts);
};
const GEO = {
  nut: nutGeometry(),
  thread: threadGeometry(),
  tip: lathe([[.37, TOP - .17], [.37, TOP - .08], [.27, TOP], [.0001, TOP + .015]], 32),
  foot: lathe([[1.0, .02], [1.04, .07], [1.04, .16], [.97, .23], [.6, .25], [.54, BASE - .01], [.3, BASE]]),
  cap: (() => {
    const p = [];
    for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push(new T.Vector2(Math.max(.0001, Math.cos(a) * .47), .2 + Math.sin(a) * .42)); }
    return merge([lathe([[.4, 0], [.62, 0], [.66, .05], [.66, .15], [.6, .2], [.47, .2]]), new T.LatheGeometry(p, 40)]);
  })(),
  ring: new T.TorusGeometry(1.06, .045, 10, 56).rotateX(Math.PI / 2)
};
const steel = shiny(new T.MeshStandardMaterial({ color: 0xdfe7ee, metalness: 1, roughness: .12, envMapIntensity: 1.4 }), 'board', .55, 'bolt');
const gold = new T.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .16, envMapIntensity: 1.9 });
const mesh = (g, m, shadow = true) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = shadow; return x; };

export function makeBolt() {
  const g = new T.Group();
  g.add(mesh(GEO.thread, steel), mesh(GEO.tip, steel), mesh(GEO.foot, steel));
  const ring = new T.Mesh(GEO.ring, new T.MeshBasicMaterial({ color: 0x00c060, transparent: true, opacity: 0 }));
  ring.position.y = .13; ring.visible = false; g.add(ring);
  const cap = mesh(GEO.cap, gold); cap.visible = false; g.add(cap);
  scene.add(g);
  return { g, ring, cap, lock: 0, seal: null, nuts: [], busy: 0, glow: 0 };
}
// Yashirin gaykadagi "?" belgilari: olti yon tomonda
const QMARK = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.font = '900 116px Nunito, ui-rounded, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#3d5a66'; x.strokeText('?', 64, 70); x.fillStyle = '#fff'; x.fillText('?', 64, 70);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const parts = []; for (let k = 0; k < 6; k++) parts.push(new T.PlaneGeometry(.56, .56).translate(0, -.02, .812).rotateY(Math.PI / 6 + k * Math.PI / 3));
  const uv = []; parts.forEach(p => uv.push(...p.attributes.uv.array)); const g = merge(parts); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return { g, m: new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }) };
})();
const HID = new T.Color(0x9db4c0);
// kind: '' oddiy, 'hid' yashirin, 'rust' zanglagan
export function dress(n, kind) {
  const m = n.o.material; n.kind = kind;
  m.color.set(kind === 'hid' ? HID : COLORS[n.c]); m.emissive.copy(m.color); n.base = kind === 'hid' || 'lk'.includes(n.c) ? 0 : .1;
  m.userData.rust.value = kind === 'rust' ? .62 : 0; m.clearcoat = kind === 'rust' ? .02 : 1; if (look.nut.value === 4) { m.transparent = !kind; m.opacity = kind ? 1 : .8; } m.metalness = kind === 'hid' ? .15 : n.c === 'l' ? .2 : .55;
  if (kind === 'hid' && !n.q) { n.q = new T.Mesh(QMARK.g, QMARK.m); n.q.renderOrder = 2; n.o.add(n.q); }
  if (n.q) n.q.visible = kind === 'hid';
}
export const setRust = (n, v) => { n.o.material.userData.rust.value = v; };

// Oltin qulf: ustidagi raqam yana nechta rang kerakligi
const digits = {};
function digit(n) {
  if (digits[n]) return digits[n];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.font = '900 112px Nunito, ui-rounded, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#5a2c00'; x.fillText(n, 64, 70);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return digits[n] = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
}
const brass = new T.MeshStandardMaterial({ color: 0xffb81f, metalness: .45, roughness: .28, envMapIntensity: 1.2, emissive: 0xff9d00, emissiveIntensity: .28 });
const LOCK = (() => {
  const s = new T.Shape(), w = .62, h = .5, r = .2;
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  return { body: new T.ExtrudeGeometry(s, { depth: .3, bevelSize: .06, bevelThickness: .06, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -.15), bow: merge([new T.TorusGeometry(.38, .1, 12, 28, Math.PI).translate(0, .24, 0), new T.CylinderGeometry(.1, .1, .3, 12).translate(-.38, .1, 0), new T.CylinderGeometry(.1, .1, .3, 12).translate(.38, .1, 0)]), num: new T.PlaneGeometry(.92, .92) };
})();
export function setLock(b, need, left) {
  b.lock = need;
  if (!need) { if (b.seal) b.seal.visible = false; return; }
  if (!b.seal) {
    const g = new T.Group(), body = mesh(LOCK.body, brass), bow = mesh(LOCK.bow, steel), num = new T.Mesh(LOCK.num, digit(left));
    bow.position.y = .5; num.position.set(0, -.02, .225); g.add(body, bow, num); g.userData = { bow, num }; b.seal = g; b.g.add(g);
  }
  const { bow, num } = b.seal.userData;
  b.seal.visible = true; b.seal.position.set(0, b.nuts.length ? .8 : 1.45, b.nuts.length ? 1.22 : 1.12); b.seal.rotation.set(-.42, 0, 0); b.seal.scale.setScalar(b.nuts.length ? .84 : 1.18); bow.position.y = .5; bow.rotation.y = 0; num.material = digit(left);
}
export function lockCount(b, left) { if (b.seal && b.lock) b.seal.userData.num.material = digit(Math.max(1, left)); }

export function makeNut(ch) {
  const kind = ch < 'a' ? 'hid' : ch > 'l' ? 'rust' : '', c = kind === 'hid' ? ch.toLowerCase() : kind ? String.fromCharCode(ch.charCodeAt(0) - 12) : ch;
  const light = c === 'l', dark = c === 'k';
  const m = shiny(new T.MeshPhysicalMaterial({
    color: COLORS[c], metalness: light ? .2 : .55, roughness: .22, clearcoat: 1, clearcoatRoughness: .06,
    envMapIntensity: dark ? 1.5 : 1.15, emissive: COLORS[c], emissiveIntensity: light || dark ? 0 : .1
  }), 'board', .6, 'nut');
  if (look.nut.value === 4) { m.transparent = true; m.opacity = .8; m.envMapIntensity = 1.9; m.emissiveIntensity = light || dark ? 0 : .22; }
  const o = mesh(GEO.nut, m);
  o.rotation.y = REST;
  scene.add(o);
  const n = { o, c, job: 0, glint: 0, base: m.emissiveIntensity, hid: kind === 'hid', rust: kind === 'rust', kind: '', q: null };
  if (kind) dress(n, kind);
  return n;
}
export const REST = Math.PI / 6; // tekis yuzasi kameraga qaragan holat (burchak)

// --- Tagliklar
const trayMat = new T.MeshPhysicalMaterial({ color: 0xf3fbf6, metalness: 0, roughness: .32, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: .75 });
const ground = new T.Mesh(new T.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: 0x0a5a35, opacity: .2 }));
ground.position.y = -.42; ground.receiveShadow = true; scene.add(ground);
let trays = [];
export function setTrays(rows) { // [{w,z}]
  trays.forEach(t => { scene.remove(t); t.geometry.dispose(); });
  trays = rows.map(({ w, z }) => {
    const d = 2.75, r = 1.05, s = new T.Shape(), x = w / 2, y = d / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
    s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const g = new T.ExtrudeGeometry(s, { depth: .24, bevelSize: .08, bevelThickness: .08, bevelSegments: 4, curveSegments: 14 }).rotateX(-Math.PI / 2);
    const m = mesh(g, trayMat); m.position.set(0, -.32, z); scene.add(m);
    return m;
  });
}

// --- Zarrachalar: uchqun, iz va salyut
class Swarm {
  constructor(geo, max) {
    this.max = max; this.list = []; this.d = new T.Object3D(); this.k = new T.Color();
    this.m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), max);
    this.m.frustumCulled = false; this.m.count = 0; this.m.setColorAt(0, this.k); scene.add(this.m);
  }
  add(p) { if (this.list.length >= this.max) this.list.shift(); p.t = 0; this.list.push(p); }
  step(dt) {
    let n = 0;
    this.list = this.list.filter(p => (p.t += dt) < p.life);
    for (const p of this.list) {
      const drag = Math.exp(-(p.drag || 0) * dt);
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - (p.g || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = p.t / p.life, s = p.s * (p.pop ? Math.min(1, (1 - k) * 3) : 1 - k);
      this.d.position.set(p.x, p.y, p.z);
      this.d.rotation.set(p.t * (p.r || 0) + p.x, p.t * (p.r || 0) * .7, p.t * (p.r || 0) * .4);
      this.d.scale.setScalar(Math.max(.001, s)); this.d.updateMatrix();
      this.m.setMatrixAt(n, this.d.matrix); this.m.setColorAt(n++, this.k.set(p.c));
    }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true;
  }
}
const starShape = new T.Shape();
for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? .28 : 1; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
const sparks = new Swarm(new T.OctahedronGeometry(1), 320);
const paper = new Swarm(new T.PlaneGeometry(1, .6), 320);
const rnd = (a, b) => a + Math.random() * (b - a);
const PARTY = [0xe3192a, 0x1559f5, 0x0cae50, 0xffb800, 0xff5cab, 0x12c4ea, 0xff6a00];

export function trail(p, color) {
  for (let i = 0; i < 2; i++) sparks.add({ x: p.x + rnd(-.45, .45), y: p.y + rnd(-.25, .25), z: p.z + rnd(-.45, .45), vx: rnd(-.4, .4), vy: rnd(-.6, .3), vz: rnd(-.4, .4), life: rnd(.3, .6), s: rnd(.07, .17), c: i ? 0xffd75a : color, r: 5 });
}
export function sparkle(x, y, z, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), v = rnd(2, 5.5);
    sparks.add({ x: x + Math.cos(a) * .8, y, z: z + Math.sin(a) * .8, vx: Math.cos(a) * v, vy: rnd(.6, 3.6), vz: Math.sin(a) * v, g: 11, drag: 2, life: rnd(.3, .65), s: rnd(.04, .1), c: i % 3 ? 0xffc928 : color, r: 8 });
  }
}
export function confetti(x, y, z, n, power = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), v = rnd(.5, 4) * power;
    paper.add({ x, y, z, vx: Math.cos(a) * v, vy: rnd(5, 11) * power, vz: Math.sin(a) * v, g: 10, drag: 1.1, life: rnd(1.1, 2.3), s: rnd(.15, .3), c: PARTY[i % 7], r: rnd(4, 11), pop: 1 });
  }
}
// Qotganda tarqaladigan halqa
const waves = Array.from({ length: 8 }, () => {
  const m = new T.Mesh(new T.RingGeometry(.86, 1, 56).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
  m.visible = false; scene.add(m); return { m, t: 9 };
});
let wi = 0;
export function wave(x, y, z, color) { const w = waves[wi++ % 8]; w.t = 0; w.m.position.set(x, y, z); w.m.material.color.set(color); }
// Metall ustida chaqnab o'tadigan yulduzcha
const stars = Array.from({ length: 5 }, () => {
  const m = new T.Mesh(new T.ShapeGeometry(starShape), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, toneMapped: false }));
  m.visible = false; m.renderOrder = 5; scene.add(m); return { m, t: 9 };
});
let si = 0;
export function star(x, y, z, size = .5) { const s = stars[si++ % 5]; s.t = 0; s.size = size; s.m.position.set(x, y, z); }

export function stepEffects(dt) {
  sparks.step(dt); paper.step(dt);
  for (const w of waves) {
    w.t += dt; const k = w.t / .45; w.m.visible = k < 1;
    if (k < 1) { w.m.scale.setScalar(.85 + (1 - (1 - k) ** 3) * .95); w.m.material.opacity = (1 - k) * .75; }
  }
  for (const s of stars) {
    s.t += dt; const k = s.t / .7; s.m.visible = k < 1;
    if (k < 1) { s.m.quaternion.copy(camera.quaternion); s.m.rotateZ(k * 1.2); s.m.scale.setScalar(Math.max(.001, Math.sin(k * Math.PI) * s.size)); }
  }
}
// Maslahat strelkasi
export const arrow = mesh(merge([new T.ConeGeometry(.5, .75, 28).rotateX(Math.PI), new T.CylinderGeometry(.2, .2, .7, 20).translate(0, .65, 0)]),
  new T.MeshStandardMaterial({ color: 0xff6b1a, metalness: .2, roughness: .3, emissive: 0xff6b1a, emissiveIntensity: .35 }));
arrow.visible = false; scene.add(arrow);

// --- Sarlavha: haqiqiy 3D harflar, yuzi rangli emal, yon tomoni oltin
export const title = new T.Group();
{
  const tones = ['b', 'a', 'c', 'e', 'f', 'h', 'g', 'b'], rim = shiny(new T.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .2, envMapIntensity: 1.7 }), 'title', .8);
  let x = 0, i = 0;
  for (const ch of 'Gaykalar 3D') {
    const [w, d] = LETTERS[ch];
    if (d) {
      const path = new T.ShapePath();
      for (const [, k, a] of d.matchAll(/([MLQC]) ([^MLQC]*)/g)) { const n = a.trim().split(' ').map(Number); path[{ M: 'moveTo', L: 'lineTo', Q: 'quadraticCurveTo', C: 'bezierCurveTo' }[k]](...n); }
      const g = new T.ExtrudeGeometry(path.toShapes(), { depth: .24, bevelSize: .022, bevelThickness: .035, bevelSegments: 3, curveSegments: 8 });
      g.translate(-w / 2, -.35, -.12);
      const c = COLORS[i < 8 ? tones[i] : i === 8 ? 'a' : 'b'];
      const face = shiny(new T.MeshPhysicalMaterial({ color: c, metalness: .35, roughness: .25, clearcoat: .25, clearcoatRoughness: .2, envMapIntensity: .32, emissive: c, emissiveIntensity: .14 }), 'title', .5);
      const m = new T.Mesh(g, [face, rim]); m.position.x = x + w / 2; m.userData = { i: i++, x: m.position.x }; title.add(m);
    }
    x += w + (ch === ' ' ? -.03 : .035);
  }
  title.children.forEach(m => { m.position.x -= x / 2; });
  title.userData.w = x; title.visible = false; scene.add(title);
}
// Sarlavhani ekrandagi joyiga qo'yish: o'rtasi (cx, cy), kengligi wpx piksel
export function placeTitle(cx, cy, wpx) {
  const dist = 9, h = 2 * dist * Math.tan(camera.fov * Math.PI / 360), k = h / innerHeight;
  title.quaternion.copy(camera.quaternion);
  title.position.set((cx - innerWidth / 2) * k, (innerHeight / 2 - cy) * k, -dist).applyMatrix4(camera.matrixWorld);
  title.scale.setScalar(wpx * k / title.userData.w);
}
export function moveTitle(t, calm) { // t: bosh menyu ochilganidan beri o'tgan soniya
  for (const m of title.children) {
    const { i } = m.userData, a = Math.min(1, Math.max(0, (t - .1 - i * .07) / .55)), b = 1 + 2.7 * (a - 1) ** 3 + 1.7 * (a - 1) ** 2;
    m.scale.setScalar(Math.max(.001, calm ? 1 : b));
    if (calm) continue;
    const q = ((t - 3.5 - i * .11) % 7 + 7) % 7, f = t > 3.5 + i * .11 ? Math.min(1, q / .9) : 1, turn = f * f * (3 - 2 * f); // har 7 soniyada to'lqin bo'lib aylanadi
    m.rotation.y = Math.sin(t * 1.5 + i * .5) * .3 + turn * Math.PI * 2 + (1 - a) * 3;
    m.rotation.x = Math.sin(t * 1.2 + i * .4) * .1 - .06;
    m.position.y = Math.sin(t * 2 + i * .55) * .045 + Math.sin(turn * Math.PI) * .16;
  }
}

// Zang parchalari to'kiladi
export function flakes(x, y, z) {
  for (let i = 0; i < 26; i++) { const a = rnd(0, 6.283), v = rnd(1, 3.6); sparks.add({ x: x + Math.cos(a) * .8, y: y + rnd(-.25, .25), z: z + Math.sin(a) * .8, vx: Math.cos(a) * v, vy: rnd(0, 2.6), vz: Math.sin(a) * v, g: 12, drag: 1.5, life: rnd(.4, .8), s: rnd(.05, .12), c: i % 3 ? 0x8a3a10 : 0xc4631c, r: 9 }); }
}

// --- Bolt balandligi: sig'im 4 dan 8 gacha
const tall = {};
export function setHeight(cap) {
  TOP = BASE + STEP * cap + .3;
  const g = tall[cap] ||= { thread: threadGeometry(), tip: lathe([[.37, TOP - .17], [.37, TOP - .08], [.27, TOP], [.0001, TOP + .015]], 32) };
  GEO.thread = g.thread; GEO.tip = g.tip;
}
// --- Do'kon buyumlari
export const NUTS = [['metall', 'Metall', 0], ['oltin', 'Oltin qirra', 300], ['marmar', 'Marmar', 500], ['konfet', 'Konfet', 700], ['shisha', 'Shisha', 1000], ['neon', 'Neon', 1500]];
export const BOLTS = [['polat', "Po'lat", 0], ['mis', 'Mis', 250], ['oltin', 'Oltin', 600], ['kamalak', 'Kamalak', 1200]];
const ROD = { polat: [0xdfe7ee, .12, 0], mis: [0xe8804a, .16, 0], oltin: [0xffc23a, .14, 0], kamalak: [0xffffff, .16, 9] };
export function wear(nut, bolt) {
  look.nut.value = Math.max(0, NUTS.findIndex(x => x[0] === nut));
  const [c, r, k] = ROD[bolt] || ROD.polat; steel.color.set(c); steel.roughness = r; look.bolt.value = k;
}
// Do'kon uchun rasm: xuddi shu 3D sahnada chiziladi
const shots = {};
export function thumb(nut, bolt, cap) {
  const key = nut + bolt; if (shots[key]) return shots[key];
  const keep = scene.children.filter(o => o.visible && o !== sun && o !== sun.target), was = [look.nut.value, look.bolt.value, steel.color.getHex(), steel.roughness], g0 = [gleam.board.value, scene.environmentRotation.y];
  keep.forEach(o => { o.visible = false; });
  setHeight(4); wear(nut, bolt); gleam.board.value = -9; scene.environmentRotation.y = 0;
  const b = makeBolt(), ns = ['a', 'b', 'd'].map(makeNut); ns.forEach((n, i) => { n.o.position.y = slotY(i); });
  const cam = new T.PerspectiveCamera(24, 1.2, 1, 60); cam.position.set(0, 5.5, 7.7); cam.lookAt(0, 1.5, 0);
  renderer.setPixelRatio(1); renderer.setSize(360, 300, false); renderer.getDrawingBufferSize(gleam.size.value); renderer.render(scene, cam);
  shots[key] = renderer.domElement.toDataURL('image/png');
  scene.remove(b.g); b.ring.material.dispose(); ns.forEach(n => { scene.remove(n.o); n.o.material.dispose(); });
  keep.forEach(o => { o.visible = true; }); [look.nut.value, look.bolt.value] = was; steel.color.set(was[2]); steel.roughness = was[3]; [gleam.board.value, scene.environmentRotation.y] = g0; setHeight(cap);
  return shots[key];
}
