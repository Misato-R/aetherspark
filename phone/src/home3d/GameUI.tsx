import { themed } from '../theme';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';

/**
 * The island's own look: a cosy game interface (paper panels with a thick wooden edge, a nameplate that sticks out
 * of the top, round chunky buttons, price tags). Only the island pages use it; the rest of the app stays calm.
 */
export const G = {
  paper: '#FFF8E6', paperDeep: '#F6E9C8', edge: '#B98F5E', edgeDeep: '#8F6B43', ink: '#5A4632', inkSoft: '#8C7658',
  leaf: '#5DB98A', leafDeep: '#3F8F6B', sun: '#FFC94D', sunDeep: '#DE9E1F', coral: '#F08A6E', coralDeep: '#C9624A',
  sky: '#7CC4E8', skyDeep: '#4C9BC4', off: '#E6DCC6', offDeep: '#C9BCA0',
};

/** A button with a thick lower lip that sinks when pressed. */
export function GameBtn({ label, onPress, tone = 'leaf', disabled, small, style, icon }: {
  label: string; onPress?: () => void; tone?: 'leaf' | 'sun' | 'paper' | 'coral'; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>; icon?: string;
}) {
  const down = useSharedValue(0);
  const top = disabled ? G.off : tone === 'leaf' ? G.leaf : tone === 'sun' ? G.sun : tone === 'coral' ? G.coral : '#FFFFFF';
  const lip = disabled ? G.offDeep : tone === 'leaf' ? G.leafDeep : tone === 'sun' ? G.sunDeep : tone === 'coral' ? G.coralDeep : G.edge;
  const col = disabled ? G.inkSoft : tone === 'leaf' || tone === 'coral' ? '#FFFFFF' : G.ink;
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * 4 }] }));
  return (
    <Pressable disabled={disabled} style={style}
      onPressIn={() => down.set(withTiming(1, { duration: 60 }))} onPressOut={() => down.set(withSpring(0, { damping: 9, stiffness: 300 }))}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress?.(); }}>
      <View style={[s.btnLip, { backgroundColor: lip, borderRadius: small ? 16 : 20 }]}>
        <Animated.View style={[s.btnTop, { backgroundColor: top, borderRadius: small ? 16 : 20, paddingVertical: small ? 8 : 12, borderColor: lip }, st]}>
          <Text style={{ color: col, fontWeight: '900', fontSize: small ? 14 : 16 }} numberOfLines={1}>{icon ? `${icon} ` : ''}{label}</Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** A round tool button for the edge of the screen. */
export function RoundBtn({ label, onPress, wide }: { label: string; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }} style={({ pressed }) => [s.round, wide && { width: 'auto', paddingHorizontal: 12 }, pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 2 }]}>
      <Text style={{ fontSize: label.length > 1 ? 13 : 20, fontWeight: '900', color: G.ink }}>{label}</Text>
    </Pressable>
  );
}

/** What the user owns, as three little pouches at the top of the screen. */
export function Wallet({ sparks, wood, stone }: { sparks: number; wood: number; stone: number }) {
  const one = (icon: string, n: number, bg: string) => (
    <View style={s.pouch}><View style={[s.pouchIcon, { backgroundColor: bg }]}><Text style={{ fontSize: 13 }}>{icon}</Text></View><Text style={s.pouchText}>{n}</Text></View>
  );
  return <View style={{ flexDirection: 'row', gap: 6 }}>{one('✦', sparks, G.sun)}{one('🪵', wood, '#E8C9A0')}{one('🪨', stone, '#D9DDE3')}</View>;
}

/** A paper panel with a wooden edge and a nameplate that sticks out of the top. */
export function Panel({ title, tone = G.leaf, onClose, closeLabel = '✕', children, style, k }: {
  title: string; tone?: string; onClose?: () => void; closeLabel?: string; children: ReactNode; style?: StyleProp<ViewStyle>; k?: string;
}) {
  return (
    <Animated.View key={k} entering={FadeInDown.springify().damping(14).stiffness(180)} style={[s.panelLip, style]}>
      <View style={s.panel}>
        <View style={[s.plate, { backgroundColor: tone }]}><Text style={s.plateText} numberOfLines={1}>{title}</Text></View>
        {onClose ? <Pressable onPress={onClose} hitSlop={12} style={s.close}><Text style={s.closeText}>{closeLabel}</Text></Pressable> : null}
        <View style={{ marginTop: 14 }}>{children}</View>
      </View>
    </Animated.View>
  );
}

