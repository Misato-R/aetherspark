"""Crops the campus map built from OpenStreetMap (output/prototype/map-data/bham-map.js) to the campus core and
writes a compact JSON for the phone app. Coordinates are metres from the origin, x east, y south. Data (c) OpenStreetMap contributors."""
import io, json, sys
src, dst = sys.argv[1], sys.argv[2]
s = io.open(src, encoding='utf-8').read()
d = json.loads(s[s.index('{'):s.rindex('}') + 1])
X0, Y0, X1, Y1 = -560, -640, 720, 260
inb = lambda p: X0 <= p[0] <= X1 and Y0 <= p[1] <= Y1
r = lambda pts: [[round(p[0]), round(p[1])] for p in pts]
def dedupe(pts):
    out = []
    for p in pts:
        if not out or out[-1] != p: out.append(p)
    return out
def area(pts):
    return abs(sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))) / 2
def clipline(pts):
    """Keep runs of points inside the crop (with one point of overlap) so lines stop at the edge."""
    runs, cur = [], []
    for i, p in enumerate(pts):
        if inb(p):
            if not cur and i > 0: cur.append(pts[i - 1])
            cur.append(p)
        elif cur:
            cur.append(p); runs.append(cur); cur = []
    if cur: runs.append(cur)
    return [dedupe(r(x)) for x in runs if len(x) > 1]
def polys(key, min_area):
    out = []
    for pts in d[key]:
        if sum(1 for p in pts if inb(p)) * 2 < len(pts): continue
        q = dedupe(r(pts))
        if len(q) >= 4 and area(q) >= min_area: out.append(q)
    return out
out = {
    'origin': d['origin'], 'bounds': [X0, Y0, X1, Y1],
    'roads': [{'w': x['w'], 'lit': 1 if x.get('lit') else 0, 'p': q} for x in d['roads'] for q in clipline(x['p'])],
    'paths': [q for x in d['paths'] for q in clipline(x)],
    'steps': [q for x in d['steps'] for q in clipline(x)],
    'buildings': polys('buildings', 60), 'green': polys('green', 150), 'wood': polys('wood', 150), 'water': polys('water', 30),
    'rivers': [{'w': x['w'], 'p': q} for x in d['rivers'] for q in clipline(x['p'])],
    'pois': [{'k': p['k'], 'n': p.get('n', ''), 'x': round(p['x']), 'y': round(p['y'])} for p in d['pois'] if inb((p['x'], p['y'])) and p['k'] != 'bench' and p['k'] != 'lamp'],
    'lamps': [[round(p['x']), round(p['y'])] for p in d['pois'] if p['k'] == 'lamp' and inb((p['x'], p['y']))],
    'benches': [[round(p['x']), round(p['y'])] for p in d['pois'] if p['k'] == 'bench' and inb((p['x'], p['y']))],
    'named': {n: [round(v[0]), round(v[1])] for n, v in d['named'].items() if inb(v)},
}
io.open(dst, 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print({k: len(v) for k, v in out.items()})
