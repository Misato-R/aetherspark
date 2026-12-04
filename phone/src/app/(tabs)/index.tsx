import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconBolt, IconChat, IconIsland, IconPen, IconQuest } from '../../icons';
import { AWAKE_MAX, demoNextDay, level, levelProgress, poke, say, TRACE_ART } from '../../bond';
import { COMPANIONS, ORDER, STORY } from '../../lore';
import { growth, STAGES } from '../../mind/growth';
import { plan } from '../../mind/quests';
import { Stage } from '../../Stage';
import { now, nowDate, todayMinutes, useApp, useTr } from '../../store';
import { C, F } from '../../theme';
import { Bar, Btn, Card, Dots, Page, Pill, Sky, Tag } from '../../ui';
import { useWatchLinked } from '../../wear';
import { MindCard } from '../../MindCard';
import { LogSheet } from '../../LogSheet';
import { useTarget, useTour, type Step } from '../../tour';

export default function CompanionScreen() {
  const tr = useTr();
  const { active, companions, lang, account, features, sessions, guardian, evolved, awake, awakeDay, bond, line, pendingStory, traceDay, sense, events, memories, know, clockShift } = useApp();
  const done = todayMinutes(sessions);
  const c = COMPANIONS[active];
  const L = lang === 'zh' ? 0 : 1;
  const pl = features.explore ? plan() : undefined;
  void traceDay; // re-render when a trace is found
  const findSub = !pl ? tr('走散的伙伴都回来了', 'Every lost companion is back')
    : pl.state === 'foundToday' ? tr(`今天已捡到一缕 · ${pl.ch}/3`, `Found one today · ${pl.ch}/3`)
    : tr(`有一缕${COMPANIONS[pl.g].lost[0]}的气息在你常走的路上 · ${pl.ch}/3`, `A trace of a lost ${COMPANIONS[pl.g].lost[1]} on your usual way · ${pl.ch}/3`);
  const linked = useWatchLinked();
  const isLumi = active === 'lumi';
  const art = isLumi && !evolved ? TRACE_ART[guardian] : c.art;
  const tap = isLumi && !evolved ? TRACE_ART[guardian] : c.tap;
  const canEvolve = !evolved && awake >= AWAKE_MAX;
  const creditedToday = awakeDay === nowDate().toDateString();
  const [opened] = useState(() => now());
  const fresh = line && opened - line.at < 30 * 60e3;
  const text = fresh ? line!.text : c.hello[L];
  const pts = bond[active] ?? 0;
  const [logOpen, setLogOpen] = useState(false);
  // Growth (mind/growth.ts): the stage and how many guesses are waiting for an answer. Recomputed only when its inputs change.
  const grow = useMemo(() => {
    const g = growth(active);
    return { stage: STAGES[g.stage].name, guesses: g.facets.filter((f) => f.state === 'guess').length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, events.length, memories, know, pts, clockShift]);

  // Guidance: the first time the companion page is shown, the companion walks through it (tour.tsx).
  const tour = useTour();
  const T = {
    stage: useTarget('stage'), card: useTarget('card'), watch: useTarget('watch'), roster: useTarget('roster'),
    explore: useTarget('explore'), home: useTarget('home'), memory: useTarget('memory'),
  };
  useFocusEffect(useCallback(() => {
    const st = useApp.getState();
    if (st.tourDone || tour.active) return;
    const n = COMPANIONS[st.active].name;
    const steps: Step[] = [
      { target: 'stage', zh: `我是${n[0]}。戳戳我会有反应；你动起来，我也会跟着变亮、成长。`, en: `I am ${n[1]}. Tap me and I react; as you move, I grow brighter.` },
      { target: 'card', zh: '这里是我想对你说的话和今天的小目标。目标很小，做到一点就算。', en: 'This is what I want to tell you, and today’s small goal. Small on purpose: a little counts.' },
      { target: 'tab-start', zh: '想动的时候按中间这个。我只给你两三个现在合适的选择，也可以直接自由计时。', en: 'When you feel like moving, press the middle button. I offer just two or three options that fit right now.' },
      ...(st.features.explore ? [{ target: 'explore', zh: '今日发现：顺路就能遇到走散伙伴的踪迹。不用专门跑，路过就算。', en: 'Today’s find: traces of lost companions along your usual way. No detours needed.' }] : []),
      ...(st.features.home ? [{ target: 'home', zh: '运动会变成 Spark。到家园的营火用 Spark 换材料，把小岛一点点建起来。家园在「我的」里也能找到。', en: 'Moving turns into Spark. Trade it at the island campfire for materials and build the island. Home is also under Me.' }] : []),
      { target: 'memory', zh: '我会学你的习惯：常在什么时候动、什么时候不方便，越熟越少打扰你。改做法前我都会先问你，记住的事都能让我忘掉。', en: 'I learn your rhythm: when you move, when it is a bad time, and I bother you less as I learn. I always ask before changing, and you can make me forget anything.' },
      { target: 'watch', zh: '戴着手表的话，提醒、计时和我的回应都会同步到手表上。', en: 'With the watch on, nudges, the timer and my replies show up on your wrist too.' },
      { target: 'tab-me', zh: '不想要探索或家园？在「我的」里一键关掉。也可以在那里重新看这段引导。', en: 'Do not want exploring or the island? Switch them off under Me. You can replay this tour there too.' },
    ];
    const t = setTimeout(() => tour.start(steps), 700);
    return () => clearTimeout(t);
  }, [tour]));

  const switchTo = (id: typeof active) => {
    if (id === active) return;
    Haptics.selectionAsync().catch(() => {});
    useApp.getState().set({ active: id });
    say(COMPANIONS[id].hello[L]); // user test: switching gave no feedback
  };

  return (
    <Sky>
      <Page>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56 }} showsVerticalScrollIndicator={false}>
          <View style={s.head}>
            <Text style={F.h2}>Aetherspark</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <View {...T.watch}><Pill label={linked ? tr('⌚ 手表已连接', '⌚ Watch linked') : tr('⌚ 未连接', '⌚ No watch')} /></View>
              <Pill label={tr('☀ 18°C', '☀ 18°C')} />
            </View>
          </View>

          <View style={s.roster} {...T.roster}>
            {ORDER.map((id) => {
              const met = companions.includes(id);
              const on = id === active;
              return (
                <Pressable
                  key={id}
                  onPress={() => (met ? switchTo(id) : router.push(`/companion/${id}`))}
                  style={[s.ava, on && s.avaOn, !met && s.avaLocked]}
                >
                  <Image source={met ? COMPANIONS[id].avatar : COMPANIONS[id].art} style={[s.avaImg, !met && { opacity: 0.18, tintColor: C.ink, resizeMode: 'contain' }]} />
                  {!met && <Text style={s.q}>?</Text>}
                </Pressable>
              );
            })}
            {features.home && <Pressable {...T.home} onPress={() => router.push('/home')} style={s.homeChip}>
              <IconIsland size={18} color={C.leaf} />
              <Text style={s.homeChipText}>{tr('家园', 'Home')}</Text>
            </Pressable>}
          </View>

          <View {...T.stage}><Stage key={`${active}-${evolved}`} art={art} tap={tap} size={250} onPoke={() => poke(L === 0)} /></View>

          <MindCard />
          <View {...T.card}><Card style={{ marginTop: 12 }}>
            <View style={s.row}>
              <Tag label={c.name[L]} color={c.tag} />
              {isLumi && !evolved ? (
                <Pressable onLongPress={demoNextDay} delayLongPress={600} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={F.small}>{tr(`觉醒 ${awake}/${AWAKE_MAX}`, `Awakening ${awake}/${AWAKE_MAX}`)}</Text>
                  <Dots n={awake} of={AWAKE_MAX} color={C.tag} />
                </Pressable>
              ) : (
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={F.small}>{tr(`羁绊 Lv${level(pts)}`, `Bond Lv${level(pts)}`)}</Text>
                    <Dots n={level(pts)} of={5} color={C.leafBtn} />
                  </View>
                  <View style={{ width: 90 }}><Bar value={Math.max(0.04, levelProgress(pts))} color={C.tag} /></View>
                </View>
              )}
            </View>
            {fresh && line!.from === 'watch' ? <Text style={[F.small, { color: C.leaf, marginTop: 8 }]}>{tr('⌚ 来自手表', '⌚ From the watch')}</Text> : null}
            <Text style={[F.body, { fontSize: 17, fontWeight: '800', marginTop: fresh && line!.from === 'watch' ? 2 : 10 }]}>
              {!fresh && account?.nickname ? tr(`${account.nickname}，`, `${account.nickname}, `) : ''}
              {text}
            </Text>
            {isLumi && !evolved && !canEvolve ? (
              <Text style={[F.small, { marginTop: 6 }]}>
                {creditedToday ? tr('今天的光已经收到啦，明天再见。', 'Today’s light is in. See you tomorrow.') : tr('今天动一动（手机或手表都算），我就亮一点。', 'Move a little today (phone or watch) and I glow a bit more.')}
              </Text>
            ) : null}
            {canEvolve ? (
              <Btn label={tr('Lumi 攒够光了 · 看它进化', 'Lumi has enough light · Watch it evolve')} tone="purple" style={{ marginTop: 12 }} onPress={() => router.push('/evolve')} />
            ) : null}

            <View style={s.goal}>
              <View style={s.bolt}><IconBolt /></View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={F.small}>{tr('今天的小目标', "Today's small goal")}</Text>
                <Text style={F.h3}>{tr('一次 10 分钟的散步', 'A 10-minute walk')}</Text>
                <Text style={F.small}>{done >= 10 ? tr(`完成了！今天动了 ${done} 分钟`, `Done! ${done} minutes today`) : done > 0 ? tr(`已经 ${done} 分钟了`, `${done} minutes so far`) : tr('还没开始，不着急', 'Not started yet. No rush')}</Text>
                <Bar value={Math.max(0.05, Math.min(1, done / 10))} color={C.leafBtn} />
              </View>
            </View>

            <View style={s.actions}>
              <Btn label={tr('和它聊天', 'Chat')} tone="blue" icon={<IconChat size={18} color={C.white} />} style={{ flex: 1 }} small onPress={() => router.push('/chat')} />
              <Btn label={tr('记一笔', 'Log')} tone="green" icon={<IconPen size={18} color={C.leafDeep} />} style={{ flex: 1 }} small onPress={() => setLogOpen(true)} />
            </View>
          </Card></View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Pressable onPress={() => router.push('/growth')} style={{ paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[F.small, { color: C.leaf, fontWeight: '700' }]}>{tr(`成长 · ${grow.stage[0]} ›`, `Growth · ${grow.stage[1]} ›`)}</Text>
              {grow.guesses > 0 && <View style={s.badge}><Text style={s.badgeText}>{tr(`${grow.guesses} 条猜想`, `${grow.guesses} to answer`)}</Text></View>}
            </Pressable>
            <Pressable {...T.memory} onPress={() => router.push('/memory')} style={{ paddingVertical: 8 }}>
              <Text style={[F.small, { color: C.leaf, fontWeight: '700' }]}>{tr(`${c.name[0]}记得的事 ›`, `What ${c.name[1]} remembers ›`)}</Text>
            </Pressable>
          </View>
          {sense && (
            <Pressable onPress={() => router.push('/ar')} style={s.story}>
              <Text style={{ color: '#FFE3A3', fontWeight: '800', fontSize: 13 }}>{tr('⌚ 手表感应到附近有东西在发光', '⌚ Your watch senses a glow nearby')}</Text>
              <Text style={{ color: C.white, fontWeight: '800', fontSize: 16, marginTop: 2 }}>{tr('举起手机，用镜头找找  ›', 'Lift the phone and look  ›')}</Text>
            </Pressable>
          )}
          {pendingStory && (
            <Pressable onPress={() => router.push('/story')} style={s.story}>
              <Text style={{ color: '#FFE3A3', fontWeight: '800', fontSize: 13 }}>{tr('路上捡到了一缕踪迹', 'You picked up a trace on the way')}</Text>
              <Text style={{ color: C.white, fontWeight: '800', fontSize: 16, marginTop: 2 }}>{STORY[pendingStory.g][pendingStory.ch].title[L]}  ›</Text>
            </Pressable>
          )}
          {features.explore && (
            <Pressable {...T.explore} onPress={() => router.push('/explore')} style={[s.find, { marginTop: 0 }]}>
              <View style={s.findIcon}><IconQuest color={C.leaf} /></View>
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{tr('今日发现', "Today's find")}</Text>
                <Text style={F.small}>{findSub}</Text>
              </View>
              <Text style={{ color: C.leaf, fontWeight: '800' }}>›</Text>
            </Pressable>
          )}
        </ScrollView>
        <LogSheet open={logOpen} onClose={() => setLogOpen(false)} />
      </Page>
    </Sky>
  );
}

