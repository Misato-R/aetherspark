import { clamp01, hex, MeshKit, mix, Pal, Rnd, trs, v, type Built, type Col, type M4, type V3 } from './kit';

/**
 * The island the companions live on, built from code (ported from the Unity version, Home3D/HomeWorld.cs).
 * Layout in metres, looking north (+z): an upper terrace north-east with Van's watch-tower, the main lawn with the
 * travellers' camp in the middle, Kiri's shrine house to the west, Dina's eggshell house to the east, a pond
 * south-west, a sandy beach and a small pier to the south, sea all round. Shapes are generic; colours are the app's.
 */
export const SEA = -0.8, POND_Y = -0.22, UPPER = 1.3, POND_R = 2.3;
export type P2 = [number, number];
export const PLAZA: P2 = [0, -1.5], POND: P2 = [-6.6, -4.6], PIER: P2 = [4.5, -10.5];
export type HomeId = 'kiri' | 'van' | 'dina';
export const HOMES: HomeId[] = ['kiri', 'van', 'dina'];
export const PLOT: Record<HomeId, P2> = { kiri: [-7.4, 3.2], van: [5.6, 8.6], dina: [7.6, -3.6] };
const PATHS: P2[][] = [
  [PLAZA, [-3.5, 0.2], [-7.4, 1.4]], [PLAZA, [4, -2.4], [7.6, -2.0]], [PLAZA, [2, 1.5], [2, 6.2], [5.6, 7.0]], [PLAZA, [0.6, -6.5], [2.5, -8.6], [4.5, -9.4]],
];

