import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Image, PanResponder, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { hex, type Built, type V3 } from './home3d/kit';
import { buildWorld, height, HOMES, walkable, type HomeId, type World } from './home3d/world';
import { COMPANIONS } from './lore';
import { C } from './theme';

/**
 * The 3D home island (ported from the Unity version, Home3D/Home3D.cs). The island is low-poly geometry drawn with
 * plain WebGL through expo-gl: flat-shaded vertex colours, an ink outline hull, a soft sun, distance haze, day and
 * night. Companions stay 2D paper cut-outs: they are ordinary images laid over the view at the projected position
 * of their feet, so they keep the crisp art of the rest of the app. Drag to move, pinch to zoom, tap to pick.
 */
export type HomePick = { kind: 'pal' | 'house' | 'plot'; id: HomeId } | { kind: 'fire' } | { kind: 'lumi' } | null;
export type Home3DRef = { turn: (deg: number) => void; overview: () => void; focus: (p: HomePick) => void; say: (who: HomeId | 'lumi', text: string) => void };
type Props = {
  residents: HomeId[]; night: boolean; paused?: boolean; labels: Partial<Record<HomeId | 'camp', string>>;
  onPick: (p: HomePick) => void; onReady?: () => void; ref?: Ref<Home3DRef>; style?: StyleProp<ViewStyle>;
};

const VS = `
attribute vec3 aPos; attribute vec3 aCol; attribute vec3 aNrm; attribute vec3 aSm;
uniform mat4 uVP; uniform vec3 uOff; uniform float uScale; uniform float uOutline; uniform float uWave; uniform float uTime;
varying vec3 vCol; varying vec3 vN; varying vec3 vWp;
void main() {
  vec3 p = aPos * uScale + uOff;
  if (uWave > 0.5) p.y += sin(p.x * 0.55 + uTime * 1.3) * 0.07 + cos(p.z * 0.45 + uTime) * 0.06;
  p += aSm * uOutline;
  vCol = aCol; vN = aNrm; vWp = p;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS = `
