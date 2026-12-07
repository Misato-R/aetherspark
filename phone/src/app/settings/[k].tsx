import { nOf } from '../../plural';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { setBusy } from '../../mind/act';
import { hhmm, nextFire } from '../../mind/engine';
import { GOALS } from '../../mind/meals';
import { reschedule } from '../../mind/notify';
import { now, useApp, useTr, type Answers } from '../../store';
import { C, F, themed } from '../../theme';
import { Btn, Card, Page, Sky, TopBar } from '../../ui';

/**
 * The four settings pages behind the Me tab (ported from the Unity app's PageMeSub):
 * profile 完善个人信息 · display 界面设置 · remind 提醒 · privacy 隐私和数据.
 * Every control here changes something real; nothing is a placeholder.
 */
type Kind = 'profile' | 'display' | 'remind' | 'privacy';

function Seg<T extends string>({ value, options, onPick }: { value?: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Pressable key={v} onPress={() => onPick(v)} style={[s.segItem, on && s.segOn]}>
            <Text style={[s.segText, on && s.segTextOn]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Block({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ gap: 3 }}>
        <Text style={F.h3}>{title}</Text>
        {sub ? <Text style={F.small}>{sub}</Text> : null}
      </View>
      {children}
    </Card>
  );
}

function Toggle({ title, sub, value, onChange }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={F.h3}>{title}</Text>
        <Text style={F.small}>{sub}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.leafBtn, false: C.cardLine }} thumbColor={C.white} />
    </Card>
  );
}