// ---- classic 2D Perlin noise, about 0..1 like Unity's Mathf.PerlinNoise
const PERM = (() => { const r = new Rnd(1234), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return [...a, ...a]; })();
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h: number, x: number, y: number) => { const g = h & 7; const u = g < 4 ? x : y, w = g < 4 ? y : x; return ((g & 1) ? -u : u) + ((g & 2) ? -w : w) * 0.5; };
function perlin(x: number, y: number) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
  const u = fade(x), w = fade(y), A = PERM[X] + Y, B = PERM[X + 1] + Y;
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return clamp01(0.5 + 0.6 * l(l(grad(PERM[A], x, y), grad(PERM[B], x - 1, y), u), l(grad(PERM[A + 1], x, y - 1), grad(PERM[B + 1], x - 1, y - 1), u), w));
}
const noise = (x: number, z: number, f: number) => perlin(x * f + 31.7, z * f + 11.3) - 0.5;
const smooth = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const invLerp = (a: number, b: number, x: number) => clamp01((x - a) / (b - a));
function roundRect(x: number, z: number, hx: number, hz: number, r: number) {
  const qx = Math.abs(x) - hx + r, qz = Math.abs(z) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
/** Signed distance to the island edge (negative inside). */
export const edge = (x: number, z: number) => roundRect(x, z - 0.5, 13, 12.5, 5) + noise(x, z, 0.18) * 2.2;
const upperMask = (x: number, z: number) => (z > 4.6 + noise(x, 3, 0.25) * 1.6 && x > -2.6 + noise(9, z, 0.3) * 1.2 ? 1 : 0);
const ramp = (x: number, z: number) => (x < 1 || x > 3 ? 0 : clamp01((z - 2) / 3.2));
function segDist(p: P2, a: P2, b: P2) {
  const abx = b[0] - a[0], abz = b[1] - a[1];
  const t = clamp01(((p[0] - a[0]) * abx + (p[1] - a[1]) * abz) / (abx * abx + abz * abz));
  return Math.hypot(p[0] - a[0] - abx * t, p[1] - a[1] - abz * t);
}
export function pathDist(x: number, z: number) {
  let best = 99;
  for (const path of PATHS) for (let i = 0; i + 1 < path.length; i++) best = Math.min(best, segDist([x, z], path[i], path[i + 1]));
  return best;
}
/** Ground height. */
export function height(x: number, z: number) {
  const d = edge(x, z), south = invLerp(-5.5, -9.5, z);
  let inland = 0;
  const r = ramp(x, z);
  if (upperMask(x, z) > 0) inland = UPPER; else if (r > 0 && z < 6.5) inland = UPPER * r;
  let h: number;
  if (d < -2.2) h = inland;
  else {
    const beach = -0.12 - Math.max(0, Math.min(8, d + 2.2)) * 0.22;
    h = -2.2 + (beach + 2.2) * smooth(south);
    if (south > 0.02 && south < 1 && d < 0.5) h = Math.max(h, -2.2 + (-0.12 + 2.2) * south - Math.max(0, Math.min(8, d + 2.2)) * 0.2);
  }
  const pr = Math.hypot(x - POND[0], z - POND[1]);
  if (pr < POND_R) h = Math.min(h, -0.75 * (1 - (pr / POND_R) * (pr / POND_R)) - 0.02);
  return h;
}
export const ground = (x: number, z: number): V3 => [x, height(x, z), z];

function terrainCol(a: V3, b: V3, c: V3): Col {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  const up = ny / (Math.hypot(nx, ny, nz) || 1);
  const m: V3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  const pr = Math.hypot(m[0] - POND[0], m[2] - POND[1]);
  if (up < 0.72) {
    if (m[1] < SEA - 0.3) return mix(Pal.EarthDark, hex('5d7f8f'), 0.5);
    return (Math.floor((m[1] + 3) * 2.2) & 1) === 0 ? Pal.Earth : Pal.EarthDark;
  }
  if (pr < POND_R + 0.1 && m[1] < -0.04) return Pal.SandWet;
  if (m[1] > UPPER - 0.08) return noise(m[0], m[2], 0.35) > 0.12 ? Pal.Grass : Pal.GrassHi;
  if (m[1] > -0.06) {
    if (pathDist(m[0], m[2]) < 0.7 + noise(m[0], m[2], 1.3) * 0.3) return Pal.Path;
    if (Math.hypot(m[0] - PLAZA[0], m[2] - PLAZA[1]) < 2.7) return Pal.Path;
    return noise(m[0], m[2], 0.3) > 0.1 ? Pal.Grass2 : Pal.Grass;
  }
  if (m[1] > -0.55) return Pal.Sand;
  if (m[1] > -1.1) return Pal.SandWet;
  return hex('b9b48f');
}
export function terrain(): Built {
  const k = new MeshKit(0.035);
  const S = 0.5, X0 = -22, Z0 = -22, n = 88;
  const hs: number[][] = [];
  for (let i = 0; i <= n; i++) { hs.push([]); for (let j = 0; j <= n; j++) hs[i].push(height(X0 + i * S, Z0 + j * S)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x0 = X0 + i * S, z0 = Z0 + j * S, x1 = x0 + S, z1 = z0 + S;
    const a = v(x0, hs[i][j], z0), b = v(x0, hs[i][j + 1], z1), c = v(x1, hs[i + 1][j + 1], z1), d = v(x1, hs[i + 1][j], z0);
    if (a[1] < -2.1 && b[1] < -2.1 && c[1] < -2.1 && d[1] < -2.1 && (Math.abs(x0) > 19 || Math.abs(z0) > 19)) continue;
    if (((i + j) & 1) === 0) { k.tri(a, b, c, terrainCol(a, b, c)); k.tri(a, c, d, terrainCol(a, c, d)); }
    else { k.tri(a, b, d, terrainCol(a, b, d)); k.tri(b, c, d, terrainCol(b, c, d)); }
  }
  return k.build();
}
export function sea(): Built {
  const k = new MeshKit();
  const R = 46, S = 1.5, n = Math.round((2 * R) / S);
  const col = (x: number, z: number): Col => { const depth = SEA - height(x, z); return depth < 0.12 ? hex('c9f6f6') : mix(hex('7fe0e6'), hex('3f8fd0'), invLerp(0.1, 1.6, depth)); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x0 = -R + i * S, z0 = -R + j * S, x1 = x0 + S, z1 = z0 + S;
    const a = v(x0, SEA, z0), b = v(x0, SEA, z1), c = v(x1, SEA, z1), d = v(x1, SEA, z0);
    k.tri(a, b, c, col((x0 + x0 + x1) / 3, (z0 + z1 + z1) / 3)); k.tri(a, c, d, col((x0 + x1 + x1) / 3, (z0 + z1 + z0) / 3));
  }
  const pc = v(POND[0], POND_Y, POND[1]), r = POND_R - 0.15;
  for (let i = 0; i < 18; i++) {
    const a0 = (i * Math.PI * 2) / 18, a1 = ((i + 1) * Math.PI * 2) / 18;
    k.tri(pc, [pc[0] + Math.cos(a1) * r, pc[1], pc[2] + Math.sin(a1) * r], [pc[0] + Math.cos(a0) * r, pc[1], pc[2] + Math.sin(a0) * r], i % 2 === 0 ? hex('7fd6e6') : hex('74cde0'));
  }
  return k.build();
}

// ---------------------------------------------------------------- props (each draws into the kit at its current M)
function roundTree(k: MeshKit, seed: number) {
  const r = new Rnd(seed), h = 1.3 + r.f() * 0.6;
  k.cyl(v(0, 0, 0), 6, 0.22, 0.16, 0, h, Pal.WoodDark);
  const leaf = r.int(3) === 0 ? Pal.Leaf2 : Pal.Leaf;
  k.blob(v(0, h + 0.6, 0), [1.15, 1.0, 1.15], leaf, 0.14, seed);
  k.blob(v(0.35, h + 1.25, -0.15), [0.7, 0.62, 0.7], mix(leaf, Pal.GrassHi, 0.35), 0.12, seed + 7);
}
function pineTree(k: MeshKit, seed: number) {
  const s = 0.85 + new Rnd(seed).f() * 0.4;
  k.cyl(v(0, 0, 0), 5, 0.18 * s, 0.14 * s, 0, 0.7 * s, Pal.WoodDark);
  for (let i = 0; i < 3; i++) k.cyl(v(0, (0.55 + i * 0.78) * s, 0), 7, (1.15 - i * 0.28) * s, 0, 0, (1.25 - i * 0.12) * s, mix(Pal.Pine, Pal.Leaf, i * 0.22), undefined, i * 0.4, true);
}
function bush(k: MeshKit, seed: number) {
  k.blob(v(0, 0.3, 0), [0.55, 0.42, 0.5], Pal.Leaf2, 0.15, seed, true);
  k.blob(v(0.38, 0.22, 0.1), [0.38, 0.3, 0.36], Pal.Leaf, 0.15, seed + 3, true);
  if (new Rnd(seed).int(2) === 0) for (let i = 0; i < 3; i++) k.blob(v(-0.2 + i * 0.2, 0.62, -0.25), 0.07, i === 1 ? Pal.Coral : Pal.Gold, 0, seed + i);
}
function flowers(k: MeshKit, seed: number) {
  const r = new Rnd(seed), cols = [Pal.Coral, Pal.Gold, Pal.Lilac, Pal.White, hex('ffb3c7')], col = cols[r.int(cols.length)];
  for (let i = 0; i < 5; i++) {
    const p = v((r.f() - 0.5) * 0.9, 0, (r.f() - 0.5) * 0.9);
    k.cyl(p, 3, 0.02, 0.02, 0, 0.22, Pal.Leaf);
    k.cyl([p[0], 0.22, p[2]], 5, 0.1, 0, 0, 0.05, col, undefined, r.f(), true);
    k.blob([p[0], 0.25, p[2]], 0.035, Pal.Gold, 0, i);
  }
}
function lamp(k: MeshKit, g: MeshKit) {
  k.cyl(v(0, 0, 0), 6, 0.12, 0.1, 0, 0.15, Pal.Charcoal);
  k.cyl(v(0, 0, 0), 6, 0.05, 0.05, 0.15, 1.55, Pal.Charcoal);
  k.cyl(v(0, 1.5, 0), 4, 0.22, 0.22, 0, 0.06, Pal.Charcoal, undefined, Math.PI / 4);
  k.cyl(v(0, 1.87, 0), 4, 0.27, 0, 0, 0.18, Pal.Charcoal, undefined, Math.PI / 4);
  g.cyl(v(0, 1.56, 0), 4, 0.17, 0.19, 0, 0.31, hex('ffe9a8'), undefined, Math.PI / 4);
}
function bench(k: MeshKit) {
  k.box(v(0, 0.42, 0), [1.5, 0.08, 0.45], Pal.Wood); k.box(v(0, 0.75, 0.2), [1.5, 0.3, 0.07], Pal.Wood);
  for (const x of [-0.62, 0.62]) { k.box(v(x, 0.2, -0.12), [0.08, 0.4, 0.08], Pal.WoodDark); k.box(v(x, 0.38, 0.18), [0.08, 0.76, 0.08], Pal.WoodDark); }
}
function pier(k: MeshKit) {
  for (let i = 0; i < 9; i++) k.box(v(0, -0.28, -i * 0.5), [1.3, 0.09, 0.44], i % 2 === 0 ? Pal.Wood : mix(Pal.Wood, Pal.WoodDark, 0.35));
  for (let i = 0; i < 3; i++) for (const x of [-0.6, 0.6]) k.box(v(x, -0.8, -0.3 - i * 1.7), [0.14, 1.1, 0.14], Pal.WoodDark);
}
function fence(k: MeshKit, len: number) {
  const posts = Math.max(2, Math.round(len / 0.9) + 1);
  for (let i = 0; i < posts; i++) { const x = -len / 2 + (len * i) / (posts - 1); k.box(v(x, 0.32, 0), [0.11, 0.64, 0.11], Pal.Cream); k.cyl(v(x, 0.64, 0), 4, 0.08, 0, 0, 0.1, Pal.Cream, undefined, Math.PI / 4); }
  k.box(v(0, 0.45, 0), [len, 0.07, 0.05], Pal.Cream); k.box(v(0, 0.22, 0), [len, 0.07, 0.05], Pal.Cream);
}
function plaza(k: MeshKit) {
  k.cyl(v(0, 0, 0), 16, 3.0, 3.0, -0.05, 0.03, hex('e6cf9f'), hex('ead6a8'));
  for (let i = 0; i < 16; i++) { const a = (i * Math.PI * 2) / 16; k.box(v(Math.cos(a) * 2.85, 0.05, Math.sin(a) * 2.85), [0.45, 0.06, 0.45], i % 2 === 0 ? Pal.Rock : hex('c4c0d2')); }
}
function tent(k: MeshKit, roof: Col, end: Col) {
  k.gable(v(0, 0, 0), 2.2, 2.2, 1.6, roof, end);
  k.tri(v(-0.35, 0.01, -1.12), v(0, 1.1, -1.12), v(0.35, 0.01, -1.12), hex('6b4a5a'));
  k.box(v(0, 0.02, -1.6), [1.0, 0.04, 0.7], Pal.Lilac);
}
function campfire(k: MeshKit) {
  for (let i = 0; i < 7; i++) { const a = (i * Math.PI * 2) / 7; k.blob(v(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55), [0.16, 0.11, 0.14], Pal.Rock, 0.15, i, true); }
  for (let i = 0; i < 3; i++) k.with(trs(v(0, 0.12, 0), [0, i * 60, 18]), () => k.box(v(0, 0, 0), [0.8, 0.1, 0.1], Pal.WoodDark));
  for (const s of [v(-1.4, 0, 0.3), v(1.3, 0, 0.5)]) k.with(trs(s, [0, 70, 0]), () => k.cyl(v(0, 0, 0), 6, 0.2, 0.2, 0, 0.35, Pal.Wood));
}
function backpack(k: MeshKit) {
  k.box(v(0, 0.38, 0), [0.6, 0.76, 0.38], hex('7f9a6a'), hex('8fae78')); k.box(v(0, 0.3, -0.22), [0.44, 0.34, 0.1], hex('6b8559'));
  k.with(trs(v(0, 0.86, 0), [0, 0, 90]), () => k.cyl(v(0, 0, 0), 8, 0.15, 0.15, -0.4, 0.4, Pal.Lilac));
}
function signpost(k: MeshKit) {
  k.box(v(0, 0.75, 0), [0.12, 1.5, 0.12], Pal.WoodDark); k.box(v(0.05, 1.25, -0.07), [1.35, 0.42, 0.07], Pal.Wood);
}

// ---------------------------------------------------------------- the three homes (front faces -z)
function shrine(k: MeshKit, g: MeshKit) {
  k.box(v(0, 0.15, 0), [3.2, 0.3, 2.8], Pal.Rock, hex('c4c0d2'));
  k.box(v(0, 0.32, -1.65), [1.0, 0.12, 0.5], Pal.Rock);
  k.box(v(0, 1.15, 0.1), [2.5, 1.6, 2.1], Pal.Cream);
  k.box(v(0, 0.95, -0.97), [0.8, 1.2, 0.08], Pal.WoodDark);
  k.box(v(0, 1.62, -0.98), [0.95, 0.12, 0.1], Pal.Vermilion);
  for (const x of [-1.3, 1.3]) for (const z of [-0.95, 1.15]) k.box(v(x, 1.15, z), [0.2, 1.7, 0.2], Pal.Vermilion);
  k.box(v(0, 1.98, 0.1), [2.9, 0.14, 2.5], Pal.Vermilion);
  k.gable(v(0, 2.05, 0.1), 3.5, 3.2, 1.25, hex('6f80b8'), Pal.Cream);
  k.box(v(0, 3.33, 0.1), [3.7, 0.16, 0.22], hex('4f5f94'));
  for (const x of [-1.85, 1.85]) k.cyl(v(x, 2.0, -1.55), 4, 0.12, 0, 0, 0.35, hex('4f5f94'), undefined, Math.PI / 4);
  k.cyl(v(-1.5, 3.38, 0.1), 3, 0.22, 0, 0, 0.45, hex('ffc48a'), undefined, Math.PI / 2);
  k.cyl(v(1.5, 3.38, 0.1), 3, 0.22, 0, 0, 0.45, hex('ffc48a'), undefined, Math.PI / 2);
  for (const x of [-0.85, 0.85]) k.cyl(v(x, 0, -3.9), 6, 0.11, 0.1, 0, 1.9, Pal.Vermilion);
  k.box(v(0, 1.62, -3.9), [2.0, 0.14, 0.16], Pal.Vermilion); k.box(v(0, 1.95, -3.9), [2.4, 0.16, 0.22], Pal.Charcoal);
  for (const x of [-1.62, 1.62]) g.blob(v(x, 1.55, -1.15), [0.18, 0.24, 0.18], hex('ffb36b'), 0, 1);
  g.box(v(-0.85, 1.25, -0.92), [0.5, 0.5, 0.06], hex('ffe2a8')); g.box(v(0.85, 1.25, -0.92), [0.5, 0.5, 0.06], hex('ffe2a8'));
}
function tower(k: MeshKit, g: MeshKit) {
  k.cyl(v(0, 0, 0), 10, 1.75, 1.75, 0, 0.25, Pal.Rock, hex('c4c0d2'));
  k.cyl(v(0, 0, 0), 10, 1.45, 1.2, 0.25, 2.6, hex('e8dcc8'), undefined, 0.1);
  k.cyl(v(0, 0, 0), 10, 1.32, 1.32, 1.0, 1.28, Pal.Steel, undefined, 0.1);
  k.cyl(v(0, 0, 0), 10, 1.45, 1.45, 2.6, 2.8, Pal.SteelDark, Pal.Steel, 0.1);
  for (let i = 0; i < 10; i++) { const a = 0.1 + (i * Math.PI * 2) / 10; k.box(v(Math.cos(a) * 1.38, 3.0, Math.sin(a) * 1.38), [0.07, 0.4, 0.07], Pal.SteelDark); }
  k.cyl(v(0, 0, 0), 10, 1.4, 1.4, 3.18, 3.24, Pal.SteelDark, undefined, 0.1);
  k.cyl(v(0, 0, 0), 8, 0.8, 0.8, 2.8, 3.55, Pal.SteelDark, undefined, 0.2);
  k.cyl(v(0, 0, 0), 8, 1.0, 0, 3.55, 4.35, Pal.Steel, undefined, 0.2);
  k.blob(v(0, 4.42, 0), 0.13, Pal.Coral, 0, 3);
  k.box(v(0, 0.95, -1.4), [0.85, 1.4, 0.2], Pal.SteelDark);
  k.blob(v(0, 1.67, -1.43), [0.42, 0.16, 0.1], Pal.SteelDark, 0, 2);
  k.box(v(0, 0.3, -1.8), [1.1, 0.12, 0.5], Pal.Rock);
  g.cyl(v(0, 0, 0), 8, 0.7, 0.7, 2.85, 3.5, Pal.Glow, undefined, 0.2);
  g.blob(v(0, 2.0, -1.33), [0.28, 0.28, 0.1], Pal.Glow, 0, 5);
  for (let i = 0; i < 16; i++) {
    const a0 = (i * Math.PI * 2) / 16, a1 = ((i + 1) * Math.PI * 2) / 16, y = 4.85, R0 = 0.55, R1 = 0.72, c = hex('6fd8ff');
    const p0 = (r: number): V3 => [Math.cos(a0) * r, y, Math.sin(a0) * r], p1 = (r: number): V3 => [Math.cos(a1) * r, y, Math.sin(a1) * r];
    g.quad(p0(R0), p0(R1), p1(R1), p1(R0), c); g.quad(p1(R0), p1(R1), p0(R1), p0(R0), c);
  }
}
function egg(k: MeshKit, g: MeshKit) {
  k.cyl(v(0, 0, 0), 12, 1.9, 1.9, 0, 0.18, hex('e7d39f'), hex('efdcab'));
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI * 2) / 12; k.box(v(Math.cos(a) * 1.85, 0.3, Math.sin(a) * 1.85), [0.55, 0.24, 0.3], i % 2 === 0 ? hex('d9bf7c') : hex('e7d39f')); }
  const shell = hex('fbf6ea');
  k.blob(v(0, 1.45, 0), [1.55, 1.6, 1.55], shell, 0.04, 11, true);
  for (const s of [v(-0.9, 1.9, -1.0), v(1.05, 1.3, -0.9), v(0.3, 2.35, -1.15), v(-1.3, 1.1, 0.4), v(1.3, 2.0, 0.5)]) k.blob(s, [0.24, 0.2, 0.08], Pal.Mint, 0, 4);
  k.with(trs(v(0.15, 2.95, 0.1), [0, 0, -12]), () => {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = (i * Math.PI * 2) / n, a1 = ((i + 1) * Math.PI * 2) / n, am = (a0 + a1) / 2;
      const p0 = v(Math.cos(a0) * 1.25, 0, Math.sin(a0) * 1.25), p1 = v(Math.cos(a1) * 1.25, 0, Math.sin(a1) * 1.25), tip = v(Math.cos(am) * 1.25, -0.32, Math.sin(am) * 1.25), top = v(0, 0.9, 0);
      k.triOut(p0, top, p1, v(0, 0.2, 0), shell); k.tri(p0, p1, tip, hex('efe6d2')); k.tri(p1, p0, tip, hex('efe6d2'));
    }
  });
  k.box(v(0, 0.95, -1.5), [0.95, 1.25, 0.25], hex('8fbf9a'));
  k.cyl(v(0, 1.58, -1.5), 8, 0.47, 0.47, -0.12, 0.12, hex('8fbf9a'));
  k.blob(v(0.28, 0.95, -1.66), 0.06, Pal.Gold, 0, 1);
  k.box(v(0, 0.25, -1.95), [1.2, 0.1, 0.55], hex('e7d39f'));
  const band = [hex('4f8df5'), hex('ea4f45'), hex('f6c143'), hex('39a85a')];
  for (let i = 0; i < 16; i++) {
    const a0 = (i * Math.PI * 2) / 16, a1 = ((i + 1) * Math.PI * 2) / 16, r = 1.6;
    if (a0 > Math.PI * 1.32 && a1 < Math.PI * 1.68) continue;
    const p0 = v(Math.cos(a0) * r, 2.05, Math.sin(a0) * r), p1 = v(Math.cos(a1) * r, 2.05, Math.sin(a1) * r);
    k.triOut(p0, [p0[0], 2.27, p0[2]], [p1[0], 2.27, p1[2]], v(0, 2.1, 0), band[i % 4]); k.triOut(p0, [p1[0], 2.27, p1[2]], p1, v(0, 2.1, 0), band[i % 4]);
  }
  const pb = v(2.5, 0, 0.3);
  k.box([pb[0] - 0.5, 1.1, pb[2]], [0.1, 2.2, 0.1], Pal.WoodDark); k.box([pb[0], 2.15, pb[2]], [1.1, 0.1, 0.12], Pal.WoodDark);
  k.cyl([pb[0] + 0.2, 0, pb[2]], 8, 0.26, 0.26, 0.85, 1.85, Pal.Coral, hex('e87563'));
  k.cyl([pb[0] + 0.2, 0, pb[2]], 4, 0.02, 0.02, 1.85, 2.1, Pal.Charcoal);
  k.blob(v(-1.35, 0.42, -1.2), [0.45, 0.18, 0.32], Pal.Lilac, 0.05, 9, true);
  for (const w of [v(-0.85, 1.8, -1.28), v(0.9, 1.8, -1.26)]) g.blob(w, [0.22, 0.22, 0.08], hex('ffe2a8'), 0, 2);
}
function emptyPlot(k: MeshKit) {
  k.cyl(v(0, 0, 0), 10, 1.7, 1.7, -0.02, 0.03, hex('d9b98a'), hex('ddc193'));
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI * 2) / 6 + 0.3; k.box(v(Math.cos(a) * 1.6, 0.25, Math.sin(a) * 1.6), [0.1, 0.5, 0.1], Pal.Wood); }
  k.box(v(-0.9, 0.6, -1.25), [0.1, 1.2, 0.1], Pal.WoodDark); k.box(v(-0.9, 1.05, -1.27), [1.1, 0.55, 0.08], Pal.Wood);
  k.cyl(v(0.4, 0, 0.2), 5, 0.05, 0.04, 0, 0.5, Pal.WoodDark); k.blob(v(0.4, 0.62, 0.2), [0.25, 0.22, 0.25], Pal.Leaf2, 0.1, 3);
}
const DOOR: Record<HomeId, V3> = { kiri: [0, 0.38, -1.9], van: [0, 0.36, -2.1], dina: [0, 0.3, -2.2] };

