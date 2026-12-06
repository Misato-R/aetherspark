/**
 * The inside of each companion's home (ported from the Unity version, Home3D/Home3DRoom.cs). A room is an open-fronted
 * box like a doll's house: floor, three walls, a window, and the companion's own things. The furniture is plain
 * low-poly; the small showcase pieces (Kiri's kunai, Dina's headbands, Van's flowers) are modelled in more detail and
 * drawn with a much thinner ink outline.
 */
import { apply, cross, euler, hex, mix, MeshKit, norm, Pal, trs, type Built, type Col, type M4, type V3 } from './kit';
import type { HomeId } from './world';

export const ROOM_W = 6.4, ROOM_D = 5.2, WALL_H = 2.6;
/** Where the companion stands inside. */
export const HOST: V3 = [-0.3, 0, -0.9];
type W2 = [string, string];
export type RoomProp = { id: string; name: W2; line: W2; pos: [number, number]; r: number; h: number; glow?: boolean; mesh: (k: MeshKit) => void; detail?: (k: MeshKit) => void };
export type Room = { shell: Built; windowDay: Built; windowNight: Built; things: Built; glow: Built; detail: Built; props: RoomProp[] };

const H = hex, INK2 = H('4a3a5a');
const at = (k: MeshKit, p: V3, e: V3, fn: () => void, s = 1) => k.with(trs(p, e, s), fn);

