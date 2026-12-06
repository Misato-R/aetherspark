import * as Haptics from 'expo-haptics';
import { useEffect, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import type { CompanionId } from './lore';
import type { Mood } from './mind/mood';

/**
 * The companion sitting across the table on the chat screen. Desk poses are drawn leaning on the table edge (their
 * hands hang over it, so this layer goes in front of the table); the standing poses jump up from behind it.
 * All art shares one scale: 1 unit = 1 px of the 620x640 standing art.
 */
export type DeskPose = 'lean' | 'chin' | 'point' | 'care';
type Pose = DeskPose | 'wave' | 'shy';
export type DeskArt = Record<Pose, ImageSourcePropType>;

export const DESK: Partial<Record<CompanionId, DeskArt>> = {
  kiri: {
    lean: require('../assets/companions/desk/kiri-lean.png'),
    chin: require('../assets/companions/desk/kiri-chin.png'),
    point: require('../assets/companions/desk/kiri-point.png'),
    care: require('../assets/companions/desk/kiri-care.png'),
    wave: require('../assets/companions/kiri-tap.png'),
    shy: require('../assets/companions/kiri-shy.png'),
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
  art, unit, top = 0, mood, typing, onPoke, children,
}: { art: DeskArt; unit: number; top?: number; mood: { k: Mood; n: number }; typing?: boolean; onPoke?: () => void; children?: ReactNode }) {
  const breathe = useSharedValue(0);
  const press = useSharedValue(1);
  const lean = useSharedValue(1);
  const tilt = useSharedValue(0);
  const hop = useSharedValue(0);
  const sway = useSharedValue(0);

  useEffect(() => { breathe.set(withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) }), -1, true)); }, [breathe]);

  const { k, n } = mood;
  const pose: Pose = k === 'idle' && typing ? 'chin' : POSE[k];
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
    transform: [{ rotate: `${tilt.value}deg` }, { scaleX: lean.value }, { scaleY: lean.value * press.value * (1 + 0.014 * breathe.value) }],
  }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: sway.value }, { translateY: -hop.value - 3 * breathe.value }] }));

  const poke = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    press.set(withSequence(withTiming(0.93, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 220 })));
    onPoke?.();
  };

  const u = unit;
  const standing = pose === 'wave' || pose === 'shy';
  return (
    <View pointerEvents="box-none" style={[s.root, { top, height: LINE * u }]}>
      <View pointerEvents="box-none" style={s.axis}>
        {/* Standing poses: cut off at the table line, so a jump rises from behind the table. */}
        <View pointerEvents="none" style={{ position: 'absolute', left: -CX * u, top: -HEAD, width: SW * u, height: LINE * u + HEAD, overflow: 'hidden' }}>
          <Animated.View style={[{ position: 'absolute', left: 0, top: HEAD + (LINE - WAIST) * u, width: SW * u, height: SH * u }, back]}>
            {(['wave', 'shy'] as const).map((p) => (
              <Layer key={p} on={pose === p}><Image source={art[p]} style={s.fill} resizeMode="contain" /></Layer>
            ))}
          </Animated.View>
        </View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -CX * u, top: 0, width: DW * u, height: DH * u, transformOrigin: [CX * u, LINE * u, 0] }, front]}>
          {DESK_POSES.map((p) => (
            <Layer key={p} on={!standing && pose === p}><Image source={art[p]} style={s.fill} resizeMode="contain" /></Layer>
          ))}
        </Animated.View>
        <Pressable onPress={poke} style={{ position: 'absolute', left: -150 * u, top: 40 * u, width: 300 * u, height: (LINE - 40) * u }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: 135 * u, top: 60 * u }}>{children}</View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  axis: { width: 0, height: '100%' },
  fill: { width: '100%', height: '100%' },
});