export type World = {
  terrain: Built; sea: Built; props: Built; flat: Built; glow: Built; flame: Built;
  house: Record<HomeId, { body: Built; glow: Built }>; plot: Record<HomeId, Built>;
  /** World positions (Unity layout): house origin, the spot in front of the door, the plot's sign. */
  at: Record<HomeId, { pos: V3; door: V3; sign: V3 }>;
  fire: V3; lumiSeat: V3; campSign: V3;
  /** x, z, radius: things companions walk around. */
  blockers: V3[];
  fireflies: V3[];
};

/** Builds every mesh of the island once (about a second of work). */
export function buildWorld(): World {
  const props = new MeshKit(0.035), flat = new MeshKit(), glow = new MeshKit(), flame = new MeshKit();
  const blockers: V3[] = [[POND[0], POND[1], POND_R + 0.5]];
  const put = (k: MeshKit, pos: V3, yaw: number, fn: () => void, scale = 1) => { const keep = k.M; k.M = trs(pos, [0, yaw, 0], scale); fn(); k.M = keep; };
  const put2 = (pos: V3, yaw: number, fn: () => void) => { const m: M4 = trs(pos, [0, yaw, 0]); const a = props.M, b = glow.M; props.M = m; glow.M = m; fn(); props.M = a; glow.M = b; };

  // lilies on the pond
  put(props, [POND[0], POND_Y, POND[1]], 0, () => {
    for (const lp of [v(-0.8, 0, 0.5), v(0.7, 0, -0.6), v(0.2, 0, 1.1)]) props.cyl(lp, 7, 0.32, 0.32, 0, 0.03, Pal.Leaf2, Pal.Leaf2, lp[0]);
    props.blob(v(0.7, 0.1, -0.6), [0.12, 0.08, 0.12], hex('ffb3c7'), 0, 2);
  });
  // the travellers' camp in the middle
  const c = ground(PLAZA[0], PLAZA[1]);
  put(props, c, 0, () => plaza(props));
  put(props, c, 0, () => campfire(props), 1.3);
  put(flame, [0, 0, 0], 0, () => { flame.cyl(v(0, 0.15, 0), 5, 0.28, 0, 0, 0.7, hex('ffb347'), undefined, 0.3, true); flame.cyl(v(0.05, 0.15, 0), 5, 0.15, 0, 0, 0.5, hex('ffe28a'), undefined, 0.9, true); });
  blockers.push([c[0], c[2], 1.25]);
  put(props, [c[0] + 0.3, c[1], c[2] + 3.4], 0, () => tent(props, hex('9d86d9'), Pal.Cream)); blockers.push([c[0] + 0.3, c[2] + 3.4, 1.5]);
  put(props, [c[0] - 1.7, c[1], c[2] + 2.6], 25, () => backpack(props)); blockers.push([c[0] - 1.7, c[2] + 2.6, 0.5]);
  const sp = ground(-2.4, -4.5);
  put(props, sp, 15, () => signpost(props)); blockers.push([sp[0], sp[2], 0.4]);
  put(glow, [c[0] + 1.69, c[1] + 0.34, c[2] + 0.65], 0, () => glow.cyl(v(0, 0, 0), 12, 0.45, 0.45, 0, 0.02, hex('ffd27a'), hex('ffe9a8')));

  // houses and empty plots
  const house = {} as World['house'], plot = {} as World['plot'], at = {} as World['at'];
  for (const id of HOMES) {
    const p = PLOT[id], pos = ground(p[0], p[1]);
    const hk = new MeshKit(0.03), hg = new MeshKit(), pk = new MeshKit(0.03);
    hk.M = trs(pos); hg.M = trs(pos); pk.M = trs(pos);
    (id === 'kiri' ? shrine : id === 'van' ? tower : egg)(hk, hg);
    emptyPlot(pk);
    house[id] = { body: hk.build(), glow: hg.build() }; plot[id] = pk.build();
    const d = DOOR[id];
    at[id] = { pos, door: [pos[0] + d[0], pos[1] + d[1], pos[2] + d[2] - 0.6], sign: [pos[0] - 0.9, pos[1] + 1.5, pos[2] - 1.3] };
    blockers.push([p[0], p[1], id === 'dina' ? 2.6 : 2.3]);
  }
  blockers.push([PLOT.dina[0] + 2.5, PLOT.dina[1] + 0.3, 0.7]);

  for (const lp of [[-3.6, -0.4], [2.4, -3.2], [2.9, 3.2], [-4.6, 1.8], [1.3, -6.2], [6.6, 6.0]]) { put2(ground(lp[0], lp[1]), 0, () => lamp(props, glow)); blockers.push([lp[0], lp[1], 0.35]); }
  put(props, ground(-2.6, -3.6), 20, () => bench(props)); blockers.push([-2.6, -3.6, 1.0]);
  put(props, [PIER[0], 0, PIER[1]], 0, () => pier(props));
  for (const f of [[-1.4, 5.9, 2.6, 0], [4.0, 5.5, 2.0, -8], [7.6, 5.9, 2.8, 6]]) put(props, ground(f[0], f[1] + 0.2), f[3], () => fence(props, f[2]));

  // trees, bushes, flowers, rocks
  const blocked = (x: number, z: number, pad: number) => blockers.some((b) => Math.hypot(b[0] - x, b[1] - z) < b[2] + pad);
  const rnd = new Rnd(7);
  let trees = 0, bushes = 0, fl = 0, rocks = 0;
  for (let i = 0; i < 2600 && (trees < 34 || bushes < 16 || fl < 18 || rocks < 12); i++) {
    const x = rnd.f() * 30 - 15, z = rnd.f() * 30 - 14, d = edge(x, z), h = height(x, z);
    const isFlat = Math.abs(h - height(x + 0.4, z)) < 0.05 && Math.abs(h - height(x, z + 0.4)) < 0.05 && Math.abs(h - height(x - 0.4, z - 0.4)) < 0.05;
    const lawn = isFlat && h > -0.05 && d < -2.7;
    const pathD = pathDist(x, z), plazaD = Math.hypot(x - PLAZA[0], z - PLAZA[1]);
    const nearHouse = HOMES.some((id) => Math.hypot(PLOT[id][0] - x, PLOT[id][1] - z) < 3.4 || Math.hypot(PLOT[id][0] - x, PLOT[id][1] - 4.2 - z) < 2.8);
    const free = !blocked(x, z, 0.4), roll = rnd.int(100), yaw = rnd.int(360);
    const offRamp = !(x > 0.4 && x < 3.6 && z > 1.0 && z < 7.0);
    if (lawn && free && !nearHouse && pathD > 1.5 && plazaD > 3.6 && offRamp && trees < 34 && roll < 45) {
      if (d > -5.5 || rnd.int(4) === 0) {
        const pine = h > 1 || rnd.int(3) === 0;
        put(props, [x, h, z], yaw, () => (pine ? pineTree(props, i) : roundTree(props, i)));
        blockers.push([x, z, 0.85]); trees++;
      }
    } else if (lawn && free && !nearHouse && pathD > 1.0 && plazaD > 3.0 && roll < 65 && bushes < 16) { put(props, [x, h, z], yaw, () => bush(props, i)); blockers.push([x, z, 0.55]); bushes++; }
    else if (lawn && free && pathD > 0.9 && plazaD > 2.9 && roll < 88 && fl < 18) { put(flat, [x, h, z], 0, () => flowers(flat, i)); fl++; }
    else if (rocks < 12 && free && ((h < -0.1 && h > -0.7 && z < -6) || (lawn && d > -3.4))) {
      const size = 0.3 + rnd.f() * 0.35;
      put(props, [x, h, z], yaw, () => props.blob(v(0, size * 0.25, 0), [size, size * 0.6, size * 0.85], Pal.Rock, 0.22, i, true)); blockers.push([x, z, 0.5]); rocks++;
    }
  }
  const fr = new Rnd(3), fireflies: V3[] = [];
  for (let i = 0; i < 22; i++) { const x = fr.f() * 22 - 11, z = fr.f() * 20 - 9; fireflies.push([x, height(x, z) + 0.8, z]); }
  return {
    terrain: terrain(), sea: sea(), props: props.build(), flat: flat.build(), glow: glow.build(), flame: flame.build(), house, plot, at,
    fire: c, lumiSeat: [c[0] + 1.69, c[1] + 0.36, c[2] + 0.65], campSign: [sp[0], sp[1] + 1.6, sp[2]], blockers, fireflies,
  };
}
/** Where a companion may stand: the lawn (Van: his terrace), away from the shore and from anything solid. */
export function walkable(w: World, id: HomeId, x: number, z: number) {
  const h = height(x, z);
  if (edge(x, z) > -2.7) return false;
  if (id === 'van' ? !(h > UPPER - 0.05) : !(Math.abs(h) < 0.05)) return false;
  return !w.blockers.some((b) => Math.hypot(b[0] - x, b[1] - z) < b[2] + 0.15);
}


