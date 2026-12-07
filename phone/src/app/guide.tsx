import { router } from 'expo-router';
import { Image, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { GUIDES, GUIDE_ORDER, type PageKey } from '../guide';
import { COMPANIONS } from '../lore';
import { Pic, Rich, type PicKind } from '../pics';
import { useApp, useTr } from '../store';
import { C, F, themed } from '../theme';
import { useTour } from '../tour';
import { Btn, Card, Page, Sky, TopBar } from '../ui';

/**
 * The guide centre: every page's guide can be watched again from here, the core ideas are shown as small pictures,
 * and the help button can be switched off. Reached from the Me page and from the help sheet.
 */
const IDEAS: { pic: PicKind; t: [string, string]; d: [string, string] }[] = [
  { pic: 'awake', t: ['觉醒', 'Awakening'], d: ['每天动一动或回答一次提醒，亮一格；7 格亮满，守护者回来。', 'Move a little or answer one nudge for a dot a day; at 7 the guardian returns.'] },
  { pic: 'spark', t: ['Spark 和家园', 'Spark and the island'], d: ['运动得到 Spark，营火换材料，材料建小岛。', 'Moving earns Spark; the campfire turns it into materials for the island.'] },
  { pic: 'trace', t: ['踪迹和故事', 'Traces and stories'], d: ['顺路捡踪迹，一天最多一缕，不过期；3 缕找回一个伙伴。', 'Pick up traces in passing: one a day at most, never expiring; three bring a companion back.'] },
  { pic: 'growth', t: ['伙伴怎么成长', 'How the companion grows'], d: ['它先猜，你确认，之后每天猜你的今天。懂你越多，阶段越高。', 'It guesses, you confirm, then it guesses your day. The better it knows you, the higher the stage.'] },
  { pic: 'nudge', t: ['提醒的三个回答', 'Three answers to a nudge'], d: ['三个都算数。它从回答里学，改做法前先问你。', 'All three count. It learns from them and asks before changing anything.'] },
  { pic: 'watch', t: ['手机和手表', 'Phone and watch'], d: ['提醒、计时和伙伴的回应两边同步，哪边操作都行。', 'Nudges, the timer and replies stay in sync; use either one.'] },
];

export default function GuideScreen() {
  const tr = useTr();
  const tour = useTour();
  const { lang, active, tips, helpOff, features, tourDone } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const pages = GUIDE_ORDER.filter((k) => (k !== 'explore' || features.explore) && (k !== 'island' || features.home));
  const seen = (k: PageKey) => (k === 'home' ? tourDone : !!tips[`g:${k}`]);

  const play = (k: PageKey) => {
    const g = GUIDES[k];
    // Tab pages live under this screen: go back to them. Other pages take this screen's place, so Back leads home.
    if (['/', '/start', '/plan', '/data', '/me'].includes(g.path)) { router.dismissAll(); router.navigate(g.path as never); } else router.replace(g.path as never);
    setTimeout(() => tour.start(g.steps(), k), 950);
  };
  const again = () => {
    const st = useApp.getState();
    st.set({ tourDone: false, tips: {} });
    router.dismissAll(); router.navigate('/');
  };

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={tr('引导与帮助', 'Guides & help')} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 12 }} showsVerticalScrollIndicator={false}>
          <Card glow>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Image source={c.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[F.small, { color: C.leaf, fontWeight: '800' }]}>{c.name[L]}</Text>
                <Text style={F.body}>{tr('所有引导都收在这里，想看哪一页就点「看」，中途随时能跳过。平时有不明白的，点每页右下角的我就行。', 'Every guide lives here: tap Play on any page, and skip whenever you like. Day to day, just tap me in the corner of a page.')}</Text>
              </View>
            </View>
          </Card>

          <Text style={s.h}>{tr('一图看懂', 'In one picture')}</Text>
          {IDEAS.map((x) => (
            <Card key={x.pic} style={{ gap: 8 }}>
              <Text style={F.h3}>{x.t[L]}</Text>
              <View style={s.pic}><Pic kind={x.pic} /></View>
              <Rich style={F.small} text={x.d[L]} />
            </Card>
          ))}

          <Text style={s.h}>{tr('每一页的引导', 'Guide for each page')}</Text>
          <Card style={{ paddingVertical: 4 }}>
            {pages.map((k, i) => {
              const g = GUIDES[k];
              return (
                <View key={k} style={[s.row, i === pages.length - 1 && { borderBottomWidth: 0 }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={F.h3}>{g.title[L]}</Text>
                      {seen(k) ? <Text style={[F.small, { color: C.inkMute }]}>{tr('看过了', 'seen')}</Text> : <View style={s.new}><Text style={s.newText}>{tr('还没看', 'new')}</Text></View>}
                    </View>
                    <Text style={F.small}>{g.about[L]}</Text>
                  </View>
                  <Btn small label={tr('看', 'Play')} tone={seen(k) ? 'white' : 'yellow'} onPress={() => play(k)} />
                </View>
              );
            })}
          </Card>

          <Text style={s.h}>{tr('设置', 'Settings')}</Text>
          <Card style={{ paddingVertical: 4 }}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{tr('右下角的帮助按钮', 'Help button in the corner')}</Text>
                <Text style={F.small}>{helpOff ? tr('关着 · 引导仍然能在这一页找到', 'Off · guides are still here') : tr('开着 · 每一页都能点它重看引导或提问', 'On · replay a guide or ask from any page')}</Text>
              </View>
              <Switch value={!helpOff} onValueChange={(v) => useApp.getState().set({ helpOff: !v })} trackColor={{ true: C.leafBtn, false: C.cardLine }} thumbColor={C.white} />
            </View>
            <View style={[s.row, { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{tr('从头再来一遍', 'Start over')}</Text>
                <Text style={F.small}>{tr('像第一次打开那样，从伙伴页开始重新引导', 'Guide me again from the companion page, like the first time')}</Text>
              </View>
              <Btn small label={tr('重来', 'Restart')} tone="white" onPress={again} />
            </View>
          </Card>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine },
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5, marginTop: 6 },
  pic: { backgroundColor: C.cream, borderRadius: 14, borderWidth: 1.5, borderColor: C.cardLine, padding: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.cardLine },
  new: { backgroundColor: C.tag, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 },
  newText: { fontSize: 11, fontWeight: '800', color: C.ink },
}));
