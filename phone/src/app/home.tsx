import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { record } from '../mind/log';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COMPANIONS } from '../lore';
import { useApp, useTr } from '../store';
import { C, F } from '../theme';
import { Btn, Card, Page, Pill, Sky, Tag } from '../ui';
import { Hint, SparkFlow, Mark, useTourScroll } from '../tour';

// Placeholder: the 3D island comes from the Unity module (Unity as a Library) in a later step.
export default function HomeScreen() {
  useEffect(() => { record('home'); }, []);
  const tr = useTr();
  const scroll = useTourScroll();
  const { sparks, lang, mats } = useApp();
  const [last, setLast] = useState('');
  const trade = (t: (typeof TRADES)[number]) => {
    const st = useApp.getState();
    if (st.sparks < t.cost) return;
    st.set({ sparks: st.sparks - t.cost, mats: { ...st.mats, [t.k]: st.mats[t.k] + 1 } });
    setLast(tr(`花了 ${t.cost} Spark（${st.sparks} → ${st.sparks - t.cost}），得到 1 ${t.zh}（${st.mats[t.k]} → ${st.mats[t.k] + 1}）。`,
      `Spent ${t.cost} Spark (${st.sparks} → ${st.sparks - t.cost}), got 1 ${t.en} (${st.mats[t.k]} → ${st.mats[t.k] + 1}).`));
  };
  const L = lang === 'zh' ? 0 : 1;
  return (
    <Sky>
      <Page tabs={false}>
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, gap: 14, paddingBottom: 30 }}>
          <View style={s.head}>
            <Text style={F.h1}>{tr('家园', 'Home')}</Text>
            <Pill label={`✦ ${sparks} Spark`} />
          </View>
          <Hint id="home" zh="家园是这样运转的：你运动，就得到 Spark；在营火用 Spark 换木材、石头这些材料；材料用来盖房子、装扮小岛。找回的伙伴需要一座房子才能搬来。" en="How the island works: moving earns Spark; at the campfire you trade Spark for wood and stone; materials build houses and decorations. A found companion needs a house to move in."><SparkFlow hi={1} /></Hint>
          <View style={s.island}>
            <Image source={COMPANIONS.lumi.art} style={{ width: 120, height: 170 }} resizeMode="contain" />
            <Text style={[F.small, { color: C.ink, textAlign: 'center' }]}>
              {tr('3D 小岛（Unity 模块接入中）\n现在只有营火边的 Lumi，等着迎接新邻居。', '3D island (Unity module coming)\nFor now only Lumi sits by the campfire, waiting for new neighbours.')}
            </Text>
          </View>
          <Mark id="island.trade"><Card glow>
            <Tag label={tr('营火兑换', 'Campfire trade')} color={C.tag} />
            <Text style={[F.small, { marginTop: 6 }]}>{tr('用运动攒的 Spark 换建小岛的材料。每次都写清楚花了多少、得到什么。', 'Trade the Spark you earned by moving for building materials. Every trade shows what it costs and what you get.')}</Text>
            {TRADES.map((t) => (
              <View key={t.k} style={s.trade}>
                <Text style={[F.body, { flex: 1 }]}>{tr(`${t.cost} Spark → 1 ${t.zh}`, `${t.cost} Spark → 1 ${t.en}`)}<Text style={F.small}>{tr(`   已有 ${mats[t.k]}`, `   have ${mats[t.k]}`)}</Text></Text>
                <Btn small label={tr('换', 'Trade')} tone={sparks >= t.cost ? 'yellow' : 'white'} disabled={sparks < t.cost} onPress={() => trade(t)} />
              </View>
            ))}
            {last ? <Text style={[F.small, { marginTop: 8, color: C.leaf, fontWeight: '700' }]}>{last}</Text> : null}
          </Card></Mark>
          <Card>
            <Text style={F.h3}>{tr('去朋友的小岛串门', "Visit a friend's island")}</Text>
            <Text style={[F.small, { marginTop: 4 }]}>{tr('带上伙伴去看看朋友的小岛，可以打气，也可以送一份材料。', 'Take your companion to a friend’s island. Cheer them on or leave a material.')}</Text>
            <Btn small label={tr('好友', 'Friends')} tone="white" style={{ marginTop: 10 }} onPress={() => router.push('/friends')} />
          </Card>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label={tr('小铺', 'Shop')} tone="yellow" small style={{ flex: 1 }} />
            <Btn label={tr('房间', 'Rooms')} tone="blue" small style={{ flex: 1 }} />
            <Btn label={tr('装饰', 'Decorate')} tone="green" small style={{ flex: 1 }} />
            <Btn label={tr('相册', 'Album')} tone="purple" small style={{ flex: 1 }} />
          </View>
          <Btn label={tr('‹ 返回', '‹ Back')} tone="white" onPress={() => router.back()} />
        </ScrollView>
      </Page>
    </Sky>
  );
}

const TRADES = [
  { k: 'wood' as const, cost: 10, zh: '木材', en: 'wood' },
  { k: 'stone' as const, cost: 15, zh: '石头', en: 'stone' },
];

const s = StyleSheet.create({
  trade: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  island: {
    minHeight: 250, borderRadius: 24, backgroundColor: '#BFE8C9', borderWidth: 3, borderColor: C.white,
    alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16,
  },
});
