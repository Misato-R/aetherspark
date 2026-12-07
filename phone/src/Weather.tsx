import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { DAY_NAMES, todayIdx, type Wx } from './mind/plan';
import { useTr } from './store';
import { C, F, themed } from './theme';

/** A small text sign for a WMO weather code (used inside text pills). */
export function wxSign(code: number) {
  return code >= 95 ? '⚡' : code >= 71 && code <= 77 ? '❄' : code >= 85 && code <= 86 ? '❄' : code >= 51 ? '☂' : code >= 45 ? '≋' : code >= 3 ? '☁' : code >= 1 ? '⛅' : '☀';
}
const hm = (iso?: string) => (iso ? iso.slice(11, 16) : '--');

const SUN = '#F2C66D', SUN_LINE = '#D9A441', CLOUD = '#EEF2F5', CLOUD_LINE = '#8FA5B5', RAIN = C.blue;
const CLOUD_D = 'M7 17a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17.2 8.1 4.5 4.5 0 0 1 17 17z';
const RAYS = 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4';

/** A drawn weather icon for a WMO weather code. */
export function WxIcon({ code, size = 24 }: { code: number; size?: number }) {
  const kind = code >= 95 ? 'storm' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'snow' : code >= 51 ? 'rain' : code >= 45 ? 'fog' : code >= 3 ? 'cloud' : code >= 1 ? 'part' : 'sun';
  const line = { strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'sun' ? <><Circle cx={12} cy={12} r={4.4} fill={SUN} stroke={SUN_LINE} strokeWidth={1.5} /><Path d={RAYS} stroke={SUN_LINE} fill="none" {...line} /></> : null}
      {kind === 'part' ? <><Circle cx={8} cy={8} r={3.4} fill={SUN} stroke={SUN_LINE} strokeWidth={1.5} /><Path d="M8 1.8v1.4M1.8 8h1.4M3.6 3.6l1 1M12.4 3.6l-1 1" stroke={SUN_LINE} fill="none" {...line} /><Path d={CLOUD_D} fill={CLOUD} stroke={CLOUD_LINE} {...line} transform="translate(1.5 3)" /></> : null}
      {kind === 'cloud' ? <Path d={CLOUD_D} fill={CLOUD} stroke={CLOUD_LINE} {...line} transform="translate(0 1.5)" /> : null}
      {kind === 'fog' ? <Path d="M4 8h16M6 12h14M4 16h13" stroke={CLOUD_LINE} fill="none" {...line} strokeWidth={2} /> : null}
      {kind === 'rain' ? <><Path d={CLOUD_D} fill={CLOUD} stroke={CLOUD_LINE} {...line} transform="translate(0 -2.5)" /><Path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3" stroke={RAIN} fill="none" {...line} strokeWidth={2} /></> : null}
      {kind === 'snow' ? <><Path d={CLOUD_D} fill={CLOUD} stroke={CLOUD_LINE} {...line} transform="translate(0 -2.5)" /><Circle cx={8} cy={19} r={1.2} fill={RAIN} /><Circle cx={12} cy={20.5} r={1.2} fill={RAIN} /><Circle cx={16} cy={19} r={1.2} fill={RAIN} /></> : null}
      {kind === 'storm' ? <><Path d={CLOUD_D} fill={CLOUD} stroke={CLOUD_LINE} {...line} transform="translate(0 -2.5)" /><Path d="M13 14.5l-3 4h3l-1.5 3.5" stroke={SUN_LINE} fill="none" {...line} strokeWidth={2} /></> : null}
    </Svg>
  );
}

type Stat = 'feels' | 'range' | 'rain' | 'wind' | 'humid' | 'uv' | 'rise' | 'set';
const STAT: Record<Stat, { d: string; dot?: [number, number, number]; color: string }> = themed(() => ({
  feels: { d: 'M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z', dot: [12, 17, 1.7], color: C.coralDeep },
  range: { d: 'M8 19V5.5M5 8.5l3-3 3 3M16 5v13.5M13 15.5l3 3 3-3', color: C.leaf },
  rain: { d: 'M3 12a9 9 0 0 1 18 0zM12 12v6.5a2 2 0 0 0 4 0M12 3V2', color: C.blueDeep },
  wind: { d: 'M3 9h10a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h6', color: C.leaf },
  humid: { d: 'M12 3.5c3 3.6 5.5 6.6 5.5 9.8a5.5 5.5 0 0 1-11 0c0-3.2 2.5-6.2 5.5-9.8z', color: C.blueDeep },
  uv: { d: `M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z${RAYS}`, color: SUN_LINE },
  rise: { d: 'M3 19h18M7 19a5 5 0 0 1 10 0M12 10V4M9.5 6.5L12 4l2.5 2.5M4 14l1.6 1M20 14l-1.6 1', color: SUN_LINE },
  set: { d: 'M3 19h18M7 19a5 5 0 0 1 10 0M12 4v6M9.5 7.5L12 10l2.5-2.5M4 14l1.6 1M20 14l-1.6 1', color: C.coralDeep },
}));
function StatIcon({ k, size = 28 }: { k: Stat; size?: number }) {
  const i = STAT[k];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={i.d} stroke={i.color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {i.dot ? <Circle cx={i.dot[0]} cy={i.dot[1]} r={i.dot[2]} fill={i.color} /> : null}
    </Svg>
  );
}

