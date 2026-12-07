import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Image, PanResponder, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { hex, MeshKit, type Built, type V3 } from './home3d/kit';
import { buildRoom, HOST, type Room } from './home3d/room';
import { buildDeco, buildIslet, buildWorld, height, HOMES, ISLETS, walkable, type HomeId, type World } from './home3d/world';
import { COMPANIONS } from './lore';
import { C, themed } from './theme';

/**
 * The 3D home island (ported from the Unity version, Home3D/Home3D.cs). The island is low-poly geometry drawn with
 * plain WebGL through expo-gl: flat-shaded vertex colours, an ink outline hull, a soft sun, distance haze, day and
 * night. Companions stay 2D paper cut-outs: they are ordinary images laid over the view at the projected position
 * of their feet, so they keep the crisp art of the rest of the app. Drag to move, pinch to zoom, tap to pick.
 */
export type HomePick = { kind: 'pal' | 'house' | 'plot' | 'host'; id: HomeId } | { kind: 'prop'; id: HomeId; prop: string } | { kind: 'fire' } | { kind: 'lumi' } | null;
export type Home3DRef = { turn: (deg: number) => void; overview: () => void; focus: (p: HomePick) => void; say: (who: HomeId | 'lumi', text: string) => void;
  /** Stir the campfire: the camera goes to it, it flares and smokes, Lumi speaks, then `done` runs. */
  fire: (line: string, done: () => void) => void;
  /** Walk in through the door of a home; the companion greets you inside. */
  enter: (id: HomeId, greet: string) => void;
  leave: () => void;
  /** Raise islet `i` out of the sea (call before the level in `islets` goes up), then `done` runs. */
  raise: (i: number, done: () => void) => void;
  /** Play the repair of a house (call before it joins `repaired`): dust, then the new look and the companion's thanks. */
  repair: (id: HomeId, line: string, done: () => void) => void;
};
type Props = {
  residents: HomeId[]; night: boolean; paused?: boolean; islets?: number; repaired?: HomeId[]; labels: Partial<Record<HomeId | 'camp', string>>;
  onPick: (p: HomePick) => void; onReady?: () => void; ref?: Ref<Home3DRef>; style?: StyleProp<ViewStyle>;
};

const VS = `
attribute vec3 aPos; attribute vec3 aCol; attribute vec3 aNrm; attribute vec3 aSm;
uniform mat4 uVP; uniform vec3 uOff; uniform float uScale; uniform float uOutline; uniform float uWave; uniform float uTime; uniform vec2 uSpin;
varying vec3 vCol; varying vec3 vN; varying vec3 vWp;
void main() {
  mat2 r = mat2(uSpin.x, uSpin.y, -uSpin.y, uSpin.x);
  vec3 p = vec3(r * aPos.xy, aPos.z) * uScale + uOff;
  if (uWave > 0.5) p.y += sin(p.x * 0.55 + uTime * 1.3) * 0.07 + cos(p.z * 0.45 + uTime) * 0.06;
  p += vec3(r * aSm.xy, aSm.z) * uOutline;
  vCol = aCol; vN = vec3(r * aNrm.xy, aNrm.z); vWp = p;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS = `
