import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { jump, resetClock, seedDemo, setBusy } from '../mind/act';
import { hhmm, nextFire } from '../mind/engine';
import { previewNext } from '../mind/notify';
import { insights, profile } from '../mind/profile';
import { forget } from '../mind/rules';
import { now, useApp, useTr, type Decision } from '../store';
import { C, F, themed } from '../theme';
import { Btn, Card, Page, Sky, TopBar } from '../ui';
import { Hint, SparkFlow, Mark, useTourScroll } from '../tour';

const when = (t: number, zh: boolean) => {
  const d = new Date(t), n = new Date(now());
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(n).setHours(0, 0, 0, 0)) / 864e5);
  const day = days === 0 ? (zh ? '今天' : 'today') : days === 1 ? (zh ? '明天' : 'tomorrow') : days === -1 ? (zh ? '昨天' : 'yesterday') : `${d.getMonth() + 1}/${d.getDate()}`;
  return `${day} ${hhmm(t)}`;
};

const SRC: Record<string, [string, string]> = { behaviour: ['从你的习惯', 'From your habits'], chat: ['从聊天', 'From chat'], onboarding: ['从开场问答', 'From the first questions'] };
const ACT: Record<Decision['act'], [string, string]> = { nudge: ['提醒', 'Nudge'], care: ['关心', 'Check-in'], praise: ['鼓励', 'Praise'], hold: ['不打扰', 'Held back'] };

/**
 * "What I remember" (V4 memory page, now backed by the real log): what the companion noticed (with the numbers),
 * what it keeps (every item says where it came from and can be forgotten), its next planned nudge and its recent
 * decisions with their reasons. Demo tools at the bottom (two weeks of sample data, time machine).
 */
