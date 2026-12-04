import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { TRACE_ART } from '../../bond';
import { Stage } from '../../Stage';
import { useApp, useTr } from '../../store';
import { C, F } from '../../theme';
import { Btn, Card, Page, Sky, Stat, Tag } from '../../ui';

/** The first tiny quest: a 5-minute walk that brings back the first trace. */
export default function FirstQuest() {
  const tr = useTr();
  const play = useApp((s) => s.answers.play);
  const guardian = useApp((s) => s.guardian);
  const gamey = play !== 'later';
  // Finishing onboarding flips the guard in the root layout, which moves us into the tabs.
  const finish = (q: 'accepted' | 'later') => useApp.getState().set({ firstQuest: q, awakened: true, active: 'lumi' });

  return (
    <Sky>
      <Page tabs={false}>
        <View style={{ flex: 1, paddingHorizontal: 18, gap: 14, justifyContent: 'center' }}>
          <Stage art={TRACE_ART[guardian]} size={190} />
          <Animated.View entering={FadeInDown.duration(400)}>
            <Card glow>
              <Tag label="Lumi" color={C.tagLumi} />
              <Text style={[F.body, { marginTop: 6 }]}>
                {gamey
                  ? tr('那我们从最小的一步开始：陪我走 5 分钟。我好像闻到附近有一缕狐火的味道……',
                    'Then let us start with the smallest step: walk with me for 5 minutes. I think I can smell a wisp of foxfire nearby…')
                  : tr('好，那就先简单点：想动的时候陪我走 5 分钟就好。任务和家园你随时可以在中间的按钮里找到。',
                    'Okay, simple it is: walk with me for 5 minutes whenever you like. Quests and the island are always under the middle button.')}
              </Text>
            </Card>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(250)} style={{ flexDirection: 'row', gap: 8 }}>
            <Stat value="5 min" label={tr('散步', 'walk')} tone="green" />
            <Stat value={gamey ? '1' : '—'} label={tr('第一缕踪迹', 'first trace')} tone="purple" />
          </Animated.View>
          <Btn label={tr('现在就走！', "Let's go now!")} tone="yellow" onPress={() => finish('accepted')} />
          <Btn label={tr('等会儿再说', 'Later')} tone="white" onPress={() => finish('later')} />
        </View>
      </Page>
    </Sky>
  );
}
