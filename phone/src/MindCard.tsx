import { useFocusEffect } from 'expo-router';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { answer } from './mind/act';
import { decide, logDecision } from './mind/engine';
import { toWatch } from './mind/notify';
import { say } from './bond';
import { record } from './mind/log';
import { profile } from './mind/profile';
import { answerAsk, pendingAsk, type Adapt } from './mind/rules';
import { now, useApp, useTr, type Decision } from './store';
import { C, F, themed } from './theme';
import { Btn } from './ui';

/**
 * What the companion wants to say right now, decided by the engine (mind/engine.ts) each time the companion page is
 * shown: first a question about changing its own behaviour (asked before anything changes), otherwise a nudge,
 * a check-in after a lapse, or praise. "Why now?" shows the evidence.
 */
export function MindCard() {
  const tr = useTr();
  const lang = useApp((s) => s.lang);
  const L = lang === 'zh' ? 0 : 1;
  const [ask, setAsk] = useState<Adapt | undefined>();
  const [d, setD] = useState<Decision | undefined>();
  const [why, setWhy] = useState(false);
  const [reply, setReply] = useState<string | undefined>();

  useFocusEffect(useCallback(() => {
    const p = profile();
    const a = pendingAsk(p);
    setAsk(a); setReply(undefined); setWhy(false);
    if (a) { setD(undefined); return; }
    const dec = decide(now(), p);
    logDecision(dec);
    if (dec.act === 'hold') { setD(undefined); return; }
    setD(dec);
    if (dec.act !== 'praise') { record('nudge', 'app'); toWatch(dec); }
  }, []));

  useEffect(() => { if (reply) say(reply); }, [reply]);

  if (reply) return <Animated.View entering={FadeInDown} style={s.box}><Text style={F.body}>{reply}</Text></Animated.View>;

  if (ask) {
    const p = profile();
    return (
      <Animated.View entering={FadeInDown} style={[s.box, s.ask]}>
        <Text style={s.label}>{tr('我注意到一件事', 'I noticed something')}</Text>
        <Text style={[F.body, { marginTop: 4 }]}>{ask.q(p)[L]}</Text>
        <Text style={[F.small, { marginTop: 4 }]}>{tr('依据：', 'Based on: ')}{ask.why(p)[L]}</Text>
        <View style={s.row}>
          <Btn small label={tr('好', 'Yes, do that')} tone="yellow" style={{ flex: 1 }} onPress={() => { answerAsk(ask, true, p); setAsk(undefined); setReply(ask.yes[L]); }} />
          <Btn small label={tr('不用，保持原样', 'No, keep it')} tone="white" style={{ flex: 1 }} onPress={() => { answerAsk(ask, false, p); setAsk(undefined); setReply(tr('好，那就保持原样，这件事我不会再问了。', 'Okay, as it is. I will not ask about this again.')); }} />
        </View>
      </Animated.View>
    );
  }

  if (!d) return null;
  return (
    <Animated.View entering={FadeInDown} style={[s.box, d.act === 'praise' && { borderColor: C.tag }]}>
      <Text style={s.label}>{d.act === 'care' ? tr('想你了', 'Checking in') : d.act === 'praise' ? tr('做得好', 'Well done') : tr('现在合适吗？', 'Good moment?')}</Text>
      <Text style={[F.body, { marginTop: 4, fontWeight: '700' }]}>{d.text[L]}</Text>
      <Pressable onPress={() => setWhy((w) => !w)} hitSlop={8}>
        <Text style={[F.small, { color: C.leaf, marginTop: 6, fontWeight: '700' }]}>{why ? tr('收起', 'Hide') : tr('为什么是现在？', 'Why now?')}</Text>
      </Pressable>
      {why && d.why.map((w, i) => <Text key={i} style={[F.small, { marginTop: 2 }]}>· {w[L]}</Text>)}
      {d.act !== 'praise' && (
        <View style={s.row}>
          <Btn small label={tr('好', 'Okay')} tone="yellow" style={{ flex: 1 }} onPress={() => { answer('yes'); router.push({ pathname: '/session', params: { kind: d.kind ?? 'walk', minutes: String(d.minutes ?? 10) } }); }} />
          <Btn small label={tr('等一下', 'Later')} tone="white" style={{ flex: 1 }} onPress={() => { answer('later'); setReply(tr('好，我晚点再来。', 'Okay, I will come back later.')); }} />
          <Btn small label={tr('不了', 'Not today')} tone="white" style={{ flex: 1 }} onPress={() => { answer('no'); setReply(tr('好，今天就歇着，我不再来打扰。', 'Okay, rest today. I will not bother you again.')); }} />
        </View>
      )}
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  box: { marginTop: 4, padding: 14, borderRadius: 18, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.leafLine },
  ask: { backgroundColor: C.leafPale },
  label: { fontSize: 12, fontWeight: '800', color: C.leaf, letterSpacing: 0.5 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
}));