// ---------------------------------------------------------------- furniture
const lowTable = (k: MeshKit) => {
  k.box([0, 0.36, 0], [1.4, 0.08, 0.9], Pal.Wood, H('d9a36b'));
  for (const x of [-0.6, 0.6]) for (const z of [-0.35, 0.35]) k.box([x, 0.16, z], [0.08, 0.32, 0.08], Pal.WoodDark);
  k.blob([0.3, 0.5, 0.1], [0.14, 0.12, 0.14], H('8fbf9a'), 0.05, 2, true); k.cyl([-0.2, 0.4, -0.1], 7, 0.06, 0.07, 0, 0.1, Pal.Cream);
};
const cushion = (k: MeshKit) => { k.box([0, 0.06, 0], [0.62, 0.12, 0.62], Pal.Coral, H('ff9f8c')); k.blob([0, 0.13, 0], [0.05, 0.03, 0.05], Pal.Gold, 0, 1); };
const weaponRack = (k: MeshKit) => {
  for (const x of [-0.8, 0.8]) k.box([x, 0.8, 0], [0.1, 1.6, 0.2], Pal.WoodDark);
  k.box([0, 1.62, 0], [1.8, 0.12, 0.24], Pal.Vermilion); k.box([0, 0.05, 0], [1.8, 0.1, 0.3], Pal.WoodDark); k.box([0, 0.8, 0.06], [1.5, 1.5, 0.04], H('e9d9b4'));
};
const paperLantern = (k: MeshKit) => { k.box([0, 0.03, 0], [0.36, 0.06, 0.36], Pal.WoodDark); k.cyl([0, 0.06, 0], 8, 0.2, 0.2, 0, 0.6, H('ffcf8a')); k.cyl([0, 0.66, 0], 8, 0.22, 0.12, 0, 0.08, Pal.WoodDark); };
const rolledTatami = (k: MeshKit) => at(k, [0, 0.26, 0], [0, 0, 90], () => { k.cyl([0, 0, 0], 10, 0.26, 0.26, -0.7, 0.7, H('cbca8c'), H('e2dfa8'), 0, true); for (const y of [-0.4, 0.4]) k.cyl([0, y, 0], 10, 0.275, 0.275, -0.04, 0.04, H('4a6a4a'), undefined, 0, true); });
const workbench = (k: MeshKit) => {
  k.box([0, 0.78, 0], [1.7, 0.1, 0.7], Pal.Wood, H('d9a36b'));
  for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) k.box([x, 0.38, z], [0.09, 0.76, 0.09], Pal.WoodDark);
  k.box([0.55, 0.92, -0.1], [0.25, 0.18, 0.2], Pal.Steel); k.cyl([-0.4, 0.83, 0], 8, 0.14, 0.14, 0, 0.05, Pal.Gold); k.cyl([-0.15, 0.83, 0.1], 8, 0.09, 0.09, 0, 0.05, Pal.Steel);
};
const toolbox = (k: MeshKit) => { k.box([0, 0.18, 0], [0.6, 0.36, 0.32], H('e2553f'), H('ea6a55')); k.box([0, 0.42, 0], [0.3, 0.05, 0.05], Pal.Charcoal); for (const x of [-0.14, 0.14]) k.box([x, 0.39, 0], [0.04, 0.08, 0.04], Pal.Charcoal); };
const flowerVase = (k: MeshKit) => { k.box([0, 0.3, 0], [0.5, 0.6, 0.5], Pal.Wood); k.cyl([0, 0.6, 0], 8, 0.1, 0.13, 0, 0.3, Pal.Sky); };
const charger = (k: MeshKit) => { k.cyl([0, 0, 0], 12, 0.55, 0.55, 0, 0.08, Pal.SteelDark, Pal.Steel); k.cyl([0, 0, 0], 12, 0.42, 0.42, 0.08, 0.1, Pal.Glow); k.box([0, 0.6, 0.5], [0.12, 1.0, 0.12], Pal.SteelDark); k.box([0, 1.08, 0.45], [0.3, 0.2, 0.06], Pal.Glow); };
const oldLamp = (k: MeshKit) => { k.cyl([0, 0, 0], 6, 0.14, 0.12, 0, 0.12, Pal.Charcoal); k.cyl([0, 0, 0], 6, 0.05, 0.05, 0.12, 1.4, Pal.Charcoal); k.cyl([0, 1.4, 0], 6, 0.16, 0.2, 0, 0.28, H('ffe9a8')); k.cyl([0, 1.68, 0], 6, 0.26, 0, 0, 0.16, Pal.Charcoal, undefined, 0, true); k.box([0, 0.5, -0.06], [0.22, 0.12, 0.02], Pal.Cream); };
const flowerBed = (k: MeshKit) => {
  k.box([0, 0.22, 0], [1.8, 0.44, 0.7], Pal.Wood, H('6b4a32'));
  for (const x of [-0.9, 0.9]) k.box([x, 0.24, 0], [0.08, 0.48, 0.74], Pal.WoodDark);
  k.box([0, 0.45, 0], [1.7, 0.04, 0.6], H('6b4a32')); k.box([0.6, 0.5, -0.38], [0.36, 0.18, 0.02], Pal.Cream);
  k.cyl([1.15, 0, -0.1], 8, 0.14, 0.12, 0, 0.26, Pal.Sky);
  at(k, [1.28, 0.2, -0.1], [0, 0, -50], () => k.cyl([0, 0, 0], 5, 0.025, 0.02, 0, 0.25, Pal.Sky));
};
const shelf = (k: MeshKit) => {
  k.box([0, 0.7, 0], [0.9, 1.4, 0.04], Pal.WoodDark);
  for (const y of [0.05, 0.5, 0.95, 1.38]) k.box([0, y, -0.15], [0.9, 0.05, 0.32], Pal.Wood);
  for (let i = 0; i < 5; i++) k.box([-0.3 + (i % 3) * 0.3, 0.12 + Math.floor(i / 3) * 0.45 + 0.1, -0.15], [0.2, 0.2, 0.2], i % 2 === 0 ? Pal.Steel : Pal.Gold);
};
const nestBed = (k: MeshKit) => {
  k.cyl([0, 0, 0], 12, 1.0, 1.0, 0, 0.22, H('e7d39f'), H('f0e2b8'));
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI * 2) / 12; k.box([Math.cos(a) * 0.95, 0.3, Math.sin(a) * 0.95], [0.35, 0.2, 0.22], i % 2 === 0 ? H('d9bf7c') : H('e7d39f')); }
  k.blob([-0.3, 0.32, 0.3], [0.45, 0.16, 0.3], Pal.Lilac, 0.05, 4, true); k.box([0.2, 0.25, -0.15], [1.0, 0.06, 0.8], H('9fd4ff'));
};
const punchBag = (k: MeshKit) => { k.box([0, 0.05, 0], [0.7, 0.1, 0.7], Pal.WoodDark); k.box([-0.3, 1.1, 0], [0.09, 2.2, 0.09], Pal.WoodDark); k.box([0, 2.15, 0], [0.7, 0.09, 0.1], Pal.WoodDark); k.cyl([0.15, 0, 0], 8, 0.24, 0.24, 0.8, 1.8, Pal.Coral, H('e87563'), 0, true); k.cyl([0.15, 0, 0], 4, 0.02, 0.02, 1.8, 2.1, Pal.Charcoal); };
const dumbbells = (k: MeshKit) => { for (const z of [-0.15, 0.15]) at(k, [0, 0.1, z], [0, 0, 90], () => { k.cyl([0, 0, 0], 6, 0.03, 0.03, -0.22, 0.22, Pal.Charcoal); for (const y of [-0.2, 0.2]) k.cyl([0, y, 0], 8, 0.1, 0.1, -0.05, 0.05, H('ea4f45'), undefined, 0, true); }); };
const bandCabinet = (k: MeshKit) => {
  k.box([0, 0.9, 0.16], [1.6, 1.8, 0.06], H('8fbf9a'));
  for (const x of [-0.8, 0.8]) k.box([x, 0.9, 0], [0.08, 1.8, 0.4], H('8fbf9a'));
  k.box([0, 1.82, 0], [1.72, 0.08, 0.44], H('6fa57d'));
  for (const y of [0.05, 0.62, 1.2]) k.box([0, y, 0], [1.6, 0.05, 0.38], Pal.Cream);
  k.box([0, 1.98, 0.05], [0.9, 0.22, 0.05], Pal.Cream);
};
const alarmClock = (k: MeshKit) => { k.box([0, 0.25, 0], [0.5, 0.5, 0.5], Pal.Wood); k.blob([0, 0.68, 0], [0.18, 0.18, 0.12], H('ffd76a'), 0, 1); k.cyl([0, 0.68, -0.12], 10, 0.13, 0.13, 0, 0.01, Pal.Cream); for (const x of [-0.12, 0.12]) k.blob([x, 0.85, 0], 0.06, H('ffb347'), 0, 2); };
const gloves = (k: MeshKit) => { for (const x of [-0.17, 0.17]) { k.blob([x, 0.14, 0], [0.16, 0.14, 0.2], H('e2453a'), 0.05, Math.floor(x * 10 + 5), true); k.cyl([x, 0.08, 0.18], 8, 0.1, 0.1, 0, 0.1, Pal.Cream); } };

