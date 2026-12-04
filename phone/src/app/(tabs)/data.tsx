import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COMPANIONS } from '../../lore';
import { useApp, useTr } from '../../store';
import { C, F } from '../../theme';
import { Card, Page, Pill, Sky, Stat, Tag } from '../../ui';
import { Hint, SparkFlow, Mark, useTourScroll } from '../../tour';

const STEPS = [2.3, 5.1, 9.2, 2.4, 4.6, 7.9, 2.1];

export default function DataScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const L = useApp((s) => (s.lang === 'zh' ? 0 : 1));
  const lumi = COMPANIONS.lumi;
  const max = Math.max(...STEPS);
  const days = tr('一二三四五六日', 'MTWTFSS').split('');
  return (
    <Sky>
      <Page>
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56, gap: 14 }} showsVerticalScrollIndicator={false}>
          <View style={s.head}>
            <Text style={F.h1}>{tr('数据', 'Data')}</Text>
            <Pill label={tr('本周', 'This week')} />
          </View>
          <Hint id="data" zh="这里是你动了多少。只和你自己比，不排名。想听我解读，就在聊天里问「分析一下我这周」。" en="How much you moved. Only compared with yourself, never ranked. Ask me in chat to explain your week." />
          <Card glow>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Image source={lumi.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 6 }}>
                <Tag label={lumi.name[L]} color={lumi.tag} />
                <Text style={F.body}>{tr('这周你动了 3 次，一共 95 分钟，周三最棒！数字只是参考，你的感受更重要。', 'You moved 3 times this week, 95 minutes in total. Wednesday was the best! Numbers are just a hint; how you feel matters more.')}</Text>
              </View>
            </View>
          </Card>
          <Mark id="data.week"><Card>
            <Text style={F.h3}>{tr('这一周', 'This week')}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Stat value="3" label={tr('运动次数', 'times moved')} tone="green" />
              <Stat value="95" label={tr('活跃分钟', 'active min')} tone="blue" />
              <Stat value="2" label={tr('好好休息', 'good rest days')} tone="purple" />
            </View>
          </Card></Mark>
          <Mark id="data.chart"><Card>
            <Text style={F.h3}>{tr('每日步数', 'Steps per day')}</Text>
            <View style={s.chart}>
              {STEPS.map((v, i) => (
                <View key={i} style={{ alignItems: 'center', flex: 1, gap: 4 }}>
                  <Text style={[F.small, { fontSize: 10.5 }]}>{v}k</Text>
                  <View style={{ width: 22, height: 110 * (v / max), borderRadius: 11, backgroundColor: v === max ? C.yellow : C.green }} />
                  <Text style={[F.small, { color: C.ink, fontWeight: '800' }]}>{days[i]}</Text>
                </View>
              ))}
            </View>
          </Card></Mark>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.white, borderWidth: 2, borderColor: C.cardLine },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 160, marginTop: 10 },
});
