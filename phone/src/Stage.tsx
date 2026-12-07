import { themed } from './theme';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Image, PanResponder, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { HEAD_BOTTOM, KiriAction, KiriRig, SPECIAL_MS, TAIL_ZONE, useRigDrive, type Face, type Special } from './KiriRig';
import { BRIGHT, type Mood } from './mind/mood';

/** Full-body art for the things a companion does by itself or when touched. Missing ones fall back to motion only. */
export type Poses = Partial<Record<'angry' | 'pet' | 'yawn' | 'sleep' | 'startle' | 'greet' | 'proud' | 'sad' | 'scared', ImageSourcePropType>>;
/** A pose to strike for a moment (greeting on arrival, proud after moving); `n` changes to replay. */
export type Show = { k: 'greet' | 'proud' | 'sad'; n: number };
export type Act = 'angry' | 'pet' | 'yawn' | 'sleep' | 'wake' | 'tail' | 'drop';
/** `lookAt(x, y)` turns the companion toward a point on screen (page coordinates); no arguments lets it look away again. */
export type StageRef = { lookAt: (pageX?: number, pageY?: number) => void };
type Doing = 'idle' | 'poked' | 'angry' | 'pet' | 'yawn' | 'sleep' | 'startle' | 'greet' | 'proud' | 'sad' | 'carried' | 'meditate' | 'run' | 'throw';

const YAWN_AFTER = 18000; // left alone this long: a yawn
const SLEEP_AFTER = 34000; // and this long: lies down for a nap, until touched
const BIT_AFTER = 9500; // Kiri gets bored sooner and does one of her own moves
const MANY = 5; // this many taps within a few seconds is too many
const SPECIALS: Special[] = ['meditate', 'throw', 'run'];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function Heart({ x, delay }: { x: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withDelay(delay, withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }))); }, [p, delay]);
  const st = useAnimatedStyle(() => ({ opacity: p.get() === 0 ? 0 : 1 - p.get() * p.get(), transform: [{ translateY: -70 * p.get() }, { scale: 0.6 + 0.6 * p.get() }] }));
  return <Animated.Text style={[s.heart, { left: x }, st]}>♥</Animated.Text>;
}

function Zzz() {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false)); }, [p]);
  const st = useAnimatedStyle(() => ({ opacity: 1 - p.get(), transform: [{ translateY: -46 * p.get() }, { translateX: 14 * p.get() }, { scale: 0.7 + 0.7 * p.get() }] }));
  return <Animated.Text style={[s.zzz, st]}>z Z</Animated.Text>;
}

/**
 * A companion that floats gently, reacts when poked, and acts out a mood (chat screen: `mood.n` changes to replay).
 * With `alive` it has a life of its own, as in the Unity version: tap too often and it gets cross, press and hold to
 * stroke its head, pick it up and carry it, double tap for a trick, leave it alone and it yawns, then naps until touched.
 * With `rig` (Kiri) the standing art is the layered rig: the head follows the finger, she blinks, changes expression,
 * her tail and foxfire swing, and she has her own moves (meditating, the ninja run, throwing a kunai).
 */
