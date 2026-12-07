import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconBack, IconClose } from './icons';
import { C, F, R, TONE, type Tone, themed, themeMode } from './theme';

export function Sky({ children, night, style }: { children: ReactNode; night?: boolean; style?: StyleProp<ViewStyle> }) {
  const colors = night ? (['#1C2030', '#262A39', '#36303F'] as const) : ([C.skyTop, C.skyMid, C.skyLow] as const);
  return (
    <LinearGradient colors={colors} locations={[0, 0.45, 1]} style={[{ flex: 1 }, style]}>
      <StatusBar style={night || themeMode() === 'night' ? 'light' : 'dark'} />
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
export function TopBar({ title, back, close, right, dark, onBack }: { title?: string; back?: string; close?: boolean; right?: ReactNode; dark?: boolean; onBack?: () => void }) {
  const ink = dark ? C.white : C.ink;
  const go = () => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={s.top}>
      {dark ? (
        <Pressable onPress={go} hitSlop={12} style={[s.topBtn, { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)' }]}>
          {close ? <IconClose size={18} color={ink} /> : <IconBack size={18} color={ink} />}
          {back ? <Text style={[s.topBtnText, { color: ink }]}>{back}</Text> : null}
        </Pressable>
      ) : (
        <Raised bg={C.card} edge={TONE.white.deep} radius={13} depth={4} onPress={go} hitSlop={12} face={s.topBtn}>
          {close ? <IconClose size={18} color={ink} /> : <IconBack size={18} color={ink} />}
          {back ? <Text style={[s.topBtnText, { color: ink }]}>{back}</Text> : null}
        </Raised>
      )}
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

/**
 * The raised, game-style button body (V2 look, V4 colours): a face sitting on a darker edge. Pressing sinks the face
 * into the edge. Use it for anything tappable that should feel like a real button; `Btn` is the labelled version.
 */
export function Raised({
  children, bg, edge, radius = R.btn, depth = 6, onPress, disabled, style, face, shine = true, haptic = true, hitSlop,
}: {
  children: ReactNode; bg: string; edge: string; radius?: number; depth?: number; onPress?: () => void; disabled?: boolean;
  style?: StyleProp<ViewStyle>; face?: StyleProp<ViewStyle>; shine?: boolean; haptic?: boolean; hitSlop?: number;
}) {
  return (
    <Pressable
      disabled={disabled || !onPress}
      hitSlop={hitSlop}
      onPress={() => { if (haptic) Haptics.selectionAsync().catch(() => {}); onPress?.(); }}
      style={[disabled && { opacity: 0.45 }, style]}
    >
      {({ pressed }) => (
        <View style={[{ borderRadius: radius, backgroundColor: edge }, pressed ? { marginTop: depth - 2, paddingBottom: 2 } : { paddingBottom: depth }]}>
          <View style={[{ borderRadius: radius, backgroundColor: bg, borderWidth: 2, borderColor: edge, overflow: 'hidden' }, face]}>
            {shine && <View pointerEvents="none" style={[s.shine, { borderRadius: Math.max(0, radius - 2) }]} />}
            {children}
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function Btn({
  label, tone = 'yellow', onPress, icon, style, small, disabled,
}: {
  label: string; tone?: Tone; onPress?: () => void; icon?: ReactNode;
  style?: StyleProp<ViewStyle>; small?: boolean; disabled?: boolean;
}) {
  const t = TONE[tone];
  const light = t.text === C.white;
  return (
    <Raised bg={t.bg} edge={t.deep} radius={small ? 14 : R.btn} depth={small ? 5 : 6} onPress={onPress} disabled={disabled} style={style}
      face={[s.btn, small && s.btnSmall]}>
      {icon}
      <Text style={[s.btnText, small && { fontSize: 14 }, { color: t.text }, light && s.btnTextLight]}>{label}</Text>
    </Raised>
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
    <View style={[s.stat, { backgroundColor: t.bg, borderBottomColor: t.deep, borderColor: t.deep }]}>
      <Text style={[s.statValue, { color: t.text }]}>{value}</Text>
      <Text style={[s.statLabel, { color: t.text }]}>{label}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 10 },
  topBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 36, paddingHorizontal: 10, borderRadius: 12 },
  topBtnText: { fontSize: 14, fontWeight: '700' },
  card: {
    backgroundColor: C.card, borderRadius: R.card, padding: 16, borderWidth: 2, borderColor: C.cardLine,
    shadowColor: '#3D6FB0', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  cardGlow: { borderColor: C.yellowLine, borderWidth: 3, backgroundColor: C.cream },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: R.tag, borderBottomWidth: 3, borderBottomColor: 'rgba(0,0,0,0.13)' },
  tagText: { fontSize: 13, fontWeight: '900', color: '#29252C' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, paddingHorizontal: 16 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 10 },
  btnText: { fontSize: 16, fontWeight: '900', textAlign: 'center', letterSpacing: 0.3 },
  btnTextLight: { textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0 },
  shine: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderWidth: 1.5, borderTopWidth: 3, borderColor: 'rgba(255,255,255,0.26)' },
  bar: { height: 10, borderRadius: 5, backgroundColor: C.peach, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5 },
  pill: {
    backgroundColor: C.card, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 2, borderColor: C.cardLine, borderBottomWidth: 4, borderBottomColor: TONE.white.deep,
  },
  stat: { flex: 1, borderRadius: 16, paddingVertical: 12, alignItems: 'center', borderWidth: 2, borderBottomWidth: 6 },
  statValue: { fontSize: 24, fontWeight: '900' },
  statLabel: { fontSize: 11.5, fontWeight: '800', marginTop: 2 },
}));
