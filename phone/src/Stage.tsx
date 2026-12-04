import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';

/** A companion that floats gently and reacts when poked. */
export function Stage({
  art, tap, size = 260, onPoke,
}: { art: ImageSourcePropType; tap?: ImageSourcePropType; size?: number; onPoke?: () => void }) {
  const bob = useSharedValue(0);
  const squash = useSharedValue(1);
  const tilt = useSharedValue(0);
  const [poked, setPoked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => clearTimeout(timer.current);
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -8 * bob.value },
      { rotate: `${tilt.value}deg` },
      { scaleX: 2 - squash.value },
      { scaleY: squash.value },
    ],
  }));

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
        <Image source={poked && tap ? tap : art} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Animated.View>
    </Pressable>
  );
}