// ---------------------------------------------------------------- building: islets raised from the sea, and house repairs
export const ISLETS: { c: P2; half: P2; r: number }[] = [
  { c: [22, 0.5], half: [7, 6.2], r: 3.5 },   // flower-field islet to the east
  { c: [-6.5, 22.5], half: [7.2, 5.6], r: 3.5 }, // star-watching islet to the north
];
export const isletEdge = (i: number, x: number, z: number) => { const s = ISLETS[i]; return roundRect(x - s.c[0], z - s.c[1], s.half[0], s.half[1], s.r) + noise(x + 40 * (i + 1), z, 0.25) * 1.4; };
const isletHeight = (i: number, x: number, z: number) => (isletEdge(i, x, z) < -2.2 ? 0 : -2.2);

function bridge(k: MeshKit, len: number) {
  const n = Math.max(2, Math.round(len / 0.45));
  for (let i = 0; i < n; i++) k.box([0, -0.04 + Math.sin((Math.PI * (i + 0.5)) / n) * 0.35, ((i + 0.5) * len) / n], [1.4, 0.09, len / n - 0.05], i % 2 === 0 ? Pal.Wood : mix(Pal.Wood, Pal.WoodDark, 0.3));
  const posts = Math.max(2, Math.round(len / 1.6) + 1);
  for (let i = 0; i < posts; i++) {
    const z = (len * i) / (posts - 1), y = Math.sin((Math.PI * z) / len) * 0.35;
    for (const x of [-0.66, 0.66]) { k.box([x, y + 0.3, z], [0.1, 0.65, 0.1], Pal.WoodDark); k.box([x, y - 1.2, z], [0.14, 2.2, 0.14], Pal.WoodDark); }
    if (i > 0) {
      const zp = (len * (i - 1)) / (posts - 1), yp = Math.sin((Math.PI * zp) / len) * 0.35, dy = y - yp, dz = z - zp;
      for (const x of [-0.66, 0.66]) k.with(trs([x, (y + yp) / 2 + 0.58, (z + zp) / 2], [(-Math.atan2(dy, dz) * 180) / Math.PI, 0, 0]), () => k.box([0, 0, 0], [0.07, 0.07, Math.hypot(dy, dz)], Pal.Cream));
    }
  }
}
function windmill(k: MeshKit) {
  k.cyl(v(0, 0, 0), 8, 1.0, 0.65, 0, 3.0, Pal.Cream, undefined, 0.2);
  k.cyl(v(0, 3.0, 0), 8, 0.85, 0, 0, 0.9, Pal.Coral, undefined, 0.2, true);
  k.box(v(0, 0.6, -0.86), [0.6, 1.1, 0.2], Pal.WoodDark); k.box(v(0, 1.9, -0.72), [0.35, 0.35, 0.1], Pal.Sky);
}
/** The sails, round the origin in the x-y plane (they are spun in the shader). */
function blades(k: MeshKit) {
  k.with(trs([0, 0, 0], [90, 0, 0]), () => {
    k.cyl(v(0, 0, 0), 6, 0.14, 0.14, -0.2, 0.05, Pal.WoodDark, undefined, 0, true);
    for (let i = 0; i < 4; i++) k.with(trs([0, 0, 0], [0, i * 90, 0]), () => { k.box(v(0.9, 0, 0), [1.6, 0.05, 0.08], Pal.WoodDark); k.box(v(1.0, 0, 0.17), [1.3, 0.03, 0.3], Pal.White); });
  });
}
function telescope(k: MeshKit) {
  for (const a of [0, 120, 240]) k.with(trs([0, 0, 0], [0, a, 0]), () => k.with(trs([0.35, 0.6, 0], [0, 0, 17]), () => k.box(v(0, 0, 0), [0.06, 1.25, 0.06], Pal.WoodDark)));
  k.with(trs([0, 1.25, 0], [-35, 0, 0]), () => { k.cyl(v(0, -0.15, 0), 8, 0.13, 0.11, 0, 1.1, hex('e2c46a'), undefined, 0, true); k.cyl(v(0, 0.95, 0), 8, 0.15, 0.15, 0, 0.12, Pal.Steel, undefined, 0, true); });
}
function picnic(k: MeshKit) {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.box([-0.75 + i * 0.5, 0.02, -0.75 + j * 0.5], [0.5, 0.03, 0.5], (i + j) % 2 === 0 ? Pal.Coral : Pal.Cream);
  k.cyl(v(0.4, 0.03, 0.3), 7, 0.25, 0.28, 0, 0.22, hex('d9bf7c')); k.blob(v(-0.4, 0.12, -0.3), [0.14, 0.1, 0.14], Pal.Coral, 0.1, 3);
}

