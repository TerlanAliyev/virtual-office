// Ümumi köməkçilər: material/geometriya keşi, sadə primitivlər, canvas teksturaları
import * as THREE from 'three';

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const nowS = () => Date.now() / 1000;
export const hex = (c) => '#' + c.toString(16).padStart(6, '0');
export const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Ada görə sabit "təsadüfi" ədədlər — eyni agent hər dəfə eyni görünüş alır
export function seeded(str) {
  let h = 2166136261;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...opts }));
  return matCache.get(key);
}

const geoCache = new Map();
function cachedGeo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

function shade(m, cast = true) {
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

export function box(w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const g = cachedGeo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
  const m = shade(new THREE.Mesh(g, typeof color === 'object' ? color : mat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 16, opts) {
  const g = cachedGeo(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const m = shade(new THREE.Mesh(g, typeof color === 'object' ? color : mat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

export function sphere(r, color, x = 0, y = 0, z = 0, seg = 12, opts) {
  const g = cachedGeo(`s${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.75 | 0)));
  const m = shade(new THREE.Mesh(g, typeof color === 'object' ? color : mat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

export function addAll(parent, ...objs) {
  for (const o of objs) parent.add(o);
  return parent;
}

export function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (draw) draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, canvas, ctx };
}

// Mətnli kətan ilə müstəvi (lövhələr, ad nişanları)
export function labelPlane(text, { w = 1, h = 0.25, px = 256, bg = null, fg = '#222', font = '600 {s}px Segoe UI, sans-serif', basic = false } = {}) {
  const cw = px, ch = Math.round(px * h / w);
  const { texture } = canvasTexture(cw, ch, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); }
    g.fillStyle = fg;
    g.font = font.replace('{s}', Math.round(ch * 0.55));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, cw / 2, ch / 2 + 1);
  });
  const material = basic
    ? new THREE.MeshBasicMaterial({ map: texture, transparent: !bg })
    : new THREE.MeshStandardMaterial({ map: texture, transparent: !bg, roughness: 0.6 });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
}

export function html(cls, text) {
  const d = document.createElement('div');
  d.className = cls;
  if (text) d.textContent = text;
  return d;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
