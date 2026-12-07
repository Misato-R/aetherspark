import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import { TRACE_ART } from './bond';
import { COMPANIONS, type CompanionId } from './lore';
import type { Guardian } from './store';
import { C, F, themed } from './theme';

/** Art for a companion as its owner sees it: before evolving, Lumi wears the guardian's trace. */
export function artOf(id: CompanionId, guardian: Guardian = 'kiri', evolved = true) {
  return id === 'lumi' && !evolved ? TRACE_ART[guardian] : COMPANIONS[id].art;
}

/**
 * A small 2D island (the 3D one is the Unity module): houses, the campfire and whoever lives there.
 * Used for a friend's island when visiting; `visitor` is your own companion coming along.
 */
export function Island({ companions, active, guardian, evolved, houses = 0, visitor, caption }: {
  companions: CompanionId[]; active?: CompanionId; guardian?: Guardian; evolved?: boolean; houses?: number;
  visitor?: { id: CompanionId; guardian: Guardian; evolved: boolean }; caption?: string;
}) {
  // After evolving, Lumi *is* the guardian, so it is not drawn twice.
  const who = companions.filter((id) => !(evolved && id === 'lumi')).slice(0, 4);
  const main = active && who.includes(active) ? active : who[0];
  const rest = who.filter((id) => id !== main);
  return (
    <View style={s.box}>
      <Svg width="100%" height="100%" viewBox="0 0 340 250" style={StyleSheet.absoluteFill} preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="340" height="250" fill="#CFE9F2" />
        <Ellipse cx="170" cy="182" rx="168" ry="62" fill="#F3E3B8" />
        <Ellipse cx="170" cy="172" rx="150" ry="52" fill="#9FD9A8" />
        <Ellipse cx="170" cy="166" rx="128" ry="40" fill="#BFE8C9" />
        {Array.from({ length: Math.min(3, houses) }).map((_, i) => {
          const x = [28, 268, 148][i], y = [100, 100, 82][i];
          return (
            <Path key={i} d={`M${x} ${y + 26} L${x + 22} ${y + 6} L${x + 44} ${y + 26} L${x + 44} ${y + 52} L${x} ${y + 52} Z`} fill={['#F6D7A8', '#F2B8A0', '#C9D6F2'][i]} stroke="#7A5C45" strokeWidth="2.5" strokeLinejoin="round" />
          );
        })}
        <Path d="M162 190 L178 190 L174 178 Q170 166 166 178 Z" fill="#F2A23C" />
        <Path d="M156 192 L184 192" stroke="#7A5C45" strokeWidth="4" strokeLinecap="round" />
      </Svg>
      {rest.map((id, i) => (
        <Image key={id} source={artOf(id, guardian, evolved)} style={[s.small, { left: i === 0 ? '21%' : '60%' }]} resizeMode="contain" />
      ))}
      {main && <Image source={artOf(main, guardian, evolved)} style={s.main} resizeMode="contain" />}
      {visitor && (
        <View style={s.visitor}>
          <Image source={artOf(visitor.id, visitor.guardian, visitor.evolved)} style={{ width: 54, height: 64 }} resizeMode="contain" />
        </View>
      )}
      {caption ? <Text style={s.cap}>{caption}</Text> : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  box: { height: 250, borderRadius: 24, overflow: 'hidden', borderWidth: 3, borderColor: C.white, backgroundColor: '#CFE9F2' },
  main: { position: 'absolute', width: 110, height: 130, left: '50%', marginLeft: -55, top: 62 },
  small: { position: 'absolute', width: 70, height: 84, top: 96 },
  visitor: { position: 'absolute', right: 14, bottom: 30 },
  cap: { ...F.small, position: 'absolute', bottom: 8, left: 0, right: 0, textAlign: 'center', color: C.ink, fontWeight: '700' },
}));
