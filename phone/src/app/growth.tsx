import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { COMPANIONS, type CompanionId } from '../lore';
import { seedDemo } from '../mind/act';
import { celebrate, confirm, GROUPS, growth, GUESS_REPLY, STAGE_LINE, STAGES, todayGuess, unlearn, type DayGuess, type Facet } from '../mind/growth';
import { useApp, useTr } from '../store';
import { C, F, themed } from '../theme';
import { Hint, Mark, useTourScroll } from '../tour';
import { Bar, Btn, Card, Dots, Page, Sky, Tag, TopBar } from '../ui';

type W = [string, string];
const STATE: Record<Facet['state'], { label: W; bg: string; ink: string }> = themed(() => ({
  unknown: { label: ['还不知道', 'Not known yet'], bg: C.cardLine, ink: C.inkSoft },
  guess: { label: ['我的猜想', 'My guess'], bg: C.tag, ink: '#29252C' },
  known: { label: ['你确认过', 'Confirmed'], bg: C.leafPale, ink: C.leafDeep },
  proven: { label: ['已应验', 'Proven'], bg: C.leafBtn, ink: C.white },
}));
const DOT: Record<Facet['state'], string> = themed(() => ({ unknown: C.cardLine, guess: C.tag, known: C.leafLine, proven: C.leafBtn }));
const WDAY: W[] = [['日', 'S'], ['一', 'M'], ['二', 'T'], ['三', 'W'], ['四', 'T'], ['五', 'F'], ['六', 'S']];
const MARK: Record<DayGuess['result'], { ch: W; bg: string; ink: string }> = themed(() => ({
  hit: { ch: ['中', '✓'], bg: C.leafBtn, ink: C.white },
  miss: { ch: ['偏', '✕'], bg: C.coral, ink: C.coralDeep },
  rest: { ch: ['休', '–'], bg: C.leafPale, ink: C.inkSoft },
  none: { ch: ['·', '·'], bg: C.cream, ink: C.inkMute },
}));

/**
 * Growth page (design doc "伙伴成长机制"): the companion grows by understanding the user. Shows the stage, the three
 * lines (bond, understanding, in tune), what it still needs for the next stage, and the 12 things it may know about
 * the user. Every guess shows its evidence and waits for a yes or no; everything can be forgotten.
 */
