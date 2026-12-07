import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { GUARDIAN_HINT, TRACE_ART } from '../../bond';
import { COMPANIONS } from '../../lore';
import { Stage } from '../../Stage';
import { useApp, useTr, type Answers, type Guardian } from '../../store';
import { C, F, themed } from '../../theme';
import { Btn, Card, Page, Sky, Tag } from '../../ui';

type Opt<K extends keyof Answers> = { v: NonNullable<Answers[K]>; zh: string; en: string };

const MOVE: Opt<'moveTime'>[] = [
  { v: 'morning', zh: '早上', en: 'Mornings' }, { v: 'noon', zh: '午休', en: 'Lunch break' },
  { v: 'evening', zh: '傍晚', en: 'Evenings' }, { v: 'any', zh: '不固定', en: 'It varies' },
];
const NUDGE: Opt<'nudge'>[] = [
  { v: 'more', zh: '多提醒我一点', en: 'Nudge me more' }, { v: 'normal', zh: '刚刚好就行', en: 'Just right' },
  { v: 'less', zh: '少一点，别打扰我', en: 'Less, please' },
];
const PLAY: Opt<'play'>[] = [
  { v: 'both', zh: '都想试试', en: 'Both!' }, { v: 'explore', zh: '只要寻宝任务', en: 'Just the quests' },
  { v: 'home', zh: '只要家园小岛', en: 'Just the island' }, { v: 'later', zh: '先不用，以后再说', en: 'Not now' },
];

/** V4: the last question picks the guardian. Lumi then wears that guardian's trace until it evolves at 7/7. */
const KIND: { v: Guardian; zh: string; en: string }[] = [
  { v: 'kiri', zh: '嘴上不说，心里在乎', en: 'Tough talk, soft heart' },
  { v: 'van', zh: '慢慢来，稳稳的', en: 'Slow and steady' },
  { v: 'dina', zh: '元气满满，一起冲', en: 'Full of beans, let us go' },
];

