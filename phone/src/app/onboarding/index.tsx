import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { PROLOGUE } from '../../lore';
import { useApp, useTr } from '../../store';
import { C, themed } from '../../theme';
import { Page, Sky } from '../../ui';

const MOTES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37) % 100}%` as const, top: `${(i * 53) % 70 + 5}%` as const, size: 3 + (i % 4), d: 1800 + (i % 5) * 400,
}));

function Mote({ left, top, size, d }: (typeof MOTES)[number]) {
  const a = useSharedValue(0.2);
  useEffect(() => { a.value = withRepeat(withTiming(1, { duration: d }), -1, true); }, []);
  const st = useAnimatedStyle(() => ({ opacity: a.value, transform: [{ translateY: -10 * a.value }] }));
  return <Animated.View style={[{ position: 'absolute', left, top, width: size, height: size, borderRadius: size, backgroundColor: '#FFF3C2' }, st]} />;
}

/** Prologue: the world of Aetherspark in four taps. */
export default function Prologue() {
  const tr = useTr();
  const lang = useApp((s) => s.lang);
  const [i, setI] = useState(0);
  const glow = useSharedValue(0);
  useEffect(() => {
    glow.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, []);
  const spark = useAnimatedStyle(() => {
    const base = 0.35 + i * 0.25;
    return { transform: [{ scale: base + 0.08 * glow.value }], opacity: 0.5 + 0.5 * Math.min(1, i / 2) };
  });

  const next = () => {
    if (i < PROLOGUE.length - 1) setI(i + 1);
    else { useApp.getState().set({ prologueSeen: true }); router.replace('/onboarding/account'); }
  };

  return (
    <Sky night>
      <Page tabs={false}>
        {MOTES.map((m, k) => <Mote key={k} {...m} />)}
        <View style={s.top}>
          <Pressable onPress={() => useApp.getState().set({ lang: lang === 'zh' ? 'en' : 'zh' })} style={s.chip}>
            <Text style={s.chipText}>{lang === 'zh' ? 'English' : '中文'}</Text>
          </Pressable>
          <Pressable onPress={() => { setI(PROLOGUE.length - 1); }} style={s.chip}>
            <Text style={s.chipText}>{tr('跳过', 'Skip')}</Text>
          </Pressable>
        </View>
        <Pressable style={{ flex: 1 }} onPress={next}>
          <View style={s.center}>
            <Animated.View style={[s.spark, spark]}>
              <View style={s.core} />
            </Animated.View>
          </View>
          <Animated.View key={`${i}-${lang}`} entering={FadeIn.duration(700)} exiting={FadeOut.duration(250)} style={s.textBox}>
            <Text style={s.text}>{PROLOGUE[i][lang === 'zh' ? 0 : 1]}</Text>
          </Animated.View>
          <View style={s.dots}>
            {PROLOGUE.map((_, k) => <View key={k} style={[s.dot, k <= i && { backgroundColor: C.yellow }]} />)}
          </View>
          <Text style={s.hint}>{i < PROLOGUE.length - 1 ? tr('轻点继续', 'Tap to continue') : tr('轻点，开始你的旅程', 'Tap to begin your journey')}</Text>
        </Pressable>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)' },
  chipText: { color: '#E9EBFF', fontWeight: '800', fontSize: 13 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  spark: {
    width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,216,74,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  core: {
    width: 110, height: 110, borderRadius: 55, backgroundColor: '#FFE9A0',
    shadowColor: C.yellow, shadowOpacity: 1, shadowRadius: 40, elevation: 20,
  },
  textBox: { paddingHorizontal: 32, minHeight: 110, justifyContent: 'center' },
  text: { color: C.white, fontSize: 21, fontWeight: '800', textAlign: 'center', lineHeight: 32 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' },
  hint: { color: '#BFC4F0', textAlign: 'center', marginTop: 14, marginBottom: 30, fontWeight: '700' },
}));
