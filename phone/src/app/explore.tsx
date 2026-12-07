import { nOf } from '../plural';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { record } from '../mind/log';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { IconIsland } from '../icons';
import { COMPANIONS, ORDER, STORY } from '../lore';
import { plan, skipToday, TRACES } from '../mind/quests';
import { fire } from '../mind/sense';
import { useApp, useTr, type Guardian } from '../store';
import { C, F, themed } from '../theme';
import { Btn, Card, Page, Pill, Sky, Stat, TopBar } from '../ui';
import { Hint, Mark, useTourScroll } from '../tour';

function TreasureMap() {
  return (
    <Svg width="100%" height={140} viewBox="0 0 300 140">
      <Rect x="0" y="0" width="300" height="140" rx="16" fill="#FBEFD3" />
      <Circle cx="70" cy="62" r="40" fill="#BDE7A8" />
      <Path d="M50 70l10-20 10 20zM68 60l10-20 10 20zM80 78l9-18 9 18z" fill="#4FAE6E" />
      <Rect x="196" y="30" width="34" height="56" rx="6" fill="#EBD2A8" />
      <Path d="M213 18v20" stroke="#C0603A" strokeWidth="6" strokeLinecap="round" />
      <Path d="M40 125 C 90 100, 120 120, 160 90 S 210 70, 214 52" stroke="#E8505B" strokeWidth="3.5" strokeDasharray="7 7" fill="none" strokeLinecap="round" />
      <Path d="M204 44l18 18M222 44l-18 18" stroke="#E8505B" strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}

export default function QuestScreen() {
  useEffect(() => { record('explore'); }, []);
  const tr = useTr();
  const scroll = useTourScroll();
  const lang = useApp((s) => s.lang);
  const traces = useApp((s) => s.traces);
  const [, bump] = useState(0);
  useFocusEffect(useCallback(() => { bump((x) => x + 1); }, []));
  const L = lang === 'zh' ? 0 : 1;
  const pl = plan();
  const found = (ORDER.filter((id) => id !== 'lumi') as Guardian[]).flatMap((g) => STORY[g].slice(0, traces[g] ?? 0).map((ch, i) => ({ g, i, ch })));

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={tr('今日发现', "Today's find")} right={<Pill label={tr('顺路就好', 'Only if on your way')} />} />
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24, gap: 14 }} showsVerticalScrollIndicator={false}>
          <Hint id="explore" zh="走散的伙伴会在你平常经过的地方留下踪迹。一天最多一缕，不会过期，也不用专门出门：你平常走够时间，就会顺路捡到。每缕踪迹是一小段故事，集齐 3 缕，伙伴就回来了。" en="Lost companions leave traces where you already go. At most one a day, they never expire, and no detour is needed: walk your usual amount and you pick it up. Each trace is a short chapter; three bring a companion back." />

          <Pressable onPress={() => router.push('/adventure')}>
            <Card glow>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 34 }}>🗺️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={F.h3}>{tr('今日冒险', "Today's adventure")}</Text>
                  <Text style={F.small}>{tr('按你的习惯和身体情况排的一条真实路线，路上有木头、石头和一道谜。', 'A real route planned around your habits and body, with wood, stone and a puzzle on the way.')}</Text>
                </View>
                <Text style={{ fontSize: 22, color: C.leaf }}>›</Text>
              </View>
            </Card>
          </Pressable>

          {!pl ? (
            <Card glow><Text style={F.body}>{tr('走散的伙伴都找回来了。之后路上捡到的东西，会带回小岛。', 'Every lost companion is back. What you find from now on goes to the island.')}</Text></Card>
          ) : (
            <>
              <Card glow>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={s.lost}><Image source={COMPANIONS[pl.g].art} style={{ width: 48, height: 48, tintColor: '#2B2F5A', opacity: 0.8 }} resizeMode="contain" /></View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={F.small}>{tr(`走散的伙伴 · 丢了${COMPANIONS[pl.g].lost[0]}`, `A lost companion · missing a ${COMPANIONS[pl.g].lost[1]}`)}</Text>
                    <Text style={F.body}>{pl.ch === 0
                      ? tr(`有一缕${COMPANIONS[pl.g].lost[0]}的气息，落在你常走的路上。`, `A whiff of a lost ${COMPANIONS[pl.g].lost[1]} has fallen on your usual way.`)
                      : STORY[pl.g][pl.ch - 1].next[L]}</Text>
                  </View>
                </View>
              </Card>

              <Mark id="explore.trace"><Card>
                <Text style={s.h}>{tr(`第 ${pl.ch + 1} 缕踪迹（共 ${TRACES} 缕）`, `Trace ${pl.ch + 1} of ${TRACES}`)}</Text>
                <View style={{ marginTop: 10 }}><TreasureMap /></View>
                <Text style={[s.h, { marginTop: 12 }]}>{tr('为什么放在这里', 'Why it is here')}</Text>
                {pl.why.map((w, i) => <Text key={i} style={[F.small, { marginTop: 3 }]}>· {w[L]}</Text>)}
                <Pressable onLongPress={() => { useApp.getState().set({ traceDay: '', traceSkip: '' }); Haptics.selectionAsync().catch(() => {}); bump((x) => x + 1); }} style={s.stats}>
                  <Stat value={tr(`${pl.minutes} 分`, `${pl.minutes} min`)} label={tr('走这么久', 'Walk')} tone="green" />
                  <Stat value={pl.slotShort[L]} label={tr('你常走的时候', 'Your usual time')} tone="blue" />
                  <Stat value={`${pl.ch}/${TRACES}`} label={tr('踪迹', 'Traces')} tone="purple" />
                </Pressable>
              </Card></Mark>

              {pl.state === 'open' && (
                <>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Btn label={tr('现在就去', 'Go now')} tone="yellow" style={{ flex: 2 }}
                      onPress={() => router.push({ pathname: '/session', params: { kind: 'walk', minutes: String(pl.minutes), from: 'quest' } })} />
                    <Btn label={tr('今天不了', 'Not today')} tone="white" style={{ flex: 1 }} onPress={() => { skipToday(); bump((x) => x + 1); }} />
                  </View>
                  <Text style={[F.small, { textAlign: 'center' }]}>{tr(`不专门去也行：今天哪次走够 ${pl.minutes} 分钟，就会顺路捡到。`, `No need to go on purpose: any walk of ${nOf(pl.minutes, 'minute')} today picks it up.`)}</Text>
                </>
              )}
              {pl.state === 'foundToday' && <Card><Text style={F.body}>{tr('今天已经捡到一缕了。下一缕会在之后的某天出现，不急。', 'You already found one today. The next shows up another day. No rush.')}</Text></Card>}
              {pl.state === 'skipped' && (
                <Card>
                  <Text style={F.body}>{tr('好，今天不找了。踪迹不会过期，也不影响任何东西。', 'Okay, not today. Traces never expire and nothing is lost.')}</Text>
                  <Btn small label={tr('改主意了', 'Changed my mind')} tone="white" style={{ marginTop: 10 }} onPress={() => { useApp.getState().set({ traceSkip: '' }); bump((x) => x + 1); }} />
                </Card>
              )}
            </>
          )}

          <Pressable onPress={() => { fire(); router.push('/ar'); }} onLongPress={() => fire()} style={{ alignSelf: 'center', padding: 6 }}>
            <Text style={[F.small, { color: C.leaf, fontWeight: '700' }]}>{tr('演示：手表感应到附近有东西 › 打开镜头', 'Demo: the watch senses something › open the lens')}</Text>
          </Pressable>

          {found.length > 0 && (
            <Card>
              <Text style={s.h}>{tr('已经读到的故事', 'Chapters so far')}</Text>
              {found.map(({ g, i, ch }) => (
                <Pressable key={`${g}${i}`} onPress={() => router.push({ pathname: '/story', params: { g, ch: String(i) } })} style={s.chap}>
                  <Image source={COMPANIONS[g].avatar} style={{ width: 28, height: 28, borderRadius: 14 }} />
                  <Text style={[F.body, { flex: 1 }]}>{ch.title[L]}</Text>
                  <Text style={F.small}>{i + 1}/{TRACES} ›</Text>
                </Pressable>
              ))}
            </Card>
          )}

          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[s.lost, { backgroundColor: C.green }]}><IconIsland size={26} /></View>
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{tr('我的家园小岛', 'My home island')}</Text>
                <Text style={F.small}>{tr('找回的伙伴会搬到这里', 'Found companions move in here')}</Text>
              </View>
              <Btn label={tr('回岛', 'Visit')} tone="green" small onPress={() => router.push('/home')} />
            </View>
          </Card>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine },
  lost: {
    width: 56, height: 56, borderRadius: 16, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: C.yellowLine,
  },
  stats: { flexDirection: 'row', gap: 8, marginTop: 12 },
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5 },
  chap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
}));
