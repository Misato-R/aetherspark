import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { COMPANIONS, STORY } from '../lore';
import { TRACES } from '../mind/quests';
import { useApp, useTr, type Guardian } from '../store';
import { C, F, themed } from '../theme';
import { Btn, Page, Sky } from '../ui';

/**
 * A story chapter, shown when a trace is found (or reread from the book). The last chapter brings the guardian back:
 * the silhouette fills in. Test: "it needs a story that makes me curious about the ending".
 */
export default function StoryScreen() {
  const tr = useTr();
  const q = useLocalSearchParams<{ g?: string; ch?: string }>();
  const pending = useApp((s) => s.pendingStory);
  const lang = useApp((s) => s.lang);
  const L = lang === 'zh' ? 0 : 1;
  const [item] = useState(() => (q.g ? { g: q.g as Guardian, ch: Number(q.ch ?? 0) } : pending));
  const reveal = useSharedValue(0);
  const last = !!item && item.ch === TRACES - 1;

  useEffect(() => {
    if (!item) { router.back(); return; }
    if (!q.g && pending) useApp.getState().set({ pendingStory: undefined });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (last) reveal.set(withSpring(1, { damping: 12 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on open
  }, []);
  const glow = useAnimatedStyle(() => ({ opacity: 0.15 + 0.85 * reveal.value, transform: [{ scale: 0.85 + 0.15 * reveal.value }] }));

  if (!item) return null;
  const c = COMPANIONS[item.g];
  const chap = STORY[item.g][item.ch];

  return (
    <Sky night>
      <Page tabs={false}>
        <View style={{ flex: 1, paddingHorizontal: 22, justifyContent: 'center', gap: 16 }}>
          <Animated.Text entering={FadeIn.duration(500)} style={s.kicker}>
            {tr(`${c.name[0]}的踪迹 · ${item.ch + 1}/${TRACES}`, `${c.name[1]}'s trace · ${item.ch + 1}/${TRACES}`)}
          </Animated.Text>
          <View style={{ alignItems: 'center', height: 230, justifyContent: 'center' }}>
            {last ? (
              <Animated.View style={glow}><Image source={c.art} style={{ width: 220, height: 220 }} resizeMode="contain" /></Animated.View>
            ) : (
              <View style={s.halo}><Image source={c.art} style={{ width: 200, height: 200, tintColor: '#4A4F8C', opacity: 0.9 }} resizeMode="contain" /></View>
            )}
          </View>
          <View style={s.dots}>
            {Array.from({ length: TRACES }, (_, k) => <View key={k} style={[s.dot, k <= item.ch && { backgroundColor: C.yellow }]} />)}
          </View>
          <Animated.View entering={FadeInDown.delay(300).duration(600)} style={s.card}>
            <Text style={s.title}>{chap.title[L]}</Text>
            <Text style={s.text}>{chap.text[L]}</Text>
            <Text style={s.next}>{chap.next[L]}</Text>
          </Animated.View>
          {last && (
            <Animated.Text entering={FadeInDown.delay(900)} style={[F.small, { color: '#BFC4F0', textAlign: 'center' }]}>
              {tr(`${c.name[0]}加入了你的伙伴。家园里盖好房子，${c.name[0]}就会搬上岛。`, `${c.name[1]} joined your companions. Build a house on the island and ${c.name[1]} moves in.`)}
            </Animated.Text>
          )}
          <Animated.View entering={FadeInDown.delay(700)} style={{ gap: 10 }}>
            {last
              ? <Btn label={tr(`去看看${c.name[0]}`, `Meet ${c.name[1]}`)} tone="yellow" onPress={() => router.replace(`/companion/${item.g}`)} />
              : <Btn label={tr('收好了', 'Keep it')} tone="yellow" onPress={() => router.back()} />}
            {!last && !q.g && <Text style={[F.small, { color: '#BFC4F0', textAlign: 'center' }]}>{tr('下一缕会在之后的某天，出现在你顺路的地方。', 'The next one shows up some other day, somewhere on your way.')}</Text>}
          </Animated.View>
        </View>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  kicker: { color: '#FFE3A3', fontWeight: '800', textAlign: 'center', letterSpacing: 1 },
  halo: { width: 230, height: 230, borderRadius: 115, backgroundColor: 'rgba(255,227,163,0.08)', alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.25)' },
  card: { padding: 18, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1.5, borderColor: 'rgba(255,227,163,0.5)', gap: 10 },
  title: { color: C.white, fontSize: 20, fontWeight: '900' },
  text: { color: '#E9EBFF', fontSize: 16, lineHeight: 26 },
  next: { color: '#FFE3A3', fontSize: 14, fontStyle: 'italic' },
}));
