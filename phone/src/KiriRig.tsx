import { themed } from './theme';
import { useEffect } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

/**
 * Kiri's layered rig, ported from the Unity version (KirishimaRig.cs): tail, body, head with swappable faces, the
 * fox mask and the foxfire are separate layers on one 500x640 canvas. The head turns toward where the finger is,
 * she blinks, and the tail, mask and flame trail behind on springs.
 * All numbers below are canvas pixels of that 500x640 frame, which sits 60 px inside the 620x640 standing art.
 */
export const FACES = ['neutral', 'happy', 'worried', 'serious', 'grin', 'shy', 'pout', 'surprised', 'proud', 'speechless', 'closed'] as const;
export type Face = (typeof FACES)[number];

const HEADS: Record<Face, ImageSourcePropType> = {
  neutral: require('../assets/companions/kiri/rig/head-neutral.png'),
  happy: require('../assets/companions/kiri/rig/head-happy.png'),
  worried: require('../assets/companions/kiri/rig/head-worried.png'),
  serious: require('../assets/companions/kiri/rig/head-serious.png'),
  grin: require('../assets/companions/kiri/rig/head-grin.png'),
  shy: require('../assets/companions/kiri/rig/head-shy.png'),
  pout: require('../assets/companions/kiri/rig/head-pout.png'),
  surprised: require('../assets/companions/kiri/rig/head-surprised.png'),
  proud: require('../assets/companions/kiri/rig/head-proud.png'),
  speechless: require('../assets/companions/kiri/rig/head-speechless.png'),
  closed: require('../assets/companions/kiri/rig/head-closed.png'),
};
const TAIL = require('../assets/companions/kiri/rig/tail.png');
const BODY = require('../assets/companions/kiri/rig/body.png');
const MASK = require('../assets/companions/kiri/rig/mask.png');
const FLAME = require('../assets/companions/kiri/rig/flame.png');

/** Faces whose eyes are open, so a blink shows on them. */
const BLINKS = [0, 2, 3, 4, 5, 6, 7];
const CLOSED = FACES.indexOf('closed');
const CW = 500, CH = 640, PAD = 60, FULL = 620;
const NECK = { x: 218, y: 384 }, TAILP = { x: 292, y: 530 }, MASKP = { x: 262, y: 222 }, FLAMEP = { x: 402, y: 356 }, TIP = { x: 438, y: 382 };
/** Where the tail is, for the stage's touch zones (canvas px of the 620 frame). */
export const TAIL_ZONE = { x0: 285 + PAD, x1: 460 + PAD, y0: 350, y1: 560 };
export const HEAD_BOTTOM = 380;

/** What the stage tells the rig: where to look (-1..1), how fast she is carried sideways, a flick for the tail. */
export type RigDrive = { lookX: SharedValue<number>; lookY: SharedValue<number>; vx: SharedValue<number>; kick: SharedValue<number>; held: SharedValue<number> };
export function useRigDrive(): RigDrive {
  const lookX = useSharedValue(0);
  const lookY = useSharedValue(0);
  const vx = useSharedValue(0);
  const kick = useSharedValue(0);
  const held = useSharedValue(0); // 0 free, 1 being stroked, 2 being carried
  return { lookX, lookY, vx, kick, held };
}

function FaceLayer({ i, face, blink }: { i: number; face: SharedValue<number>; blink: SharedValue<number> }) {
  const st = useAnimatedStyle(() => {
    const f = face.get();
    const shown = blink.get() === 1 && BLINKS.includes(f) ? CLOSED : f;
    return { opacity: shown === i ? 1 : 0 };
  });
  return <Animated.Image source={HEADS[FACES[i]]} style={[s.fill, st]} fadeDuration={0} />;
}

