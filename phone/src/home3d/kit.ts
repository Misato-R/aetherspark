/**
 * Tiny procedural low-poly kit for the 3D home (ported from the Unity version, Home3D/LowPoly.cs).
 * Every triangle gets its own vertices (flat shading) and a vertex colour; a smoothed normal per position feeds the
 * ink outline hull. Geometry is authored in the Unity layout (x east, y up, z north) and z is mirrored when the
 * buffer is built, because WebGL is right-handed.
 */
export type V3 = [number, number, number];
export type Col = [number, number, number];
export type M4 = number[]; // 3x4, row-major: [r00 r01 r02 tx, r10 r11 r12 ty, r20 r21 r22 tz]

export const v = (x: number, y: number, z: number): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export const ID: M4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export const apply = (m: M4, p: V3): V3 => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
export function mmul(a: M4, b: M4): M4 {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
  return o;
}
const D = Math.PI / 180;
const rx = (d: number): M4 => { const c = Math.cos(d * D), s = Math.sin(d * D); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; };
const ry = (d: number): M4 => { const c = Math.cos(d * D), s = Math.sin(d * D); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; };
const rz = (d: number): M4 => { const c = Math.cos(d * D), s = Math.sin(d * D); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
/** Unity's Quaternion.Euler(x, y, z): z first, then x, then y. */
export const euler = (x: number, y: number, z: number): M4 => mmul(ry(y), mmul(rx(x), rz(z)));
/** Translate, rotate (Unity euler degrees), uniform scale. */
export function trs(p: V3, e: V3 = [0, 0, 0], s = 1): M4 {
  const r = euler(e[0], e[1], e[2]);
  return [r[0] * s, r[1] * s, r[2] * s, p[0], r[4] * s, r[5] * s, r[6] * s, p[1], r[8] * s, r[9] * s, r[10] * s, p[2]];
}

export const hex = (h: string): Col => [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
export const mix = (a: Col, b: Col, t: number): Col => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const Pal = {
  Ink: hex('3b2a4a'), Grass: hex('8fd16a'), Grass2: hex('7cc35e'), GrassHi: hex('a6dc7a'), Earth: hex('b9875a'), EarthDark: hex('8e6446'), Rock: hex('a9a6b8'), RockDark: hex('8a879c'),
  Sand: hex('f3dfa8'), SandWet: hex('d9c48e'), Path: hex('e2c48d'), Wood: hex('c98f5a'), WoodDark: hex('9a6a43'), Leaf: hex('5fb65a'), Leaf2: hex('7fcc63'), Pine: hex('3f9a6a'),
  Mint: hex('8fe3a8'), Sky: hex('9fd4ff'), Gold: hex('ffd76a'), Coral: hex('ff8f7a'), Lilac: hex('c9b2ff'), Cream: hex('fff4dc'), White: hex('ffffff'),
  Vermilion: hex('e2553f'), Charcoal: hex('4a4f6a'), Steel: hex('6f8fb8'), SteelDark: hex('4f6a8f'), Glow: hex('7fe6ff'),
};

/** Small seeded random (the Unity version used System.Random; exact placement differs, the character is the same). */
export class Rnd {
  private s: number;
  constructor(seed: number) { this.s = (Math.abs(Math.floor(seed)) * 2654435761 + 12345) >>> 0; this.f(); }
  f() { this.s = (this.s * 1664525 + 1013904223) >>> 0; return this.s / 4294967296; }
  int(n: number) { return Math.floor(this.f() * n); }
}

export type Built = { data: Float32Array; count: number };
const hash = (p: V3) => { const h = Math.sin(dot(p, [12.9898, 78.233, 37.719])) * 43758.5453; return h - Math.floor(h); };

export class MeshKit {
  private p: number[] = [];
  private c: number[] = [];
  private n: number[] = [];
  M: M4 = ID;
  constructor(public jitter = 0) {}

  tri(a: V3, b: V3, d: V3, col: Col) {
    a = apply(this.M, a); b = apply(this.M, b); d = apply(this.M, d);
    let nn = cross(sub(b, a), sub(d, a));
    if (dot(nn, nn) < 1e-12) return;
    nn = norm(nn);
    if (this.jitter > 0) { const j = (hash(add(add(a, b), d)) - 0.5) * this.jitter; col = [clamp01(col[0] + j), clamp01(col[1] + j), clamp01(col[2] + j)]; }
    for (const q of [a, b, d]) { this.p.push(q[0], q[1], q[2]); this.c.push(col[0], col[1], col[2]); this.n.push(nn[0], nn[1], nn[2]); }
  }
  quad(a: V3, b: V3, d: V3, e: V3, col: Col) { this.tri(a, b, d, col); this.tri(a, d, e, col); }
  triOut(a: V3, b: V3, d: V3, inside: V3, col: Col) {
    const wa = apply(this.M, a), wb = apply(this.M, b), wd = apply(this.M, d), wi = apply(this.M, inside);
    const n = cross(sub(wb, wa), sub(wd, wa));
    if (dot(n, sub(mul(add(add(wa, wb), wd), 1 / 3), wi)) >= 0) this.tri(a, b, d, col); else this.tri(a, d, b, col);
  }
  box(ctr: V3, size: V3, col: Col, top?: Col) {
    const h = mul(size, 0.5);
    const q = (x: number, y: number, z: number): V3 => [ctr[0] + x * h[0], ctr[1] + y * h[1], ctr[2] + z * h[2]];
    const p000 = q(-1, -1, -1), p100 = q(1, -1, -1), p110 = q(1, 1, -1), p010 = q(-1, 1, -1), p001 = q(-1, -1, 1), p101 = q(1, -1, 1), p111 = q(1, 1, 1), p011 = q(-1, 1, 1);
    this.quad(p000, p010, p110, p100, col); this.quad(p101, p111, p011, p001, col); this.quad(p001, p011, p010, p000, col);
    this.quad(p100, p110, p111, p101, col); this.quad(p010, p011, p111, p110, top ?? col); this.quad(p001, p000, p100, p101, col);
  }
  /** Prism / frustum round the y axis: bottom radius r0 at y0, top radius r1 at y1 (r1 = 0 gives a cone). */
  cyl(base: V3, sides: number, r0: number, r1: number, y0: number, y1: number, col: Col, cap?: Col, rot = 0, bottom = false) {
    for (let i = 0; i < sides; i++) {
      const a0 = rot + (i * Math.PI * 2) / sides, a1 = rot + ((i + 1) * Math.PI * 2) / sides;
      const d0: V3 = [Math.cos(a0), 0, Math.sin(a0)], d1: V3 = [Math.cos(a1), 0, Math.sin(a1)];
      const b0 = add(add(base, mul(d0, r0)), [0, y0, 0]), b1 = add(add(base, mul(d1, r0)), [0, y0, 0]);
      const t0 = add(add(base, mul(d0, r1)), [0, y1, 0]), t1 = add(add(base, mul(d1, r1)), [0, y1, 0]);
      const inside = add(base, [0, (y0 + y1) / 2, 0]);
      if (r1 > 0.0001) { this.triOut(b0, t0, t1, inside, col); this.triOut(b0, t1, b1, inside, col); this.triOut(add(base, [0, y1, 0]), t1, t0, add(base, [0, Math.min(y0, y1), 0]), cap ?? col); }
      else this.triOut(b0, t0, b1, inside, col);
      if (bottom) this.triOut(add(base, [0, y0, 0]), b0, b1, add(base, [0, Math.max(y0, y1), 0]), col);
    }
  }
  /** Faceted blob (low icosphere), stretched by scale, corners nudged for an organic feel. */
  blob(ctr: V3, scale: V3 | number, col: Col, jitter = 0.12, seed = 0, flatBottom = false) {
    const sc: V3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const g = (1 + Math.sqrt(5)) / 2;
    const raw: V3[] = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
    const f = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    const rnd = new Rnd(seed + 1);
    const p = raw.map((r) => {
      const q = mul(norm(r), 1 + (rnd.f() - 0.5) * 2 * jitter);
      if (flatBottom && q[1] < -0.3) q[1] = -0.3;
      return add(ctr, [q[0] * sc[0], q[1] * sc[1], q[2] * sc[2]]);
    });
    for (let i = 0; i < f.length; i += 3) this.triOut(p[f[i]], p[f[i + 1]], p[f[i + 2]], ctr, col);
  }
  /** Gabled roof along x: width w, depth d, ridge height h, sitting on y. */
  gable(ctr: V3, w: number, d: number, h: number, roof: Col, gable: Col) {
    const x = w / 2, z = d / 2;
    const a = add(ctr, [-x, 0, -z]), b = add(ctr, [x, 0, -z]), e = add(ctr, [x, 0, z]), f = add(ctr, [-x, 0, z]), r0 = add(ctr, [-x, h, 0]), r1 = add(ctr, [x, h, 0]);
    const inside = add(ctr, [0, h * 0.3, 0]);
    const roof2 = mix(roof, Pal.White, 0.14);
    for (let i = 0; i < 4; i++) {
      const u0 = i / 4, u1 = (i + 1) / 4, c = i % 2 === 0 ? roof : roof2;
      const q = (p0: V3, p1: V3, p2: V3, p3: V3) => { this.triOut(p0, p1, p2, inside, c); this.triOut(p0, p2, p3, inside, c); };
      q(lerp3(a, r0, u0), lerp3(a, r0, u1), lerp3(b, r1, u1), lerp3(b, r1, u0));
      q(lerp3(e, r1, u0), lerp3(e, r1, u1), lerp3(f, r0, u1), lerp3(f, r0, u0));
    }
    this.triOut(f, r0, a, inside, gable); this.triOut(b, r1, e, inside, gable);
    this.triOut(a, b, e, inside, gable); this.triOut(a, e, f, inside, gable);
  }
  quadOut(a: V3, b: V3, d: V3, e: V3, inside: V3, col: Col) { this.triOut(a, b, d, inside, col); this.triOut(a, d, e, inside, col); }
  /** A ring round the y axis (turned by Unity euler degrees `e`): ring radius R, tube radius r. */
  torus(ctr: V3, e: V3, R: number, r: number, nu: number, nv: number, col: Col) {
    const P = (u: number, w: number): V3 => { const a = (u * Math.PI * 2) / nu, b = (w * Math.PI * 2) / nv, rr = R + Math.cos(b) * r; return [Math.cos(a) * rr, Math.sin(b) * r, Math.sin(a) * rr]; };
    this.with(trs(ctr, e), () => {
      for (let u = 0; u < nu; u++) for (let w = 0; w < nv; w++) { const am = ((u + 0.5) * Math.PI * 2) / nu; this.quadOut(P(u, w), P(u + 1, w), P(u + 1, w + 1), P(u, w + 1), [Math.cos(am) * R, 0, Math.sin(am) * R], col); }
    });
  }
  /** Adds everything from another kit's authoring calls placed by `m`. */
  with(m: M4, fn: () => void) { const keep = this.M; this.M = mmul(keep, m); fn(); this.M = keep; }

  /** Interleaved buffer: position(3) colour(3) normal(3) smoothed normal(3), z mirrored for WebGL. */
  build(): Built {
    const count = this.p.length / 3;
    const sum = new Map<string, V3>();
    const key = (i: number) => `${Math.round(this.p[i * 3] * 1000)},${Math.round(this.p[i * 3 + 1] * 1000)},${Math.round(this.p[i * 3 + 2] * 1000)}`;
    for (let i = 0; i < count; i++) { const k = key(i), s = sum.get(k) ?? [0, 0, 0]; sum.set(k, [s[0] + this.n[i * 3], s[1] + this.n[i * 3 + 1], s[2] + this.n[i * 3 + 2]]); }
    const data = new Float32Array(count * 12);
    for (let i = 0; i < count; i++) {
      const s = norm(sum.get(key(i))!);
      data.set([this.p[i * 3], this.p[i * 3 + 1], -this.p[i * 3 + 2], this.c[i * 3], this.c[i * 3 + 1], this.c[i * 3 + 2], this.n[i * 3], this.n[i * 3 + 1], -this.n[i * 3 + 2], s[0], s[1], -s[2]], i * 12);
    }
    return { data, count };
  }
}