// ---------------------------------------------------------------- the small showcase things, modelled in detail
/** A kunai lying along +x from `p` (ring end): diamond-section blade, cord-wrapped grip, pommel ring. */
function kunai(k: MeshKit, p: V3, s: number, wrap: Col, wrap2: Col, ring: Col, blade: Col, charm?: Col) {
  at(k, p, [0, 0, 0], () => {
    k.torus([0, 0, 0], [90, 0, 0], 0.055, 0.016, 14, 6, ring);
    at(k, [0.07, 0, 0], [0, 0, -90], () => {
      k.cyl([0, 0, 0], 8, 0.022, 0.022, 0, 0.24, INK2, INK2);
      for (let i = 0; i < 6; i++) { const c = i % 2 === 0 ? wrap : wrap2; k.cyl([0, 0, 0], 8, 0.03, 0.03, 0.015 + i * 0.037, 0.015 + i * 0.037 + 0.026, c, c, i * 0.4, true); }
      k.cyl([0, 0, 0], 8, 0.036, 0.036, 0.24, 0.262, ring, ring, 0, true);
    });
    const hi = mix(blade, Pal.White, 0.35), lo = mix(blade, H('6a6f86'), 0.35);
    const tip: V3 = [0.7, 0, 0], up: V3 = [0.43, 0.095, 0], dn: V3 = [0.43, -0.095, 0], fr: V3 = [0.43, 0, -0.022], bk: V3 = [0.43, 0, 0.022];
    const bu: V3 = [0.33, 0.03, 0], bd: V3 = [0.33, -0.03, 0], bf: V3 = [0.33, 0, -0.012], bb: V3 = [0.33, 0, 0.012], mid: V3 = [0.45, 0, 0];
    k.quadOut(bu, up, fr, bf, mid, hi); k.quadOut(bf, fr, dn, bd, mid, lo); k.quadOut(bu, bb, bk, up, mid, hi); k.quadOut(bb, bd, dn, bk, mid, lo);
    k.triOut(up, tip, fr, mid, hi); k.triOut(fr, tip, dn, mid, lo); k.triOut(up, bk, tip, mid, hi); k.triOut(bk, dn, tip, mid, lo);
    k.quadOut(bu, bf, bd, bb, mid, blade);
    if (charm) { k.box([-0.02, -0.08, -0.02], [0.008, 0.05, 0.008], H('c9b38a')); k.box([-0.02, -0.15, -0.02], [0.075, 0.1, 0.01], H('fff4c4')); k.box([-0.02, -0.15, -0.027], [0.02, 0.06, 0.004], charm); }
  }, s);
}
const kunaiRack = (k: MeshKit) => {
  const rows = [1.36, 1.02, 0.68, 0.32];
  for (const y of rows) for (const x of [-0.56, -0.31, 0.22, 0.47]) k.box([x, y - 0.055, -0.01], [0.035, 0.035, 0.1], Pal.WoodDark);
  kunai(k, [-0.7, rows[0], -0.04], 0.95, H('6a4c8a'), H('4a3360'), H('6a4c8a'), H('c4c9d6'), Pal.Vermilion); // the found one, with Kiri's charm
  kunai(k, [0.08, rows[0], -0.04], 0.95, Pal.Gold, H('e0a83a'), Pal.Gold, H('ffd76a'));                     // the golden secret
  kunai(k, [-0.7, rows[1], -0.04], 0.95, Pal.Vermilion, H('a83a2a'), Pal.Gold, H('c4c9d6'));
  kunai(k, [0.08, rows[1], -0.04], 0.95, Pal.White, H('bfe2ff'), H('9fd4ff'), H('d6dbe6'), H('4f8df5'));
  kunai(k, [-0.7, rows[2], -0.04], 0.95, H('2f3550'), H('4a5272'), Pal.Steel, H('9aa3b8'));
  kunai(k, [0.08, rows[2], -0.04], 0.95, H('2f3550'), H('4a5272'), Pal.Steel, H('9aa3b8'));
  kunai(k, [-0.66, rows[3], -0.04], 0.78, H('8fe3a8'), H('5fb67a'), Pal.Cream, H('c4c9d6'));
  kunai(k, [0.1, rows[3], -0.04], 0.78, H('ffb3c7'), H('e88aa6'), Pal.Cream, H('d6dbe6'), Pal.Lilac);
};

