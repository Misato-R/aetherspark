import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { BRIGHT, type Mood } from './mind/mood';

/** A companion that floats gently, reacts when poked, and acts out a mood (chat screen: `mood.n` changes to replay). */
export function Stage({
  art, tap, size = 260, onPoke, mood,
}: { art: ImageSourcePropType; tap?: ImageSourcePropType; size?: number; onPoke?: () => void; mood?: { k: Mood; n: number } }) {
  const bob = useSharedValue(0);
  const squash = useSharedValue(1);
  const tilt = useSharedValue(0);
  const hop = useSharedValue(0);
  const sway = useSharedValue(0);
  const [poked, setPoked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => clearTimeout(timer.current);
  }, []);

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
    squash.set(withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 220 })));
    tilt.set(withSequence(withTiming(Math.random() > 0.5 ? 6 : -6, { duration: 90 }), withSpring(0, { damping: 6 })));
    if (tap) {
      setPoked(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setPoked(false), 1400);
    }
    onPoke?.();
  };

  return (
    <Pressable onPress={poke} hitSlop={10} style={{ alignItems: 'center', justifyContent: 'flex-end', height: size }}>
      <Animated.View style={[{ width: size, height: size, transformOrigin: 'bottom' }, style]}>
        <Image source={(poked || bright) && tap ? tap : art} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Animated.View>
    </Pressable>
  );
}
