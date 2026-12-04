import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconBack, IconClose } from './icons';
import { C, F, R, TONE, type Tone } from './theme';

export function Sky({ children, night, style }: { children: ReactNode; night?: boolean; style?: StyleProp<ViewStyle> }) {
  const colors = night ? (['#1C2030', '#262A39', '#36303F'] as const) : ([C.skyTop, C.skyMid, C.skyLow] as const);
  return (
    <LinearGradient colors={colors} locations={[0, 0.45, 1]} style={[{ flex: 1 }, style]}>
      <StatusBar style={night ? 'light' : 'dark'} />
      {children}
    </LinearGradient>
  );
}

/** Screen padding that respects the status bar; bottom leaves room for the tab bar. */
export function Page({ children, tabs = true }: { children: ReactNode; tabs?: boolean }) {
  const ins = useSafeAreaInsets();
  return <View style={{ flex: 1, paddingTop: ins.top + 8, paddingBottom: tabs ? 0 : ins.bottom + 12 }}>{children}</View>;
}

/**
 * One back/close bar for every pushed screen (test: a tester closed a dialog and left the app, "where is back?").
 * Same place, same look everywhere; the label says where it goes.
 */
export function TopBar({ title, back, close, right, dark }: { title?: string; back?: string; close?: boolean; right?: ReactNode; dark?: boolean }) {
  const ink = dark ? C.white : C.ink;
  const go = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={s.top}>
      <Pressable onPress={go} hitSlop={12} style={[s.topBtn, dark && { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.2)' }]}>
        {close ? <IconClose size={18} color={ink} /> : <IconBack size={18} color={ink} />}
        {back ? <Text style={[s.topBtnText, { color: ink }]}>{back}</Text> : null}
      </Pressable>
      {title ? <Text style={[F.h2, { color: ink, flex: 1 }]} numberOfLines={1}>{title}</Text> : <View style={{ flex: 1 }} />}
      {right}
    </View>
  );
}

export function Card({ children, style, glow }: { children: ReactNode; style?: StyleProp<ViewStyle>; glow?: boolean }) {
  return <View style={[s.card, glow && s.cardGlow, style]}>{children}</View>;
}

export function Tag({ label, color = C.tagLumi }: { label: string; color?: string }) {
  return (
    <View style={[s.tag, { backgroundColor: color }]}>
      <Text style={s.tagText}>{label}</Text>
    </View>
  );
}

export function Btn({
  label, tone = 'yellow', onPress, icon, style, small, disabled,
}: {
  label: string; tone?: Tone; onPress?: () => void; icon?: ReactNode;
  style?: StyleProp<ViewStyle>; small?: boolean; disabled?: boolean;
}) {
  const t = TONE[tone];
  return (
    <Pressable
      disabled={disabled}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress?.(); }}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: t.bg, borderBottomColor: t.edge, borderColor: tone === 'white' ? C.cardLine : t.edge },
        pressed && { transform: [{ translateY: 3 }], borderBottomWidth: 2 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {icon}
      <Text style={[s.btnText, small && { fontSize: 14 }, { color: t.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Dots({ n, of = 7, color = C.yellow }: { n: number; of?: number; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: of }, (_, i) => (
        <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i < n ? color : C.cardLine }} />
      ))}
    </View>
  );
}

export function Bar({ value, color = C.green }: { value: number; color?: string }) {
  return (
    <View style={s.bar}>
      <View style={[s.barFill, { width: `${Math.max(4, Math.min(100, value * 100))}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Pill({ label }: { label: string }) {
  return (
    <View style={s.pill}>
      <Text style={[F.small, { color: C.ink, fontWeight: '800' }]}>{label}</Text>
    </View>
  );
}

export function Stat({ value, label, tone }: { value: string; label: string; tone: Tone }) {
  const t = TONE[tone];
  return (
    <View style={[s.stat, { backgroundColor: t.bg, borderBottomColor: t.edge, borderColor: t.edge }]}>
      <Text style={[s.statValue, { color: t.text }]}>{value}</Text>
      <Text style={[s.statLabel, { color: t.text }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 10 },
  topBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 2, height: 38, paddingHorizontal: 10, borderRadius: 12,
    backgroundColor: C.white, borderWidth: 1.5, borderColor: C.cardLine,
  },
  topBtnText: { fontSize: 14, fontWeight: '700' },
  card: {
    backgroundColor: C.card, borderRadius: R.card, padding: 16, borderWidth: 2, borderColor: C.cardLine,
    shadowColor: '#3D6FB0', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  cardGlow: { borderColor: C.yellowLine, borderWidth: 3, backgroundColor: C.cream },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: R.tag },
  tagText: { fontSize: 13, fontWeight: '900', color: C.ink },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, paddingHorizontal: 16, borderRadius: R.btn, borderWidth: 1.5, borderBottomWidth: 4,
  },
  btnSmall: { paddingVertical: 9, paddingHorizontal: 12, borderBottomWidth: 3 },
  btnText: { fontSize: 16, fontWeight: '900', textAlign: 'center' },
  bar: { height: 10, borderRadius: 5, backgroundColor: '#FFEEDB', overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5 },
  pill: {
    backgroundColor: C.white, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 2, borderColor: C.cardLine,
  },
  stat: { flex: 1, borderRadius: 16, paddingVertical: 12, alignItems: 'center', borderWidth: 1.5, borderBottomWidth: 4 },
  statValue: { fontSize: 24, fontWeight: '900' },
  statLabel: { fontSize: 11.5, fontWeight: '800', marginTop: 2 },
});