function displayHead(k: MeshKit, p: V3) {
  k.cyl(p, 10, 0.09, 0.1, 0, 0.03, Pal.WoodDark, Pal.Wood); k.cyl(p, 8, 0.035, 0.04, 0.03, 0.12, H('e9d9b4'));
  k.blob([p[0], p[1] + 0.27, p[2]], [0.145, 0.16, 0.145], H('f6ead2'), 0.015, 4);
}
function star(k: MeshKit, c: Col, s: number) {
  const ctr: V3 = [0, 0, -0.006], back: V3 = [0, 0, 0.004], D = Math.PI / 180;
  for (let i = 0; i < 5; i++) {
    const a0 = (90 + i * 72) * D, a1 = (90 + i * 72 + 36) * D, a2 = (90 + i * 72 - 36) * D;
    const tip: V3 = [Math.cos(a0) * s, Math.sin(a0) * s, 0], l: V3 = [Math.cos(a1) * s * 0.42, Math.sin(a1) * s * 0.42, 0], r: V3 = [Math.cos(a2) * s * 0.42, Math.sin(a2) * s * 0.42, 0];
    k.triOut(ctr, r, tip, back, c); k.triOut(ctr, tip, l, back, c);
  }
}
function bolt(k: MeshKit, c: Col) {
  const z = -0.005, p: V3[] = [[0.004, 0.02, z], [-0.01, -0.002, z], [0.002, -0.002, z], [-0.006, -0.022, z], [0.012, 0.004, z], [0, 0.004, z]], back: V3 = [0, 0, 0.01];
  k.triOut(p[0], p[1], p[5], back, c); k.triOut(p[1], p[2], p[5], back, c); k.triOut(p[2], p[3], p[4], back, c); k.triOut(p[2], p[4], p[5], back, c);
}
function headbandOn(k: MeshKit, p: V3, pattern: string) {
  const B = H('4f8df5'), R = H('ea4f45'), Y = H('f6c143'), G = H('39a85a');
  const nu = 24, Rr = 0.168, hh = 0.066, c: V3 = [p[0], p[1] + 0.3, p[2]], rot = euler(-10, 0, 0);
  const turn = (q: V3): V3 => { const r = apply(rot, q); return [c[0] + r[0], c[1] + r[1], c[2] + r[2]]; };
  const col = (u: number): Col => pattern === 'four' ? [B, R, Y, G][Math.floor(((u + 3) * 4) / nu) % 4] : pattern === 'stars' ? H('2e3f7a') : pattern === 'dots' ? Y : pattern === 'daisy' ? H('ff9fbf') : pattern === 'bolt' ? H('8a5ad8') : Pal.Coral;
  const P = (u: number, rad: number, y: number): V3 => { const a = (u * Math.PI * 2) / nu; return turn([Math.cos(a) * rad, y, Math.sin(a) * rad]); };
  for (let u = 0; u < nu; u++) {
    const am = ((u + 0.5) * Math.PI * 2) / nu, core = turn([Math.cos(am) * (Rr - 0.012), 0, Math.sin(am) * (Rr - 0.012)]);
    const cc = col(u), dark = mix(cc, INK2, 0.25), a = hh * 0.7, i1 = Rr - 0.012, i2 = Rr - 0.024;
    k.quadOut(P(u, Rr, -a), P(u, Rr, a), P(u + 1, Rr, a), P(u + 1, Rr, -a), core, cc);
    k.quadOut(P(u, Rr, a), P(u, i1, hh), P(u + 1, i1, hh), P(u + 1, Rr, a), core, mix(cc, Pal.White, 0.2));
    k.quadOut(P(u, Rr, -a), P(u, i1, -hh), P(u + 1, i1, -hh), P(u + 1, Rr, -a), core, dark);
    k.quadOut(P(u, i1, hh), P(u, i2, a), P(u + 1, i2, a), P(u + 1, i1, hh), core, dark);
    k.quadOut(P(u, i2, a), P(u, i2, -a), P(u + 1, i2, -a), P(u + 1, i2, a), core, dark);
    k.quadOut(P(u, i1, -hh), P(u, i2, -a), P(u + 1, i2, -a), P(u + 1, i1, -hh), core, dark);
    if (pattern === 'stripes') k.quadOut(P(u, Rr + 0.003, -hh * 0.25), P(u, Rr + 0.003, hh * 0.25), P(u + 1, Rr + 0.003, hh * 0.25), P(u + 1, Rr + 0.003, -hh * 0.25), core, Pal.White);
  }
  { // the tied knot with two tails, at the right side
    const a = (335 * Math.PI) / 180, kp = turn([Math.cos(a) * (Rr + 0.012), 0, Math.sin(a) * (Rr + 0.012)]), kc = col(22);
    k.blob(kp, 0.03, kc, 0.05, 3);
    at(k, kp, [0, 0, -18], () => k.box([0.012, -0.07, 0], [0.028, 0.12, 0.01], kc));
    at(k, kp, [0, 0, 14], () => k.box([-0.012, -0.06, -0.01], [0.028, 0.1, 0.01], mix(kc, INK2, 0.2)));
  }
  if (pattern === 'four' || pattern === 'stripes') return;
  for (let i = 0; i < 5; i++) { // raised decorations across the visible front
    const a = ((206 + i * 32) * Math.PI) / 180, out = apply(rot, [Math.cos(a), 0, Math.sin(a)]), pp: V3 = [c[0] + out[0] * (Rr + 0.004), c[1] + out[1] * (Rr + 0.004), c[2] + out[2] * (Rr + 0.004)];
    const z = norm([-out[0], -out[1], -out[2]]), x = norm(cross(apply(rot, [0, 1, 0]), z)), y = cross(z, x), S = 2.5;
    const m: M4 = [x[0] * S, y[0] * S, z[0] * S, pp[0], x[1] * S, y[1] * S, z[1] * S, pp[1], x[2] * S, y[2] * S, z[2] * S, pp[2]];
    k.with(m, () => {
      if (pattern === 'stars') star(k, Pal.Gold, 0.02);
      else if (pattern === 'dots') k.blob([0, 0, 0], [0.011, 0.011, 0.005], Pal.White, 0, i);
      else if (pattern === 'daisy') { for (let q = 0; q < 5; q++) { const b = (q * Math.PI * 2) / 5; k.blob([Math.cos(b) * 0.011, Math.sin(b) * 0.011, 0], [0.008, 0.008, 0.004], Pal.White, 0, q); } k.blob([0, 0, -0.003], 0.006, Y, 0, 9); }
      else if (pattern === 'bolt') bolt(k, Y);
    });
  }
}
const headbands = (k: MeshKit) => {
  displayHead(k, [0, 1.23, -0.09]); headbandOn(k, [0, 1.23, -0.09], 'four');
  ['stars', 'dots', 'daisy'].forEach((p, i) => { const a: V3 = [-0.45 + i * 0.45, 0.65, -0.09]; displayHead(k, a); headbandOn(k, a, p); });
  ['bolt', 'stripes'].forEach((p, i) => { const a: V3 = [-0.45 + i * 0.45, 0.08, -0.09]; displayHead(k, a); headbandOn(k, a, p); });
  displayHead(k, [0.45, 0.08, -0.09]); // waiting for the next headband
};