export default function MemoryScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const st = useApp();
  const zh = st.lang === 'zh';
  const L = zh ? 0 : 1;
  const [, bump] = useState(0);
  const [note, setNote] = useState('');
  const refresh = () => bump((x) => x + 1);
  useFocusEffect(useCallback(() => { refresh(); }, []));

  const p = profile();
  const ins = insights(p);
  const next = nextFire();
  const kept = st.memories.filter((m) => m.status === 'kept');
  const declined = st.memories.filter((m) => m.status === 'declined');
  const recent = [...st.decisions].reverse().slice(0, 8);

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={tr('我记得的事', 'What I remember')} />
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 12 }}>
          <Hint id="memory" zh="这一页是我的「脑子」：我注意到什么、记住了什么、为什么决定这个时候来找你。不对的地方，点「忘掉」就好。" en="This is my mind: what I noticed, what I keep, and why I chose a moment to reach out. Anything wrong, tap Forget." />
          <Text style={F.small}>{tr('这些都只存在你的手机里。我只在你同意后才改变自己的做法，任何一条都可以让我忘掉。', 'All of this stays on your phone. I only change how I behave after you say yes, and you can make me forget anything.')}</Text>

          <Mark id="memory.next"><Card glow>
            <Text style={s.h}>{tr('下一次我会来找你', 'When I will come next')}</Text>
            {next ? (
              <>
                <Text style={[F.h3, { marginTop: 4 }]}>{when(next.at, zh).replace(/^./, (c) => c.toUpperCase())} · {next.text[L]}</Text>
                {next.why.map((w, i) => <Text key={i} style={[F.small, { marginTop: 2 }]}>· {w[L]}</Text>)}
                <Btn small label={tr('预演这条提醒（几秒后弹出）', 'Preview it (in a few seconds)')} tone="white" style={{ marginTop: 10 }}
                  onPress={async () => { const d = await previewNext(); setNote(d ? tr('时钟已拨到提醒时间，锁屏或回到桌面看通知。', 'Clock moved to that time. Check the notification.') : ''); refresh(); }} />
              </>
            ) : <Text style={[F.small, { marginTop: 4 }]}>{tr('接下来一天半都不会打扰你。', 'Nothing planned for the next day and a half.')}</Text>}
            {note ? <Text style={[F.small, { color: C.leaf, marginTop: 6 }]}>{note}</Text> : null}
          </Card></Mark>

          <Card>
            <Text style={s.h}>{tr('我注意到的', 'What I noticed')}</Text>
            {ins.length === 0 && <Text style={[F.small, { marginTop: 4 }]}>{tr('还在认识你，多陪我几天。', 'Still getting to know you. Give me a few days.')}</Text>}
            {ins.map((x, i) => (
              <View key={i} style={s.item}>
                <Text style={F.body}>{x.text[L]}</Text>
                <Text style={F.small}>{x.why[L]}</Text>
              </View>
            ))}
          </Card>

          <Mark id="memory.kept"><Card>
            <Text style={s.h}>{tr('我记住的', 'What I keep')}</Text>
            {kept.length === 0 && <Text style={[F.small, { marginTop: 4 }]}>{tr('还没有。聊天时说说你喜欢什么，或者让我改改提醒方式。', 'Nothing yet. Tell me what you like in chat, or let me adjust my nudges.')}</Text>}
            {kept.map((m) => (
              <View key={m.id} style={[s.item, s.mem]}>
                <View style={{ flex: 1 }}>
                  <Text style={F.body}>{m.text[L]}</Text>
                  <Text style={F.small}>{SRC[m.source][L]} · {m.why[L]}</Text>
                </View>
                <Pressable onPress={() => { forget(m.id); refresh(); }} style={s.forget}><Text style={[F.small, { color: C.leaf, fontWeight: '700' }]}>{tr('忘掉', 'Forget')}</Text></Pressable>
              </View>
            ))}
            {declined.length > 0 && <Text style={[F.small, { marginTop: 8 }]}>{tr('你说过保持原样：', 'You said keep as is: ')}{declined.map((m) => m.text[L]).join('、')}</Text>}
          </Card></Mark>

          <Mark id="memory.busy"><Card>
            <Text style={s.h}>{tr('忙碌模式', 'Busy mode')}</Text>
            <Text style={[F.small, { marginTop: 4 }]}>{st.busyUntil > now() ? tr(`开着，到 ${when(st.busyUntil, zh)}`, `On until ${when(st.busyUntil, zh)}`) : tr('关着。忙的时候打开，我就先不来。', 'Off. Turn it on when busy and I will stay away.')}</Text>
            <View style={s.row}>
              <Btn small label={tr('忙 2 小时', '2 hours')} tone="white" style={{ flex: 1 }} onPress={() => { setBusy(2); refresh(); }} />
              <Btn small label={tr('今天都忙', 'All day')} tone="white" style={{ flex: 1 }} onPress={() => { setBusy(14); refresh(); }} />
              {st.busyUntil > now() && <Btn small label={tr('关掉', 'Off')} tone="green" style={{ flex: 1 }} onPress={() => { setBusy(0); refresh(); }} />}
            </View>
          </Card></Mark>

          <Card>
            <Text style={s.h}>{tr('最近的决定', 'Recent decisions')}</Text>
            {recent.length === 0 && <Text style={[F.small, { marginTop: 4 }]}>{tr('还没有。', 'None yet.')}</Text>}
            {recent.map((d, i) => (
              <View key={i} style={s.item}>
                <Text style={F.body}><Text style={{ fontWeight: '800', color: d.act === 'hold' ? C.inkSoft : C.leaf }}>{ACT[d.act][L]}{d.channel === 'plan' ? tr('（已排进通知）', ' (scheduled)') : ''}</Text>  {when(d.at, zh)}</Text>
                <Text style={F.small}>{d.text[L]}{d.why.length ? ' · ' + d.why.map((w) => w[L]).join(' · ') : ''}</Text>
              </View>
            ))}
          </Card>

          <Card style={{ backgroundColor: C.cream }}>
            <Text style={s.h}>{tr('演示工具', 'Demo tools')}</Text>
            <Text style={[F.small, { marginTop: 4 }]}>{tr(`当前时钟：${when(now(), zh)}${st.clockShift ? '（已快进）' : ''}`, `App clock: ${when(now(), zh)}${st.clockShift ? ' (moved)' : ''}`)}</Text>
            <Btn small label={tr('载入两周示例数据（替换本地记录）', 'Load two weeks of sample data')} tone="yellow" style={{ marginTop: 10 }} onPress={() => { seedDemo(); refresh(); }} />
            <View style={s.row}>
              <Btn small label={tr('快进 1 小时', '+1 hour')} tone="white" style={{ flex: 1 }} onPress={() => { jump(1); refresh(); }} />
              <Btn small label={tr('快进 1 天', '+1 day')} tone="white" style={{ flex: 1 }} onPress={() => { jump(24); refresh(); }} />
              <Btn small label={tr('回到现在', 'Reset')} tone="white" style={{ flex: 1 }} onPress={() => { resetClock(); refresh(); }} />
            </View>
          </Card>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5 },
  item: { marginTop: 10, gap: 2 },
  mem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderColor: C.cardLine },
  forget: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: C.leafPale },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
}));
