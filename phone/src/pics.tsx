import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { useTr } from './store';
import { C, themed } from './theme';

/**
 * Small pictures for the guidance (tour steps, help sheet, guide page): how a thing works, drawn from plain views so
 * they follow the language and the theme. Test: "if you do not tell me I really do not know" → show it, not only say it.
 */
/** Guidance text with its key words picked out: "tap **the middle button**" shows the marked part bold and coloured. */
export function Rich({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={style}>
      {text.split('**').map((t, k) => (k % 2 ? <Text key={k} style={s.key}>{t}</Text> : t))}
    </Text>
  );
}
/** The same text without the marks (for matching and for the AI). */
export const plain = (t: string) => t.split('**').join('');

export type PicKind = 'spark' | 'trace' | 'growth' | 'stages' | 'nudge' | 'watch' | 'ask' | 'help' | 'awake';

function Flow({ items, hi }: { items: string[]; hi?: number }) {
  return (
    <View style={s.flow}>
      {items.map((t, k) => (
        <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          {k > 0 && <Text style={s.arrow}>›</Text>}
          <View style={[s.step, k === hi && { backgroundColor: C.tag, borderColor: C.yellowLine }]}><Text style={s.stepText}>{t}</Text></View>
        </View>
      ))}
    </View>
  );
}

export function Pic({ kind }: { kind: PicKind }) {
  const tr = useTr();
  switch (kind) {
    case 'spark':
      return <Flow hi={1} items={[tr('运动', 'Move'), tr('得到 Spark', 'Get Spark'), tr('营火换材料', 'Trade at the fire'), tr('建设小岛', 'Build')]} />;
    case 'trace':
      return <Flow hi={1} items={[tr('照常走路', 'Walk as usual'), tr('捡到踪迹 ×3', 'Find 3 traces'), tr('读到故事', 'Read the story'), tr('伙伴回来', 'They come back')]} />;
    case 'growth':
      return <Flow hi={2} items={[tr('看你的习惯', 'Your habits'), tr('我先猜', 'I guess'), tr('你说对不对', 'You say yes or no'), tr('越来越懂你', 'I know you better')]} />;
    case 'stages':
      return <Flow hi={0} items={[tr('初识', 'New'), tr('熟悉', 'Familiar'), tr('默契', 'In tune'), tr('知己', 'Kindred')]} />;
    case 'awake':
      return (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
            {Array.from({ length: 7 }, (_, i) => <View key={i} style={[s.dot, i < 3 && { backgroundColor: C.tag }]} />)}
            <Text style={s.arrow}>›</Text>
            <View style={[s.step, { backgroundColor: C.tag, borderColor: C.yellowLine }]}><Text style={s.stepText}>{tr('守护者回来', 'The guardian returns')}</Text></View>
          </View>
          <Text style={s.cap}>{tr('每天动一动或回答一次提醒，亮一格', 'Move or answer a nudge once a day: one more dot')}</Text>
        </View>
      );
    case 'nudge':
      return (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[tr('好', 'Okay'), tr('等一下', 'Later'), tr('今天不了', 'Not today')].map((t, i) => (
              <View key={t} style={[s.mock, i === 0 && { backgroundColor: C.leafBtn, borderColor: C.leaf }]}><Text style={[s.stepText, i === 0 && { color: C.white }]}>{t}</Text></View>
            ))}
          </View>
          <Text style={s.cap}>{tr('三个回答都算数，说「不了」没有任何代价', 'All three answers count. Saying no costs nothing')}</Text>
        </View>
      );
    case 'watch':
      return (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={s.phone}><View style={s.screen} /></View>
            <Text style={[s.arrow, { fontSize: 18 }]}>⇄</Text>
            <View style={{ alignItems: 'center' }}>
              <View style={s.strap} />
              <View style={s.watch}><View style={[s.screen, { borderRadius: 9 }]} /></View>
              <View style={s.strap} />
            </View>
          </View>
          <Text style={s.cap}>{tr('提醒、计时和我说的话，两边同步', 'Nudges, the timer and my lines stay in sync')}</Text>
        </View>
      );
    case 'ask':
      return (
        <View style={{ gap: 5 }}>
          <View style={[s.say, { alignSelf: 'flex-end', backgroundColor: C.blue, borderColor: C.blueDeep }]}><Text style={[s.stepText, { color: C.white }]}>{tr('分析一下我这周', 'How was my week?')}</Text></View>
          <View style={s.say}><Text style={s.stepText}>{tr('这周你动了 3 次，傍晚最多……', 'Three sessions this week, mostly evenings…')}</Text></View>
        </View>
      );
    case 'help':
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={s.helpDot}><Text style={{ color: C.white, fontWeight: '900', fontSize: 17 }}>?</Text></View>
          <Text style={[s.cap, { flex: 1 }]}>{tr('每一页的右下角都有它：重看引导、常见问题、直接问我', 'On every page, bottom right: replay the guide, common questions, or just ask me')}</Text>
        </View>
      );
  }
}

const s = themed(() => StyleSheet.create({
  key: { color: C.mark, fontWeight: '800' },
  flow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 3, rowGap: 6 },
  step: { paddingHorizontal: 6, paddingVertical: 5, borderRadius: 8, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine },
  stepText: { fontWeight: '700', color: C.ink, fontSize: 11.5 },
  arrow: { color: C.inkMute, fontWeight: '800' },
  cap: { fontSize: 12, color: C.inkSoft, fontWeight: '500' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.cardLine },
  mock: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: C.card, borderWidth: 1.5, borderBottomWidth: 3, borderColor: C.cardLine },
  phone: { width: 30, height: 50, borderRadius: 7, borderWidth: 2, borderColor: C.ink, padding: 3, backgroundColor: C.card },
  watch: { width: 34, height: 34, borderRadius: 12, borderWidth: 2, borderColor: C.ink, padding: 3, backgroundColor: C.card },
  strap: { width: 16, height: 7, backgroundColor: C.inkMute, borderRadius: 2 },
  screen: { flex: 1, borderRadius: 4, backgroundColor: C.leafPale },
  say: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine },
  helpDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.leafBtn, borderWidth: 2, borderColor: C.leaf, alignItems: 'center', justifyContent: 'center' },
}));