function flower(k: MeshKit, p: V3, h: number, kind: string, seed: number) {
  const leaf = Pal.Leaf, leaf2 = Pal.Leaf2;
  at(k, p, [0, 0, 0], () => {
    k.cyl([0, 0, 0], 5, 0.012, 0.01, 0, h, leaf);
    for (const side of [-1, 1]) at(k, [side * 0.035, h * (side < 0 ? 0.35 : 0.5), 0], [0, 0, side * -40], () => k.blob([0, 0, 0], [0.045, 0.016, 0.02], leaf2, 0.05, seed + side + 1));
    const petals = (n: number, turn: number, x: number, size: V3, c: Col, eye: V3, eyeC: Col) => at(k, [0, h, 0], [42, 0, 0], () => {
      for (let i = 0; i < n; i++) at(k, [0, 0, 0], [0, 0, (i * 360) / n + turn], () => k.blob([x, 0, 0], size, c, 0.05, i));
      k.blob([0, 0, -eye[2] / 1.2], eye, eyeC, 0, seed);
    });
    if (kind === 'daisy' || kind === 'daisy2') petals(8, 0, 0.042, [0.034, 0.016, 0.008], kind === 'daisy' ? Pal.White : H('fff6e0'), [0.02, 0.02, 0.012], Pal.Gold);
    else if (kind === 'cosmos') petals(8, 20, 0.05, [0.04, 0.024, 0.008], H('ff9fc7'), [0.016, 0.016, 0.01], Pal.Gold);
    else if (kind === 'sunflower') petals(12, 0, 0.058, [0.032, 0.014, 0.008], H('ffcf3a'), [0.036, 0.036, 0.016], H('6b4a32'));
    else if (kind === 'tulip') { for (let i = 0; i < 3; i++) at(k, [0, h + 0.05, 0], [0, i * 120, 0], () => k.blob([0, 0, -0.022], [0.034, 0.06, 0.02], H('ff7a6a'), 0.03, i)); }
    else if (kind === 'bell') { for (const o of [[-0.04, 0], [0.04, -0.03]]) { k.cyl([o[0], h + o[1] - 0.06, 0], 7, 0.036, 0.008, 0, 0.06, H('8fc3ff'), H('6fa8f0'), 0, true); k.cyl([o[0], h + o[1] + 0.005, 0], 5, 0.004, 0.004, 0, 0.03, leaf); } }
    else if (kind === 'lavender') { for (let i = 0; i < 7; i++) k.blob([i % 2 === 0 ? -0.012 : 0.012, h - 0.06 + i * 0.022, 0], [0.016, 0.014, 0.014], mix(H('9a7ad8'), Pal.Lilac, i / 7), 0.05, i); }
  }, 1.7);
}
const garden = (k: MeshKit) => {
  const kinds = ['daisy', 'daisy2', 'tulip', 'bell', 'lavender', 'sunflower', 'cosmos'], hs = [0.2, 0.16, 0.17, 0.2, 0.18, 0.26, 0.21];
  kinds.forEach((kind, i) => flower(k, [-0.68 + i * 0.226, 0.46, i % 2 === 0 ? 0.1 : -0.1], hs[i], kind, 40 + i * 3));
};
const vaseFlower = (k: MeshKit) => flower(k, [0, 0.86, 0], 0.2, 'daisy', 7);

