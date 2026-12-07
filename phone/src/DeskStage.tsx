import { themed } from './theme';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, PanResponder, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import type { CompanionId } from './lore';
import type { Mood } from './mind/mood';
import { Heart } from './Stage';

/**
 * The companion sitting across the table on the chat screen. Desk poses are drawn leaning on the table edge (their
 * hands hang over it, so this layer goes in front of the table); the standing poses jump up from behind it.
 * All art shares one scale: 1 unit = 1 px of the 620x640 standing art.
 */
export type DeskPose = 'lean' | 'chin' | 'point' | 'care';
type Pose = DeskPose | 'wave' | 'shy' | 'cross';
const STANDING = ['wave', 'shy', 'cross'] as const;
export type DeskArt = Record<Pose, ImageSourcePropType>;

export const DESK: Partial<Record<CompanionId, DeskArt>> = {
  kiri: {
    lean: require('../assets/companions/desk/kiri-lean.png'),
    chin: require('../assets/companions/desk/kiri-chin.png'),
    point: require('../assets/companions/desk/kiri-point.png'),
    care: require('../assets/companions/desk/kiri-care.png'),
    wave: require('../assets/companions/kiri-tap.png'),
    shy: require('../assets/companions/kiri-shy.png'),
    cross: require('../assets/companions/kiri/crossed.png'),
  },
};

/** Desk canvas: 480x510, table line at 400, face centred at 240. Standing canvas: 620x640, table at the waist (440), face at 240. */
const DW = 480, DH = 510, LINE = 400, CX = 240;
const SW = 620, SH = 640, WAIST = 440;
const HEAD = 90; // room above the stage for a jump
const DESK_POSES: DeskPose[] = ['lean', 'chin', 'point', 'care'];
const POSE: Record<Mood, Pose> = { idle: 'lean', nod: 'lean', think: 'chin', curious: 'chin', point: 'point', care: 'care', happy: 'wave', cheer: 'wave', shy: 'shy' };

/** Height the table line sits at, for a given unit size. */
export const deskLine = (unit: number) => LINE * unit;

