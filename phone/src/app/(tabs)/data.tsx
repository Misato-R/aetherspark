import { nOf } from '../../plural';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Chart, Spark } from '../../Chart';
import { LogSheet } from '../../LogSheet';
import { COMPANIONS, type CompanionId } from '../../lore';
import { agg, badges, dayLabel, fmt, KIND_NAME, METRICS, series, weekWords, type Metric } from '../../mind/stats';
import { nowDate, useApp, useTr } from '../../store';
import { C, F, themed } from '../../theme';
import { Btn, Card, Page, Pill, Sky, Tag } from '../../ui';
import { Hint, Mark, useTourScroll } from '../../tour';

const BADGE_SIGN = { bolt: '⚡', star: '★', flame: '♨', clock: '◷' } as const;
/** Every badge there is, so the ones not earned yet can show as an outline with what earns them. */
const BADGE_ALL: { icon: keyof typeof BADGE_SIGN; tone: string; how: [string, string] }[] = [
  { icon: 'bolt', tone: C.leafBtn, how: ['动一次', 'Move once'] }, { icon: 'star', tone: C.tag, how: ['最多的一天', 'Your best day'] },
  { icon: 'flame', tone: C.coralDeep, how: ['连着 2 天', '2 days in a row'] }, { icon: 'clock', tone: C.blue, how: ['满 150 分钟', '150 minutes'] },
];
const KIND_ICON = { walk: 1, stretch: 1, explore: 1, free: 1 } as const;
/** The companion doing each kind of activity. A companion without a picture for it shows its face instead. */
const POSE: Partial<Record<CompanionId, Partial<Record<keyof typeof KIND_ICON | 'rest', ImageSourcePropType>>>> = {
  kiri: {
    walk: require('../../../assets/companions/kiri/run2.png'), stretch: require('../../../assets/companions/kiri/meditate.png'),
    explore: require('../../../assets/companions/kiri/wave.png'), free: require('../../../assets/companions/kiri/hips.png'), rest: require('../../../assets/companions/kiri/curl.png'),
  },
  dina: { rest: require('../../../assets/companions/dina-sleepy.png') },
  lumi: { rest: require('../../../assets/companions/lumi-night.png') },
};
const TILE_ICON: Record<string, string> = { steps: '👟', kcal: '🔥', heart: '❤️', hr: '❤️', sleep: '🌙' };
const WEEK_GOAL = 70; // seven small goals of ten minutes: a reference, never a pass mark
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export default function DataScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const { lang, active, sessions } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const [pick, setPick] = useState(-1);
  const [logOpen, setLogOpen] = useState(false);
  const act = METRICS[0];
  const mins = series(act, 7, sessions).a;
  const rest = mins.filter((x) => x === 0).length;
  const earned = badges(sessions);
  const total = mins.reduce((x, y) => x + y, 0), times = series(METRICS[1], 7, sessions).a.reduce((x, y) => x + y, 0);
  const frac = Math.min(1, total / WEEK_GOAL), R = 40, LEN = 2 * Math.PI * R;
  // the last days as a diary: what was done, and rest days named as rest
  const diary: ({ rest: true; d: Date } | { rest: false; d: Date; kind: keyof typeof KIND_ICON; minutes: number })[] = [];
  for (let back = 0; back < 7 && diary.length < 7; back++) {
    const d = nowDate(); d.setDate(d.getDate() - back);
    const day = sessions.filter((x) => sameDay(new Date(x.at), d)).reverse();
    if (day.length) day.slice(0, 3).forEach((x) => diary.push({ rest: false, d, kind: x.kind, minutes: x.minutes }));
    else if (back > 0) diary.push({ rest: true, d });
  }
  const labels = mins.map((_, i) => dayLabel(i, 7, L));

  const tile = (m: Metric) => {
    const a = series(m, 7, sessions).a;
    return (
      <Pressable key={m.key} onPress={() => router.push(`/metric/${m.key}`)} style={[s.tile, !m.real && { backgroundColor: `${m.color}22` }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {TILE_ICON[m.key] ? <Text style={{ fontSize: 14 }}>{TILE_ICON[m.key]}</Text> : <View style={[s.dot, { backgroundColor: m.color }]} />}
          <Text style={s.tname} numberOfLines={1}>{m.n[L]}{m.agg === 'avg' ? tr(' · 日均', ' · avg') : ''}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4 }}>
          <Text style={s.tval}>{fmt(agg(m, a), m.fmt)}<Text style={s.tunit}>{m.unit[L] ? ` ${m.unit[L]}` : ''}</Text></Text>
          <Spark a={a} color={m.color} />
        </View>
      </Pressable>
    );
  };

  return (
    <Sky>
      <Page>
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56, gap: 14 }} showsVerticalScrollIndicator={false}>
          <View style={s.head}>
            <Text style={F.h1}>{tr('数据', 'Data')}</Text>
            <Pill label={tr('近 7 天', 'Last 7 days')} />
          </View>
          <Hint id="data" zh="这里是你动了多少。只和你自己比，不排名。想听我解读，就在聊天里问「分析一下我这周」。" en="How much you moved. Only compared with yourself, never ranked. Ask me in chat to explain your week." />
          <Mark id="data.week"><Card glow>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
                <Svg width={96} height={96} style={StyleSheet.absoluteFill}>
                  <Circle cx={48} cy={48} r={R} stroke={C.leafPale} strokeWidth={9} fill="none" />
                  <Circle cx={48} cy={48} r={R} stroke={C.leafBtn} strokeWidth={9} fill="none" strokeLinecap="round" strokeDasharray={`${LEN * Math.max(0.02, frac)} ${LEN}`} transform="rotate(-90 48 48)" />
                </Svg>
                <Image source={c.avatar} style={s.ava} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={F.small}>{tr('这 7 天一共动了', 'Moved in these 7 days')}</Text>
                <Text style={s.big}>{total}<Text style={s.bigUnit}>{tr(' 分钟', ' min')}</Text></Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                  <Pressable onPress={() => router.push('/metric/sessions')} style={s.chip}><Text style={s.chipText}>{tr(`${times} 次 ›`, `${times} ${times === 1 ? 'time' : 'times'} ›`)}</Text></Pressable>
                  <View style={[s.chip, { backgroundColor: C.cream }]}><Text style={s.chipText}>{tr(`休息 ${rest} 天`, `${rest} rest ${rest === 1 ? 'day' : 'days'}`)}</Text></View>
                </View>
              </View>
            </View>
            <View style={s.week}>
              {mins.map((m, i) => (
                <Pressable key={i} onPress={() => setPick(pick === i ? -1 : i)} style={s.day}>
                  <View style={[s.bub, m > 0 ? { backgroundColor: C.leafBtn } : { backgroundColor: C.cream }, i === 6 && { borderWidth: 2.5, borderColor: C.tag }, pick === i && { borderWidth: 2.5, borderColor: C.ink }]}>
                    {m > 0 ? <Text style={s.bubNum}>{m}</Text> : <Text style={{ fontSize: 13 }}>{i === 6 ? '·' : '🌙'}</Text>}
                  </View>
                  <Text style={[s.dayLab, i === 6 && { color: C.ink, fontWeight: '800' }]}>{labels[i]}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.says}>
              <Tag label={c.name[L]} color={c.tag} />
              <Text style={[F.body, { flex: 1 }]}>{pick >= 0 ? (mins[pick] > 0 ? tr(`${dayLabel(pick, 7, 0, true)}动了 ${mins[pick]} 分钟。`, `${dayLabel(pick, 7, 1, true)}: ${nOf(mins[pick], 'minute')}.`) : tr(`${dayLabel(pick, 7, 0, true)}在休息。休息也算数。`, `${dayLabel(pick, 7, 1, true)} was a rest day. Rest counts too.`)) : weekWords(sessions)[L]}</Text>
            </View>
            <Text style={[F.small, { marginTop: 8, color: C.inkMute }]}>{tr(`圆环是每天 10 分钟小目标的一周参考线（${WEEK_GOAL} 分钟），没满也没关系。月亮是休息日。`, `The ring is a week of 10-minute small goals (${WEEK_GOAL} min) as a reference. Not filling it is fine. A moon is a rest day.`)}</Text>
            <Btn small label={tr('＋ 记一笔', '+ Log an activity')} tone="white" style={{ marginTop: 10 }} onPress={() => setLogOpen(true)} />
          </Card></Mark>

          <Mark id="data.chart"><Card>
            <Text style={F.h3}>{tr('每天活动了多久', 'Minutes moved each day')}</Text>
            <View style={{ marginTop: 12 }}>
              <Chart a={mins} kind="bar" color={act.color} target={10} pick={pick} onPick={setPick} labels={labels} height={130} />
            </View>
            <Text style={[F.small, { marginTop: 8 }]}>{pick >= 0 ? tr(`${dayLabel(pick, 7, 0, true)}：${mins[pick]} 分钟`, `${dayLabel(pick, 7, 1, true)}: ${mins[pick]} min`) : tr('虚线是每天 10 分钟的小目标。点一下柱子看当天的数。', 'The dashed line is the 10-minute small goal. Tap a bar to see that day.')}</Text>
          </Card></Mark>

          <Card>
            <Text style={F.h3}>{tr('这 7 天的徽章', 'Badges, last 7 days')}</Text>
            <View style={s.medals}>
              {BADGE_ALL.map((b) => {
                const got = earned.find((e) => e.icon === b.icon);
                return (
                  <View key={b.icon} style={s.medal}>
                    <View style={[s.ring, got ? { backgroundColor: b.tone, borderColor: C.white, elevation: 3 } : { borderColor: C.cardLine, borderStyle: 'dashed', backgroundColor: 'transparent' }]}>
                      <Text style={{ fontSize: 24, color: got ? C.white : C.cardLine }}>{BADGE_SIGN[b.icon]}</Text>
                    </View>
                    <Text style={[s.mlab, !got && { color: C.inkMute, fontWeight: '600' }]} numberOfLines={2}>{got ? got.text[L] : b.how[L]}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={[F.small, { marginTop: 10, color: C.inkMute }]}>{tr('徽章只看你做到了什么，不会因为哪天没动就扣掉。', 'Badges only look at what you did. A quiet day never takes one away.')}</Text>
          </Card>

          <Card>
            <View style={s.row}>
              <Text style={F.h3}>{tr('手表和手环', 'Watch and band')}</Text>
              <Tag label={tr('示例数据', 'Sample data')} color={C.bluePale} />
            </View>
            <View style={s.tiles}>{METRICS.filter((m) => !m.real).map(tile)}</View>
            <Text style={[F.small, { marginTop: 10, color: C.inkMute }]}>{tr('这四项需要手表或手环提供。现在还没有接入，所以显示的是示例数字，不是你的数据。接入并得到你允许后才会换成你自己的。这些不是医疗诊断。', 'These four need a watch or band. None is connected for them yet, so the numbers are samples, not yours. They switch to your own only after you connect one and allow it. This is not a medical diagnosis.')}</Text>
          </Card>

          <Card>
            <Text style={F.h3}>{tr('最近记录', 'Recent activity')}</Text>
            {sessions.length ? diary.map((x, i) => (
              <View key={i} style={[s.rec, i === diary.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={[s.recIcon, x.rest && { backgroundColor: C.cream }]}><Image source={POSE[active]?.[x.rest ? 'rest' : x.kind] ?? c.avatar} style={{ width: 52, height: 52 }} resizeMode="contain" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.rn, x.rest && { color: C.inkSoft }]}>{x.rest ? tr('休息日', 'Rest day') : KIND_NAME[x.kind][L]}</Text>
                  <Text style={s.rd}>{sameDay(x.d, nowDate()) ? tr('今天', 'Today') : tr(`${x.d.getMonth() + 1}/${x.d.getDate()}`, `${x.d.getDate()}/${x.d.getMonth() + 1}`)}</Text>
                </View>
                <Text style={[s.rv, x.rest && { color: C.leaf }]}>{x.rest ? tr('算数', 'Counts too') : tr(`${x.minutes} 分钟`, `${x.minutes} min`)}</Text>
              </View>
            )) : <Text style={[F.small, { marginTop: 8 }]}>{tr('还没有记录。运动结束或者记一笔之后，会出现在这里。', 'No records yet. They appear here after an activity ends or you log one.')}</Text>}
          </Card>
        </ScrollView>
      </Page>
      <LogSheet open={logOpen} onClose={() => setLogOpen(false)} />
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ava: { width: 62, height: 62, borderRadius: 31, backgroundColor: C.card },
  big: { fontSize: 40, lineHeight: 46, fontWeight: '900', color: C.ink },
  bigUnit: { fontSize: 15, fontWeight: '800', color: C.inkSoft },
  chip: { backgroundColor: C.leafPale, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  chipText: { fontSize: 12.5, fontWeight: '800', color: C.ink },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  day: { alignItems: 'center', gap: 4, flex: 1 },
  bub: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  bubNum: { color: C.white, fontWeight: '900', fontSize: 14 },
  dayLab: { fontSize: 11, color: C.inkMute, fontWeight: '600' },
  says: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 12, backgroundColor: C.cream, borderRadius: 14, padding: 10 },
  recIcon: { width: 56, height: 56, borderRadius: 16, overflow: 'hidden', backgroundColor: C.leafPale, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  tile: { width: '47%', flexGrow: 1, backgroundColor: C.cream, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tname: { fontSize: 12.5, color: C.inkSoft, fontWeight: '700', flex: 1 },
  tval: { fontSize: 24, fontWeight: '900', color: C.ink },
  tunit: { fontSize: 12, fontWeight: '700', color: C.inkMute },
  medals: { flexDirection: 'row', gap: 6, marginTop: 12 },
  medal: { flex: 1, alignItems: 'center', gap: 6 },
  ring: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cream },
  mlab: { fontSize: 12, fontWeight: '700', color: C.ink, textAlign: 'center' },
  rec: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.cardLine },
  rd: { fontSize: 12, color: C.inkMute },
  rn: { flex: 1, fontSize: 15, fontWeight: '700', color: C.ink },
  rv: { fontSize: 14, color: C.inkSoft, fontWeight: '700' },
}));
