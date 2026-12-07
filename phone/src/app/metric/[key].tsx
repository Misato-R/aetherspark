import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chart } from '../../Chart';
import { COMPANIONS } from '../../lore';
import { agg, before, dayLabel, fmt, metric, palWords, series } from '../../mind/stats';
import { useApp, useTr } from '../../store';
import { C, F, themed } from '../../theme';
import { Card, Page, Sky, Tag, TopBar } from '../../ui';

/** One metric in detail (ported from Unity's PageMetric): 7 or 30 days, tap a day, how to read it, the companion's word. */
export default function MetricScreen() {
  const tr = useTr();
  const { key } = useLocalSearchParams<{ key: string }>();
  const { lang, active, sessions } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const m = metric(key ?? 'active');
  const c = COMPANIONS[active];
  const [n, setN] = useState(7);
  const [pick, setPick] = useState(-1);
  const { a, b } = series(m, n, sessions);
  const val = agg(m, a), prev = before(m, n, sessions);
  const diff = prev > 0 ? Math.round(((val - prev) / prev) * 100) : null;
  const span = n === 7 ? tr('近 7 天', 'Last 7 days') : tr('近 30 天', 'Last 30 days');
  const unit = m.unit[L] ? ` ${m.unit[L]}` : '';
  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('数据', 'Data')} title={m.n[L]} right={m.real ? undefined : <Tag label={tr('示例数据', 'Sample data')} color={C.bluePale} />} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, gap: 14, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 4 }}>
            <Text style={s.big}>{fmt(val, m.fmt)}<Text style={s.unit}>{unit}</Text></Text>
            <Text style={F.small}>{span}{m.agg === 'sum' ? tr('合计', ', total') : tr('日均', ', daily average')}{diff === null ? '' : tr(`，比之前 ${diff >= 0 ? '+' : ''}${diff}%`, `, ${diff >= 0 ? '+' : ''}${diff}% on before`)}</Text>
          </View>
          <Card>
            <View style={s.seg}>
              {[7, 30].map((d) => (
                <Pressable key={d} onPress={() => { setN(d); setPick(-1); }} style={[s.segBtn, n === d && s.segOn]}>
                  <Text style={[s.segText, n === d && { color: C.white }]}>{d === 7 ? tr('近 7 天', '7 days') : tr('近 30 天', '30 days')}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ marginTop: 16 }}>
              <Chart a={a} b={b} kind={m.kind} color={m.color} target={m.target} band={m.band} pick={pick} onPick={setPick} labels={a.map((_, i) => dayLabel(i, n, L))} />
            </View>
            <Text style={[F.small, { marginTop: 10 }]}>{pick >= 0
              ? `${dayLabel(pick, n, L, true)}${tr('：', ': ')}${fmt(a[pick], m.fmt)}${unit}${b ? tr(`，全天平均 ${fmt(b[pick], 0)}`, `, daily average ${fmt(b[pick], 0)}`) : ''}`
              : tr('点一下柱子或圆点看当天的数。', 'Tap a bar or dot to see that day.')}</Text>
          </Card>
          <Card>
            <Text style={F.h3}>{tr('怎么看', 'Reading it')}</Text>
            <Text style={[F.body, { marginTop: 6 }]}>{m.read[L]}</Text>
          </Card>
          <Card glow>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Image source={c.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 6 }}>
                <Tag label={c.name[L]} color={c.tag} />
                <Text style={F.body}>{palWords(m, n, sessions)[L]}</Text>
              </View>
            </View>
          </Card>
          <Text style={[F.small, { color: C.inkMute, textAlign: 'center' }]}>{m.real
            ? tr('这些数字来自你在这台手机上完成或记下的运动，只留在这台设备上。', 'These numbers come from the activities you finished or logged on this phone, and stay on this device.')
            : tr('现在显示的是示例数据：还没有接入能提供它的手表或手环。接入并得到你允许后，这里会换成你自己的数据。这些不是医疗诊断。', 'These are sample numbers: no watch or band provides this yet. Once one is connected and you allow it, your own data appears here. This is not a medical diagnosis.')}</Text>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  big: { fontSize: 40, fontWeight: '900', color: C.ink },
  unit: { fontSize: 16, fontWeight: '700', color: C.inkSoft },
  seg: { flexDirection: 'row', backgroundColor: C.cream, borderRadius: 14, padding: 4, gap: 4 },
  segBtn: { flex: 1, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.leafBtn },
  segText: { fontSize: 14, fontWeight: '800', color: C.inkSoft },
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine },
}));
