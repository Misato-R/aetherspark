import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconData, IconMe, IconPlan, IconRun, IconSpark } from '../../icons';
import { useTr } from '../../store';
import { useTarget } from '../../tour';
import { C, themed } from '../../theme';

type Item = { name: string; href: '/' | '/plan' | '/start' | '/data' | '/me'; zh: string; en: string; icon: (c: string) => ReactNode };

const ITEMS: Item[] = [
  { name: 'index', href: '/', zh: '伙伴', en: 'Companion', icon: (c) => <IconSpark color={c} /> },
  { name: 'plan', href: '/plan', zh: '计划', en: 'Plan', icon: (c) => <IconPlan color={c} /> },
  { name: 'start', href: '/start', zh: '开始运动', en: 'Start', icon: (c) => <IconRun color={c} size={30} /> },
  { name: 'data', href: '/data', zh: '数据', en: 'Data', icon: (c) => <IconData color={c} /> },
  { name: 'me', href: '/me', zh: '我的', en: 'Me', icon: (c) => <IconMe color={c} /> },
];

type BtnProps = TabTriggerSlotProps & { item: Item; label: string };

function TabBtn({ item, label, isFocused, ref, ...rest }: BtnProps) {
  const r = ref as any;
  const center = item.name === 'start';
  const t = useTarget(`tab-${item.name}`);
  if (center) {
    return (
      <Pressable ref={r} {...rest} onPressIn={() => Haptics.selectionAsync().catch(() => {})} style={s.centerWrap}>
        {({ pressed }) => (
          <View {...t} style={{ alignItems: 'center', gap: 3 }}>
            <View style={[s.centerEdge, { backgroundColor: isFocused ? '#3B6A5E' : '#A9C4B7' }, pressed ? { marginTop: 4, paddingBottom: 2 } : { paddingBottom: 6 }]}>
              <View style={[s.center, isFocused && s.centerOn]}>
                <View pointerEvents="none" style={s.centerShine} />
                {item.icon(isFocused ? C.white : C.leaf)}
              </View>
            </View>
            <Text style={[s.label, { color: C.leaf, fontWeight: '800' }]}>{label}</Text>
          </View>
        )}
      </Pressable>
    );
  }
  return (
    <Pressable ref={r} {...rest} style={s.item}>
      <View {...t} style={{ alignItems: 'center', gap: 3 }}>
        <View style={[s.iconPill, isFocused && s.iconPillOn]}>{item.icon(isFocused ? C.white : C.inkSoft)}</View>
        <Text style={[s.label, isFocused && s.labelOn]}>{label}</Text>
      </View>
    </Pressable>
  );
}

export default function TabsLayout() {
  const tr = useTr();
  const ins = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <View style={StyleSheet.flatten([s.bar, { paddingBottom: Math.max(ins.bottom, 8) }])}>
          {ITEMS.map((it) => (
            <TabTrigger key={it.name} name={it.name} href={it.href} asChild>
              <TabBtn item={it} label={tr(it.zh, it.en)} />
            </TabTrigger>
          ))}
        </View>
      </TabList>
    </Tabs>
  );
}

const s = themed(() => StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.card, paddingTop: 8, paddingHorizontal: 6,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1.5, borderColor: C.cardLine,
    shadowColor: '#437568', shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: -3 }, elevation: 12,
  },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  iconPill: {
    width: 48, height: 38, borderRadius: 13, backgroundColor: 'rgba(94,154,136,0)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderBottomWidth: 5, borderColor: 'rgba(0,0,0,0)',
  },
  iconPillOn: { backgroundColor: C.leafBtn, borderColor: '#3B6A5E' },
  label: { fontSize: 12, fontWeight: '700', color: C.inkSoft },
  labelOn: { color: C.leaf, fontWeight: '900' },
  centerWrap: { flex: 1, alignItems: 'center', gap: 3, marginTop: -32 },
  centerEdge: { borderRadius: 35 },
  center: {
    width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    backgroundColor: C.leafPale, borderWidth: 2, borderColor: '#A9C4B7',
  },
  centerOn: { backgroundColor: C.leafBtn, borderColor: '#3B6A5E' },
  centerShine: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 33, borderWidth: 1.5, borderTopWidth: 3, borderColor: 'rgba(255,255,255,0.3)' },
}));