precision mediump float;
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb; uniform vec3 uFog; uniform vec3 uInk;
uniform float uEmission; uniform float uIsInk; uniform float uNight; uniform vec3 uTint;
varying vec3 vCol; varying vec3 vN; varying vec3 vWp;
void main() {
  vec3 c;
  if (uIsInk > 0.5) c = uInk * mix(1.0, 0.55, uNight);
  else {
    float ndl = dot(normalize(vN), uSun);
    float lit = smoothstep(-0.05, 0.35, ndl) * 0.75 + 0.25 * clamp(ndl, 0.0, 1.0);
    vec3 k = vCol * uTint;
    c = k * (uAmb + uSunCol * lit) + k * uEmission;
  }
  float d = clamp((length(vWp.xz) - 28.0) / 30.0, 0.0, 1.0);
  gl_FragColor = vec4(mix(c, uFog, d * 0.85), 1.0);
}`;

type Mat = Float32Array;
function perspective(fovy: number, aspect: number, near: number, far: number): Mat {
  const f = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = (2 * far * near) / (near - far);
  return o;
}
function lookAt(e: V3, t: V3): Mat {
  let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2]; const zl = Math.hypot(zx, zy, zz); zx /= zl; zy /= zl; zz /= zl;
  let xx = zz, xy = 0, xz = -zx; const xl = Math.hypot(xx, xz) || 1; xx /= xl; xz /= xl; // up (0,1,0) cross z
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
}
function mul4(a: Mat, b: Mat): Mat {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

const FOV = (30 * Math.PI) / 180, PITCH = (44 * Math.PI) / 180;
const TALL: Record<HomeId | 'lumi', number> = { kiri: 2.0, van: 2.45, dina: 1.95, lumi: 1.5 };
const WHO = ['lumi', 'kiri', 'van', 'dina'] as const;
type Who = (typeof WHO)[number];
const ART: Record<Who, ImageSourcePropType> = { lumi: COMPANIONS.lumi.art, kiri: COMPANIONS.kiri.art, van: COMPANIONS.van.art, dina: COMPANIONS.dina.art };
const RATIO = Object.fromEntries(WHO.map((k) => { const a = Image.resolveAssetSource(ART[k]); return [k, a?.height && a.width ? a.width / a.height : 1]; })) as Record<Who, number>;
const LABELS = ['kiri', 'van', 'dina', 'camp'] as const;

type Pal = { pos: V3; target: V3; wait: number; hop: number; mode: 'idle' | 'walk' | 'nap'; face: number; jump: number };
/** x, y of the feet on screen, height in px, opacity, facing, depth. */
type Spot = [number, number, number, number, number, number];
type Puff = { p: V3; v: V3; age: number; life: number; size: number; i: number };
const ROOM_PIVOT: V3 = [0, 0.9, -0.2];
let cached: World | undefined;

function Cutout({ who, sv, say }: { who: Who; sv: SharedValue<Spot>; say?: string }) {
  const st = useAnimatedStyle(() => {
    const [x, y, h, o, , z] = sv.get();
    const w = h * RATIO[who];
    return { opacity: o, zIndex: Math.round(10000 - z * 50), width: w, height: h, transform: [{ translateX: x - w / 2 }, { translateY: y - h }] };
  });
  const flip = useAnimatedStyle(() => ({ transform: [{ scaleX: sv.get()[4] }] }));
  return (
    <Animated.View pointerEvents="none" style={[s.cut, st]}>
      <Animated.Image source={ART[who]} style={[StyleSheet.absoluteFill, { width: undefined, height: undefined }, flip]} resizeMode="contain" />
      {say ? <View style={s.bubbleWrap}><View style={s.bubble}><Text style={s.bubbleText}>{say}</Text></View></View> : null}
    </Animated.View>
  );
}
function Sign({ sv, text }: { sv: SharedValue<Spot>; text?: string }) {
  const st = useAnimatedStyle(() => { const [x, y, , o] = sv.get(); return { opacity: text ? o : 0, transform: [{ translateX: x - 70 }, { translateY: y - 12 }] }; });
  return <Animated.View pointerEvents="none" style={[s.sign, st]}><Text style={s.signText} numberOfLines={1}>{text ?? ''}</Text></Animated.View>;
}

export function Home3D({ residents, night, paused, islets = 0, repaired = [], labels, onPick, onReady, ref, style }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [says, setSays] = useState<Partial<Record<Who, string>>>({});
  const sv = { lumi: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), kiri: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), van: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), dina: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]) };
  const lv = { kiri: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), van: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), dina: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), camp: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]) };
  // Everything the frame loop reads lives in one mutable object, so the loop never needs to be restarted.
  const live = useRef({
    residents, night, paused, islets, repaired, onPick, size, sv, lv,
    rise: undefined as { i: number; t: number; done: () => void } | undefined, hold: null as HomeId | null,
    pivot: [0, 0, 0.5] as V3, pivotGoal: [0, 0, 0.5] as V3, yaw: 0, yawGoal: 0, zoom: 21, zoomGoal: 21,
    pals: {} as Partial<Record<HomeId, Pal>>, vp: new Float32Array(16) as Mat, eye: [0, 0, 0] as V3, stop: false, world: cached, sayTimer: {} as Partial<Record<Who, ReturnType<typeof setTimeout>>>,
    room: null as HomeId | null, roomData: undefined as Room | undefined, flare: 0, puffs: [] as Puff[], puffQueue: 0, puffClock: 0, puffN: 0,
  });
  useEffect(() => { Object.assign(live.current, { residents, night, paused, islets, repaired, onPick, size }); });
  useEffect(() => { const L = live.current; L.stop = false; return () => { L.stop = true; }; }, []);

  const say = (who: Who, text: string) => {
    const L = live.current;
    clearTimeout(L.sayTimer[who]);
    setSays((x) => ({ ...x, [who]: text }));
    L.sayTimer[who] = setTimeout(() => setSays((x) => ({ ...x, [who]: undefined })), 3800);
    if (who !== 'lumi' && L.pals[who]) { const p = L.pals[who]!; p.mode = 'idle'; p.wait = 3.5; p.jump = 0.4; }
  };
  const focus = (p: HomePick) => {
    const L = live.current, w = L.world;
    if (!w || !p || L.room || p.kind === 'prop' || p.kind === 'host') return;
    if (p.kind === 'fire') { L.pivotGoal = [w.fire[0], 0, w.fire[2] + 0.6]; L.zoomGoal = 9; }
    else if (p.kind === 'lumi') { L.pivotGoal = [w.lumiSeat[0], 0.6, w.lumiSeat[2]]; L.zoomGoal = 6.5; }
    else if (p.kind === 'pal' && L.pals[p.id]) { const q = L.pals[p.id]!.pos; L.pivotGoal = [q[0], q[1] + 0.9, q[2]]; L.zoomGoal = 7; }
    else { const q = w.at[p.id].pos; L.pivotGoal = [q[0], q[1] + 1.4, q[2] - 0.6]; L.zoomGoal = p.kind === 'house' ? 10 : 8; }
    // the card covers the lower part of the screen, so the subject sits a little above the middle
    const k = L.zoomGoal * 0.22;
    L.pivotGoal = [L.pivotGoal[0] - Math.sin(L.yawGoal) * k, L.pivotGoal[1], L.pivotGoal[2] - Math.cos(L.yawGoal) * k];
  };
  useImperativeHandle(ref, () => ({
    turn: (deg) => { live.current.yawGoal += deg; },
    overview: () => { const L = live.current; L.pivotGoal = [0, 0, 0.5]; L.zoomGoal = 21; },
    focus, say,
    fire: (line, done) => {
      const L = live.current;
      focus({ kind: 'fire' });
      setTimeout(() => {
        if (L.stop) return;
        L.flare = 1; L.puffQueue = 16; L.puffClock = 0;
        say('lumi', line);
        setTimeout(() => { if (!L.stop) done(); }, 700);
      }, 550);
    },
    enter: (id, greet) => {
      const L = live.current, w = L.world;
      if (!w || L.room) return;
      const d = w.at[id].door;
      L.pivotGoal = [d[0], d[1] + 1, d[2]]; L.zoomGoal = 4.5;
      setTimeout(() => {
        if (L.stop) return;
        L.room = id; L.yaw = L.yawGoal = 0; L.pivot = [...ROOM_PIVOT]; L.pivotGoal = [...ROOM_PIVOT]; L.zoom = 5; L.zoomGoal = 7.6;
        setTimeout(() => { if (!L.stop && L.room === id) say(id, greet); }, 600);
      }, 700);
    },
    raise: (i, done) => {
      const L = live.current, c = ISLETS[i].c, l = Math.hypot(c[0], c[1]);
      L.rise = { i, t: -1, done };
      L.pivotGoal = [c[0] - (c[0] / l) * 5, 0, c[1] - (c[1] / l) * 5]; L.zoomGoal = 26;
    },
    repair: (id, line, done) => {
      const L = live.current, w = L.world;
      if (!w) { done(); return; }
      const q = w.at[id].pos;
      L.hold = id; L.pivotGoal = [q[0], q[1] + 1.2, q[2] - 2.2]; L.zoomGoal = 12;
      setTimeout(() => {
        if (L.stop) return;
        for (let n = 0; n < 12; n++) { const r = () => Math.random() * 2 - 1; L.puffs.push({ p: [q[0] + r() * 1.6, q[1] + 0.6 + Math.random() * 1.6, q[2] - 1 + r() * 1.2], v: [r() * 0.5, 0.5 + Math.random() * 0.6, r() * 0.5], age: 0, life: 1 + Math.random() * 0.6, size: 0.35 + Math.random() * 0.3, i: L.puffN++ }); }
        setTimeout(() => { if (L.stop) return; L.hold = null; if (L.residents.includes(id)) say(id, line); }, 450);
        setTimeout(() => { if (!L.stop) done(); }, 3200);
      }, 900);
    },
    leave: () => {
      const L = live.current, w = L.world, id = L.room;
      if (!w || !id) return;
      const d = w.at[id].door;
      L.room = null; L.pivot = [d[0], d[1] + 1, d[2]]; L.zoom = 4.5;
      clearTimeout(L.sayTimer[id]); setSays((x) => ({ ...x, [id]: undefined }));
      focus({ kind: 'house', id });
    },
  }));

  /** Unity-layout point to screen: [x, y, px per metre, depth]. */
  const project = (p: V3): [number, number, number, number] => {
    const L = live.current, m = L.vp, x = p[0], y = p[1], z = -p[2];
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw < 0.1) return [-9999, -9999, 0, 999];
    return [(cx / cw * 0.5 + 0.5) * L.size.w, (1 - (cy / cw * 0.5 + 0.5)) * L.size.h, (L.size.h / 2) / Math.tan(FOV / 2) / cw, cw];
  };
  const tap = (x: number, y: number) => {
    const L = live.current, w = L.world;
    if (!w) return;
    let best: HomePick = null, bd = 1e9;
    if (L.room) {
      const id = L.room, [hx, hy, hh, ho] = L.sv[id].get();
      if (ho > 0 && Math.abs(x - hx) < hh * 0.3 && y < hy + 6 && y > hy - hh) { L.onPick({ kind: 'host', id }); return; }
      for (const p of L.roomData?.props ?? []) { const [px, py, k] = project([p.pos[0], p.h, p.pos[1]]); const d = Math.hypot(x - px, (y - py) * 0.8) / k; if (d < Math.max(p.r, p.h) * 0.9 && d < bd) { bd = d; best = { kind: 'prop', id, prop: p.id }; } }
      L.onPick(best);
      return;
    }
    const tryPal = (who: Who, pick: HomePick) => { const [px, py, h, o] = L.sv[who].get(); if (o > 0 && Math.abs(x - px) < h * 0.32 && y < py + 6 && y > py - h) { const d = Math.hypot(x - px, y - (py - h / 2)) - 500; if (d < bd) { bd = d; best = pick; } } };
    tryPal('lumi', { kind: 'lumi' });
    for (const id of L.residents) tryPal(id, { kind: 'pal', id });
    const tryAt = (p: V3, r: number, pick: HomePick) => { const [px, py, k] = project(p); const d = Math.hypot(x - px, y - py); if (d < r * k && d < bd) { bd = d; best = pick; } };
    tryAt([w.fire[0], w.fire[1] + 0.5, w.fire[2]], 1.1, { kind: 'fire' });
    for (const id of HOMES) { const q = w.at[id].pos, lives = L.residents.includes(id); tryAt([q[0], q[1] + (lives ? 1.7 : 0.6), q[2]], lives ? 2.0 : 1.6, { kind: lives ? 'house' : 'plot', id }); }
    L.onPick(best);
  };

  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    let last = { x: 0, y: 0, d: 0 }, moved = false, two = false;
    const dist = (t: readonly { pageX: number; pageY: number }[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => { last = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, d: 0 }; moved = false; two = false; },
      onPanResponderMove: (e, g) => {
        const L = live.current, t = e.nativeEvent.touches;
        if (t.length >= 2) {
          const d = dist(t);
          if (two && last.d > 1) L.zoomGoal = L.room ? Math.max(4, Math.min(10, (L.zoomGoal * last.d) / d)) : Math.max(3.5, Math.min(30, (L.zoomGoal * last.d) / d));
          last.d = d; two = true; moved = true;
          return;
        }
        if (two) { two = false; last = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, d: 0 }; return; }
        const dx = e.nativeEvent.pageX - last.x, dy = e.nativeEvent.pageY - last.y;
        last = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, d: 0 };
        if (Math.hypot(g.dx, g.dy) > 10) moved = true;
        if (!moved || L.room) return;
        const k = L.zoom / Math.max(1, L.size.w), cy = Math.cos(L.yaw), sy = Math.sin(L.yaw);
        const px = L.pivotGoal[0] - (cy * dx - sy * dy * 1.3) * k, pz = L.pivotGoal[2] - (-sy * dx - cy * dy * 1.3) * k;
        L.pivotGoal = [Math.max(-11, Math.min(L.islets > 0 ? 24 : 11, px)), L.pivotGoal[1], Math.max(-12, Math.min(L.islets > 1 ? 24 : 11, pz))];
      },
      onPanResponderRelease: (e) => { if (!moved) tap(e.nativeEvent.locationX, e.nativeEvent.locationY); },
    });
  });

  const onContext = (gl: ExpoWebGLRenderingContext) => {
    const L = live.current;
    const w = (L.world = cached ?? (cached = buildWorld()));
    const sh = (type: number, src: string) => { const o = gl.createShader(type)!; gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    const U = (n: string) => gl.getUniformLocation(prog, n);
    const u = { vp: U('uVP'), off: U('uOff'), scale: U('uScale'), outline: U('uOutline'), wave: U('uWave'), time: U('uTime'), sun: U('uSun'), sunCol: U('uSunCol'), amb: U('uAmb'), fog: U('uFog'), ink: U('uInk'), em: U('uEmission'), isInk: U('uIsInk'), night: U('uNight'), spin: U('uSpin'), tint: U('uTint') };
    const attrs = ['aPos', 'aCol', 'aNrm', 'aSm'].map((n) => gl.getAttribLocation(prog, n));
    const buf = (b: Built) => { const o = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, o); gl.bufferData(gl.ARRAY_BUFFER, b.data, gl.STATIC_DRAW); return { o, n: b.count }; };
    const M = {
      terrain: buf(w.terrain), sea: buf(w.sea), props: buf(w.props), flat: buf(w.flat), glow: buf(w.glow), flame: buf(w.flame),
      house: Object.fromEntries(HOMES.map((id) => [id, { body: buf(w.house[id].body), glow: buf(w.house[id].glow) }])), plot: Object.fromEntries(HOMES.map((id) => [id, buf(w.plot[id])])),
    };
    const puffKit = new MeshKit(); puffKit.blob([0, 0, 0], 1, hex('dcd6e6'), 0.14, 3);
    const puffMesh = buf(puffKit.build());
    type Buf = { o: WebGLBuffer; n: number };
    const deco = Object.fromEntries(HOMES.map((id) => { const d = buildDeco(id); return [id, { worn: buf(d.worn), cozy: buf(d.cozy) }]; })) as Record<HomeId, { worn: Buf; cozy: Buf }>;
    const isl: { terrain: Buf; props: Buf; flat: Buf; glow: Buf; bridge: Buf; blades?: Buf; bladesAt?: V3; centre: V3 }[] = [];
    let R: { id: HomeId; shell: Buf; winDay: Buf; winNight: Buf; things: Buf; glow: Buf; detail: Buf } | undefined;
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW);
    const s3 = Math.hypot(0.5, 0.78, 0.42);
    gl.uniform3f(u.sun, -0.5 / s3, 0.78 / s3, 0.42 / s3);
    const ink = hex('3b2a4a'); gl.uniform3f(u.ink, ink[0], ink[1], ink[2]);
    const draw = (m: { o: WebGLBuffer; n: number }, o: { outline?: number; em?: number; wave?: boolean; off?: V3; scale?: number; spin?: number; tint?: V3 } = {}) => {
      if (!m.n) return;
      gl.uniform2f(u.spin, Math.cos(o.spin ?? 0), Math.sin(o.spin ?? 0)); const tn = o.tint ?? [1, 1, 1]; gl.uniform3f(u.tint, tn[0], tn[1], tn[2]);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.o);
      attrs.forEach((a, i) => { if (a >= 0) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 48, i * 12); } });
      const off = o.off ?? [0, 0, 0];
      gl.uniform3f(u.off, off[0], off[1], -off[2]); gl.uniform1f(u.scale, o.scale ?? 1); gl.uniform1f(u.wave, o.wave ? 1 : 0); gl.uniform1f(u.em, o.em ?? 0);
      gl.uniform1f(u.outline, 0); gl.uniform1f(u.isInk, 0); gl.cullFace(gl.BACK);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
      if (o.outline) { gl.uniform1f(u.outline, o.outline); gl.uniform1f(u.isInk, 1); gl.cullFace(gl.FRONT); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
    };

    const blocked = (id: HomeId, a: V3, b: V3) => { for (let i = 1; i <= 8; i++) { const t = i / 8; if (!walkable(w, id, a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t)) return true; } return false; };
    const stepPal = (id: HomeId, p: Pal, dt: number) => {
      if (p.jump > 0) p.jump = Math.max(0, p.jump - dt);
      if (p.mode === 'idle') {
        p.wait -= dt;
        if (p.wait <= 0) {
          if (id === 'dina' && Math.random() < (L.night ? 0.6 : 0.3)) { p.mode = 'nap'; p.wait = 8 + Math.random() * 6; }
          else for (let i = 0; i < 30; i++) {
            const c = Math.random() < 0.25 && id !== 'van' ? w.fire : w.at[id].door;
            const q: V3 = [c[0] + Math.random() * 9 - 4.5, 0, c[2] + Math.random() * 9 - 4.5];
            if (walkable(w, id, q[0], q[2]) && !blocked(id, p.pos, q)) { p.target = [q[0], height(q[0], q[2]), q[2]]; p.mode = 'walk'; break; }
          }
          if (p.mode === 'idle') p.wait = 2;
        }
      } else if (p.mode === 'nap') { p.wait -= dt; if (p.wait <= 0) { p.mode = 'idle'; p.wait = 1; } }
      else {
        const dx = p.target[0] - p.pos[0], dz = p.target[2] - p.pos[2], d = Math.hypot(dx, dz);
        if (d < 0.08) { p.mode = 'idle'; p.wait = 2.5 + Math.random() * 3.5; }
        else {
          const sp = Math.min((id === 'van' ? 0.9 : id === 'dina' ? 1.0 : 1.35) * dt, d), nx = p.pos[0] + (dx / d) * sp, nz = p.pos[2] + (dz / d) * sp;
          p.pos = [nx, height(nx, nz), nz]; p.hop += dt * (id === 'van' ? 7 : 10);
          const side = (dx / d) * Math.cos(L.yaw) - (dz / d) * Math.sin(L.yaw);
          if (Math.abs(side) > 0.05) p.face = side < 0 ? -1 : 1;
        }
      }
    };
    /** Is something tall between the camera and this point? Then the cut-out is faded instead of drawn on top. */
    const hidden = (q: V3, self?: HomeId) => {
      for (const id of L.residents) {
        if (id === self && Math.hypot(q[0] - w.at[id].pos[0], q[2] - w.at[id].pos[2]) < 1.2) continue;
        const c = w.at[id].pos;
        for (let i = 1; i < 12; i++) { const t = i / 12, x = q[0] + (L.eye[0] - q[0]) * t, y = q[1] + 0.9 + (L.eye[1] - q[1] - 0.9) * t, z = q[2] + (L.eye[2] - q[2]) * t; if (y < c[1] + 3.2 && Math.hypot(x - c[0], z - c[2]) < 1.5) return true; }
      }
      return false;
    };

    let prev = 0, t = 0, first = true;
    const frame = (ms: number) => {
      if (L.stop) return;
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, prev ? (ms - prev) / 1000 : 0.016); prev = ms; t += dt;
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      if (!L.size.w || !W || L.paused) return;
      // camera
      const e5 = 1 - Math.exp(-dt * 5);
      L.pivot = [L.pivot[0] + (L.pivotGoal[0] - L.pivot[0]) * e5, L.pivot[1] + (L.pivotGoal[1] - L.pivot[1]) * e5, L.pivot[2] + (L.pivotGoal[2] - L.pivot[2]) * e5];
      L.zoom += (L.zoomGoal - L.zoom) * e5; L.yaw += (L.yawGoal - L.yaw) * (1 - Math.exp(-dt * 6));
      const aspect = W / H, hf = 2 * Math.atan(Math.tan(FOV / 2) * aspect), dist = L.zoom / 2 / Math.tan(Math.min(hf, FOV) / 2);
      const f: V3 = [Math.sin(L.yaw) * Math.cos(PITCH), -Math.sin(PITCH), Math.cos(L.yaw) * Math.cos(PITCH)];
      L.eye = [L.pivot[0] - f[0] * dist, L.pivot[1] - f[1] * dist, L.pivot[2] - f[2] * dist];
      L.vp = mul4(perspective(FOV, aspect, 0.3, 200), lookAt([L.eye[0], L.eye[1], -L.eye[2]], [L.pivot[0], L.pivot[1], -L.pivot[2]]));

      // inside a home: only the room is drawn, and only its host is shown
      if (R && R.id !== L.room) { for (const b of [R.shell, R.winDay, R.winNight, R.things, R.glow, R.detail]) gl.deleteBuffer(b.o); R = undefined; L.roomData = undefined; }
      if (L.room && !R) { const d = (L.roomData = buildRoom(L.room)); R = { id: L.room, shell: buf(d.shell), winDay: buf(d.windowDay), winNight: buf(d.windowNight), things: buf(d.things), glow: buf(d.glow), detail: buf(d.detail) }; }
      if (R) {
        const n = L.night, bg = hex('2b2238');
        gl.viewport(0, 0, W, H); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(u.vp, false, L.vp); gl.uniform1f(u.time, t); gl.uniform1f(u.night, 0); gl.uniform3f(u.fog, bg[0], bg[1], bg[2]);
        if (n) { gl.uniform3f(u.sunCol, 0.3, 0.3, 0.36); gl.uniform3f(u.amb, 0.42, 0.42, 0.56); } else { gl.uniform3f(u.sunCol, 0.5, 0.47, 0.4); gl.uniform3f(u.amb, 0.56, 0.58, 0.66); }
        draw(R.shell, { outline: 0.03 }); draw(n ? R.winNight : R.winDay, { em: n ? 0.2 : 0.5 });
        draw(R.things, { outline: 0.03 }); draw(R.glow, { outline: 0.03, em: n ? 0.9 : 0.35 }); draw(R.detail, { outline: 0.008 });
        gl.flush(); gl.endFrameEXP();
        const [x, y, k, z] = project(HOST);
        for (const who of WHO) { if (who === R.id) L.sv[who].set([x, y, TALL[who] * 0.95 * k * (1 + Math.sin(t * 2.2) * 0.012), 1, 1, z]); else if (L.sv[who].get()[3] !== 0) L.sv[who].set([0, 0, 0, 0, 1, 0]); }
        for (const q of LABELS) if (L.lv[q].get()[3] !== 0) L.lv[q].set([0, 0, 0, 0, 1, 0]);
        return;
      }

      // islets: built the first time they are needed; one may be rising out of the sea
      const want = Math.max(L.islets, L.rise ? L.rise.i + 1 : 0);
      while (isl.length < Math.min(want, ISLETS.length)) { const d = buildIslet(isl.length); isl.push({ terrain: buf(d.terrain), props: buf(d.props), flat: buf(d.flat), glow: buf(d.glow), bridge: buf(d.bridge), blades: d.blades ? buf(d.blades) : undefined, bladesAt: d.bladesAt, centre: d.centre }); }
      if (L.rise) {
        const rs = L.rise, c = ISLETS[rs.i].c; rs.t += dt;
        if (rs.t > 0 && rs.t < 2.2 && Math.random() < 0.3) { const r = () => Math.random() * 2 - 1; L.puffs.push({ p: [c[0] + r() * 5, -0.7, c[1] + r() * 4], v: [r() * 0.3, 0.8 + Math.random() * 0.5, r() * 0.3], age: 0, life: 1 + Math.random() * 0.6, size: 0.4 + Math.random() * 0.4, i: L.puffN++ }); }
        if (rs.t > 3.6) { L.rise = undefined; rs.done(); }
      }

      // campfire smoke
      if (L.flare > 0) L.flare = Math.max(0, L.flare - dt * 0.7);
      if (L.puffQueue > 0) {
        L.puffClock -= dt;
        while (L.puffClock <= 0 && L.puffQueue > 0) {
          const r = () => Math.random() * 2 - 1;
          L.puffs.push({ p: [w.fire[0] + r() * 0.3, w.fire[1] + 0.9, w.fire[2] + r() * 0.3], v: [r() * 0.2, 1.1 + Math.random() * 0.6, r() * 0.2], age: 0, life: 1.8 + Math.random() * 0.8, size: 0.28 + Math.random() * 0.22, i: L.puffN++ });
          L.puffQueue--; L.puffClock += 0.06;
        }
      }
      for (const p of L.puffs) { p.age += dt; p.p = [p.p[0] + (p.v[0] + Math.sin(p.age * 2 + p.i) * 0.3) * dt, p.p[1] + p.v[1] * dt, p.p[2] + p.v[2] * dt]; }
      if (L.puffs.length && L.puffs[0].age >= L.puffs[0].life) L.puffs = L.puffs.filter((p) => p.age < p.life);

      // who lives here
      for (const id of HOMES) {
        if (L.residents.includes(id) && !L.pals[id]) { const d = w.at[id].door; L.pals[id] = { pos: [d[0], height(d[0], d[2]), d[2]], target: d, wait: 1 + Math.random() * 2, hop: 0, mode: 'idle', face: 1, jump: 0 }; }
        if (!L.residents.includes(id) && L.pals[id]) delete L.pals[id];
        const p = L.pals[id]; if (p) stepPal(id, p, dt);
      }

      // draw
      const n = L.night, fog = n ? hex('1c2547') : hex('bfe9f5');
      gl.viewport(0, 0, W, H); gl.clearColor(fog[0], fog[1], fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(u.vp, false, L.vp); gl.uniform1f(u.time, t); gl.uniform1f(u.night, n ? 1 : 0); gl.uniform3f(u.fog, fog[0], fog[1], fog[2]);
      if (n) { gl.uniform3f(u.sunCol, 0.2, 0.24, 0.38); gl.uniform3f(u.amb, 0.27, 0.3, 0.5); } else { gl.uniform3f(u.sunCol, 0.5, 0.47, 0.4); gl.uniform3f(u.amb, 0.56, 0.58, 0.66); }
      draw(M.terrain); draw(M.flat); draw(M.props, { outline: 0.035 }); draw(M.glow, { em: n ? 1.0 : 0.2 });
      for (const id of HOMES) {
        if (L.residents.includes(id)) {
          const worn = !L.repaired.includes(id) || L.hold === id;
          draw(M.house[id].body, { outline: 0.035, tint: worn ? [0.86, 0.83, 0.8] : undefined }); draw(M.house[id].glow, { em: n ? 1.1 : 0.12 });
          draw(worn ? deco[id].worn : deco[id].cozy, { outline: 0.035 });
        }
        else draw(M.plot[id], { outline: 0.035 });
      }
      draw(M.flame, { em: 0.95 + L.flare, off: w.fire, scale: 1.3 * (1 + L.flare * 0.7) * (1 + Math.sin(t * 9) * 0.08 + Math.sin(t * 13.7) * 0.05) });
      for (const p of L.puffs) { const q = p.age / p.life; if (q < 1) draw(puffMesh, { off: p.p, scale: p.size * Math.sin(q * Math.PI) * (0.6 + q), em: 0.06, outline: 0.02 }); }
      isl.forEach((m, i) => {
        const rs = L.rise?.i === i ? L.rise : undefined;
        if (!rs && i >= L.islets) return;
        if (rs && rs.t < 0) return;
        const q = rs ? Math.min(1, rs.t / 2.2) : 1, off: V3 = [q < 1 ? Math.sin(rs!.t * 40) * 0.04 * (1 - q) : 0, -3.2 * (1 - q) * (1 - q) + Math.sin(q * Math.PI) * 0.2 * (1 - q), 0];
        draw(m.terrain, { off }); draw(m.flat, { off }); draw(m.props, { outline: 0.035, off }); draw(m.glow, { em: n ? 1.0 : 0.2, off });
        if (m.blades && m.bladesAt) draw(m.blades, { outline: 0.035, off: [m.bladesAt[0] + off[0], m.bladesAt[1] + off[1], m.bladesAt[2]], spin: t * 0.9 });
        if (!rs || rs.t > 2.5) draw(m.bridge, { outline: 0.035 });
      });
      draw(M.sea, { wave: true, em: n ? 0.02 : 0.08 });
      gl.flush(); gl.endFrameEXP();

      // cut-outs and signs follow their spots on the ground
      const spot = (q: V3, tall: number, self: HomeId | undefined, face: number, squash: number): Spot => { const [x, y, k, z] = project(q); return [x, y, tall * k * squash, hidden(q, self) ? 0.3 : 1, face, z]; };
      L.sv.lumi.set(spot([w.lumiSeat[0], w.lumiSeat[1] + Math.sin(t * 1.8) * 0.05, w.lumiSeat[2]], TALL.lumi, undefined, 1, 1));
      for (const id of HOMES) {
        const p = L.pals[id];
        if (!p) { if (L.sv[id].get()[3] !== 0) L.sv[id].set([0, 0, 0, 0, 1, 0]); continue; }
        const moving = p.mode === 'walk', bob = (moving ? Math.abs(Math.sin(p.hop)) * (id === 'van' ? 0.06 : 0.12) : 0) + (p.jump > 0 ? Math.sin((p.jump / 0.4) * Math.PI) * 0.35 : 0);
        const breathe = p.mode === 'nap' ? 0.94 + Math.sin(t * 1.6) * 0.03 : 1 + Math.sin(t * 2.2 + id.length) * 0.012;
        L.sv[id].set(spot([p.pos[0], p.pos[1] + bob, p.pos[2]], TALL[id], id, p.face, breathe));
      }
      for (const k of LABELS) { const q = k === 'camp' ? w.campSign : w.at[k].sign; const [x, y, px, z] = project(q); L.lv[k].set([x, y, 0, px > 16 ? 1 : 0, 1, z]); }
      if (first) { first = false; setReady(true); onReady?.(); }
    };
    requestAnimationFrame(frame);
  };

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: night ? '#1c2547' : '#bfe9f5' }, style]} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size.w > 0 ? <GLView style={StyleSheet.absoluteFill} onContextCreate={onContext} /> : null}
      <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
        {ready ? <>
          {LABELS.map((k) => <Sign key={k} sv={lv[k]} text={k !== 'camp' && residents.includes(k) ? undefined : labels[k]} />)}
          {WHO.map((k) => <Cutout key={k} who={k} sv={sv[k]} say={says[k]} />)}
        </> : <View style={s.loading}><Text style={s.loadingText}>…</Text></View>}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  cut: { position: 'absolute', left: 0, top: 0 },
  bubbleWrap: { position: 'absolute', bottom: '100%', left: -90, right: -90, alignItems: 'center', marginBottom: 4 },
  bubble: { maxWidth: 230, backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 2, borderColor: '#3b2a4a' },
  bubbleText: { fontSize: 13.5, lineHeight: 19, color: C.ink, fontWeight: '700' },
  sign: { position: 'absolute', left: 0, top: 0, width: 140, alignItems: 'center' },
  signText: { fontSize: 11, fontWeight: '800', color: '#3b2a4a', backgroundColor: 'rgba(255,244,220,0.92)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7, overflow: 'hidden' },
  loading: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: 28, color: C.inkSoft, fontWeight: '900' },
}));