precision mediump float;
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb; uniform vec3 uFog; uniform vec3 uInk;
uniform float uEmission; uniform float uIsInk; uniform float uNight;
varying vec3 vCol; varying vec3 vN; varying vec3 vWp;
void main() {
  vec3 c;
  if (uIsInk > 0.5) c = uInk * mix(1.0, 0.55, uNight);
  else {
    float ndl = dot(normalize(vN), uSun);
    float lit = smoothstep(-0.05, 0.35, ndl) * 0.75 + 0.25 * clamp(ndl, 0.0, 1.0);
    c = vCol * (uAmb + uSunCol * lit) + vCol * uEmission;
  }
  float d = clamp((length(vWp.xz) - 20.0) / 30.0, 0.0, 1.0);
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

export function Home3D({ residents, night, paused, labels, onPick, onReady, ref, style }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [says, setSays] = useState<Partial<Record<Who, string>>>({});
  const sv = { lumi: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), kiri: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), van: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), dina: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]) };
  const lv = { kiri: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), van: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), dina: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]), camp: useSharedValue<Spot>([0, 0, 0, 0, 1, 0]) };
  // Everything the frame loop reads lives in one mutable object, so the loop never needs to be restarted.
  const live = useRef({
    residents, night, paused, onPick, size, sv, lv,
    pivot: [0, 0, 0.5] as V3, pivotGoal: [0, 0, 0.5] as V3, yaw: 0, yawGoal: 0, zoom: 21, zoomGoal: 21,
    pals: {} as Partial<Record<HomeId, Pal>>, vp: new Float32Array(16) as Mat, eye: [0, 0, 0] as V3, stop: false, world: cached, sayTimer: {} as Partial<Record<Who, ReturnType<typeof setTimeout>>>,
  });
  useEffect(() => { Object.assign(live.current, { residents, night, paused, onPick, size }); });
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
    if (!w || !p) return;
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
          if (two && last.d > 1) L.zoomGoal = Math.max(3.5, Math.min(30, (L.zoomGoal * last.d) / d));
          last.d = d; two = true; moved = true;
          return;
        }
        if (two) { two = false; last = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, d: 0 }; return; }
        const dx = e.nativeEvent.pageX - last.x, dy = e.nativeEvent.pageY - last.y;
        last = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, d: 0 };
        if (Math.hypot(g.dx, g.dy) > 10) moved = true;
        if (!moved) return;
        const k = L.zoom / Math.max(1, L.size.w), cy = Math.cos(L.yaw), sy = Math.sin(L.yaw);
        const px = L.pivotGoal[0] - (cy * dx - sy * dy * 1.3) * k, pz = L.pivotGoal[2] - (-sy * dx - cy * dy * 1.3) * k;
        L.pivotGoal = [Math.max(-11, Math.min(11, px)), L.pivotGoal[1], Math.max(-12, Math.min(11, pz))];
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
    const u = { vp: U('uVP'), off: U('uOff'), scale: U('uScale'), outline: U('uOutline'), wave: U('uWave'), time: U('uTime'), sun: U('uSun'), sunCol: U('uSunCol'), amb: U('uAmb'), fog: U('uFog'), ink: U('uInk'), em: U('uEmission'), isInk: U('uIsInk'), night: U('uNight') };
    const attrs = ['aPos', 'aCol', 'aNrm', 'aSm'].map((n) => gl.getAttribLocation(prog, n));
    const buf = (b: Built) => { const o = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, o); gl.bufferData(gl.ARRAY_BUFFER, b.data, gl.STATIC_DRAW); return { o, n: b.count }; };
    const M = {
      terrain: buf(w.terrain), sea: buf(w.sea), props: buf(w.props), flat: buf(w.flat), glow: buf(w.glow), flame: buf(w.flame),
      house: Object.fromEntries(HOMES.map((id) => [id, { body: buf(w.house[id].body), glow: buf(w.house[id].glow) }])), plot: Object.fromEntries(HOMES.map((id) => [id, buf(w.plot[id])])),
    };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW);
    const s3 = Math.hypot(0.5, 0.78, 0.42);
    gl.uniform3f(u.sun, -0.5 / s3, 0.78 / s3, 0.42 / s3);
    const ink = hex('3b2a4a'); gl.uniform3f(u.ink, ink[0], ink[1], ink[2]);
    const draw = (m: { o: WebGLBuffer; n: number }, o: { outline?: number; em?: number; wave?: boolean; off?: V3; scale?: number } = {}) => {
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
        if (L.residents.includes(id)) { draw(M.house[id].body, { outline: 0.035 }); draw(M.house[id].glow, { em: n ? 1.1 : 0.12 }); }
        else draw(M.plot[id], { outline: 0.035 });
      }
      draw(M.flame, { em: 0.95, off: w.fire, scale: 1.3 * (1 + Math.sin(t * 9) * 0.08 + Math.sin(t * 13.7) * 0.05) });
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

const s = StyleSheet.create({
  cut: { position: 'absolute', left: 0, top: 0 },
  bubbleWrap: { position: 'absolute', bottom: '100%', left: -90, right: -90, alignItems: 'center', marginBottom: 4 },
  bubble: { maxWidth: 230, backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 2, borderColor: '#3b2a4a' },
  bubbleText: { fontSize: 13.5, lineHeight: 19, color: C.ink, fontWeight: '700' },
  sign: { position: 'absolute', left: 0, top: 0, width: 140, alignItems: 'center' },
  signText: { fontSize: 11, fontWeight: '800', color: '#3b2a4a', backgroundColor: 'rgba(255,244,220,0.92)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7, overflow: 'hidden' },
  loading: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: 28, color: C.inkSoft, fontWeight: '900' },
});
