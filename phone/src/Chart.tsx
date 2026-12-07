import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { C, themed } from './theme';

type Props = { a: number[]; b?: number[]; kind: 'bar' | 'line'; color: string; target?: number; band?: [number, number]; pick: number; onPick: (i: number) => void; labels: string[]; height?: number };

/** Bar or line chart for one metric. Tap a column to pick that day. Labels are thinned out when there are many days. */
export function Chart({ a, b, kind, color, target, band, pick, onPick, labels, height = 170 }: Props) {
  const [w, setW] = useState(0);
  const n = a.length;
  const all = [...a, ...(b ?? []), ...(target ? [target] : []), ...(band ?? [])];
  const hi = Math.max(1, ...all), lo0 = Math.min(...all);
  const top = kind === 'bar' ? hi * 1.12 : hi + (hi - lo0) * 0.15 + 1;
  const bot = kind === 'bar' ? 0 : Math.max(0, lo0 - (hi - lo0) * 0.15 - 1);
  const y = (v: number) => height - ((v - bot) / (top - bot)) * height;
  const col = w / Math.max(1, n);
  const x = (i: number) => (i + 0.5) * col;
  const bw = Math.max(3, Math.min(26, col * 0.58));
  const step = n > 10 ? 5 : 1;
  return (
    <View>
      <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? (
          <Svg width={w} height={height}>
            {band ? <Rect x={0} y={y(band[1])} width={w} height={y(band[0]) - y(band[1])} fill={C.leafPale} /> : null}
            <Line x1={0} y1={height - 0.5} x2={w} y2={height - 0.5} stroke={C.cardLine} strokeWidth={1} />
            {pick >= 0 ? <Rect x={pick * col} y={0} width={col} height={height} fill={C.cream} /> : null}
            {kind === 'bar' ? a.map((v, i) => (v > 0 ? <Rect key={i} x={x(i) - bw / 2} y={y(v)} width={bw} height={Math.max(2, height - y(v))} rx={Math.min(bw / 2, 7)} fill={color} opacity={pick < 0 || pick === i ? 1 : 0.45} />
              : <Rect key={i} x={x(i) - bw / 2} y={height - 3} width={bw} height={3} rx={1.5} fill={C.cardLine} />)) : null}
            {kind === 'line' ? <>
              <Path d={a.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              {n <= 10 ? a.map((v, i) => <Circle key={i} cx={x(i)} cy={y(v)} r={pick === i ? 5 : 3.5} fill={C.card} stroke={color} strokeWidth={2} />) : null}
              {b ? b.map((v, i) => <Circle key={`b${i}`} cx={x(i)} cy={y(v)} r={n > 10 ? 2.2 : pick === i ? 5 : 3.5} fill={C.tag} />) : null}
            </> : null}
            {target ? <Line x1={0} y1={y(target)} x2={w} y2={y(target)} stroke={C.inkMute} strokeWidth={1.2} strokeDasharray="5 5" /> : null}
          </Svg>
        ) : null}
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
          {a.map((_, i) => <Pressable key={i} style={{ flex: 1 }} onPress={() => onPick(pick === i ? -1 : i)} />)}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 6 }}>
        {labels.map((l, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', overflow: 'visible' }}>
            {(n - 1 - i) % step === 0 ? <Text numberOfLines={1} style={[s.axis, { width: 40 }, pick === i && { color: C.ink, fontWeight: '800' }]}>{l}</Text> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** A tiny trend line for a tile. */
export function Spark({ a, color, w = 64, h = 22 }: { a: number[]; color: string; w?: number; h?: number }) {
  const hi = Math.max(...a), lo = Math.min(...a), span = hi - lo || 1;
  const d = a.map((v, i) => `${i ? 'L' : 'M'}${2 + (i * (w - 4)) / Math.max(1, a.length - 1)} ${h - 3 - ((v - lo) / span) * (h - 6)}`).join(' ');
  return <Svg width={w} height={h}><Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

const s = themed(() => StyleSheet.create({ axis: { fontSize: 11, color: C.inkMute, textAlign: 'center' } }));