// ---------------------------------------------------------------- what is in each room
export const ROOM_PROPS: Record<HomeId, RoomProp[]> = {
  kiri: [
    { id: 'table', name: ['小矮桌', 'Low table'], line: ['喝茶用的。……也用来压住那卷榻榻米。', 'For tea. …And for pinning down that roll of tatami.'], pos: [0.2, 0.4], r: 0.8, h: 0.35, mesh: lowTable },
    { id: 'cushion1', name: ['坐垫', 'Cushion'], line: ['这个是我的位置。旁边那个……可以给你坐。', 'This one is my seat. The one next to it… you may sit there.'], pos: [-0.6, -0.4], r: 0.5, h: 0.1, mesh: cushion },
    { id: 'cushion2', name: ['坐垫', 'Cushion'], line: ['你的位置。不许让给别人。', 'Your seat. Do not give it to anyone else.'], pos: [1.0, -0.4], r: 0.5, h: 0.1, mesh: cushion },
    { id: 'rack', name: ['苦无武器架', 'Kunai rack'], line: ['我的收藏。系着符咒的那把，是你帮我找回来的。……中间金色那把是秘密。', 'My collection. The one with the charm is the one you helped me find. …The golden one is a secret.'], pos: [0.9, 2.2], r: 0.9, h: 0.9, mesh: weaponRack, detail: kunaiRack },
    { id: 'lantern', name: ['纸灯笼', 'Paper lantern'], line: ['你晚归的时候，我会把它点着。……顺便而已。', 'When you come home late I light it. …Only because I am passing.'], pos: [2.6, 1.0], r: 0.5, h: 0.4, glow: true, mesh: paperLantern },
    { id: 'rival', name: ['宿敌榻榻米', 'The rival tatami'], line: ['哼，就是它。别问为什么，我们之间有过节。', 'Hmph, that is the one. Do not ask why. We have history.'], pos: [2.2, -1.3], r: 0.7, h: 0.3, mesh: rolledTatami },
  ],
  van: [
    { id: 'bench', name: ['工作台', 'Workbench'], line: ['以前修路灯的工作台。现在修我自己的关节。', 'I used to mend street lamps on it. Now I mend my own joints.'], pos: [-1.4, 1.7], r: 0.9, h: 0.6, mesh: workbench },
    { id: 'toolbox', name: ['工具箱', 'Toolbox'], line: ['扳手、螺丝刀、一卷胶带。够修好大部分东西。', 'A spanner, a screwdriver, a roll of tape. Enough to fix most things.'], pos: [-2.4, -0.6], r: 0.5, h: 0.2, mesh: toolbox },
    { id: 'flower', name: ['小白花', 'The white flower'], line: ['……别碰坏了。这是我最重要的东西。', '…Careful with it. It is the most important thing I have.'], pos: [1.2, 0.4], r: 0.5, h: 0.6, mesh: flowerVase, detail: vaseFlower },
    { id: 'charger', name: ['充电台', 'Charging pad'], line: ['晚上在这里站着充电。站岗和充电，可以同时进行。', 'I stand here to charge at night. Keeping watch and charging can be done together.'], pos: [0.2, 1.6], r: 0.6, h: 0.5, glow: true, mesh: charger },
    { id: 'lamp1', name: ['路灯「一号」', 'Street lamp "Number One"'], line: ['它叫一号。老城的第一盏灯，我把它带回来了。', 'Its name is Number One. The first lamp of the old town. I brought it home.'], pos: [2.4, 1.7], r: 0.5, h: 0.9, glow: true, mesh: oldLamp },
    { id: 'garden', name: ['室内花圃', 'Indoor flower bed'], line: ['小白花有了朋友。我每天按名字的顺序给它们浇水。', 'The white flower has friends now. I water them every day, in the order of their names.'], pos: [0.9, -1.6], r: 1.0, h: 0.4, mesh: flowerBed, detail: garden },
    { id: 'shelf', name: ['零件架', 'Parts shelf'], line: ['每个零件都贴了标签。我不太确定为什么要贴，但贴了安心。', 'Every part has a label. I am not sure why, but it feels safer.'], pos: [2.4, -0.9], r: 0.7, h: 0.7, mesh: shelf },
  ],
  dina: [
    { id: 'nest', name: ['软垫窝', 'Cushion nest'], line: ['呼……这里是全岛最好睡的地方。我保证只睡五分钟。', 'Haah… the best place to sleep on the whole island. Only five minutes, I promise.'], pos: [-1.4, 0.4], r: 1.0, h: 0.25, mesh: nestBed },
    { id: 'bag', name: ['沙袋', 'Punch bag'], line: ['咚！咚！……练完就去睡觉。', 'Thump! Thump! …Then a nap after training.'], pos: [2.2, 1.5], r: 0.6, h: 1.2, mesh: punchBag },
    { id: 'dumbbell', name: ['小哑铃', 'Little dumbbells'], line: ['我现在能举起来了！……举一下。', 'I can lift them now! …Once.'], pos: [1.2, -0.8], r: 0.5, h: 0.1, mesh: dumbbells },
    { id: 'cabinet', name: ['头带展示柜', 'Headband cabinet'], line: ['四色是第一条！星星、圆点、雏菊、闪电、条纹……找到一条，就摆进来一条。', 'The four-colour one came first! Stars, dots, daisies, lightning, stripes… each one I find goes in here.'], pos: [-0.9, 2.2], r: 0.9, h: 0.95, mesh: bandCabinet, detail: headbands },
    { id: 'clock', name: ['闹钟', 'Alarm clock'], line: ['它响过很多次。我一次都没听见。', 'It has rung many times. I have never heard it once.'], pos: [0.7, 2.2], r: 0.5, h: 0.5, mesh: alarmClock },
    { id: 'gloves', name: ['拳击手套', 'Boxing gloves'], line: ['红色的！戴上就有力气了，嘿嘿。', 'Red ones! I feel strong the moment they are on, hehe.'], pos: [0.3, -0.6], r: 0.5, h: 0.15, mesh: gloves },
  ],
};

