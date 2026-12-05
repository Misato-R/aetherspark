import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { BRIGHT, type Mood } from './mind/mood';

/** Full-body art for the things a companion does by itself or when touched. Missing ones fall back to motion only. */
export type Poses = Partial<Record<'angry' | 'pet' | 'yawn' | 'sleep' | 'startle' | 'greet' | 'proud' | 'sad', ImageSourcePropType>>;
/** A pose to strike for a moment (greeting on arrival, proud after moving); `n` changes to replay. */
export type Show = { k: 'greet' | 'proud' | 'sad'; n: number };
export type Act = 'angry' | 'pet' | 'yawn' | 'sleep' | 'wake';
type Doing = 'idle' | 'poked' | 'angry' | 'pet' | 'yawn' | 'sleep' | 'startle' | 'greet' | 'proud' | 'sad';

const YAWN_AFTER = 18000; // left alone this long: a yawn
const SLEEP_AFTER = 34000; // and this long: lies down for a nap, until touched
const MANY = 5; // this many taps within a few seconds is too many

function Heart({ x, delay }: { x: number; delay: number }) {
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
 * With `alive` it also has a life of its own, as in the Unity version: tap too often and it gets cross, press and
 * hold to stroke its head, leave it alone and it yawns, then lies down to nap until it is touched.
 */
export function Stage({
  art, tap, size = 260, onPoke, mood, alive, poses, onAct, show,
}: {
  art: ImageSourcePropType; tap?: ImageSourcePropType; size?: number; onPoke?: () => void; mood?: { k: Mood; n: number };
  alive?: boolean; poses?: Poses; onAct?: (a: Act) => void; show?: Show;
}) {
  const bob = useSharedValue(0);
  const squash = useSharedValue(1);
  const tilt = useSharedValue(0);
  const hop = useSharedValue(0);
  const sway = useSharedValue(0);
  const [doing, setDoing] = useState<Doing>('idle');
  const [hearts, setHearts] = useState(0);
  const taps = useRef<number[]>([]);
  const idle = useRef<ReturnType<typeof setTimeout>[]>([]);
  const doingNow = useRef<Doing>('idle');
  const acted = useRef(onAct);
  useEffect(() => { acted.current = onAct; }, [onAct]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => clearTimeout(timer.current);
  }, []);

  const be = useCallback((d: Doing, ms?: number) => {
    doingNow.current = d; setDoing(d);
    clearTimeout(timer.current);
    if (ms) timer.current = setTimeout(() => { doingNow.current = 'idle'; setDoing('idle'); }, ms);
  }, []);
  /** (Re)start the idle clock: a yawn after a while, then a nap. */
  const arm = useCallback(() => {
    idle.current.forEach(clearTimeout);
    if (!alive) return;
    idle.current = [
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
  }, [alive, be, squash, tilt]);
  useEffect(() => { arm(); return () => idle.current.forEach(clearTimeout); }, [arm]);

  const sk = show?.k; const sn = show?.n;
  useEffect(() => {
    if (!sk) return;
    const id = setTimeout(() => {
      if (doingNow.current === 'sleep') return;
      arm(); be(sk, 2200);
      if (sk === 'greet') tilt.set(withSequence(withTiming(-5, { duration: 220 }), withRepeat(withSequence(withTiming(5, { duration: 260 }), withTiming(-5, { duration: 260 })), 2), withTiming(0, { duration: 220 })));
      if (sk === 'proud') hop.set(withSequence(withTiming(22, { duration: 150 }), withTiming(0, { duration: 170 })));
      if (sk === 'sad') squash.set(withSequence(withTiming(0.95, { duration: 300 }), withDelay(1500, withSpring(1, { damping: 8 }))));
    }, 350);
    return () => clearTimeout(id);
  }, [sk, sn, arm, be, tilt, hop, squash]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: sway.value },
      { translateY: -8 * bob.value - hop.value },
      { rotate: `${tilt.value}deg` },
      { scaleX: 2 - squash.value },
      { scaleY: squash.value },
    ],
  }));

  const k = mood?.k;
  const n = mood?.n;
  useEffect(() => {
    if (!k) return;
    cancelAnimation(tilt); cancelAnimation(hop); cancelAnimation(sway);
    const up = (h: number, d = 150) => withSequence(withTiming(h, { duration: d, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: d, easing: Easing.in(Easing.quad) }));
    sway.set(withTiming(0, { duration: 120 }));
    hop.set(withTiming(0, { duration: 120 }));
    if (k === 'think') tilt.set(withRepeat(withSequence(withTiming(-5, { duration: 650 }), withTiming(5, { duration: 650 })), -1, true));
    else if (k === 'curious') tilt.set(withSequence(withTiming(11, { duration: 180 }), withDelay(1300, withSpring(0, { damping: 7 }))));
    else if (k === 'care') { tilt.set(withTiming(0, { duration: 200 })); squash.set(withSequence(withTiming(0.93, { duration: 320 }), withDelay(1200, withSpring(1, { damping: 8 })))); }
    else tilt.set(withTiming(0, { duration: 160 }));
    if (k === 'happy') hop.set(withSequence(up(26), up(18)));
    if (k === 'cheer') { hop.set(withSequence(up(46, 190), up(22))); squash.set(withSequence(withTiming(0.88, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 200 }))); }
    if (k === 'shy') sway.set(withSequence(withTiming(-7, { duration: 70 }), withRepeat(withSequence(withTiming(7, { duration: 90 }), withTiming(-7, { duration: 90 })), 3), withTiming(0, { duration: 80 })));
    if (k === 'nod') squash.set(withSequence(withTiming(0.94, { duration: 110 }), withSpring(1, { damping: 6, stiffness: 220 })));
  }, [k, n]);

  const bright = !!k && BRIGHT.includes(k);

  const poke = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    arm();
    if (doing === 'sleep') { // woken with a start
      be('startle', 1300); onAct?.('wake');
      hop.set(withSequence(withTiming(30, { duration: 110 }), withTiming(0, { duration: 160 })));
      sway.set(withSequence(withTiming(-6, { duration: 60 }), withRepeat(withSequence(withTiming(6, { duration: 70 }), withTiming(-6, { duration: 70 })), 3), withTiming(0, { duration: 70 })));
      return;
    }
    squash.set(withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 220 })));
    tilt.set(withSequence(withTiming(Math.random() > 0.5 ? 6 : -6, { duration: 90 }), withSpring(0, { damping: 6 })));
    if (alive) {
      const t = Date.now();
      taps.current = [...taps.current.filter((x) => t - x < 2600), t];
      if (taps.current.length >= MANY) { // enough!
        taps.current = [];
        be('angry', 2600); onAct?.('angry');
        sway.set(withSequence(withTiming(-5, { duration: 60 }), withRepeat(withSequence(withTiming(5, { duration: 80 }), withTiming(-5, { duration: 80 })), 4), withTiming(0, { duration: 60 })));
        return;
      }
      if (doing === 'angry') return; // still cross: no reward for more poking
    }
    if (tap || alive) be('poked', 1400);
    onPoke?.();
  };

  const pet = () => {
    if (!alive || doing === 'sleep') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    arm();
    taps.current = [];
    be('pet', 2400); onAct?.('pet');
    setHearts((h) => h + 1);
    tilt.set(withSequence(withTiming(-4, { duration: 300 }), withRepeat(withSequence(withTiming(4, { duration: 420 }), withTiming(-4, { duration: 420 })), 2), withTiming(0, { duration: 300 })));
    squash.set(withSequence(withTiming(0.95, { duration: 260 }), withDelay(1500, withSpring(1, { damping: 8 }))));
  };

  const src = doing === 'angry' ? poses?.angry ?? tap ?? art
    : doing === 'pet' ? poses?.pet ?? tap ?? art
    : doing === 'yawn' ? poses?.yawn ?? art
    : doing === 'sleep' ? poses?.sleep ?? art
    : doing === 'startle' ? poses?.startle ?? tap ?? art
    : doing === 'greet' ? poses?.greet ?? tap ?? art
    : doing === 'proud' ? poses?.proud ?? tap ?? art
    : doing === 'sad' ? poses?.sad ?? art
    : (doing === 'poked' || bright) && tap ? tap : art;
  const dozing = doing === 'sleep' && !poses?.sleep; // no lying-down art: eyes cannot close, so it just dims and sinks a little

  return (
    <Pressable onPress={poke} onLongPress={pet} delayLongPress={380} hitSlop={10} style={{ alignItems: 'center', justifyContent: 'flex-end', height: size }}>
      <Animated.View style={[{ width: size, height: size, transformOrigin: 'bottom' }, style, dozing && { opacity: 0.8 }]}>
        <Image source={src} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Animated.View>
      {doing === 'sleep' ? <View pointerEvents="none" style={[s.over, { left: size * 0.62, top: size * (poses?.sleep ? 0.3 : 0.08) }]}><Zzz /></View> : null}
      {hearts > 0 && doing === 'pet' ? (
        <View key={hearts} pointerEvents="none" style={[s.over, { left: size * 0.5 - 60, top: size * 0.12, width: 120 }]}>
          {[8, 52, 92, 30, 74].map((x, i) => <Heart key={i} x={x} delay={i * 260} />)}
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  over: { position: 'absolute' },
  heart: { position: 'absolute', fontSize: 24, color: '#E8718A', fontWeight: '900' },
  zzz: { fontSize: 22, fontWeight: '900', color: '#6F86A8' },
});