/** Wake Lumi with three taps, then four short questions. */
export default function Awaken() {
  const tr = useTr();
  const { account, lang } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const name = account?.nickname ?? '';
  const [taps, setTaps] = useState(0);
  const [step, setStep] = useState(0); // 0 move, 1 nudge, 2 play
  const [said, setSaid] = useState<string[]>([]);
  const awake = taps >= 3;

  const tapOrb = () => {
    Haptics.impactAsync(taps >= 2 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setTaps((t) => t + 1);
  };

  const answer = <K extends keyof Answers>(k: K, o: Opt<K>) => {
    useApp.getState().set({ answers: { ...useApp.getState().answers, [k]: o.v } });
    if (k === 'play') {
      const v = o.v as Answers['play'];
      useApp.getState().set({ features: { explore: v === 'both' || v === 'explore', home: v === 'both' || v === 'home' } });
    }
    setSaid((s) => [...s, tr(o.zh, o.en)]);
    setStep(step + 1);
  };
  const pick = (o: (typeof KIND)[number]) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    useApp.getState().set({ guardian: o.v, awake: 0, awakeDay: '', evolved: false });
    setSaid((x) => [...x, tr(o.zh, o.en)]);
    setStep(4);
  };
  const g = useApp((x) => x.guardian);

  const lines: [string, string][] = [
    [`……呼。${name}，是你把我叫醒的吗？我是 Lumi，以太里的一点火花。你一般什么时候有空动一动？`,
      `…Phew. ${name}, did you wake me? I am Lumi, a little spark of aether. When are you usually free to move?`],
    ['记住啦。先说好：我会慢慢学你的节奏。你忙的时候我会退后，说「等一下」我就晚点再来，越熟越少打扰你。一开始你希望我提醒得多一点还是少一点？',
      'Got it. One promise first: I learn your rhythm. When you are busy I step back, say "later" and I come back later. The better I know you, the less I bother you. To start, more nudges or fewer?'],
    ['还有件事……这个世界里有几位伙伴走散了，只留下踪迹。每天会有一个小任务带你去找，找回来的东西可以带回我们的家园小岛。想试试吗？',
      'One more thing… some companions got lost in this world and only left traces. Each day a small quest can lead you to them, and what you find goes back to our home island. Want to try?'],
    ['最后一个问题。你希望陪着你的，是什么样的伙伴？', 'Last question. What kind of companion would you like by your side?'],
    [`……我在收集光。你看，我身上多了${GUARDIAN_HINT[g][0]}。每天陪你动一动，我就会亮一点。等攒满 7 天的光，我就能变成它真正的样子。`,
      `…I am gathering light. Look, I now have ${GUARDIAN_HINT[g][1]}. Each day we move, I glow a little brighter. After 7 days of light I can take its true shape.`],
  ];

  return (
    <Sky night={!awake}>
      <Page tabs={false}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24, gap: 12, flexGrow: 1 }}>
          {!awake ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
              <Stage art={require('../../../assets/companions/lumi-night.png')} size={150 + taps * 30} onPoke={tapOrb} />
              <Text style={[F.h2, { color: C.white, textAlign: 'center' }]}>
                {[tr('它好像在等你。轻点它。', 'It seems to be waiting for you. Tap it.'),
                  tr('再点一下……', 'Once more…'),
                  tr('它快醒了！', 'It is waking up!')][taps]}
              </Text>
            </View>
          ) : (
            <>
              <Animated.View key={step >= 4 ? 'trace' : 'lumi'} entering={ZoomIn.springify()}>
                <Stage art={step >= 4 ? TRACE_ART[g] : COMPANIONS.lumi.art} size={step === 0 ? 200 : step >= 4 ? 230 : 150} />
              </Animated.View>
              {/* Only the latest exchange stays on screen, so it never scrolls away. */}
              {step > 0 && said[step - 1] ? (
                <Animated.View entering={FadeInDown.duration(300)} style={s.me}><Text style={s.meText}>{said[step - 1]}</Text></Animated.View>
              ) : null}
              <Animated.View key={`l${step}`} entering={FadeInDown.duration(400)}>
                <Card glow>
                  <Tag label="Lumi" color={C.tagLumi} />
                  <Text style={[F.body, { marginTop: 6 }]}>{lines[step][L]}</Text>
                </Card>
              </Animated.View>
              <View style={s.steps}>
                {[0, 1, 2, 3].map((k) => <View key={k} style={[s.stepDot, k <= step && { backgroundColor: C.yellowDeep }]} />)}
              </View>
              <Animated.View key={step} entering={FadeInDown.delay(300)} style={s.opts}>
                {step === 0 && MOVE.map((o) => <Btn key={o.v} label={tr(o.zh, o.en)} tone="white" small style={s.opt} onPress={() => answer('moveTime', o)} />)}
                {step === 1 && NUDGE.map((o) => <Btn key={o.v} label={tr(o.zh, o.en)} tone={o.v === 'normal' ? 'yellow' : 'white'} small style={s.opt} onPress={() => answer('nudge', o)} />)}
                {step === 2 && PLAY.map((o) => <Btn key={o.v} label={tr(o.zh, o.en)} tone={o.v === 'both' ? 'yellow' : 'white'} small style={s.opt} onPress={() => answer('play', o)} />)}
                {step === 3 && KIND.map((o) => <Btn key={o.v} label={tr(o.zh, o.en)} tone="white" small style={s.opt} onPress={() => pick(o)} />)}
                {step === 4 && <Btn label={tr('好，我们出发', 'Okay, let us go')} tone="yellow" style={s.opt} onPress={() => router.replace('/onboarding/first-quest')} />}
              </Animated.View>
            </>
          )}
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  me: { alignSelf: 'flex-end', backgroundColor: C.blue, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 4, borderColor: C.blueDeep },
  meText: { fontWeight: '800', color: C.ink, fontSize: 15 },
  steps: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  stepDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.card },
  opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' },
  opt: { minWidth: '46%', flexGrow: 1 },
}));