export function buildRoom(id: HomeId): Room {
  const W = ROOM_W, D = ROOM_D;
  const shell = new MeshKit(0.025);
  const [fa, fb, wall, trim] = id === 'kiri' ? [H('d9d79c'), H('cbca8c'), H('f6ecd8'), H('b5553f')] : id === 'van' ? [H('a9b8cf'), H('9badc6'), H('dfe8f3'), Pal.SteelDark] : [H('dcae7c'), H('d09f6c'), H('e9f7ee'), H('8fbf9a')];
  // floor: tatami mats for Kiri, metal plates for Van, planks for Dina
  const tw = id === 'kiri' ? 1.6 : id === 'van' ? 0.8 : 6.4, td = id === 'kiri' ? 0.8 : id === 'van' ? 0.8 : 0.4, nx = Math.round(W / tw), nz = Math.round(D / td);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) shell.box([-W / 2 + (i + 0.5) * tw, -0.06, -D / 2 + (j + 0.5) * td], [tw - 0.03, 0.12, td - 0.03], (i + j) % 2 === 0 ? fa : fb);
  shell.box([0, -0.2, 0], [W + 0.4, 0.2, D + 0.4], trim);
  // walls: back, left, right (the front is open, like a doll's house)
  shell.box([0, WALL_H / 2, D / 2 + 0.1], [W + 0.4, WALL_H, 0.2], wall);
  shell.box([-W / 2 - 0.1, WALL_H / 2, 0], [0.2, WALL_H, D], wall);
  shell.box([W / 2 + 0.1, WALL_H / 2, 0], [0.2, WALL_H, D], wall);
  shell.box([0, 0.12, D / 2 - 0.02], [W, 0.24, 0.06], trim);
  shell.box([0, WALL_H + 0.05, D / 2 + 0.1], [W + 0.5, 0.12, 0.3], trim);
  for (const x of [-W / 2 - 0.1, W / 2 + 0.1]) shell.box([x, WALL_H + 0.05, 0], [0.3, 0.12, D + 0.2], trim);
  if (id === 'kiri') { for (const x of [-1.6, 1.6]) shell.box([x, WALL_H / 2, D / 2 - 0.02], [0.14, WALL_H, 0.06], trim); shell.box([0, 1.55, D / 2 - 0.03], [0.7, 1.0, 0.04], H('fff7e0')); shell.box([0, 1.55, D / 2 - 0.05], [0.12, 0.6, 0.02], Pal.Vermilion); }
  if (id === 'van') { for (let i = 0; i < 2; i++) shell.cyl([-W / 2 + 0.05, 0, -1.5 + i * 0.3], 6, 0.07, 0.07, 0, WALL_H, Pal.Steel); shell.box([0, 2.2, D / 2 - 0.03], [W, 0.08, 0.04], Pal.Steel); }
  if (id === 'dina') { const band = [H('4f8df5'), H('ea4f45'), H('f6c143'), H('39a85a')]; for (let i = 0; i < 16; i++) shell.box([-W / 2 + ((i + 0.5) * W) / 16, 1.9, D / 2 - 0.03], [W / 16, 0.16, 0.04], band[i % 4]); }
  const win = (c: Col) => { const k = new MeshKit(); k.box([id === 'kiri' ? -2.4 : 1.6, 1.5, D / 2 - 0.02], [1.0, 0.8, 0.04], c); return k.build(); };

  const props = ROOM_PROPS[id], things = new MeshKit(0.02), glow = new MeshKit(), detail = new MeshKit();
  for (const p of props) {
    const m = trs([p.pos[0], 0, p.pos[1]]);
    const k = p.glow ? glow : things;
    k.with(m, () => p.mesh(k));
    if (p.detail) detail.with(m, () => p.detail!(detail));
  }
  return { shell: shell.build(), windowDay: win(H('bfe9f5')), windowNight: win(H('3a4a8a')), things: things.build(), glow: glow.build(), detail: detail.build(), props };
}