const s = StyleSheet.create({
  badge: { backgroundColor: C.tag, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 },
  badgeText: { fontSize: 11, fontWeight: '800', color: C.ink },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  story: { padding: 14, borderRadius: 18, backgroundColor: '#2B2F5A', borderWidth: 1.5, borderColor: '#FFE3A3', marginBottom: 10 },
  roster: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  ava: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: C.white, borderWidth: 2, borderColor: C.cardLine,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avaOn: { borderColor: C.yellowDeep, borderWidth: 3 },
  avaLocked: { backgroundColor: C.cream, borderStyle: 'dashed' },
  avaImg: { width: 42, height: 42 },
  q: { position: 'absolute', fontSize: 18, fontWeight: '900', color: C.inkSoft },
  homeChip: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 40, borderRadius: 13,
    backgroundColor: C.leafPale, borderWidth: 2, borderColor: '#A9C4B7', borderBottomWidth: 5,
  },
  homeChipText: { fontWeight: '800', color: C.leaf, fontSize: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goal: {
    flexDirection: 'row', gap: 12, marginTop: 14, padding: 12, borderRadius: 16, borderWidth: 2, borderColor: C.cardLine,
  },
  bolt: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.peach, alignItems: 'center', justifyContent: 'center' },
  find: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 14, borderRadius: 18,
    backgroundColor: C.white, borderWidth: 1.5, borderColor: C.cardLine,
  },
  findIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: C.leafPale, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
});
