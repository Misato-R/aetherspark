import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { evolve, say, TRACE_ART } from '../bond';
import { COMPANIONS } from '../lore';
import { useApp, useTr } from '../store';
import { C, F, themed } from '../theme';
import { Btn, Card, Page, Sky, Tag } from '../ui';

/**
 * The evolution (V4): after 7 days of light, Lumi (wearing the guardian's trace) gathers light, flashes, and becomes
 * the guardian. The state changes at the flash, so the watch turns into the guardian at the same moment.
 */
export default function Evolve() {
  const tr = useTr();
  const { guardian, lang } = useApp();
  const zh = lang === 'zh';
  const g = COMPANIONS[guardian];
  const [phase, setPhase] = useState<0 | 1 | 2>(0); // 0 gather, 1 flash, 2 reveal
  const glow = useSharedValue(0);
  const flash = useSharedValue(0);
  const reveal = useSharedValue(0);

  useEffect(() => {
    glow.value = withRepeat(withSequence(withTiming(1, { duration: 500, easing: Easing.inOut(Easing.sin) }), withTiming(0.3, { duration: 500 })), 3, false);
    const ts = [
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}), 1000),
      setTimeout(() => {
        setPhase(1);
        flash.value = withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 900 }));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        evolve();
        say(zh ? `……这就是我现在的样子。我是${g.name[0]}，以后请多指教！` : `…So this is me now. I am ${g.name[1]}. Nice to meet you properly!`);
      }, 3000),
      setTimeout(() => { setPhase(2); reveal.value = withSpring(1, { damping: 9, stiffness: 120 }); }, 3400),
    ];
    return () => ts.forEach(clearTimeout);
  }, []);

  const orb = useAnimatedStyle(() => ({ transform: [{ scale: 1 + glow.value * 0.08 }], opacity: 1 - glow.value * 0.25 }));
  const halo = useAnimatedStyle(() => ({ opacity: glow.value * 0.9, transform: [{ scale: 0.8 + glow.value * 0.5 }] }));
  const white = useAnimatedStyle(() => ({ opacity: flash.value }));
  const shown = useAnimatedStyle(() => ({ opacity: Math.min(1, reveal.value * 1.5), transform: [{ scale: 0.4 + reveal.value * 0.6 }] }));

  return (
    <Sky night={phase === 0}>
      <Page tabs={false}>
        <View style={{ flex: 1, paddingHorizontal: 18, justifyContent: 'center', gap: 18 }}>
          <View style={{ height: 300, alignItems: 'center', justifyContent: 'center' }}>
            {phase < 2 ? (
              <>
                <Animated.View style={[s.halo, halo]}>
                  <Svg width={300} height={300}>
                    <Defs>
                      <RadialGradient id="g" cx="50%" cy="50%" r="50%">
                        <Stop offset="0" stopColor="#FFE9B0" stopOpacity="0.95" />
                        <Stop offset="0.55" stopColor="#FFC86B" stopOpacity="0.35" />
                        <Stop offset="1" stopColor="#FFC86B" stopOpacity="0" />
                      </RadialGradient>
                    </Defs>
                    <Circle cx={150} cy={150} r={150} fill="url(#g)" />
                  </Svg>
                </Animated.View>
                <Animated.View style={orb}>
                  <Image source={TRACE_ART[guardian]} style={{ width: 240, height: 240 }} resizeMode="contain" />
                </Animated.View>
              </>
            ) : (
              <Animated.View style={shown}>
                <Image source={g.art} style={{ width: 290, height: 290 }} resizeMode="contain" />
              </Animated.View>
            )}
          </View>
          {phase === 0 ? (
            <Animated.Text entering={FadeIn.duration(600)} style={[F.h2, { color: C.white, textAlign: 'center' }]}>
              {tr('……这些天的陪伴，让我攒够了光。', '…These days with you have given me enough light.')}
            </Animated.Text>
          ) : phase === 2 ? (
            <>
              <Animated.View entering={FadeInDown.delay(300)}>
                <Card glow>
                  <Tag label={g.name[zh ? 0 : 1]} color={g.tag} />
                  <Text style={[F.body, { marginTop: 6 }]}>
                    {tr(`……这就是我现在的样子。我是${g.name[0]}，以后请多指教！`, `…So this is me now. I am ${g.name[1]}. Nice to meet you properly!`)}
                  </Text>
                  <Text style={[F.small, { marginTop: 8 }]}>{g.origin[zh ? 0 : 1]}</Text>
                </Card>
              </Animated.View>
              <Animated.View entering={FadeInDown.delay(700)}>
                <Btn label={tr(`你好，${g.name[0]}`, `Hello, ${g.name[1]}`)} tone="yellow" onPress={() => router.replace('/')} />
              </Animated.View>
            </>
          ) : null}
        </View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFF8E6' }, white]} />
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  halo: { position: 'absolute', width: 300, height: 300 },
}));