export function KiriRig({ size, face, drive, hidden }: { size: number; face: Face; drive: RigDrive; hidden?: boolean }) {
  const k = size / CH;
  const fi = useSharedValue(0);
  const blink = useSharedValue(0);
  const blinkAt = useSharedValue(1.5);
  const blinkEnd = useSharedValue(0);
  const glance = useSharedValue(0);
  const glanceAt = useSharedValue(5);
  const head = useSharedValue(0); const headV = useSharedValue(0);
  const tail = useSharedValue(0); const tailV = useSharedValue(0);
  const mask = useSharedValue(0); const maskV = useSharedValue(0);
  const fx = useSharedValue(0); const fxV = useSharedValue(0);
  const fy = useSharedValue(0); const fyV = useSharedValue(0);
  const flick = useSharedValue(1);
  const shiftX = useSharedValue(0); const shiftY = useSharedValue(0);
  const clock = useSharedValue(0); // her own clock: the frame timer starts over whenever the screen comes back
  const { lookX, lookY, vx, kick, held } = drive;

  useEffect(() => { fi.set(FACES.indexOf(face)); }, [face, fi]);

  useFrameCallback((f) => {
    'worklet';
    const dt = Math.min(0.05, (f.timeSincePreviousFrame ?? 16) / 1000);
    const t = clock.get() + dt;
    clock.set(t);
    // blinking, sometimes twice
    if (t > blinkAt.get()) {
      blinkEnd.set(t + 0.12);
      blinkAt.set(Math.random() < 0.18 ? t + 0.26 : t + 2.2 + Math.random() * 3.6);
    }
    blink.set(t < blinkEnd.get() ? 1 : 0);
    // left alone she glances around by herself now and then
    if (t > glanceAt.get()) {
      glance.set(glance.get() !== 0 ? 0 : Math.random() < 0.5 ? -0.8 : 0.8);
      glanceAt.set(t + (glance.get() !== 0 ? 1.1 + Math.random() : 3.5 + Math.random() * 4));
    }
    const v = vx.get();
    vx.set(v * Math.max(0, 1 - 6 * dt));
    const h = held.get();
    const lx = lookX.get() !== 0 || lookY.get() !== 0 ? lookX.get() : glance.get();
    // head: turns toward the finger, sways when stroked, lags when carried
    const hT = lx * 6 + (h === 1 ? Math.sin(t * 5) * 3 : 0) + Math.max(-5, Math.min(5, -v * 0.005)) + Math.sin(t * 0.9) * 0.8;
    const hv = headV.get() + ((hT - head.get()) * 70 - headV.get() * 9) * dt;
    headV.set(hv); head.set(head.get() + hv * dt);
    shiftX.set(shiftX.get() + (lx * 8 - shiftX.get()) * Math.min(1, dt * 10));
    shiftY.set(shiftY.get() + (Math.max(-2, Math.min(4, lookY.get() * 4)) - shiftY.get()) * Math.min(1, dt * 10));
    // tail: wags, faster when carried, flicks when touched
    const tT = Math.sin(t * (h === 2 ? 7 : 2.3)) * (h === 2 ? 16 : 7) - v * 0.03 + (h === 1 ? 8 : 0);
    const tv = tailV.get() + kick.get() + ((tT - tail.get()) * 26 - tailV.get() * 3.2) * dt;
    kick.set(0);
    tailV.set(tv); const tl = tail.get() + tv * dt; tail.set(tl);
    // the mask on her head lags behind the head
    const mv = maskV.get() + ((-hv * 0.06 - mask.get()) * 90 - maskV.get() * 6) * dt;
    maskV.set(mv); mask.set(mask.get() + mv * dt);
    // foxfire: trails the tail tip, bobs and flickers
    const a = (tl * Math.PI) / 180, tx = TIP.x - TAILP.x, ty = TIP.y - TAILP.y;
    const tipX = TAILP.x + tx * Math.cos(a) - ty * Math.sin(a), tipY = TAILP.y + tx * Math.sin(a) + ty * Math.cos(a);
    const fxT = (tipX - TIP.x) * 0.8 + Math.sin(t * 1.7) * 5 - v * 0.02, fyT = (tipY - TIP.y) * 0.8 + Math.sin(t * 2.6) * 7;
    const xv = fxV.get() + ((fxT - fx.get()) * 40 - fxV.get() * 7) * dt;
    fxV.set(xv); fx.set(fx.get() + xv * dt);
    const yv = fyV.get() + ((fyT - fy.get()) * 40 - fyV.get() * 7) * dt;
    fyV.set(yv); fy.set(fy.get() + yv * dt);
    flick.set(1 + Math.sin(t * 9) * 0.04 + Math.sin(t * 13.7) * 0.03);
  });

  const headSt = useAnimatedStyle(() => ({
    transform: [{ translateX: shiftX.get() * k }, { translateY: shiftY.get() * k }, { rotate: `${Math.max(-7, Math.min(7, head.get()))}deg` }],
  }));
  const tailSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${tail.get()}deg` }] }));
  const maskSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${mask.get()}deg` }] }));
  const flameSt = useAnimatedStyle(() => ({
    transform: [{ translateX: fx.get() * k }, { translateY: fy.get() * k }, { scaleX: 2 - flick.get() }, { scaleY: flick.get() }],
  }));

  const layer = { position: 'absolute' as const, left: 0, top: 0, width: CW * k, height: CH * k };
  const at = (p: { x: number; y: number }) => ({ transformOrigin: [p.x * k, p.y * k, 0] });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (size - FULL * k) / 2 + PAD * k, top: 0, width: CW * k, height: CH * k, opacity: hidden ? 0 : 1 }}>
      {/* decode her other frames ahead of time, so the first run or throw does not blink */}
      <View style={s.warm}>{[...GREET, ...RUN, ...THROW, MEDITATE].map((src, i) => <Image key={i} source={src} style={s.fill} fadeDuration={0} />)}</View>
      <Animated.View style={[layer, at(TAILP), tailSt]}><Image source={TAIL} style={s.fill} fadeDuration={0} /></Animated.View>
      <View style={{ position: 'absolute', left: (NECK.x - 44) * k, top: (NECK.y - 50) * k, width: 88 * k, height: 88 * k, borderRadius: 44 * k, backgroundColor: '#FBF3EE' }} />
      <Image source={BODY} style={layer} fadeDuration={0} />
      <Animated.View style={[layer, at(NECK), headSt]}>
        {FACES.map((n, i) => <FaceLayer key={n} i={i} face={fi} blink={blink} />)}
        <Animated.View style={[layer, at(MASKP), maskSt]}><Image source={MASK} style={s.fill} fadeDuration={0} /></Animated.View>
      </Animated.View>
      <Animated.View style={[layer, at(FLAMEP), flameSt]}><Image source={FLAME} style={s.fill} fadeDuration={0} /></Animated.View>
    </View>
  );
}

