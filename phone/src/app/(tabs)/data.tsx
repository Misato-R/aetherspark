import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chart, Spark } from '../../Chart';
import { LogSheet } from '../../LogSheet';
import { COMPANIONS } from '../../lore';
import { agg, badges, dayLabel, fmt, KIND_NAME, METRICS, series, weekWords, type Metric } from '../../mind/stats';
import { useApp, useTr } from '../../store';
import { C, F } from '../../theme';
import { Btn, Card, Page, Pill, Sky, Tag } from '../../ui';
import { Hint, Mark, useTourScroll } from '../../tour';

const BADGE_SIGN = { bolt: '⚡', star: '★', flame: '♨', clock: '◷' } as const;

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
  const recent = [...sessions].slice(-6).reverse();
  const labels = mins.map((_, i) => dayLabel(i, 7, L));

  const tile = (m: Metric) => {
    const a = series(m, 7, sessions).a;
    return (
      <Pressable key={m.key} onPress={() => router.push(`/metric/${m.key}`)} style={s.tile}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={[s.dot, { backgroundColor: m.color }]} />
          <Text style={s.tname} numberOfLines={1}>{m.n[L]}{m.agg === 'avg' ? tr(' · 日均', ' · daily avg') : ''}</Text>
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
          <Card glow>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Image source={c.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 6 }}>
                <Tag label={c.name[L]} color={c.tag} />
                <Text style={F.body}>{weekWords(sessions)[L]}</Text>
              </View>
            </View>
          </Card>

          <Mark id="data.week"><Card>
            <View style={s.row}>
              <Text style={F.h3}>{tr('我的运动', 'My activity')}</Text>
              <Text style={F.small}>{tr('来自你的运动记录', 'From your own records')}</Text>
            </View>
            <View style={s.tiles}>{METRICS.filter((m) => m.real).map(tile)}</View>
            <Text style={[F.small, { marginTop: 10 }]}>{tr(`这 7 天里有 ${rest} 天在休息。休息也算在好的那一栏。点上面的卡片看每天的变化。`, `${rest} of these 7 days were rest. Rest counts as a good thing. Tap a tile above for the day-by-day view.`)}</Text>
            <Btn small label={tr('＋ 记一笔', '+ Log an activity')} tone="white" style={{ marginTop: 10 }} onPress={() => setLogOpen(true)} />
          </Card></Mark>

          <Mark id="data.chart"><Card>
            <Text style={F.h3}>{tr('每天活动了多久', 'Minutes moved each day')}</Text>
            <View style={{ marginTop: 12 }}>
              <Chart a={mins} kind="bar" color={act.color} pick={pick} onPick={setPick} labels={labels} height={130} />
            </View>
            <Text style={[F.small, { marginTop: 8 }]}>{pick >= 0 ? tr(`${dayLabel(pick, 7, 0, true)}：${mins[pick]} 分钟`, `${dayLabel(pick, 7, 1, true)}: ${mins[pick]} min`) : tr('点一下柱子看当天的数。', 'Tap a bar to see that day.')}</Text>
          </Card></Mark>

          <Card>
            <Text style={F.h3}>{tr('这 7 天的徽章', 'Badges, last 7 days')}</Text>
            {earned.length ? (
              <View style={s.medals}>
                {earned.map((b, i) => (
                  <View key={i} style={s.medal}>
                    <View style={[s.ring, { borderColor: b.tone }]}><Text style={{ fontSize: 20, color: b.tone }}>{BADGE_SIGN[b.icon]}</Text></View>
                    <Text style={s.mlab} numberOfLines={2}>{b.text[L]}</Text>
                  </View>
                ))}
              </View>
            ) : <Text style={[F.small, { marginTop: 8 }]}>{tr('动一次就有第一枚徽章，哪怕只有 5 分钟。', 'Move once, even for 5 minutes, and the first badge is yours.')}</Text>}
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
            <Text style={F.h3}>{tr('最近记录', 'Recent records')}</Text>
            {recent.length ? recent.map((x, i) => {
              const d = new Date(x.at);
              return (
                <View key={i} style={[s.rec, i === recent.length - 1 && { borderBottomWidth: 0 }]}>
                  <Text style={s.rd}>{tr(`${d.getMonth() + 1}/${d.getDate()}`, `${d.getDate()}/${d.getMonth() + 1}`)}</Text>
                  <Text style={s.rn}>{KIND_NAME[x.kind][L]}</Text>
                  <Text style={s.rv}>{tr(`${x.minutes} 分钟`, `${x.minutes} min`)}</Text>
                </View>
              );
            }) : <Text style={[F.small, { marginTop: 8 }]}>{tr('还没有记录。运动结束或者记一笔之后，会出现在这里。', 'No records yet. They appear here after an activity ends or you log one.')}</Text>}
          </Card>
        </ScrollView>
      </Page>
      <LogSheet open={logOpen} onClose={() => setLogOpen(false)} />
    </Sky>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.white, borderWidth: 2, borderColor: C.cardLine },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  tile: { width: '47%', flexGrow: 1, backgroundColor: C.cream, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tname: { fontSize: 12.5, color: C.inkSoft, fontWeight: '700', flex: 1 },
  tval: { fontSize: 24, fontWeight: '900', color: C.ink },
  tunit: { fontSize: 12, fontWeight: '700', color: C.inkMute },
  medals: { flexDirection: 'row', gap: 6, marginTop: 12 },
  medal: { flex: 1, alignItems: 'center', gap: 6 },
  ring: { width: 50, height: 50, borderRadius: 25, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cream },
  mlab: { fontSize: 12, fontWeight: '700', color: C.ink, textAlign: 'center' },
  rec: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.cardLine },
  rd: { width: 52, fontSize: 13, color: C.inkMute },
  rn: { flex: 1, fontSize: 15, fontWeight: '700', color: C.ink },
  rv: { fontSize: 14, color: C.inkSoft, fontWeight: '700' },
});
