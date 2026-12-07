import { nOf } from '../plural';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { addBond, AWAKE_MAX, creditAwake, level, say, TRACE_ART } from '../bond';
import { COMPANIONS, STORY } from '../lore';
import { onActivity } from '../mind/quests';
import { maybeSense } from '../mind/sense';
import { Stage } from '../Stage';
import { nowDate, useApp, useTr, type Session } from '../store';
import { C, F, themed } from '../theme';
import { Bar, Btn, Card, Page, Sky, Tag, TopBar } from '../ui';
import { onWatchCmd } from '../wear';
import { record } from '../mind/log';
import { reschedule } from '../mind/notify';

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Spark for a session: 1 per minute, at least 1, at most 20 a session (daily caps come with the reward rules). */
const sparkFor = (min: number) => Math.max(1, Math.min(20, Math.round(min)));

/**
 * A walk / stretch / free session with the companion. Test: "the session feels like a plain timer", so the
 * companion talks at the start, a third, two thirds and the end, and the screen changes with each stage.
 * The finish card spells out "moving → Spark → trade at the campfire → build" (test: 4/4 did not get the exchange).
 */
export default function SessionScreen() {
  const tr = useTr();
  const p = useLocalSearchParams<{ kind?: string; minutes?: string; from?: string }>();
  const from = p.from === 'watch' ? 'watch' : 'phone';
  const kind = (p.kind ?? 'walk') as Session['kind'];
  const goal = Number(p.minutes ?? '10') * 60; // 0 = free timer
  const { active, lang, features, evolved, guardian } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const art = active === 'lumi' && !evolved ? TRACE_ART[guardian] : c.art;

  const [sec, setSec] = useState(0);
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(1); // demo: x20 so a 10-minute walk can be shown live
  const [done, setDone] = useState<null | { minutes: number; got: number; before: number; awakeUp: boolean; awake: number; lvlUp: boolean; lvl: number; trace?: ReturnType<typeof onActivity> }>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running || done) return;
    tick.current = setInterval(() => setSec((x) => x + speed), 1000);
    return () => { if (tick.current) clearInterval(tick.current); };
  }, [running, speed, done]);

  const what = kind === 'stretch' ? tr('拉伸', 'stretch') : tr('散步', 'walk');
  const lines: [string, string][] = [
    [`出发！${what}不用快，按你自己的节奏。`, `Off we go! No need to rush the ${what}, your own pace.`],
    ['已经三分之一了，身体热起来了吗？', 'A third done. Warming up?'],
    ['快到了，我能感觉到火花在变亮。', 'Nearly there. I can feel the spark getting brighter.'],
    ['完成啦！我们把这份力气存起来。', 'Done! Let us keep this energy.'],
  ];

  const frac = goal ? Math.min(1, sec / goal) : 0;
  const stage = goal ? (frac >= 1 ? 3 : frac >= 2 / 3 ? 2 : frac >= 1 / 3 ? 1 : 0) : Math.min(3, Math.floor(sec / 300));

  useEffect(() => {
    if (stage > 0) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (!done) say(lines[stage][L]); // the watch buzzes and shows the same line
  }, [stage]);

  // Mirror the session to the store, which the watch follows (wear.ts).
  useEffect(() => {
    const st = useApp.getState();
    st.set({ live: { kind, goal, sec, running, stage, from, ...(st.live?.done ? { done: st.live.done } : {}) } });
  }, [sec, running, stage]);
  const doneRef = useRef(false);
  useEffect(() => {
    record('start', kind, goal / 60, from);
    return () => {
      if (!doneRef.current) record('abandon', kind, undefined, from);
      useApp.getState().set({ live: undefined });
      reschedule();
    };
  }, []);

  // Commands from the watch.
  const finishRef = useRef<() => void>(() => {});
  useEffect(() => onWatchCmd((cmd) => {
    if (cmd === 'pause') setRunning(false);
    else if (cmd === 'resume') setRunning(true);
    else if (cmd === 'finish') finishRef.current();
    else if (cmd === 'end') router.canGoBack() ? router.back() : router.replace('/');
  }), []);


  const finish = () => {
    if (done || sec < 1) return;
    const minutes = Math.max(1, Math.round(sec / 60));
    const got = sparkFor(minutes);
    const s = useApp.getState();
    const before = s.sparks;
    s.set({
      sparks: s.sparks + got,
      sessions: [...s.sessions, { kind, minutes, at: nowDate().toISOString(), companion: active, sparks: got }],
    });
    doneRef.current = true;
    record('finish', kind, minutes, from);
    const awakeUp = creditAwake();
    const lvlUp = addBond(active, Math.max(1, Math.ceil(minutes / 2)), L === 0);
    const after = useApp.getState();
    const lvl = level(after.bond[active]);
    const trace = onActivity(minutes, L === 0, p.from === 'quest');
    const d = { minutes, got, before, awakeUp, awake: after.awake, lvlUp, lvl, trace };
    setDone(d);
    setRunning(false);
    if (!trace) say(lines[3][L]);
    after.set({ live: { kind, goal, sec, running: false, stage: 3, from, done: { minutes, sparks: got, awake: after.awake, awakeUp, lvl } } });
  };
  useEffect(() => { finishRef.current = finish; });
  const sense = useApp((st) => st.sense);
  useEffect(() => { if (running && (kind === 'walk' || kind === 'free')) maybeSense(sec / 60); }, [sec, running, kind]);

  if (done) {
    return (
      <Sky>
        <Page tabs={false}>
          <TopBar close back={tr('关闭', 'Close')} />
          <View style={{ flex: 1, paddingHorizontal: 18, gap: 14, justifyContent: 'center' }}>
            <Stage art={active === 'lumi' && !evolved ? art : c.tap ?? c.art} size={170} />
            <Animated.View entering={FadeInDown.duration(400)}>
              <Card glow>
                <Tag label={c.name[L]} color={c.tag} />
                <Text style={[F.body, { marginTop: 6 }]}>
                  {tr(`${done.minutes} 分钟，辛苦啦。这份力气变成了 ${done.got} 点 Spark。`, `${nOf(done.minutes, 'minute')}, nicely done. That effort became ${done.got} Spark.`)}
                </Text>
              </Card>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(250)}>
              <Card>
                <Text style={F.small}>{tr('Spark 是怎么来、怎么用的', 'Where Spark comes from and what it is for')}</Text>
                <View style={s.flow}>
                  {[tr('运动', 'Move'), 'Spark', tr('营火兑换', 'Trade'), tr('建设家园', 'Build')].map((t, i) => (
                    <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <View style={[s.flowStep, i === 1 && { backgroundColor: C.tag }]}><Text style={s.flowText}>{t}</Text></View>
                      {i < 3 && <Text style={{ color: C.inkMute }}>›</Text>}
                    </View>
                  ))}
                </View>
                <Text style={[F.h3, { marginTop: 10 }]}>Spark  {done.before} → {done.before + done.got}  (+{done.got})</Text>
              </Card>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(450)}>
              <Card>
                {active === 'lumi' && !evolved ? (
                  <Text style={F.h3}>{done.awakeUp
                    ? tr(`觉醒 +1 · ${done.awake}/${AWAKE_MAX}${done.awake >= AWAKE_MAX ? '，Lumi 攒够光了！' : ''}`, `Awakening +1 · ${done.awake}/${AWAKE_MAX}${done.awake >= AWAKE_MAX ? '. Lumi has enough light!' : ''}`)
                    : tr(`觉醒 ${done.awake}/${AWAKE_MAX} · 今天的光已经收到了`, `Awakening ${done.awake}/${AWAKE_MAX} · today already counted`)}</Text>
                ) : (
                  <Text style={F.h3}>{done.lvlUp ? tr(`羁绊升级！Lv${done.lvl}`, `Bond up! Lv${done.lvl}`) : tr(`羁绊 Lv${done.lvl} · 又近了一点`, `Bond Lv${done.lvl} · a little closer`)}</Text>
                )}
                <Text style={[F.small, { marginTop: 4 }]}>{tr('手机和手表上的运动都算数。', 'Moving with the phone or the watch both count.')}</Text>
              </Card>
            </Animated.View>
            {done.trace && (
              <Animated.View entering={FadeInDown.delay(600)}>
                <Pressable onPress={() => router.push('/story')} style={s.trace}>
                  <Text style={[F.small, { color: '#FFE3A3', fontWeight: '800' }]}>{done.trace.back ? tr('有人回来了', 'Someone is back') : tr(`路上捡到一缕踪迹 · ${done.trace.ch + 1}/3`, `A trace on the way · ${done.trace.ch + 1}/3`)}</Text>
                  <Text style={[F.h3, { color: C.white, marginTop: 2 }]}>{STORY[done.trace.g][done.trace.ch].title[L]}  ›</Text>
                </Pressable>
              </Animated.View>
            )}
            {features.home && <Btn label={tr('去营火看看能换什么', 'See what the campfire trades')} tone="yellow" onPress={() => router.replace('/home')} />}
            <Btn label={tr('回到伙伴', 'Back to companion')} tone="white" onPress={() => router.replace('/')} />
          </View>
        </Page>
      </Sky>
    );
  }

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar close back={tr('结束', 'End')} right={
          <Pressable onPress={() => setSpeed((v) => (v === 1 ? 20 : 1))} style={[s.demo, speed > 1 && { backgroundColor: C.tag }]}>
            <Text style={F.small}>{speed > 1 ? tr('演示加速中', 'Demo ×20') : tr('演示加速', 'Demo speed')}</Text>
          </Pressable>
        } />
        <View style={{ flex: 1, paddingHorizontal: 18, gap: 16, justifyContent: 'center' }}>
          <Stage art={art} tap={active === 'lumi' && !evolved ? art : c.tap} size={190} />
          {sense && !done && (
            <Animated.View entering={FadeInDown}>
              <Pressable onPress={() => router.push('/ar')} style={s.trace}>
                <Text style={[F.small, { color: '#FFE3A3', fontWeight: '800' }]}>{tr('⌚ 手表感应到附近有东西在发光', '⌚ Your watch senses a glow nearby')}</Text>
                <Text style={[F.h3, { color: C.white, marginTop: 2 }]}>{tr('举起手机，用镜头找找  ›', 'Lift the phone and look  ›')}</Text>
              </Pressable>
            </Animated.View>
          )}
          {from === 'watch' ? <Text style={[F.small, { textAlign: 'center', color: C.leaf }]}>{tr('⌚ 从手表开始的', '⌚ Started on the watch')}</Text> : null}
          <Animated.View key={stage} entering={FadeInDown.duration(350)}>
            <Card glow>
              <Tag label={c.name[L]} color={c.tag} />
              <Text style={[F.body, { marginTop: 6 }]}>{lines[stage][L]}</Text>
            </Card>
          </Animated.View>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Text style={s.clock}>{fmt(sec)}</Text>
            <Text style={F.small}>{goal ? tr(`目标 ${goal / 60} 分钟 · ${what}`, `Goal ${goal / 60} min · ${what}`) : tr('自由计时', 'Free timer')}</Text>
          </View>
          {goal > 0 && <Bar value={frac} color={C.leafBtn} />}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label={running ? tr('暂停', 'Pause') : tr('继续', 'Resume')} tone="white" style={{ flex: 1 }} onPress={() => setRunning((r) => !r)} />
            <Btn label={tr('完成', 'Finish')} tone="yellow" style={{ flex: 1 }} onPress={finish} disabled={sec < 1} />
          </View>
        </View>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  trace: { padding: 14, borderRadius: 18, backgroundColor: '#2B2F5A', borderWidth: 1.5, borderColor: '#FFE3A3' },
  clock: { fontSize: 52, fontWeight: '800', color: C.leaf, fontVariant: ['tabular-nums'] },
  demo: { paddingHorizontal: 10, height: 32, borderRadius: 10, justifyContent: 'center', backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine },
  flow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 8 },
  flowStep: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: C.leafPale },
  flowText: { fontWeight: '700', color: C.ink, fontSize: 13 },
}));