/* ---------- her own moves: greeting, meditating, the ninja run, throwing a kunai ---------- */

export type Special = 'greet' | 'meditate' | 'run' | 'throw';
export const SPECIAL_MS: Record<Special, number> = { greet: 2400, meditate: 4800, run: 3200, throw: 1500 };

const GREET = [require('../assets/companions/kiri/greet1.png'), require('../assets/companions/kiri/greet2.png')];
const RUN = [require('../assets/companions/kiri/run1.png'), require('../assets/companions/kiri/run2.png'), require('../assets/companions/kiri/run3.png'), require('../assets/companions/kiri/run4.png')];
const THROW = [require('../assets/companions/kiri/throw1.png'), require('../assets/companions/kiri/throw2.png')];
const MEDITATE = require('../assets/companions/kiri/meditate.png');
const frac = (x: number) => { 'worklet'; return x - Math.floor(x); };

/** One frame of a flip-book: shown while `pick(t)` equals its index. */
function Frame({ src, i, t, pick, w, k }: { src: ImageSourcePropType; i: number; t: SharedValue<number>; pick: (ms: number) => number; w: number; k: number }) {
  const st = useAnimatedStyle(() => ({ opacity: pick(t.get()) === i ? 1 : 0 }));
  return <Animated.Image source={src} fadeDuration={0} style={[{ position: 'absolute', left: (CH - w) / 2 * k, top: 0, width: w * k, height: CH * k }, st]} />;
}

