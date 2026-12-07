import { themed } from './theme';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { MAP, type P } from './mind/campus';

/**
 * The adventure map: the real campus drawn like a page of a field notebook. Everything on it is real map data
 * (see mind/campus.ts); only the colours are ours. The whole campus is a handful of big paths that never change,
 * so moving the view only changes the viewBox.
 */
const poly = (ps: P[][]) => ps.map((p) => `M${p.map((q) => `${q[0]} ${q[1]}`).join('L')}Z`).join('');
const lines = (ps: P[][]) => ps.map((p) => `M${p.map((q) => `${q[0]} ${q[1]}`).join('L')}`).join('');
export const linePath = (p: P[]) => (p.length ? `M${p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L')}` : '');

const Base = memo(function Base() {
  const d = useMemo(() => ({
    green: poly(MAP.green), wood: poly(MAP.wood), water: poly(MAP.water), rivers: lines(MAP.rivers.map((r) => r.p)), buildings: poly(MAP.buildings),
    big: lines(MAP.roads.filter((r) => r.w >= 3).map((r) => r.p)), small: lines(MAP.roads.filter((r) => r.w < 3).map((r) => r.p)), paths: lines(MAP.paths), steps: lines(MAP.steps),
  }), []);
  const [x0, y0, x1, y1] = MAP.bounds;
  return (
    <G>
      <Path d={`M${x0 - 400} ${y0 - 400}H${x1 + 400}V${y1 + 400}H${x0 - 400}Z`} fill="#F6EBCF" />
      <Path d={d.green} fill="#D3E8AE" />
      <Path d={d.wood} fill="#A9D48C" />
      <Path d={d.water} fill="#A8DCEB" stroke="#7FC4D8" strokeWidth={1.5} />
      <Path d={d.rivers} stroke="#A8DCEB" strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d.big} stroke="#D8C39A" strokeWidth={13} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d.small} stroke="#D8C39A" strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d.big} stroke="#FFFDF4" strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d.small} stroke="#FFFDF4" strokeWidth={6.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d.paths} stroke="#E3CFA2" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d.steps} stroke="#B8946A" strokeWidth={3.4} fill="none" strokeDasharray="1.5 2.5" />
      <Path d={d.buildings} fill="#EAD6B2" stroke="#C4A77B" strokeWidth={1.2} strokeLinejoin="round" />
    </G>
  );
});

export type Pin = { id: string; p: P; node: ReactNode; size?: number; z?: number };
type Props = {
  /** Centre of the view and how many metres wide it is. */
  cx: number; cy: number; span: number;
  route?: P[]; walked?: P[]; me?: P; pins?: Pin[]; labels?: { p: P; text: string }[];
  style?: StyleProp<ViewStyle>; children?: ReactNode;
};
export function CampusMap({ cx, cy, span, route, walked, me, pins, labels, style, children }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const k = size.w / span, spanH = size.w ? (size.h / size.w) * span : span;
  const at = (p: P): [number, number] => [(p[0] - cx) * k + size.w / 2, (p[1] - cy) * k + size.h / 2];
  const rd = useMemo(() => linePath(route ?? []), [route]);
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#F6EBCF' }, style]} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size.w > 0 ? (
        <Svg width={size.w} height={size.h} viewBox={`${cx - span / 2} ${cy - spanH / 2} ${span} ${spanH}`}>
          <Base />
          {rd ? <Path d={rd} stroke="#E8505B" strokeWidth={Math.max(2.2, 3.2 / k)} strokeDasharray={`${7 / k} ${6 / k}`} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          {walked && walked.length > 1 ? <Path d={linePath(walked)} stroke="#3F8F6B" strokeWidth={Math.max(2.6, 4 / k)} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          {me ? <><Circle cx={me[0]} cy={me[1]} r={11 / k} fill="rgba(63,143,107,0.22)" /><Circle cx={me[0]} cy={me[1]} r={5 / k} fill="#3F8F6B" stroke="#fff" strokeWidth={1.6 / k} /></> : null}
        </Svg>
      ) : null}
      {size.w > 0 ? labels?.map((l) => { const [x, y] = at(l.p); return <Text key={l.text} style={[s.label, { left: x - 70, top: y - 8 }]} numberOfLines={1}>{l.text}</Text>; }) : null}
      {size.w > 0 ? pins?.map((pin) => { const [x, y] = at(pin.p), z = pin.size ?? 34; return <View key={pin.id} pointerEvents="none" style={[s.pin, { left: x - z / 2, top: y - z / 2, width: z, height: z, zIndex: pin.z ?? 1 }]}>{pin.node}</View>; }) : null}
      {children}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  label: { position: 'absolute', width: 140, textAlign: 'center', fontSize: 10.5, fontWeight: '800', color: '#7A5E3A', textShadowColor: '#FFF8E6', textShadowRadius: 3 },
  pin: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
}));