/** The keeper of a place talking: a face and a speech bubble with a little tail. */
export function Talk({ face, name, text }: { face: ImageSourcePropType; name: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
      <View style={s.faceRing}><Image source={face} style={{ width: 44, height: 44 }} resizeMode="contain" /></View>
      <View style={{ flex: 1 }}>
        <View style={s.bubble}>
          <Text style={s.bubbleName}>{name}</Text>
          <Animated.Text key={text} entering={FadeInDown.duration(180)} style={s.bubbleText}>{text}</Animated.Text>
        </View>
        <View style={s.tail} />
      </View>
    </View>
  );
}

/** Tabs like the dividers of a ring binder. */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { k: T; label: string; icon: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
      {tabs.map((t) => {
        const on = t.k === value;
        return (
          <Pressable key={t.k} onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(t.k); }} style={[s.tab, on && s.tabOn]}>
            <Text style={{ fontSize: 15 }}>{t.icon}</Text>
            <Text style={[s.tabText, on && { color: '#FFFFFF' }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A price: little tags, red when the user cannot pay that part. */
export function Price({ parts }: { parts: { icon: string; n: number; have: number }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
      {parts.filter((p) => p.n > 0).map((p) => (
        <View key={p.icon} style={[s.tag, p.have < p.n && { backgroundColor: '#FBD9CF', borderColor: G.coral }]}>
          <Text style={[s.tagText, p.have < p.n && { color: G.coralDeep }]}>{p.icon} {p.n}</Text>
        </View>
      ))}
    </View>
  );
}

/** A shelf slot: a big picture of the thing, how many the user owns, its price and a button. */
export function Slot({ icon, name, own, children, pop }: { icon: string; name: string; own?: number; children: ReactNode; pop?: number }) {
  const b = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: b.get() }] }));
  // bounce when the owned count goes up
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } b.set(withSequence(withTiming(1.25, { duration: 90 }), withSpring(1, { damping: 6, stiffness: 220 }))); }, [pop, b]);
  return (
    <View style={s.slot}>
      <Animated.View style={[s.slotPic, st]}>
        <Text style={{ fontSize: 34 }}>{icon}</Text>
        {own !== undefined ? <View style={s.own}><Text style={s.ownText}>×{own}</Text></View> : null}
      </Animated.View>
      <Text style={s.slotName} numberOfLines={1}>{name}</Text>
      {children}
    </View>
  );
}

/** A row on the build list: picture, name, a line about it, price, button. */
export function BuildRow({ icon, name, about, done, children }: { icon: string; name: string; about: string; done?: boolean; children: ReactNode }) {
  return (
    <View style={[s.buildRow, done && { opacity: 0.7 }]}>
      <View style={[s.buildPic, done && { backgroundColor: '#D8F0DF' }]}><Text style={{ fontSize: 26 }}>{done ? '✅' : icon}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={s.buildName} numberOfLines={1}>{name}</Text>
        <Text style={s.buildAbout} numberOfLines={2}>{about}</Text>
        {children}
      </View>
    </View>
  );
}

/** One thing in the collection book: shown if found, a question mark if not. */
export function Sticker({ icon, name, got, onPress, on }: { icon: string; name: string; got: boolean; onPress?: () => void; on?: boolean }) {
  return (
    <Pressable onPress={got ? onPress : undefined} style={[s.sticker, got && { backgroundColor: '#FFFFFF', borderStyle: 'solid' }, on && { borderColor: G.sunDeep, backgroundColor: '#FFF3C9' }]}>
      {got ? <Animated.Text entering={ZoomIn.springify()} style={{ fontSize: 24 }}>{icon}</Animated.Text> : <Text style={{ fontSize: 20, color: G.offDeep, fontWeight: '900' }}>?</Text>}
      <Text style={[s.stickerText, !got && { color: G.offDeep }]} numberOfLines={1}>{got ? name : '？？？'}</Text>
    </Pressable>
  );
}