function Charm({ i, t, k, front }: { i: number; t: SharedValue<number>; k: number; front: boolean }) {
  const st = useAnimatedStyle(() => {
    const ms = t.get(), ang = (ms / 1000) * 0.9 + (i * Math.PI) / 3, sn = Math.sin(ang);
    const sc = 0.8 + sn * 0.25, fade = Math.min(1, ms / 500);
    return {
      opacity: (sn > 0) === front ? fade * (front ? 1 : 0.5) : 0,
      transform: [{ translateX: (PAD + 218 + Math.cos(ang) * 215) * k - 8 }, { translateY: (420 + sn * 55 + Math.sin(ms / 500 + i) * 8) * k - 13 }, { scale: sc }],
    };
  });
  return <Animated.View style={[s.charm, st]}><View style={s.charmMark} /></Animated.View>;
}

function Mote({ i, t, k }: { i: number; t: SharedValue<number>; k: number }) {
  const st = useAnimatedStyle(() => {
    const ms = t.get(), p = frac(ms / 1700 + i * 0.137), r = frac(Math.sin(i * 12.9898) * 43758.5453);
    return {
      opacity: Math.min(1, ms / 500) * (1 - p) * 0.9,
      transform: [{ translateX: (PAD + 218 + (r - 0.5) * 300) * k }, { translateY: (600 - r * 60 - p * 240) * k }, { scale: 0.5 + (1 - p) * 0.9 }],
    };
  });
  return <Animated.View style={[s.mote, st]} />;
}

function Streak({ i, t, k }: { i: number; t: SharedValue<number>; k: number }) {
  const st = useAnimatedStyle(() => {
    const p = frac(t.get() / 420 + i * 0.26);
    return { opacity: 0.9 * (1 - p), transform: [{ translateX: (PAD + [125, 65, 145, 85][i] + 60 - 200 * p) * k }, { translateY: (250 + i * 78) * k }] };
  });
  return <Animated.View style={[s.streak, { width: 90 * k }, st]} />;
}

function Dust({ i, t, k }: { i: number; t: SharedValue<number>; k: number }) {
  const st = useAnimatedStyle(() => {
    const p = frac(t.get() / 520 + i * 0.33);
    return { opacity: 0.7 * (1 - p), transform: [{ translateX: (PAD + 150 - i * 18 - 60 * p) * k }, { translateY: (574 - 16 * p) * k - 9 }, { scale: 0.4 + p }] };
  });
  return <Animated.View style={[s.dust, st]} />;
}

