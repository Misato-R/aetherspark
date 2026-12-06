/**
 * The real campus (University of Birmingham, Edgbaston) as the adventure map. The data is a crop of OpenStreetMap
 * (tools/campus_map.py): roads with their street-light tag, footpaths, steps, buildings, green areas, woods, water,
 * artworks and memorials, benches. Coordinates are metres from the origin, x east, y south. On top of it sits a
 * walking graph with a router that can avoid steps and prefer lit streets.
 * Map data (c) OpenStreetMap contributors.
 */
import raw from '../../assets/campus.json';

export type P = [number, number];
type Road = { w: number; lit: number; p: P[] };
export type Poi = { k: string; n: string; x: number; y: number };
export const MAP = raw as unknown as {
  origin: P; bounds: [number, number, number, number];
  roads: Road[]; paths: P[][]; steps: P[][]; buildings: P[][]; green: P[][]; wood: P[][]; water: P[][];
  rivers: { w: number; p: P[] }[]; pois: Poi[]; lamps: P[]; benches: P[]; named: Record<string, P>;
};

export const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function inside(p: P, poly: P[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
/** Distance from a point to the outline of a polygon (0 when inside). */
export function nearPoly(p: P, poly: P[]) {
  if (inside(p, poly)) return 0;
  let best = 1e9;
  for (let i = 0; i + 1 < poly.length; i++) {
    const a = poly[i], b = poly[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t));
  }
  return best;
}

// ---------------------------------------------------------------- the walking graph
type Edge = { to: number; len: number; steps: boolean; lit: boolean };
type Graph = { nodes: P[]; adj: Edge[][]; main: Set<number> };
let graph: Graph | undefined;
function build(): Graph {
  const ids = new Map<string, number>(), nodes: P[] = [], adj: Edge[][] = [];
  const id = (p: P) => { const k = `${p[0]},${p[1]}`; let i = ids.get(k); if (i === undefined) { i = nodes.length; ids.set(k, i); nodes.push(p); adj.push([]); } return i; };
  const add = (line: P[], steps: boolean, lit: boolean) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = id(line[i]), b = id(line[i + 1]), len = dist(line[i], line[i + 1]);
      if (a === b) continue;
      adj[a].push({ to: b, len, steps, lit }); adj[b].push({ to: a, len, steps, lit });
    }
  };
  for (const r of MAP.roads) add(r.p, false, !!r.lit);
  for (const p of MAP.paths) add(p, false, false);
  for (const p of MAP.steps) add(p, true, false);
  // only the part connected to the station is walkable (the crop cuts a few streets loose)
  const start = nearestIn(nodes, MAP.named['University Station (Exit Only)']);
  const main = new Set<number>([start]), q = [start];
  while (q.length) { const n = q.pop()!; for (const e of adj[n]) if (!main.has(e.to)) { main.add(e.to); q.push(e.to); } }
  return { nodes, adj, main };
}
function nearestIn(nodes: P[], p: P, only?: Set<number>) {
  let best = 0, bd = 1e9;
  for (let i = 0; i < nodes.length; i++) { if (only && !only.has(i)) continue; const d = dist(nodes[i], p); if (d < bd) { bd = d; best = i; } }
  return best;
}
const G = () => graph ?? (graph = build());
export const nearestNode = (p: P) => nearestIn(G().nodes, p, G().main);
export const nodeAt = (i: number) => G().nodes[i];

export type RouteOpts = { avoidSteps?: boolean; preferLit?: boolean };
/** Shortest walk between two points along streets and paths. Steps and dark streets can be made expensive. */
export function route(from: P, to: P, o: RouteOpts = {}): { line: P[]; len: number; steps: number; lit: number } {
  const g = G(), a = nearestNode(from), b = nearestNode(to), n = g.nodes.length;
  const cost = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), via: (Edge | undefined)[] = new Array(n), done = new Uint8Array(n);
  cost[a] = 0;
  // a plain array as the queue is fine for a few thousand nodes
  const open = [a];
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
    const u = open.splice(bi, 1)[0];
    if (done[u]) continue; done[u] = 1;
    if (u === b) break;
    for (const e of g.adj[u]) {
      const c = cost[u] + e.len * (e.steps && o.avoidSteps ? 12 : 1) * (o.preferLit && !e.lit ? 1.5 : 1);
      if (c < cost[e.to]) { cost[e.to] = c; prev[e.to] = u; via[e.to] = e; open.push(e.to); }
    }
  }
  const line: P[] = []; let len = 0, steps = 0, lit = 0;
  for (let u = b; u !== -1; u = prev[u]) { line.unshift(g.nodes[u]); const e = via[u]; if (e && prev[u] !== -1) { len += e.len; if (e.steps) steps += e.len; if (e.lit) lit += e.len; } }
  return { line, len, steps, lit };
}
/** The point `d` metres along a line, and the index of the segment it is on. */
export function along(line: P[], d: number): { p: P; i: number } {
  for (let i = 0; i + 1 < line.length; i++) {
    const l = dist(line[i], line[i + 1]);
    if (d <= l) { const t = l ? d / l : 0; return { p: [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t], i }; }
    d -= l;
  }
  return { p: line[line.length - 1], i: Math.max(0, line.length - 2) };
}
export const lineLen = (line: P[]) => line.reduce((s, p, i) => (i ? s + dist(line[i - 1], p) : 0), 0);