export function Stage({
  art, tap, size = 260, onPoke, mood, alive, poses, onAct, show, rig, onDrag, ref,
}: {
  art: ImageSourcePropType; tap?: ImageSourcePropType; size?: number; onPoke?: () => void; mood?: { k: Mood; n: number };
  alive?: boolean; poses?: Poses; onAct?: (a: Act) => void; show?: Show; rig?: boolean; onDrag?: (on: boolean) => void; ref?: Ref<StageRef>;
}) {
  const bob = useSharedValue(0);
  const squash = useSharedValue(1);
  const tilt = useSharedValue(0);
  const hop = useSharedValue(0);
  const sway = useSharedValue(0);
  const ox = useSharedValue(0);
  const oy = useSharedValue(0);
  const lean = useSharedValue(0);
  const flip = useSharedValue(0);
  const drive = useRigDrive();
  const [doing, setDoing] = useState<Doing>('idle');
  const [face, setFace] = useState<Face>('neutral');
  const [hearts, setHearts] = useState(0);
  const taps = useRef<number[]>([]);
  const idle = useRef<ReturnType<typeof setTimeout>[]>([]);
  const doingNow = useRef<Doing>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const faceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lookTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const root = useRef<ComponentRef<typeof View>>(null);
  const box = useRef({ x: 0, y: 0, w: size, h: size });
  const g = useRef({ x: 0, y: 0, moved: false, petting: false, lastTap: 0, next: 0, long: undefined as ReturnType<typeof setTimeout> | undefined, beat: undefined as ReturnType<typeof setInterval> | undefined });
  const k = size / 640;

  useEffect(() => {
    bob.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true));
    const gg = g.current;
    return () => { clearTimeout(timer.current); clearTimeout(faceTimer.current); clearTimeout(lookTimer.current); clearTimeout(gg.long); clearInterval(gg.beat); };
  }, [bob]);

  const be = useCallback((d: Doing, ms?: number, then?: () => void) => {
    doingNow.current = d; setDoing(d);
    clearTimeout(timer.current);
    if (ms) timer.current = setTimeout(() => { if (then) then(); else { doingNow.current = 'idle'; setDoing('idle'); } }, ms);
  }, []);
  /** An expression for a moment (rig only), then back to neutral. */
  const look = useCallback((f: Face, ms = 1600) => {
    setFace(f);
    clearTimeout(faceTimer.current);
    faceTimer.current = setTimeout(() => setFace('neutral'), ms);
  }, []);
  /** One of Kiri's own moves. After a throw she stands proud for a moment. */
  const play = useCallback((sp: Special) => {
    if (sp === 'greet') { be('greet', SPECIAL_MS.greet); look('happy', SPECIAL_MS.greet + 800); return; }
    if (sp === 'throw') { be('throw', SPECIAL_MS.throw, () => { be('proud', 2200); look('proud', 3200); }); return; }
    be(sp, SPECIAL_MS[sp]);
    look(sp === 'run' ? 'grin' : 'happy', SPECIAL_MS[sp] + 1200);
  }, [be, look]);

  const acted = useRef(onAct);
  const dragged = useRef(onDrag);
  useEffect(() => { acted.current = onAct; dragged.current = onDrag; }, [onAct, onDrag]);

  /** (Re)start the idle clock: one of her own moves first (rig), a yawn after a while, then a nap. */
  const arm = useCallback(() => {
    idle.current.forEach(clearTimeout);
    if (!alive) return;
    idle.current = [
      setTimeout(() => {
        if (!rig || doingNow.current !== 'idle') return;
        play((['meditate', 'throw', 'run', 'greet'] as Special[])[Math.floor(Math.random() * 4)]);
      }, BIT_AFTER),
      setTimeout(() => {
        if (doingNow.current !== 'idle') return;
        be('yawn', 2400); acted.current?.('yawn');
        squash.set(withSequence(withTiming(1.05, { duration: 900 }), withTiming(1, { duration: 900 })));
      }, YAWN_AFTER),
      setTimeout(() => {
        if (doingNow.current !== 'idle' && doingNow.current !== 'yawn') return;
        be('sleep'); acted.current?.('sleep');
        tilt.set(withTiming(0, { duration: 300 }));
      }, SLEEP_AFTER),
    ];
  }, [alive, rig, be, play, squash, tilt]);
  useEffect(() => { arm(); return () => idle.current.forEach(clearTimeout); }, [arm]);

  const sk = show?.k; const sn = show?.n;
  useEffect(() => {
    if (!sk) return;
    const id = setTimeout(() => {
      if (doingNow.current === 'sleep') return;
      arm();
      if (rig && sk === 'greet') { play('greet'); return; }
      be(sk, 2200);
      if (sk === 'greet') tilt.set(withSequence(withTiming(-5, { duration: 220 }), withRepeat(withSequence(withTiming(5, { duration: 260 }), withTiming(-5, { duration: 260 })), 2), withTiming(0, { duration: 220 })));
      if (sk === 'proud') { hop.set(withSequence(withTiming(22, { duration: 150 }), withTiming(0, { duration: 170 }))); look('proud', 3000); }
      if (sk === 'sad') squash.set(withSequence(withTiming(0.95, { duration: 300 }), withDelay(1500, withSpring(1, { damping: 8 }))));
    }, 350);
    return () => clearTimeout(id);
  }, [sk, sn, rig, arm, be, play, look, tilt, hop, squash]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: sway.get() + ox.get() },
      { translateY: -8 * bob.get() - hop.get() + oy.get() },
      { rotate: `${tilt.get() + lean.get()}deg` },
      { scaleX: (2 - squash.get()) * Math.cos(flip.get() * Math.PI * 2) },
      { scaleY: squash.get() },
    ],
  }));

  const mk = mood?.k;
  const mn = mood?.n;
  useEffect(() => {
    if (!mk) return;
    cancelAnimation(tilt); cancelAnimation(hop); cancelAnimation(sway);
    const up = (h: number, d = 150) => withSequence(withTiming(h, { duration: d, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: d, easing: Easing.in(Easing.quad) }));
    sway.set(withTiming(0, { duration: 120 }));
    hop.set(withTiming(0, { duration: 120 }));
    if (mk === 'think') tilt.set(withRepeat(withSequence(withTiming(-5, { duration: 650 }), withTiming(5, { duration: 650 })), -1, true));
    else if (mk === 'curious') tilt.set(withSequence(withTiming(11, { duration: 180 }), withDelay(1300, withSpring(0, { damping: 7 }))));
    else if (mk === 'care') { tilt.set(withTiming(0, { duration: 200 })); squash.set(withSequence(withTiming(0.93, { duration: 320 }), withDelay(1200, withSpring(1, { damping: 8 })))); }
    else tilt.set(withTiming(0, { duration: 160 }));
    if (mk === 'happy') hop.set(withSequence(up(26), up(18)));
    if (mk === 'cheer') { hop.set(withSequence(up(46, 190), up(22))); squash.set(withSequence(withTiming(0.88, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 200 }))); }
    if (mk === 'shy') sway.set(withSequence(withTiming(-7, { duration: 70 }), withRepeat(withSequence(withTiming(7, { duration: 90 }), withTiming(-7, { duration: 90 })), 3), withTiming(0, { duration: 80 })));
    if (mk === 'nod') squash.set(withSequence(withTiming(0.94, { duration: 110 }), withSpring(1, { damping: 6, stiffness: 220 })));
  }, [mk, mn, tilt, hop, sway, squash]);

  const bright = !!mk && BRIGHT.includes(mk);

  const lookAt = useCallback((px?: number, py?: number) => {
    clearTimeout(lookTimer.current);
    if (px === undefined || py === undefined) {
      lookTimer.current = setTimeout(() => { drive.lookX.set(0); drive.lookY.set(0); }, 1200);
      return;
    }
    const b = box.current;
    drive.lookX.set(clamp((px - (b.x + b.w / 2)) / (b.w * 0.6), -1, 1) || 0.001);
    drive.lookY.set(clamp((py - (b.y + b.h * 0.3)) / (b.h * 0.8), -1, 1));
  }, [drive]);
  useImperativeHandle(ref, () => ({ lookAt }), [lookAt]);
  const measure = () => root.current?.measureInWindow((x, y, w, h) => { box.current = { x, y, w, h }; });

  const spin = () => { flip.set(0); flip.set(withTiming(1, { duration: 800, easing: Easing.inOut(Easing.quad) })); hop.set(withSequence(withTiming(26, { duration: 380 }), withTiming(0, { duration: 380 }))); };

  const poke = (x: number, y: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    arm();
    const now = doingNow.current;
    if (now === 'sleep') { // woken with a start
      be('startle', 1300); onAct?.('wake'); look('pout', 3200);
      hop.set(withSequence(withTiming(30, { duration: 110 }), withTiming(0, { duration: 160 })));
      sway.set(withSequence(withTiming(-6, { duration: 60 }), withRepeat(withSequence(withTiming(6, { duration: 70 }), withTiming(-6, { duration: 70 })), 3), withTiming(0, { duration: 70 })));
      return;
    }
    const t = Date.now();
    const twice = alive && t - g.current.lastTap < 320;
    g.current.lastTap = t;
    if (alive) {
      taps.current = [...taps.current.filter((v) => t - v < 2600), t];
      if (taps.current.length >= MANY) { // enough!
        taps.current = [];
        be('angry', 2600); onAct?.('angry'); look('pout', 4000);
        sway.set(withSequence(withTiming(-5, { duration: 60 }), withRepeat(withSequence(withTiming(5, { duration: 80 }), withTiming(-5, { duration: 80 })), 4), withTiming(0, { duration: 60 })));
        return;
      }
      if (now === 'angry') return; // still cross: no reward for more poking
    }
    if (twice) { // a double tap asks for a trick
      g.current.lastTap = 0;
      if (rig) { play(SPECIALS[g.current.next % SPECIALS.length]); g.current.next += 1; } else { spin(); if (tap) be('poked', 1400); }
      return;
    }
    if (rig) {
      const cx = (x - (size - 620 * k) / 2) / k, cy = y / k;
      if (cx > TAIL_ZONE.x0 && cx < TAIL_ZONE.x1 && cy > TAIL_ZONE.y0 && cy < TAIL_ZONE.y1) { // not the tail!
        be('poked', 1200); look('surprised', 1500); drive.kick.set(320); spin(); onAct?.('tail');
        return;
      }
      be('poked', 1200); look('happy', 1600);
      if (cy < HEAD_BOTTOM) squash.set(withSequence(withTiming(0.95, { duration: 120 }), withSpring(1, { damping: 6, stiffness: 220 }))); // a tap on the head: a nod
      else { hop.set(withSequence(withTiming(30, { duration: 160, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 180, easing: Easing.in(Easing.quad) }))); drive.kick.set(140); }
      onPoke?.();
      return;
    }
    squash.set(withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 220 })));
    tilt.set(withSequence(withTiming(Math.random() > 0.5 ? 6 : -6, { duration: 90 }), withSpring(0, { damping: 6 })));
    if (tap || alive) be('poked', 1400);
    onPoke?.();
  };

  /** Press and hold: stroking, for as long as the finger stays. */
  const pet = () => {
    if (!alive || doingNow.current === 'sleep' || doingNow.current === 'carried') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    arm();
    taps.current = [];
    g.current.petting = true;
    drive.held.set(1);
    be('pet'); onAct?.('pet');
    setHearts((h) => h + 1);
    clearInterval(g.current.beat);
    g.current.beat = setInterval(() => setHearts((h) => h + 1), 1500);
    tilt.set(withRepeat(withSequence(withTiming(-4, { duration: 420 }), withTiming(4, { duration: 420 })), -1, true));
    squash.set(withTiming(0.95, { duration: 260 }));
  };
  const unpet = () => {
    g.current.petting = false;
    clearInterval(g.current.beat);
    drive.held.set(0);
    tilt.set(withTiming(0, { duration: 300 }));
    squash.set(withSpring(1, { damping: 8 }));
    be('pet', 800); look('happy', 2600);
    arm();
  };

  /** Picked up: she dangles from the finger and leans against the motion. */
  const lift = () => {
    if (!alive) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    idle.current.forEach(clearTimeout);
    g.current.moved = true;
    drive.held.set(2);
    be('carried');
    dragged.current?.(true);
  };
  const carry = (dx: number, dy: number, vx: number) => {
    ox.set(clamp(dx, -size * 0.55, size * 0.55));
    oy.set(clamp(dy, -size * 0.45, 26));
    drive.vx.set((vx * 1000) / k);
    lean.set(withSpring(clamp(-vx * 14, -14, 14), { damping: 12, stiffness: 90 }));
  };
  const drop = () => {
    g.current.moved = false;
    drive.held.set(0); drive.vx.set(0);
    ox.set(withSpring(0, { damping: 11, stiffness: 120 }));
    oy.set(withSpring(0, { damping: 9, stiffness: 160 }));
    lean.set(withTiming(0, { duration: 200 }));
    tilt.set(withSequence(withTiming(8, { duration: 90 }), withTiming(-7, { duration: 120 }), withTiming(5, { duration: 120 }), withTiming(-3, { duration: 120 }), withTiming(0, { duration: 120 })));
    be('poked', 600); look('pout', 2000);
    acted.current?.('drop');
    dragged.current?.(false);
    arm();
  };

  // Touch handling lives in a ref so the responder (made once) always calls the latest functions.
  const fn = useRef({ poke, pet, unpet, lift, carry, drop, lookAt, measure });
  useEffect(() => { fn.current = { poke, pet, unpet, lift, carry, drop, lookAt, measure }; });
  // eslint-disable-next-line react-hooks/refs -- the refs are only read inside the touch callbacks
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => !g.current.moved && !g.current.petting,
    onShouldBlockNativeResponder: () => false,
    onPanResponderGrant: (e) => {
      const st = g.current;
      st.x = e.nativeEvent.locationX; st.y = e.nativeEvent.locationY; st.moved = false; st.petting = false;
      fn.current.measure();
      clearTimeout(st.long);
      st.long = setTimeout(() => { if (!st.moved) fn.current.pet(); }, 380);
    },
    onPanResponderMove: (e, gs) => {
      const st = g.current;
      fn.current.lookAt(e.nativeEvent.pageX, e.nativeEvent.pageY);
      if (st.moved) { fn.current.carry(gs.dx, gs.dy, gs.vx); return; }
      if (st.petting) return;
      if (Math.abs(gs.dx) > 12 && Math.abs(gs.dx) > Math.abs(gs.dy) * 0.8) { clearTimeout(st.long); fn.current.lift(); } else if (Math.abs(gs.dy) > 14) clearTimeout(st.long); // a scroll, not a stroke
    },
    onPanResponderRelease: (_, gs) => {
      const st = g.current;
      clearTimeout(st.long);
      fn.current.lookAt();
      if (st.moved) fn.current.drop();
      else if (st.petting) fn.current.unpet();
      else if (Math.abs(gs.dx) < 12 && Math.abs(gs.dy) < 12) fn.current.poke(st.x, st.y);
    },
    onPanResponderTerminate: () => {
      const st = g.current;
      clearTimeout(st.long);
      fn.current.lookAt();
      if (st.moved) fn.current.drop(); else if (st.petting) fn.current.unpet();
    },
  }));

  const special: Special | undefined = rig && (doing === 'greet' || doing === 'meditate' || doing === 'run' || doing === 'throw') ? doing : undefined;
  const standing = doing === 'idle' || doing === 'poked';
  const src = doing === 'angry' ? poses?.angry ?? tap ?? art
    : doing === 'pet' ? poses?.pet ?? tap ?? art
    : doing === 'yawn' ? poses?.yawn ?? art
    : doing === 'sleep' ? poses?.sleep ?? art
    : doing === 'startle' ? poses?.startle ?? tap ?? art
    : doing === 'carried' ? poses?.scared ?? poses?.startle ?? tap ?? art
    : doing === 'greet' ? poses?.greet ?? tap ?? art
    : doing === 'proud' ? poses?.proud ?? tap ?? art
    : doing === 'sad' ? poses?.sad ?? art
    : (doing === 'poked' || bright) && tap ? tap : art;
  const live = !!rig && standing && !bright; // the layered rig is on screen
  const dozing = doing === 'sleep' && !poses?.sleep; // no lying-down art: eyes cannot close, so it just dims and sinks a little

  return (
    <View ref={root} onLayout={measure} {...pan.panHandlers} style={{ width: size, height: size, alignSelf: 'center' }}>
      <Animated.View pointerEvents="none" style={[{ width: size, height: size, transformOrigin: 'bottom' }, style, dozing && { opacity: 0.8 }]}>
        {rig ? <KiriRig size={size} face={face} drive={drive} hidden={!live} /> : null}
        {special ? <KiriAction key={special} name={special} size={size} />
          : live ? null : <Image source={src} style={{ width: '100%', height: '100%' }} resizeMode="contain" fadeDuration={0} />}
      </Animated.View>
      {doing === 'sleep' ? <View pointerEvents="none" style={[s.over, { left: size * 0.62, top: size * (poses?.sleep ? 0.3 : 0.08) }]}><Zzz /></View> : null}
      {hearts > 0 && doing === 'pet' ? (
        <View key={hearts} pointerEvents="none" style={[s.over, { left: size * 0.5 - 60, top: size * 0.12, width: 120 }]}>
          {[8, 52, 92, 30, 74].map((x, i) => <Heart key={i} x={x} delay={i * 260} />)}
        </View>
      ) : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  over: { position: 'absolute' },
  heart: { position: 'absolute', fontSize: 24, color: '#E8718A', fontWeight: '900' },
  zzz: { fontSize: 22, fontWeight: '900', color: '#6F86A8' },
}));