/** Poses swap with a short crossfade. */
function Layer({ on, children }: { on: boolean; children: ReactNode }) {
  const o = useSharedValue(on ? 1 : 0);
  useEffect(() => { o.set(withTiming(on ? 1 : 0, { duration: 120 })); }, [on, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>{children}</Animated.View>;
}

export function DeskStage({
  art, unit, top = 0, mood, typing, onPoke, onTrick, hidden, children,
}: {
  art: DeskArt; unit: number; top?: number; mood: { k: Mood; n: number }; typing?: boolean; onPoke?: () => void;
  /** A double tap asks for a trick. */ onTrick?: () => void; hidden?: boolean; children?: ReactNode;
}) {
  // Touch, as on the companion page: hold to stroke, tap too often and she gets cross, double tap for a trick,
  // and she leans toward a finger that slides across her.
  const [touch, setTouch] = useState<'pet' | 'cross' | null>(null);
  const [hearts, setHearts] = useState(0);
  const gaze = useSharedValue(0);
  const breathe = useSharedValue(0);
  const press = useSharedValue(1);
  const lean = useSharedValue(1);
  const tilt = useSharedValue(0);
  const hop = useSharedValue(0);
  const sway = useSharedValue(0);

  useEffect(() => { breathe.set(withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) }), -1, true)); }, [breathe]);

  const { k, n } = mood;
  const pose: Pose = touch === 'pet' ? 'shy' : touch === 'cross' ? 'cross' : k === 'idle' && typing ? 'chin' : POSE[k];
  useEffect(() => {
    cancelAnimation(tilt); cancelAnimation(hop); cancelAnimation(sway); cancelAnimation(lean);
    const up = (h: number, d = 150) => withSequence(withTiming(h, { duration: d, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: d, easing: Easing.in(Easing.quad) }));
    const dip = (to: number) => withSequence(withTiming(to, { duration: 110 }), withSpring(1, { damping: 6, stiffness: 220 }));
    sway.set(withTiming(0, { duration: 120 }));
    hop.set(withTiming(0, { duration: 120 }));
    tilt.set(k === 'curious' ? withSequence(withTiming(3.5, { duration: 180 }), withDelay(1300, withSpring(0, { damping: 7 }))) : withTiming(0, { duration: 160 }));
    // Caring: she leans in closer and stays there.
    lean.set(k === 'care' ? withSequence(withTiming(1.07, { duration: 380, easing: Easing.out(Easing.quad) }), withDelay(3000, withTiming(1, { duration: 400 }))) : withTiming(1, { duration: 200 }));
    if (k === 'nod') press.set(dip(0.955));
    if (k === 'point') press.set(withDelay(200, withSequence(dip(0.97), dip(0.97))));
    if (k === 'happy') hop.set(withDelay(80, withSequence(up(22), up(15))));
    if (k === 'cheer') hop.set(withDelay(80, withSequence(up(40, 190), up(20))));
    if (k === 'shy') sway.set(withDelay(120, withSequence(withTiming(-6, { duration: 70 }), withRepeat(withSequence(withTiming(6, { duration: 90 }), withTiming(-6, { duration: 90 })), 3), withTiming(0, { duration: 80 }))));
  }, [k, n, hop, lean, press, sway, tilt]);

  // Everything grows from the table line, so the hands stay planted on the edge.
  const front = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.value + gaze.value * 3}deg` }, { scaleX: lean.value }, { scaleY: lean.value * press.value * (1 + 0.014 * breathe.value) }],
  }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: sway.value + gaze.value * 4 }, { translateY: -hop.value - 3 * breathe.value }] }));

  const poke = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    press.set(withSequence(withTiming(0.93, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 220 })));
    onPoke?.();
  };
  const shake = () => sway.set(withSequence(withTiming(-5, { duration: 60 }), withRepeat(withSequence(withTiming(5, { duration: 80 }), withTiming(-5, { duration: 80 })), 4), withTiming(0, { duration: 60 })));
  const g = useRef({ petting: false, last: 0, taps: [] as number[], long: undefined as ReturnType<typeof setTimeout> | undefined, beat: undefined as ReturnType<typeof setInterval> | undefined, calm: undefined as ReturnType<typeof setTimeout> | undefined });
  useEffect(() => { const st = g.current; return () => { clearTimeout(st.long); clearInterval(st.beat); clearTimeout(st.calm); }; }, []);
  const pet = () => {
    const st = g.current;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    st.petting = true; st.taps = [];
    clearTimeout(st.calm);
    setTouch('pet'); setHearts((h) => h + 1);
    clearInterval(st.beat);
    st.beat = setInterval(() => setHearts((h) => h + 1), 1500);
    sway.set(withRepeat(withSequence(withTiming(-3, { duration: 420 }), withTiming(3, { duration: 420 })), -1, true));
  };
  const unpet = () => {
    const st = g.current;
    st.petting = false;
    clearInterval(st.beat);
    sway.set(withTiming(0, { duration: 200 }));
    st.calm = setTimeout(() => setTouch(null), 900);
  };
  const tapped = () => {
    const st = g.current, t = Date.now();
    const twice = t - st.last < 320;
    st.last = t;
    st.taps = [...st.taps.filter((v) => t - v < 2600), t];
    if (st.taps.length >= 5) { // enough!
      st.taps = [];
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      clearTimeout(st.calm);
      setTouch('cross'); shake();
      st.calm = setTimeout(() => setTouch(null), 2600);
      return;
    }
    if (twice && onTrick) { st.last = 0; st.taps = []; onTrick(); return; }
    poke();
  };
  const fn = useRef({ pet, unpet, tapped });
  useEffect(() => { fn.current = { pet, unpet, tapped }; });
  // eslint-disable-next-line react-hooks/refs -- the refs are only read inside the touch callbacks
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      const st = g.current;
      st.petting = false;
      clearTimeout(st.long);
      st.long = setTimeout(() => fn.current.pet(), 380);
    },
    onPanResponderMove: (_, gs) => { gaze.set(withTiming(Math.max(-1, Math.min(1, gs.dx / 90)), { duration: 80 })); },
    onPanResponderRelease: (_, gs) => {
      const st = g.current;
      clearTimeout(st.long);
      gaze.set(withSpring(0, { damping: 9 }));
      if (st.petting) fn.current.unpet(); else if (Math.abs(gs.dx) < 12 && Math.abs(gs.dy) < 12) fn.current.tapped();
    },
    onPanResponderTerminate: () => { const st = g.current; clearTimeout(st.long); gaze.set(withSpring(0, { damping: 9 })); if (st.petting) fn.current.unpet(); },
  }));

  const u = unit;
  const standing = pose === 'wave' || pose === 'shy' || pose === 'cross';
  return (
    <View pointerEvents="box-none" style={[s.root, { top, height: LINE * u, opacity: hidden ? 0 : 1 }]}>
      <View pointerEvents="box-none" style={s.axis}>
        {/* Standing poses: cut off at the table line, so a jump rises from behind the table. */}
        <View pointerEvents="none" style={{ position: 'absolute', left: -CX * u, top: -HEAD, width: SW * u, height: LINE * u + HEAD, overflow: 'hidden' }}>
          <Animated.View style={[{ position: 'absolute', left: 0, top: HEAD + (LINE - WAIST) * u, width: SW * u, height: SH * u }, back]}>
            {STANDING.map((p) => (
              <Layer key={p} on={pose === p}><Image source={art[p]} style={s.fill} resizeMode="contain" /></Layer>
            ))}
          </Animated.View>
        </View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -CX * u, top: 0, width: DW * u, height: DH * u, transformOrigin: [CX * u, LINE * u, 0] }, front]}>
          {DESK_POSES.map((p) => (
            <Layer key={p} on={!standing && pose === p}><Image source={art[p]} style={s.fill} resizeMode="contain" /></Layer>
          ))}
        </Animated.View>
        <View {...pan.panHandlers} style={{ position: 'absolute', left: -150 * u, top: 40 * u, width: 300 * u, height: (LINE - 40) * u }} />
        {hearts > 0 && touch === 'pet' ? (
          <View key={hearts} pointerEvents="none" style={{ position: 'absolute', left: -60, top: 30 * u, width: 120 }}>
            {[8, 52, 92, 30, 74].map((x, i) => <Heart key={i} x={x} delay={i * 260} />)}
          </View>
        ) : null}
        <View pointerEvents="none" style={{ position: 'absolute', left: 135 * u, top: 60 * u }}>{children}</View>
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  axis: { width: 0, height: '100%' },
  fill: { width: '100%', height: '100%' },
}));
