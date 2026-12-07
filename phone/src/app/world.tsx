import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COMPANIONS, ORDER, PERSONA_CARD, PROLOGUE, WORLD } from '../lore';
import { useApp, useTr } from '../store';
import { C, F, themed } from '../theme';
import { Card, Page, Sky, TopBar } from '../ui';

/** The world of Aetherspark and its characters (test: two testers asked for world-building and characters). */
export default function WorldScreen() {
  const tr = useTr();
  const { lang, companions } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={tr('世界与伙伴', 'World & companions')} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 12 }}>
          <View style={s.pro}>
            {PROLOGUE.map((x, i) => <Text key={i} style={s.proText}>{x[L]}</Text>)}
          </View>
          <Card glow>
            <Text style={s.h}>{tr('这个世界', 'This world')}</Text>
            {WORLD.map((w) => {
              const [k, v] = L === 0 ? w.zh : w.en;
              return (
                <View key={w.k} style={s.item}>
                  <Text style={F.h3}>{k}</Text>
                  <Text style={F.body}>{v}</Text>
                </View>
              );
            })}
          </Card>
          <Card>
            <Text style={s.h}>{tr('伙伴', 'Companions')}</Text>
            {ORDER.map((id) => {
              const c = COMPANIONS[id];
              const met = companions.includes(id);
              return (
                <Pressable key={id} onPress={() => router.push(`/companion/${id}`)} style={s.row}>
                  <Image source={met ? c.avatar : c.art} style={[s.ava, !met && { tintColor: C.ink, opacity: 0.25 }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={F.h3}>{met ? c.name[L] : tr('还没相遇', 'Not met yet')}</Text>
                    <Text style={F.small}>{met ? PERSONA_CARD[id].trait[L] : tr(`丢了${c.lost[0]}，住在${PERSONA_CARD[id].home[0]}`, `Lost a ${c.lost[1]}; from ${PERSONA_CARD[id].home[1]}`)}</Text>
                  </View>
                  <Text style={F.small}>›</Text>
                </Pressable>
              );
            })}
          </Card>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5 },
  pro: { padding: 16, borderRadius: 18, backgroundColor: '#2B2F5A', gap: 6 },
  proText: { color: '#E9EBFF', fontSize: 14, lineHeight: 22 },
  item: { marginTop: 12, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  ava: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.cream },
}));
