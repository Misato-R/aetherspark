import { nOf } from '../../plural';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconQuest, IconRun } from '../../icons';
import { COMPANIONS } from '../../lore';
import { nowDate, todayMinutes, useApp, useTr } from '../../store';
import { profile, type Profile } from '../../mind/profile';
import { SLOT_NAME, slotOf } from '../../mind/log';
import { C, F, TONE, themed } from '../../theme';
import { Card, Page, Raised, Sky, Tag } from '../../ui';
import { Hint, SparkFlow, Mark, useTourScroll } from '../../tour';

type Opt = { key: string; kind: 'walk' | 'stretch' | 'explore' | 'adventure' | 'free'; minutes: number; zh: string; en: string; whyZh: string; whyEn: string };

/**
 * 开始运动 (the centre button). Test: one tester loved a direct start, another found the classic workout list old-fashioned and
 * crowded. So: one tap still starts, but the companion offers only 2–3 options that fit right now, with a reason each.
 */
function suggestions(hour: number, explore: boolean, p: Profile): Opt[] {
  const late = hour >= 21 || hour < 6;
  const list: Opt[] = [];
  // Personal first choice from the profile (what they usually do, how long, what to be careful with).
  const body = p.facts.find((m) => m.id.startsWith('body:'));
  if (!late && p.walk + p.stretch >= 3) {
    const kind: 'walk' | 'stretch' = p.rules.has('stretchFirst') || p.stretch > p.walk ? 'stretch' : 'walk';
    const minutes = Math.max(5, Math.min(20, Math.round(p.medianMin / 5) * 5 || 10));
    const sl = slotOf(nowDate().getTime());
    const zhWhy = [p.bestSlot === sl ? `你常在${SLOT_NAME[sl][0]}这样动` : `你一般动 ${p.medianMin} 分钟`, body ? `记得${body.text[0]}，慢慢来` : ''].filter(Boolean).join('，');
    const enWhy = [p.bestSlot === sl ? `What you usually do ${SLOT_NAME[sl][1]}` : `You usually go for ${nOf(p.medianMin, 'minute')}`, body ? `minding ${body.text[1]}` : ''].filter(Boolean).join(', ');
    list.push(kind === 'walk'
      ? { key: 'mine', kind, minutes, zh: `${body ? '慢慢' : ''}散步 ${minutes} 分钟`, en: `${body ? 'An easy ' : 'A '}${minutes}-minute walk`, whyZh: zhWhy, whyEn: enWhy }
      : { key: 'mine', kind, minutes, zh: `拉伸 ${minutes} 分钟`, en: `Stretch for ${nOf(minutes, 'minute')}`, whyZh: zhWhy, whyEn: enWhy });
  }
  list.push(
    late
      ? { key: 'stretch', kind: 'stretch', minutes: 5, zh: '睡前拉伸 5 分钟', en: '5-minute bedtime stretch', whyZh: '这么晚了，动作轻一点就好', whyEn: 'It is late, so keep it gentle' }
      : { key: 'walk', kind: 'walk', minutes: 10, zh: '散步 10 分钟', en: 'A 10-minute walk', whyZh: '离今天的小目标最近的一步', whyEn: 'The shortest step to today’s small goal' });
  list.push(late
      ? { key: 'breath', kind: 'stretch', minutes: 3, zh: '坐着放松 3 分钟', en: '3 minutes of seated relaxing', whyZh: '不用起身也行', whyEn: 'You do not even need to stand up' }
      : { key: 'stretch', kind: 'stretch', minutes: 5, zh: '原地拉伸 5 分钟', en: 'Stretch in place for 5 minutes', whyZh: '不想出门的话', whyEn: 'If you would rather stay in' });
  // drop a generic option that repeats the personal one
  const mine = list.find((o) => o.key === 'mine');
  const out = mine ? list.filter((o) => o.key === 'mine' || !(o.kind === mine.kind && o.minutes === mine.minutes)).slice(0, 2) : [...list];
  if (explore && !late) {
    out.push({ key: 'adventure', kind: 'adventure', minutes: 10, zh: '今日冒险：带伙伴走一条真实路线', en: 'Today’s adventure: a real route with your companion', whyZh: '路上采木材和石头，终点有一道谜，带回去建家园', whyEn: 'Wood and stone on the way, a puzzle at the end, all for the island' });
    out.push({ key: 'explore', kind: 'explore', minutes: 8, zh: '顺路看看今日发现', en: 'Check today’s find on your way', whyZh: '有一缕踪迹在你附近', whyEn: 'There is a trace near you' });
  }
  return out;
}

export default function StartScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const { active, lang, features, sessions } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const opts = suggestions(nowDate().getHours(), features.explore, profile());
  const done = todayMinutes(sessions);

  const go = (o: Opt) => {
    if (o.kind === 'adventure') router.push('/adventure');
    else if (o.kind === 'explore') router.push('/explore');
    else router.push({ pathname: '/session', params: { kind: o.kind, minutes: String(o.minutes) } });
  };

  return (
    <Sky>
      <Page>
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56, gap: 14 }} showsVerticalScrollIndicator={false}>
          <Text style={F.h1}>{tr('开始运动', 'Start moving')}</Text>
          <Hint id="start" zh="这里不是一长串课程。我按现在的时间、你的习惯和身体情况，只挑两三个合适的，第一个是最推荐的。点了就开始，我全程陪你。" en="Not a long list of workouts. I pick two or three that fit now, your habits and your body; the first is my top pick. Tap one and I come along." />
          <Card glow>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Image source={c.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 6 }}>
                <Tag label={c.name[L]} color={c.tag} />
                <Text style={F.body}>
                  {done > 0
                    ? tr(`今天已经动了 ${done} 分钟。再来一点点？挑一个就行。`, `${nOf(done, 'minute')} today already. A little more? Just pick one.`)
                    : tr('挑一个现在最顺手的，我陪你。', 'Pick whichever feels easiest right now. I will come along.')}
                </Text>
              </View>
            </View>
          </Card>

          <Mark id="start.opts" style={{ gap: 14 }}>
          {opts.map((o, i) => (
            <Raised key={o.key} onPress={() => go(o)} bg={i === 0 ? C.leafBtn : C.card} edge={i === 0 ? TONE.yellow.deep : TONE.white.deep} radius={20} depth={i === 0 ? 7 : 5} face={s.opt}>
              <View style={[s.optIcon, i === 0 && { backgroundColor: C.card }]}>
                {o.kind === 'explore' || o.kind === 'adventure' ? <IconQuest color={C.leaf} /> : <IconRun size={24} color={C.leaf} />}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[F.h3, i === 0 && { color: C.white }]}>{tr(o.zh, o.en)}</Text>
                <Text style={[F.small, i === 0 && { color: '#E3F0EA' }]}>{tr(o.whyZh, o.whyEn)}</Text>
              </View>
              <Text style={[s.go, i === 0 && { color: C.white }]}>{tr('开始', 'Go')}</Text>
            </Raised>
          ))}
          </Mark>

          <Mark id="start.free"><Pressable onPress={() => router.push({ pathname: '/session', params: { kind: 'free', minutes: '0' } })} style={s.free}>
            <Text style={[F.small, { color: C.leaf, fontWeight: '700' }]}>{tr('都不想？那就自由计时，想停就停', 'None of these? Free timer, stop whenever you like')}</Text>
          </Pressable></Mark>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 },
  optIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.leafPale, alignItems: 'center', justifyContent: 'center' },
  go: { fontSize: 15, fontWeight: '800', color: C.leaf },
  free: { alignItems: 'center', paddingVertical: 8 },
}));