export type IsletMesh = { terrain: Built; props: Built; flat: Built; glow: Built; bridge: Built; blades?: Built; bladesAt?: V3; centre: V3; dir: P2 };
/** One islet with its things and the bridge to it, in world coordinates (drawn lifted from below while it rises). */
export function buildIslet(i: number): IsletMesh {
  const s = ISLETS[i], S = 0.5, ex = s.half[0] + 3.5, ez = s.half[1] + 3.5, X0 = s.c[0] - ex, Z0 = s.c[1] - ez, nx = Math.round((2 * ex) / S), nz = Math.round((2 * ez) / S);
  const tk = new MeshKit(0.035);
  const hgt = (a: number, b: number) => isletHeight(i, X0 + a * S, Z0 + b * S);
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
    const x0 = X0 + a * S, z0 = Z0 + b * S, x1 = x0 + S, z1 = z0 + S;
    const p = v(x0, hgt(a, b), z0), q = v(x0, hgt(a, b + 1), z1), r = v(x1, hgt(a + 1, b + 1), z1), d = v(x1, hgt(a + 1, b), z0);
    if (p[1] < -2.1 && q[1] < -2.1 && r[1] < -2.1 && d[1] < -2.1) continue;
    if (((a + b) & 1) === 0) { tk.tri(p, q, r, terrainCol(p, q, r)); tk.tri(p, r, d, terrainCol(p, r, d)); }
    else { tk.tri(p, q, d, terrainCol(p, q, d)); tk.tri(q, r, d, terrainCol(q, r, d)); }
  }
  const props = new MeshKit(0.035), flat = new MeshKit(), glow = new MeshKit(), rnd = new Rnd(100 + i);
  const at = (dx: number, dz: number): V3 => [s.c[0] + dx, 0, s.c[1] + dz];
  const put = (k: MeshKit, pos: V3, yaw: number, fn: () => void) => k.with(trs(pos, [0, yaw, 0]), fn);
  let bl: Built | undefined, bladesAt: V3 | undefined;
  if (i === 0) {
    put(props, at(1.6, 1.2), 0, () => windmill(props));
    const bk = new MeshKit(); blades(bk); bl = bk.build(); bladesAt = [s.c[0] + 1.6, 2.75, s.c[1] + 1.2 - 0.92];
    for (let n = 0; n < 24; n++) { const dx = rnd.f() * 8 - 4.5, dz = rnd.f() * 6.5 - 3.8; if (Math.hypot(dx - 1.6, dz - 1.2) < 1.6) continue; put(flat, at(dx, dz), 0, () => flowers(flat, 500 + n)); }
    put(props, at(-2.6, 2.2), 30, () => roundTree(props, 77));
    put(props, at(-0.8, -1.6), 0, () => bench(props));
  } else {
    put(props, at(-1.2, 0.8), 200, () => telescope(props));
    put(props, at(1.2, -0.6), 10, () => picnic(props));
    const lm = trs(at(2.6, 0.4)); props.with(lm, () => glow.with(lm, () => lamp(props, glow)));
    for (const p of [[2.8, 1.8], [-3.4, -1.4], [3.4, -1.9], [0.4, 2.6]]) put(props, at(p[0], p[1]), rnd.int(360), () => pineTree(props, 900 + Math.round(p[0] * 10)));
    for (let n = 0; n < 5; n++) put(flat, at(rnd.f() * 5 - 2.5, rnd.f() * 3 - 2.8), 0, () => flowers(flat, 700 + n));
  }
  // the bridge: from the main island's shore to the islet's shore, along the line from the middle of the island
  const l = Math.hypot(s.c[0], s.c[1]), dir: P2 = [s.c[0] / l, s.c[1] / l];
  let a: P2 = [0, 0], b: P2 = s.c;
  for (let t = 0; t < 30; t += 0.25) { const p: P2 = [dir[0] * t, dir[1] * t]; if (edge(p[0], p[1]) > -2.0) { a = [p[0] - dir[0] * 0.6, p[1] - dir[1] * 0.6]; break; } }
  for (let t = 0; t < 30; t += 0.25) { const p: P2 = [a[0] + dir[0] * t, a[1] + dir[1] * t]; if (isletEdge(i, p[0], p[1]) < -2.3) { b = [p[0] + dir[0] * 0.6, p[1] + dir[1] * 0.6]; break; } }
  const bk = new MeshKit(0.04);
  bk.with(trs([a[0], 0, a[1]], [0, (Math.atan2(dir[0], dir[1]) * 180) / Math.PI, 0]), () => bridge(bk, Math.hypot(b[0] - a[0], b[1] - a[1])));
  return { terrain: tk.build(), props: props.build(), flat: flat.build(), glow: glow.build(), bridge: bk.build(), blades: bl, bladesAt, centre: [s.c[0], 0, s.c[1]], dir };
}

