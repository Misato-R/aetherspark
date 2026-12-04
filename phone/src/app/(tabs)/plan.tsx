import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'react-native';
import { IconBolt } from '../../icons';
import { COMPANIONS } from '../../lore';
import { useApp, useTr } from '../../store';
import { C, F } from '../../theme';
import { Btn, Card, Page, Pill, Sky, Tag } from '../../ui';
import { Hint, SparkFlow, Mark, useTourScroll } from '../../tour';

const DAYS: { zh: string; en: string; state: 'done' | 'today' | 'move' | 'light' | 'rest' | 'free' }[] = [
  { zh: '一', en: 'Mo', state: 'done' }, { zh: '二', en: 'Tu', state: 'today' }, { zh: '三', en: 'We', state: 'free' },
  { zh: '四', en: 'Th', state: 'light' }, { zh: '五', en: 'Fr', state: 'free' }, { zh: '六', en: 'Sa', state: 'move' },
  { zh: '日', en: 'Su', state: 'rest' },
];
const DOT: Record<string, string> = { done: C.yellow, today: C.green, move: C.green, light: C.blue, rest: C.purple, free: C.white };

export default function PlanScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const L = useApp((s) => (s.lang === 'zh' ? 0 : 1));
  const lumi = COMPANIONS.lumi;
  return (
    <Sky>
      <Page>
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56, gap: 14 }} showsVerticalScrollIndicator={false}>
          <View style={s.head}>
            <Text style={F.h1}>{tr('计划', 'Plan')}</Text>
            <Pill label={tr('本周', 'This week')} />
          </View>
          <Hint id="plan" zh="这是这周的轻量计划。哪天不合适，直接和我说，或者在聊天里让我帮你重排。" en="This week's light plan. If a day does not fit, tell me, or ask me in chat to rearrange it." />
          <Card glow>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Image source={lumi.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 6 }}>
                <Tag label={lumi.name[L]} color={lumi.tag} />
                <Text style={F.body}>{tr('这是这周的安排。哪天不合适，直接改就好，不用解释。', 'Here is this week. If a day does not suit you, just change it. No explanation needed.')}</Text>
              </View>
            </View>
          </Card>
          <Mark id="plan.week"><Card>
            <Text style={F.h3}>{tr('这一周', 'This week')}</Text>
            <View style={s.week}>
              {DAYS.map((d) => (
                <View key={d.en} style={{ alignItems: 'center', gap: 4 }}>
                  <View style={[s.day, { backgroundColor: DOT[d.state] }, d.state === 'today' && s.today]} />
                  <Text style={[F.small, { color: C.ink, fontWeight: '800' }]}>{tr(d.zh, d.en)}</Text>
                </View>
              ))}
            </View>
            <Text style={[F.small, { marginTop: 10 }]}>{tr('日历显示周四有截止日期，所以那天只留 10 分钟拉伸。', 'Your calendar shows a deadline on Thursday, so that day keeps only a 10-minute stretch.')}</Text>
          </Card></Mark>
          <Mark id="plan.next"><Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <IconBolt />
              <Text style={F.h3}>{tr('下一次活动', 'Next activity')}</Text>
            </View>
            <Text style={[F.h2, { marginTop: 8 }]}>{tr('周二 18:30 · 和 Lumi 散步 20 分钟', 'Tue 18:30 · Walk with Lumi, 20 min')}</Text>
            <Text style={F.small}>{tr('路线：校园湖边环线 · 1.6 km · 有路灯', 'Route: campus lake loop · 1.6 km · lit paths')}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Btn label={tr('缩短', 'Shorten')} tone="blue" small style={{ flex: 1 }} />
              <Btn label={tr('推迟', 'Postpone')} tone="yellow" small style={{ flex: 1 }} />
              <Btn label={tr('今天休息', 'Rest today')} tone="purple" small style={{ flex: 1 }} />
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
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  day: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: C.cardLine },
  today: { borderColor: C.yellowDeep, borderWidth: 3 },
});