const day = (t: number, zh: boolean) => {
  const d = new Date(t);
  return zh ? `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${hhmm(t)}` : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${hhmm(t)}`;
};

export default function Settings() {
  const { k } = useLocalSearchParams<{ k: Kind }>();
  const tr = useTr();
  const st = useApp();
  const zh = st.lang === 'zh';
  const set = st.set;
  const [sure, setSure] = useState('');
  const [done, setDone] = useState('');
  const answer = <K extends keyof Answers>(key: K, v: Answers[K]) => set({ answers: { ...useApp.getState().answers, [key]: v } });
  const title = k === 'profile' ? tr('完善个人信息', 'About you') : k === 'display' ? tr('界面设置', 'Display') : k === 'remind' ? tr('提醒', 'Reminders') : tr('隐私和数据', 'Privacy & data');

  let body: ReactNode = null;

  if (k === 'profile') {
    body = (
      <>
        <Text style={F.small}>{tr('都可以不填。填了的，伙伴会照着调整计划和提醒；随时能改，也能清掉。', 'All optional. What you fill in shapes the plan and the nudges; change or clear it any time.')}</Text>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable style={{ flex: 1, gap: 3 }} onPress={() => router.push('/account')}>
            <Text style={F.h3}>{tr('怎么称呼你', 'What to call you')}</Text>
            <Text style={F.small}>{st.account?.nickname || tr('还没填', 'Not set')}</Text>
          </Pressable>
          <Text style={[F.h3, { color: C.inkMute }]}>›</Text>
        </Card>
        <Block title={tr('你一般什么时候方便动一动', 'When is moving easiest for you')} sub={tr('今日计划会优先排在这个时段。', 'Today’s plan is placed in this part of the day first.')}>
          <Seg value={st.answers.moveTime} options={[['morning', tr('早上', 'Morning')], ['noon', tr('午休', 'Lunch')], ['evening', tr('傍晚', 'Evening')], ['any', tr('不固定', 'Varies')]]} onPick={(v) => { answer('moveTime', v); reschedule(); }} />
        </Block>
        <Block title={tr('想玩哪些', 'What you want to play')} sub={tr('会同时打开或关掉探索和家园。', 'Switches exploring and the island on or off.')}>
          <Seg value={st.answers.play} options={[['both', tr('都要', 'Both')], ['explore', tr('只探索', 'Quests')], ['home', tr('只家园', 'Island')], ['later', tr('先不用', 'Neither')]]}
            onPick={(v) => { answer('play', v); set({ features: { explore: v === 'both' || v === 'explore', home: v === 'both' || v === 'home' } }); }} />
        </Block>
        <Block title={tr('吃饭的方向', 'Food direction')} sub={tr('饮食建议会照这个来；忌口在「计划 › 饮食」里改。', 'Meal ideas follow this; edit what you avoid under Plan › Food.')}>
          <Seg value={st.food.goal} options={GOALS.map(([v, z, e]) => [v, tr(z, e)] as [typeof v, string])} onPick={(v) => set({ food: { ...useApp.getState().food, goal: v }, meals: undefined })} />
        </Block>
        <Block title={tr('我住在', 'I live in')} sub={tr('只用来让户外建议更贴近你身边的环境。', 'Only used to fit outdoor ideas to where you are.')}>
          <Seg value={st.living} options={[['city', tr('市区', 'City')], ['suburb', tr('郊区', 'Suburb')], ['rural', tr('乡村', 'Countryside')]]} onPick={(v) => set({ living: v })} />
        </Block>
        <Btn small tone="white" label={sure === 'ans' ? tr('再点一次：清掉上面的回答', 'Tap again to clear these answers') : tr('清掉这些回答', 'Clear these answers')}
          onPress={() => { if (sure !== 'ans') return setSure('ans'); set({ answers: {}, living: undefined }); setSure(''); setDone(tr('已清掉。功能开关和饮食方向保持不变。', 'Cleared. Feature switches and food direction stay as they are.')); reschedule(); }} />
      </>
    );
  }

  if (k === 'display') {
    const h = new Date().getHours();
    body = (
      <>
        <Block title={tr('白天和夜晚', 'Day and night')} sub={st.display === 'auto'
          ? tr(`自动：6:00 到 18:00 用白天，其余时间用夜晚。现在是${h >= 6 && h < 18 ? '白天' : '夜晚'}。`, `Auto: day from 6:00 to 18:00, night otherwise. It is ${h >= 6 && h < 18 ? 'day' : 'night'} now.`)
          : tr('整个应用都会跟着换，小岛的昼夜仍然跟着真实时间。', 'The whole app follows; the island keeps real day and night.')}>
          <Seg value={st.display} options={[['auto', tr('自动', 'Auto')], ['day', tr('白天', 'Day')], ['night', tr('夜晚', 'Night')]]} onPick={(v) => set({ display: v })} />
        </Block>
        <Block title={tr('语言', 'Language')}>
          <Seg value={st.lang} options={[['zh', '中文'], ['en', 'English']]} onPick={(v) => set({ lang: v, line: undefined })} />
        </Block>
        <Toggle title={tr('角落的帮助按钮', 'Corner help button')} sub={st.helpOff ? tr('关着 · 引导仍然可以在「引导与帮助」里重看', 'Off · guides are still under Guides & help') : tr('开着 · 每一页都能点它问伙伴', 'On · ask your companion on any page')} value={!st.helpOff} onChange={(v) => set({ helpOff: !v })} />
      </>
    );
  }

  if (k === 'remind') {
    const next = nextFire();
    const paused = st.pauseUntil > now();
    const busy = st.busyUntil > now();
    const re = (p: Parameters<typeof set>[0]) => { set(p); reschedule(); };
    body = (
      <>
        <Card glow style={{ gap: 4 }}>
          <Text style={[F.small, { fontWeight: '800', color: C.leaf }]}>{tr('下一次我会来找你', 'When I will come next')}</Text>
          <Text style={F.h3}>{next ? `${day(next.at, zh)} · ${next.text[zh ? 0 : 1]}` : st.remindOff ? tr('不会主动来，你想动的时候来找我。', 'I will not reach out. Come to me when you feel like moving.') : paused ? tr(`暂停中，${day(st.pauseUntil, zh)} 之后再来。`, `Paused until ${day(st.pauseUntil, zh)}.`) : tr('接下来一天半里没有合适的时机。', 'No good moment in the next day and a half.')}</Text>
          <Pressable onPress={() => router.push('/memory')}><Text style={[F.small, { color: C.blueDeep, fontWeight: '800', marginTop: 2 }]}>{tr('看我为什么这样决定 ›', 'See why I decided this ›')}</Text></Pressable>
        </Card>
        <Toggle title={tr('主动提醒', 'Nudges')} sub={st.remindOff ? tr('关着 · 伙伴不会主动找你，应用里的计划照常', 'Off · your companion will not reach out; the plan still works') : tr('开着 · 伙伴会挑合适的时候来', 'On · your companion picks a good moment')} value={!st.remindOff} onChange={(v) => re({ remindOff: !v })} />
        {!st.remindOff && (
          <>
            <Block title={tr('每天最多几次', 'How many a day at most')} sub={tr('两次之间至少隔 2 小时。你说过「今天不了」，当天就不再来。', 'At least 2 hours apart. After “not today”, nothing more that day.')}>
              <Seg value={st.answers.nudge ?? 'normal'} options={[['less', tr('2 次', '2')], ['normal', tr('3 次', '3')], ['more', tr('4 次', '4')]]} onPick={(v) => { answer('nudge', v); reschedule(); }} />
            </Block>
            <Block title={tr('安静时段', 'Quiet hours')} sub={tr('23:00 到 7:00 不提醒。想让某个时段也安静，直接在聊天里告诉伙伴，它会记住。', 'No nudges from 23:00 to 7:00. To keep another part of the day quiet, tell your companion in chat and it will remember.')} />
            <Block title={tr('暂停提醒', 'Pause nudges')} sub={paused ? tr(`暂停到 ${day(st.pauseUntil, zh)}`, `Paused until ${day(st.pauseUntil, zh)}`) : tr('出差、生病、考试周，都可以先停几天。', 'Travelling, ill, exam week: stop for a few days.')}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[1, 3, 7].map((d) => <Btn key={d} small tone="white" style={{ flex: 1 }} label={tr(`${d} 天`, nOf(d, 'day'))} onPress={() => re({ pauseUntil: now() + d * 86400e3 })} />)}
                {paused && <Btn small tone="green" style={{ flex: 1 }} label={tr('恢复', 'Resume')} onPress={() => re({ pauseUntil: 0 })} />}
              </View>
            </Block>
            <Block title={tr('忙碌模式', 'Busy mode')} sub={busy ? tr(`开着，到 ${day(st.busyUntil, zh)}。这段时间一条提醒都不会有。`, `On until ${day(st.busyUntil, zh)}. No nudges at all until then.`) : tr('临时忙一阵时打开，这段时间一条提醒都不会有。首页伙伴卡片上也能开。', 'For a busy stretch: no nudges at all until it ends. Also on the companion card.')}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {([[2, '2 小时', '2 h'], [6, '半天', '6 h'], [24, '1 天', '1 day'], [48, '2 天', '2 days']] as const).map(([hh, z, e]) => <Btn key={hh} small tone="white" style={{ flex: 1 }} label={tr(z, e)} onPress={() => setBusy(hh)} />)}
              </View>
              {busy && <Btn small tone="green" label={tr('结束忙碌模式', 'End busy mode')} onPress={() => setBusy(0)} />}
            </Block>
          </>
        )}
      </>
    );
  }

  if (k === 'privacy') {
    const wipe = (id: string, label: string, run: () => void, said: string) => (
      <Btn small tone="white" label={sure === id ? tr(`再点一次确认：${label}`, 'Tap again to confirm') : label} onPress={() => { if (sure !== id) return setSure(id); run(); setSure(''); setDone(said); }} />
    );
    body = (
      <>
        <Block title={tr('数据放在哪', 'Where your data lives')} sub={st.auth
          ? tr('运动记录、伙伴的记忆和判断都存在这台手机。你注册了账号，所以进度（伙伴、Spark、小岛）另有一份云存档，记忆不在里面。聊天时，你说的话会发给 AI 来生成回答。', 'Sessions, memories and the companion’s reasoning stay on this phone. You have an account, so progress (companions, Spark, island) also has a cloud save, without memories. When you chat, what you say is sent to the AI to write the reply.')
          : tr('现在是游客，数据只在这台手机，注册后进度才会有云存档。聊天时，你说的话会发给 AI 来生成回答。', 'You are a guest, so data stays on this phone; signing up adds a cloud save for progress. When you chat, what you say is sent to the AI to write the reply.')} >
          <Btn small tone="white" label={tr('账号与云存档 ›', 'Account & cloud save ›')} onPress={() => router.push('/account')} />
        </Block>
        <Block title={tr('伙伴用到的数据', 'What your companion uses')} sub={tr('手表：只读运动时长和你在表上的回答。\n天气：只用城市级的天气来调整计划。\n位置：不读取你的真实位置，探索里的路线是演示用的校园地图。', 'Watch: only session length and your answers on the watch.\nWeather: city-level weather, to adjust the plan.\nLocation: your real position is not read; routes in Explore use a demo campus map.')} />
        <Block title={tr('我住在', 'I live in')} sub={tr('只用来让户外建议更贴近你身边的环境。', 'Only used to fit outdoor ideas to where you are.')}>
          <Seg value={st.living} options={[['city', tr('市区', 'City')], ['suburb', tr('郊区', 'Suburb')], ['rural', tr('乡村', 'Countryside')]]} onPick={(v) => set({ living: v })} />
        </Block>
        <Block title={tr('清理数据', 'Clear data')} sub={tr(`现在有 ${st.sessions.length} 条运动记录，${st.memories.length} 条记忆。清掉后拿不回来。`, `${nOf(st.sessions.length, 'session')} and ${nOf(st.memories.length, 'memory')} now. Clearing cannot be undone.`)}>
          {wipe('mem', tr('让伙伴忘掉所有记忆', 'Forget every memory'), () => set({ memories: [], know: {} }), tr('记忆已清空，伙伴会重新认识你。', 'Memories cleared. Your companion will get to know you again.'))}
          {wipe('ses', tr('清空运动记录', 'Clear session history'), () => set({ sessions: [], events: [], decisions: [] }), tr('运动记录已清空。', 'Session history cleared.'))}
        </Block>
      </>
    );
  }

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('我的', 'Me')} title={title} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 12 }} showsVerticalScrollIndicator={false}>
          {body}
          {done ? <Text style={[F.small, { color: C.leaf, fontWeight: '800', textAlign: 'center' }]}>{done}</Text> : null}
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: C.cream, borderRadius: 14, padding: 4, gap: 4, borderWidth: 1.5, borderColor: C.cardLine },
  segItem: { flex: 1, paddingVertical: 9, paddingHorizontal: 4, borderRadius: 10, alignItems: 'center' },
  segOn: { backgroundColor: C.leafBtn },
  segText: { fontSize: 14, fontWeight: '800', color: C.inkSoft },
  segTextOn: { color: C.white },
}));