/** Today's weather in detail and the days ahead. Shown when the weather at the top of a page is tapped. */
export function WeatherDetail({ wx, L }: { wx: Wx; L: 0 | 1 }) {
  const tr = useTr();
  const t = wx.daily[0];
  const cells: [Stat, string, string][] = [
    ['feels', tr('体感', 'Feels like'), wx.feels === undefined ? '--' : `${wx.feels}°`],
    ['range', tr('最低 / 最高', 'Low / high'), t ? `${t.min}° / ${t.max}°` : '--'],
    ['rain', tr('降水概率', 'Rain'), t?.rain === undefined ? '--' : `${t.rain}%`],
    ['wind', tr('风速', 'Wind'), wx.wind === undefined ? '--' : `${wx.wind} km/h`],
    ['humid', tr('湿度', 'Humidity'), wx.humid === undefined ? '--' : `${wx.humid}%`],
    ['uv', tr('紫外线', 'UV index'), t?.uv === undefined ? '--' : `${t.uv}`],
    ['rise', tr('日出', 'Sunrise'), hm(t?.rise)],
    ['set', tr('日落', 'Sunset'), hm(t?.set)],
  ];
  const lo = Math.min(...wx.daily.map((d) => d.min)), hi = Math.max(...wx.daily.map((d) => d.max));
  const span = Math.max(1, hi - lo);
  return (
    <View style={{ gap: 14 }}>
      <View style={s.line} />
      <View style={s.grid}>
        {cells.map(([k, label, v]) => (
          <View key={k} style={s.cell}>
            <StatIcon k={k} />
            <Text style={s.val} numberOfLines={1}>{v}</Text>
            <Text style={s.label} numberOfLines={1}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={s.line} />
      <View style={{ gap: 12 }}>
        {wx.daily.map((d, i) => (
          <View key={i} style={s.day}>
            <Text style={[s.dname, i > 0 && { fontWeight: '600', color: C.inkSoft }]}>{i === 0 ? tr('今天', 'Today') : i === 1 ? tr('明天', 'Tomorrow') : DAY_NAMES[(todayIdx() + i) % 7][L]}</Text>
            <WxIcon code={d.code} size={24} />
            <View style={s.rain}>
              {d.rain === undefined ? null : <><StatIcon k="humid" size={12} /><Text style={s.rainText}>{`${d.rain}%`}</Text></>}
            </View>
            <Text style={s.lo}>{d.min}°</Text>
            <View style={s.track}><View style={[s.fill, { left: `${((d.min - lo) / span) * 100}%`, right: `${((hi - d.max) / span) * 100}%` }]} /></View>
            <Text style={s.hi}>{d.max}°</Text>
          </View>
        ))}
      </View>
      <Text style={[F.small, { color: C.inkMute }]}>{tr('水滴旁的数字是当天的降水概率。数据来自 Open-Meteo，只用到城市。', 'The number by the drop is the chance of rain that day. Data from Open-Meteo, city only.')}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  line: { height: 1, backgroundColor: C.cardLine },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  cell: { width: '25%', alignItems: 'center', gap: 3 },
  val: { fontSize: 15, fontWeight: '800', color: C.ink, marginTop: 2 },
  label: { fontSize: 11, color: C.inkMute },
  day: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dname: { width: 44, fontSize: 14, fontWeight: '800', color: C.ink },
  rain: { width: 50, flexDirection: 'row', alignItems: 'center', gap: 3 },
  rainText: { fontSize: 12, color: C.blueDeep, fontWeight: '600' },
  lo: { width: 28, fontSize: 13, color: C.inkSoft, textAlign: 'right' },
  hi: { width: 30, fontSize: 13, fontWeight: '800', color: C.ink },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.leafPale },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3, backgroundColor: C.leafBtn },
}));