/** Plays one of Kiri's own moves in a size x size box (the same box as the standing art). */
export function KiriAction({ name, size }: { name: Special; size: number }) {
  const k = size / CH;
  const t = useSharedValue(0);
  useFrameCallback((f) => { 'worklet'; t.set(t.get() + Math.min(50, f.timeSincePreviousFrame ?? 16)); });

  const body = useAnimatedStyle(() => {
    const ms = t.get();
    if (name === 'meditate') return { transform: [{ translateY: (-6 - Math.sin(ms / 700) * 6) * k }] };
    if (name === 'run') return { transform: [{ translateY: -Math.abs(Math.sin((ms / 190) * Math.PI)) * 10 * k }, { rotate: '-2deg' }] };
    if (name === 'greet') { const b = (ms / 600) * Math.PI; return { transform: [{ translateY: -Math.abs(Math.sin(b)) * 10 * k }, { rotate: `${Math.sin(b) * 6}deg` }] }; }
    const sq = ms < 380 ? -0.05 * Math.sin((Math.PI * ms) / 380) : 0; // winding up for the throw
    return { transform: [{ scaleY: 1 + sq }, { scaleX: 1 - sq * 0.8 }] };
  });
  const aura = useAnimatedStyle(() => {
    const ms = t.get(), pulse = 0.94 + 0.06 * (1 + Math.sin((ms / 1000) * 2.6));
    return { opacity: Math.min(1, ms / 500), transform: [{ scale: pulse }] };
  });
  const kunai = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (t.get() - 520) / 420));
    return {
      opacity: p > 0 && p < 1 ? 1 : 0,
      transform: [{ translateX: (PAD + 360 + p * 640) * k }, { translateY: (290 - Math.sin(p * Math.PI) * 50 - p * 30) * k }, { rotate: `${-6 + p * 12}deg` }],
    };
  });
  const trail = useAnimatedStyle(() => ({ width: (60 + Math.min(1, Math.max(0, (t.get() - 520) / 420)) * 160) * k }));

  const pick = name === 'run' ? (ms: number) => { 'worklet'; return Math.floor(ms / 95) % 4; }
    : name === 'greet' ? (ms: number) => { 'worklet'; return Math.floor(ms / 200) % 2; }
    : (ms: number) => { 'worklet'; return ms < 520 ? 0 : 1; };
  const frames = name === 'run' ? RUN : name === 'greet' ? GREET : name === 'throw' ? THROW : null;
  const six = [0, 1, 2, 3, 4, 5];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {name === 'meditate' ? (
        <>
          <Animated.View style={[{ position: 'absolute', left: (PAD + 218 - 250) * k + (size - FULL * k) / 2, top: 130 * k, width: 500 * k, height: 500 * k }, aura]}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100">
              <Defs>
                <RadialGradient id="aura" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor="#5CC4FF" stopOpacity="0.9" />
                  <Stop offset="0.55" stopColor="#5DB6FF" stopOpacity="0.5" />
                  <Stop offset="1" stopColor="#7FC6FF" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx="50" cy="50" r="50" fill="url(#aura)" />
              <Circle cx="50" cy="50" r="33" fill="none" stroke="#DDF3FF" strokeOpacity="0.8" strokeWidth="0.8" strokeDasharray="3 2.2" />
            </Svg>
          </Animated.View>
          <View style={[StyleSheet.absoluteFill, { left: (size - FULL * k) / 2 }]}>{six.map((i) => <Charm key={i} i={i} t={t} k={k} front={false} />)}</View>
        </>
      ) : null}
      {name === 'run' ? (
        <View style={[StyleSheet.absoluteFill, { left: (size - FULL * k) / 2 }]}>
          {[0, 1, 2, 3].map((i) => <Streak key={i} i={i} t={t} k={k} />)}
          {[0, 1, 2].map((i) => <Dust key={i} i={i} t={t} k={k} />)}
        </View>
      ) : null}
      <Animated.View style={[{ position: 'absolute', left: (size - CH * k) / 2, top: 0, width: CH * k, height: CH * k, transformOrigin: 'bottom' }, body]}>
        {frames ? frames.map((src, i) => <Frame key={i} src={src} i={i} t={t} pick={pick} w={name === 'run' ? 780 : FULL} k={k} />)
          : <Image source={MEDITATE} fadeDuration={0} style={{ position: 'absolute', left: (CH - FULL) / 2 * k, top: 0, width: FULL * k, height: CH * k }} />}
      </Animated.View>
      {name === 'meditate' ? (
        <View style={[StyleSheet.absoluteFill, { left: (size - FULL * k) / 2 }]}>
          {six.map((i) => <Charm key={i} i={i} t={t} k={k} front />)}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Mote key={i} i={i} t={t} k={k} />)}
        </View>
      ) : null}
      {name === 'throw' ? (
        <Animated.View style={[{ position: 'absolute', left: (size - FULL * k) / 2, top: 0, flexDirection: 'row', alignItems: 'center' }, kunai]}>
          <Animated.View style={[s.trail, { marginLeft: -220 * k }, trail]} />
          <View style={s.blade} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  warm: { position: 'absolute', width: 2, height: 2, opacity: 0 },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  charm: { position: 'absolute', left: 0, top: 0, width: 16, height: 26, borderRadius: 3, backgroundColor: '#FFFDF4', borderWidth: 1.5, borderColor: '#C94B3F', alignItems: 'center', justifyContent: 'center' },
  charmMark: { width: 6, height: 12, borderRadius: 2, backgroundColor: '#C94B3F' },
  mote: { position: 'absolute', left: 0, top: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: '#BFE9FF' },
  streak: { position: 'absolute', left: 0, top: 0, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },
  dust: { position: 'absolute', left: 0, top: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: '#E9DCC8' },
  trail: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.85)' },
  blade: { width: 26, height: 8, backgroundColor: '#4A4658', borderTopRightRadius: 8, borderBottomRightRadius: 8, borderTopLeftRadius: 2, borderBottomLeftRadius: 2 },
}));