export default function GrowthScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const { id: pid } = useLocalSearchParams<{ id?: CompanionId }>();
  const st = useApp();
  const zh = st.lang === 'zh';
  const L = zh ? 0 : 1;
  const id: CompanionId = pid && st.companions.includes(pid) ? pid : st.active;
  const c = COMPANIONS[id];
  const g = growth(id);
  const today = todayGuess(id);
  const [note, setNote] = useState<{ id: string; text: string } | undefined>();
  // The stage this companion had when the page opened: anything above it is news, and stays marked for this visit.
  const [seen, setSeen] = useState(() => useApp.getState().stageSeen[id] ?? 0);
  const up = g.stage > seen;

  useEffect(() => {
    celebrate(id, g, zh); // says the new stage line once and remembers it was shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, g.stage]);

  const stage = STAGES[g.stage];
  const next = STAGES[g.stage + 1];
  const week = g.days.slice(-7);
  const answer = (f: Facet, v: string, ok: boolean) => {
    confirm(f.id, v, ok);
    setNote({ id: f.id, text: GUESS_REPLY[id][ok ? 'yes' : 'no'][L] });
  };

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={tr(`和${c.name[0]}的成长`, `Growing with ${c.name[1]}`)} />
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 12 }}>
          <Hint id="growth" zh="我不是靠被戳长大的。我看你的习惯，先猜，再问你对不对；你点头了才算数，之后我每天还会偷偷猜一次你的今天。猜得越准，我们越有默契。" en="I do not grow by being tapped. I watch your habits, guess, and ask you. Only your yes counts, and every day I quietly guess your day. The better I guess, the more in tune we are." />

          <Mark id="growth.stage"><Card glow>
            {up ? (
              <Animated.View entering={FadeInDown} style={s.up}>
                <Text style={[F.small, { color: C.leafDeep, fontWeight: '800' }]}>{tr(`升到「${stage.name[0]}」了`, `Reached “${stage.name[1]}”`)}</Text>
              </Animated.View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Image source={c.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 4 }}>
                <Tag label={c.name[L]} color={c.tag} />
                <Text style={F.h2}>{stage.name[L]}<Text style={F.small}>{tr(`  第 ${g.stage + 1} 阶段，共 4 个`, `  stage ${g.stage + 1} of 4`)}</Text></Text>
              </View>
            </View>
            <View style={s.track}>
              {STAGES.map((x, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', height: 20 }}>
                    <View style={[s.rail, { backgroundColor: i === 0 ? 'transparent' : i <= g.stage ? C.leafBtn : C.cardLine }]} />
                    <View style={[s.node, i <= g.stage && { backgroundColor: C.leafBtn, borderColor: C.leaf }, i === g.stage && s.nodeNow]} />
                    <View style={[s.rail, { backgroundColor: i === STAGES.length - 1 ? 'transparent' : i < g.stage ? C.leafBtn : C.cardLine }]} />
                  </View>
                  <Text style={[F.small, i === g.stage && { color: C.leafDeep, fontWeight: '800' }]}>{x.name[L]}</Text>
                </View>
              ))}
            </View>
            <Text style={[F.body, { marginTop: 10 }]}>{L ? '“' : '「'}{STAGE_LINE[id][g.stage][L]}{L ? '”' : '」'}</Text>
          </Card></Mark>

          <Mark id="growth.lines"><Card>
            <Text style={s.h}>{tr('三条成长线', 'Three lines of growth')}</Text>
            <View style={s.line}>
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{tr('羁绊', 'Bond')}  Lv{g.bondLv}</Text>
                <Text style={F.small}>{tr('一起度过的时间：一起动、聊天、摸摸头', 'Time together: moving, chatting, pats')}</Text>
              </View>
              <Dots n={g.bondLv} of={5} color={C.leafBtn} />
            </View>
            <View style={s.line}>
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{tr('了解', 'Understanding')}  {g.known}/12</Text>
                <Text style={F.small}>{tr('你确认过的事。黄色是还在等你回答的猜想', 'What you confirmed. Yellow ones are guesses waiting for you')}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, width: 68 }}>
                {g.facets.map((f) => <View key={f.id} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: DOT[f.state] }} />)}
              </View>
            </View>
            <View style={[s.line, { alignItems: 'flex-start' }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={F.h3}>{tr('默契', 'In tune')}  {g.counted ? `${Math.round(g.rate * 100)}%` : tr('还在攒', 'building up')}</Text>
                <Text style={F.small}>{g.counted ? tr(`最近 14 天里对过 ${g.counted} 天，猜中 ${g.hit} 天。你休息的日子不算我猜错`, `Checked ${g.counted} of the last 14 days, right on ${g.hit}. Rest days never count against me`) : tr('我每天会猜一次你什么时候动，过几天这里就有数了', 'Each day I guess when you will move. Numbers show up after a few days')}</Text>
                {g.counted ? <Bar value={g.rate} color={C.leafBtn} /> : null}
              </View>
            </View>
            <View style={s.week}>
              {week.map((d) => {
                const m = MARK[d.result];
                return (
                  <View key={d.t0} style={{ alignItems: 'center', gap: 3, flex: 1 }}>
                    <View style={[s.day, { backgroundColor: m.bg }]}><Text style={{ fontSize: 13, fontWeight: '900', color: m.ink }}>{m.ch[L]}</Text></View>
                    <Text style={[F.small, { fontSize: 11 }]}>{WDAY[new Date(d.t0).getDay()][L]}</Text>
                  </View>
                );
              })}
            </View>
            <View style={s.today}>
              <Text style={[F.small, { color: C.leafDeep, fontWeight: '800' }]}>{tr('今天的猜想', 'Today’s guess')}{today.done && today.guess && today.guess !== 'rest' ? tr(' · 猜中了', ' · right') : ''}</Text>
              <Text style={[F.body, { marginTop: 2 }]}>{today.text[L]}</Text>
            </View>
          </Card></Mark>

          <Card>
            <Text style={s.h}>{next ? tr(`离「${next.name[0]}」还差`, `Still needed for “${next.name[1]}”`) : tr('已经是知己了', 'You are kindred now')}</Text>
            {g.needs.map((n, i) => (
              <View key={i} style={s.need}>
                <View style={[s.check, n.ok && { backgroundColor: C.leafBtn, borderColor: C.leaf }]}>{n.ok ? <Text style={{ color: C.white, fontSize: 11, fontWeight: '900' }}>✓</Text> : null}</View>
                <Text style={[F.body, { flex: 1 }]}>{n.label[L]}</Text>
                <Text style={F.small}>{tr('现在 ', 'now ')}{n.have}</Text>
              </View>
            ))}
            <Text style={[F.small, { marginTop: 8 }]}>{next ? tr('光靠戳和聊升不上去，得真的一起生活过。什么都不会因为你休息而倒退。', 'Taps and chats alone are not enough; we have to actually live alongside. Nothing goes backwards because you rested.') : tr('谢谢你一路带着我。', 'Thank you for walking me all this way.')}</Text>
          </Card>

          <Mark id="growth.facets" style={{ gap: 12 }}>
          {GROUPS.map((gr) => (
            <Card key={gr.id}>
              <Text style={s.h}>{gr.name[L]}</Text>
              {g.facets.filter((f) => f.group === gr.id).map((f) => {
                const stt = STATE[f.state];
                const settled = f.state === 'known' || f.state === 'proven';
                return (
                  <View key={f.id} style={s.facet}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={[F.small, { fontWeight: '800', color: C.ink, flex: 1 }]}>{f.name[L]}</Text>
                      <View style={[s.chip, { backgroundColor: stt.bg }]}><Text style={{ fontSize: 11, fontWeight: '800', color: stt.ink }}>{f.said && f.state === 'known' ? tr('你说过', 'You said so') : stt.label[L]}</Text></View>
                    </View>
                    {f.state !== 'unknown' && f.text ? <Text style={[F.body, { marginTop: 4 }]}>{f.text[L]}</Text> : null}
                    {f.state !== 'unknown' && f.why ? <Text style={F.small}>{tr('依据：', 'Based on: ')}{f.why[L]}</Text> : null}
                    {settled && f.proof !== undefined ? <Text style={F.small}>{f.state === 'proven' ? tr('之后你的行为又印证了 3 次', 'Your behaviour agreed 3 more times since') : tr(`之后印证了 ${f.proof}/3 次`, `Agreed ${f.proof}/3 times since`)}</Text> : null}
                    {f.state === 'unknown' ? (
                      <Text style={[F.small, { marginTop: 4 }]}>
                        {f.denied ? tr('你说过不是这样，这条我不再猜了。', 'You said that was wrong, so I stopped guessing it.')
                          : f.said ? tr('这个我只会从你自己说的话里知道，不会去猜。', 'I only learn this from your own words. I will not guess it.')
                          : f.options ? tr('这个我猜不出来，你来告诉我：', 'I cannot guess this one. Tell me:')
                          : tr('还没看出来，再一起过几天。', 'I cannot tell yet. Give me a few more days.')}
                      </Text>
                    ) : null}
                    {f.denied ? (
                      <Pressable onPress={() => { unlearn(f); setNote(undefined); }} hitSlop={8}><Text style={s.link}>{tr('其实可以再猜猜', 'Actually, guess again')}</Text></Pressable>
                    ) : null}
                    {f.state === 'unknown' && f.said ? (
                      <Pressable onPress={() => router.push('/chat')} hitSlop={8}><Text style={s.link}>{tr('去和它聊聊 ›', 'Tell it in chat ›')}</Text></Pressable>
                    ) : null}
                    {f.state === 'guess' ? (
                      <View style={s.row}>
                        <Btn small label={tr('对，是这样', 'Yes, that is me')} tone="yellow" style={{ flex: 1 }} onPress={() => answer(f, f.v!, true)} />
                        <Btn small label={tr('不对', 'No')} tone="white" style={{ flex: 1 }} onPress={() => answer(f, f.v!, false)} />
                      </View>
                    ) : null}
                    {f.options && f.state !== 'guess' ? (
                      <View style={s.row}>
                        {f.options.map((o) => (
                          <Btn key={o.v} small label={o.label[L]} tone={settled && f.v === o.v ? 'yellow' : 'white'} style={{ flex: 1 }} onPress={() => answer(f, o.v, true)} />
                        ))}
                      </View>
                    ) : null}
                    {settled && (st.know[f.id] || f.mems?.length) ? (
                      <Pressable onPress={() => { unlearn(f); setNote({ id: f.id, text: tr('好，这件事我放回以太里了。', 'Okay, I let that one go.') }); }} hitSlop={8}>
                        <Text style={s.link}>{tr('让它忘掉', 'Make it forget')}</Text>
                      </Pressable>
                    ) : null}
                    {note?.id === f.id ? <Animated.Text entering={FadeInDown} style={[F.small, { color: C.leafDeep, fontWeight: '700', marginTop: 6 }]}>{c.name[L]}：{note.text}</Animated.Text> : null}
                  </View>
                );
              })}
            </Card>
          ))}
          </Mark>

          <Text style={F.small}>{tr('这些都只存在你的手机里，不会上传。身体和生活上的事只来自你自己说的话，我不会从行为里推断。', 'All of this stays on your phone and is never uploaded. Body and life facts only come from what you say; I never infer them from behaviour.')}</Text>

          <Card style={{ backgroundColor: C.cream }}>
            <Text style={s.h}>{tr('演示工具', 'Demo tools')}</Text>
            <Text style={[F.small, { marginTop: 4 }]}>{tr('载入两周的示例用户：傍晚散步、上午常推掉、周三很忙。有一条猜想已经确认并应验，其余等你回答。', 'Loads two weeks of a sample user: evening walks, mornings put off, busy Wednesdays. One guess is confirmed and proven; the rest wait for you.')}</Text>
            <Btn small label={tr('载入两周示例数据（替换本地记录）', 'Load two weeks of sample data')} tone="yellow" style={{ marginTop: 10 }} onPress={() => { seedDemo(); setNote(undefined); setSeen(growth(id).stage); }} />
          </Card>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5 },
  ava: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.leafPale },
  up: { alignSelf: 'flex-start', backgroundColor: C.leafPale, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 10 },
  track: { flexDirection: 'row', marginTop: 14 },
  rail: { flex: 1, height: 4 },
  node: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine },
  nodeNow: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: C.yellowLine },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  week: { flexDirection: 'row', marginTop: 12 },
  day: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  today: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: C.leafPale },
  need: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  check: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.cardLine, alignItems: 'center', justifyContent: 'center' },
  facet: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: C.cardLine, gap: 2 },
  chip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  link: { fontSize: 12.5, fontWeight: '700', color: C.leaf, marginTop: 6 },
}));