export const gs = themed(() => StyleSheet.create({
  h: { fontSize: 15, fontWeight: '900', color: G.ink },
  body: { fontSize: 14, lineHeight: 20, color: G.ink, fontWeight: '600' },
  small: { fontSize: 12, lineHeight: 17, color: G.inkSoft, fontWeight: '600' },
  good: { fontSize: 12.5, lineHeight: 17, color: G.leafDeep, fontWeight: '800' },
}));

const s = themed(() => StyleSheet.create({
  btnLip: { paddingBottom: 4 },
  btnTop: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1.5 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: G.paper, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderBottomWidth: 4, borderColor: G.edge },
  pouch: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: G.paper, borderRadius: 16, paddingRight: 10, paddingLeft: 3, paddingVertical: 3, borderWidth: 2, borderBottomWidth: 3.5, borderColor: G.edge },
  pouchIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pouchText: { fontSize: 14, fontWeight: '900', color: G.ink },
  panelLip: { backgroundColor: G.edgeDeep, borderRadius: 26, paddingBottom: 5, marginTop: 14 },
  panel: { backgroundColor: G.paper, borderRadius: 26, borderWidth: 3, borderColor: G.edge, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 10 },
  plate: { position: 'absolute', top: -17, left: 16, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 14, borderWidth: 2.5, borderColor: '#FFFFFF', transform: [{ rotate: '-2deg' }], maxWidth: '72%', elevation: 2 },
  plateText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  close: { position: 'absolute', top: -15, right: 14, minWidth: 34, height: 34, paddingHorizontal: 9, borderRadius: 17, backgroundColor: G.coral, borderWidth: 2.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', elevation: 2 },
  closeText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  faceRing: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFF1C4', borderWidth: 2.5, borderColor: G.edge, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bubble: { backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 2, borderColor: G.paperDeep },
  bubbleName: { fontSize: 11, fontWeight: '900', color: G.coralDeep },
  bubbleText: { fontSize: 13.5, lineHeight: 19, color: G.ink, fontWeight: '700' },
  tail: { position: 'absolute', left: -5, bottom: 12, width: 12, height: 12, backgroundColor: '#FFFFFF', borderLeftWidth: 2, borderBottomWidth: 2, borderColor: G.paperDeep, transform: [{ rotate: '45deg' }] },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, borderRadius: 14, backgroundColor: G.paperDeep, borderWidth: 2, borderColor: G.paperDeep },
  tabOn: { backgroundColor: G.leaf, borderColor: G.leafDeep, borderBottomWidth: 4 },
  tabText: { fontSize: 14, fontWeight: '900', color: G.inkSoft },
  tag: { backgroundColor: '#FFF1C4', borderRadius: 9, borderWidth: 1.5, borderColor: G.sun, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontSize: 12, fontWeight: '900', color: G.ink },
  slot: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 2, borderColor: G.paperDeep, padding: 10, alignItems: 'center', gap: 4 },
  slotPic: { width: 64, height: 64, borderRadius: 32, backgroundColor: G.paperDeep, alignItems: 'center', justifyContent: 'center' },
  own: { position: 'absolute', right: -8, bottom: -2, backgroundColor: G.ink, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1, borderWidth: 2, borderColor: '#FFFFFF' },
  ownText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  slotName: { fontSize: 14, fontWeight: '900', color: G.ink },
  buildRow: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 2, borderColor: G.paperDeep, padding: 10, marginTop: 8 },
  buildPic: { width: 52, height: 52, borderRadius: 16, backgroundColor: G.paperDeep, alignItems: 'center', justifyContent: 'center' },
  buildName: { fontSize: 14.5, fontWeight: '900', color: G.ink },
  buildAbout: { fontSize: 11.5, lineHeight: 15, color: G.inkSoft, fontWeight: '600' },
  sticker: { width: '18.2%', height: 62, borderRadius: 14, borderWidth: 2, borderColor: G.paperDeep, borderStyle: 'dashed', backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  stickerText: { fontSize: 9, fontWeight: '800', color: G.ink },
}));
