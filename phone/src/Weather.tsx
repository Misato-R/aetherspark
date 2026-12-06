import { StyleSheet, Text, View } from 'react-native';
import { DAY_NAMES, todayIdx, wxWord, type Wx } from './mind/plan';
import { useTr } from './store';
import { C, F } from './theme';

/** A small sign for a WMO weather code. */
export function wxSign(code: number) {
  return code >= 95 ? '⚡' : code >= 71 && code <= 77 ? '❄' : code >= 85 && code <= 86 ? '❄' : code >= 51 ? '☂' : code >= 45 ? '≋' : code >= 3 ? '☁' : code >= 1 ? '⛅' : '☀';
}
const hm = (iso?: string) => (iso ? iso.slice(11, 16) : '--');

/** Today's weather in detail and the days ahead. Shown when the weather at the top of a page is tapped. */
export function WeatherDetail({ wx, L }: { wx: Wx; L: 0 | 1 }) {
  const tr = useTr();
  const t = wx.daily[0];
  const cells: [string, string][] = [
    [tr('体感', 'Feels like'), wx.feels === undefined ? '--' : `${wx.feels}°`],
    [tr('低 / 高', 'Low / high'), t ? `${t.min}° / ${t.max}°` : '--'],
    [tr('降水概率', 'Chance of rain'), t?.rain === undefined ? '--' : `${t.rain}%`],
    [tr('风', 'Wind'), wx.wind === undefined ? '--' : `${wx.wind} km/h`],
    [tr('湿度', 'Humidity'), wx.humid === undefined ? '--' : `${wx.humid}%`],
    [tr('紫外线', 'UV index'), t?.uv === undefined ? '--' : `${t.uv}`],
    [tr('日出', 'Sunrise'), hm(t?.rise)],
    [tr('日落', 'Sunset'), hm(t?.set)],
  ];
  const lo = Math.min(...wx.daily.map((d) => d.min)), hi = Math.max(...wx.daily.map((d) => d.max));
  const span = Math.max(1, hi - lo);
  return (
    <View style={{ gap: 10 }}>
      <View style={s.grid}>
        {cells.map(([k, v]) => (
          <View key={k} style={s.cell}>
            <Text style={F.small}>{k}</Text>
            <Text style={s.val}>{v}</Text>
          </View>
        ))}
      </View>
      <Text style={s.h}>{tr('接下来几天', 'The days ahead')}</Text>
      <View>
        {wx.daily.map((d, i) => (
          <View key={i} style={[s.day, i === wx.daily.length - 1 && { borderBottomWidth: 0 }]}>
            <Text style={s.dname}>{i === 0 ? tr('今天', 'Today') : i === 1 ? tr('明天', 'Tomorrow') : DAY_NAMES[(todayIdx() + i) % 7][L]}</Text>
            <Text style={s.sign}>{wxSign(d.code)}</Text>
            <Text style={[F.small, { width: 62 }]} numberOfLines={1}>{wxWord(d.code)[L]}</Text>
            <Text style={[F.small, { width: 36, color: C.blueDeep, textAlign: 'right' }]}>{d.rain === undefined ? '' : `${d.rain}%`}</Text>
            <Text style={s.lo}>{d.min}°</Text>
            <View style={s.track}><View style={[s.fill, { left: `${((d.min - lo) / span) * 100}%`, right: `${((hi - d.max) / span) * 100}%` }]} /></View>
            <Text style={s.hi}>{d.max}°</Text>
          </View>
        ))}
      </View>
      <Text style={[F.small, { color: C.inkMute }]}>{tr('百分比是当天的降水概率。数据来自 Open-Meteo，只用到城市。', 'The percentage is the chance of rain that day. Data from Open-Meteo, city only.')}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '23%', flexGrow: 1, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 12, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine },
  val: { fontSize: 15, fontWeight: '800', color: C.ink, marginTop: 2 },
  h: { fontSize: 13, fontWeight: '800', color: C.leaf },
  day: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.cardLine },
  dname: { width: 44, fontSize: 14, fontWeight: '800', color: C.ink },
  sign: { width: 22, fontSize: 16, textAlign: 'center', color: C.ink },
  lo: { width: 30, fontSize: 13, color: C.inkSoft, textAlign: 'right' },
  hi: { width: 30, fontSize: 13, fontWeight: '800', color: C.ink },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.leafPale },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3, backgroundColor: C.leafBtn },
});