const WALL_Z: Record<HomeId, number> = { kiri: -0.98, van: -1.33, dina: -1.55 }, DOOR_Z: Record<HomeId, number> = { kiri: -1.9, van: -2.05, dina: -2.15 };
/** What a house shows before it is repaired (boards nailed on, a plank pile, a bucket) and after (planters, a door mat, a little flag). */
export function buildDeco(id: HomeId): { worn: Built; cozy: Built } {
  const pos = ground(PLOT[id][0], PLOT[id][1]), wz = WALL_Z[id], dz = DOOR_Z[id];
  const w = new MeshKit(0.05), c = new MeshKit(0.03);
  w.with(trs(pos), () => {
    for (const r of [24, -18]) w.with(trs([-0.95, 1.15, wz - 0.06], [0, 0, r]), () => w.box(v(0, 0, 0), [0.75, 0.13, 0.04], hex('b5895f')));
    for (let i = 0; i < 4; i++) w.box([-2.15, 0.06 + i * 0.09, -0.5 + (i & 1) * 0.08], [0.18, 0.08, 1.1], i % 2 === 0 ? Pal.Wood : hex('b5895f'));
    w.cyl(v(-2.1, 0, -1.3), 6, 0.2, 0.24, 0, 0.35, hex('9aa3b5'));
  });
  c.with(trs(pos), () => {
    for (const x of [-1.05, 1.05]) {
      c.box([x, 0.2, dz + 0.25], [0.5, 0.4, 0.35], Pal.Coral, hex('8e6446'));
      for (let i = 0; i < 3; i++) c.blob([x - 0.15 + i * 0.15, 0.5, dz + 0.25], 0.1, i === 1 ? Pal.Gold : hex('ffb3c7'), 0.1, i);
      c.blob([x, 0.44, dz + 0.3], [0.24, 0.1, 0.15], Pal.Leaf2, 0.1, 2);
    }
    c.box([0, 0.02, dz - 0.1], [0.9, 0.03, 0.5], hex('ffd27a'));
    c.box([1.9, 0.75, dz + 0.4], [0.07, 1.5, 0.07], Pal.WoodDark);
    c.tri([1.93, 1.5, dz + 0.4], [1.93, 1.2, dz + 0.4], [2.4, 1.35, dz + 0.4], Pal.Gold); c.tri([1.93, 1.2, dz + 0.4], [1.93, 1.5, dz + 0.4], [2.4, 1.35, dz + 0.4], Pal.Gold);
  });
  return { worn: w.build(), cozy: c.build() };
}
