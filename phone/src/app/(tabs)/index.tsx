import { nOf } from '../../plural';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconBolt, IconChat, IconIsland, IconPen, IconQuest } from '../../icons';
import { AWAKE_MAX, demoNextDay, level, levelProgress, poke, say, TRACE_ART } from '../../bond';
import { COMPANIONS, ORDER, STORY } from '../../lore';
import { growth, STAGES } from '../../mind/growth';
import { plan } from '../../mind/quests';
import { setBusy } from '../../mind/act';
import { destOf } from '../../mind/adventure';
import { Stage, type Show, type StageRef } from '../../Stage';
import { acts as allActs, getWeek, loadWeather, todayIdx, wxWord } from '../../mind/plan';
import { WeatherDetail, WxIcon, wxSign } from '../../Weather';
import { now, nowDate, todayMinutes, useApp, useTr } from '../../store';
import { C, F, themed } from '../../theme';
import { Bar, Btn, Card, Dots, Page, Pill, Sky, Tag } from '../../ui';
import { useWatchLinked } from '../../wear';
import { MindCard } from '../../MindCard';
import { LogSheet } from '../../LogSheet';
import { useTarget, useTour, useTourScroll } from '../../tour';
import { GUIDES } from '../../guide';

export default function CompanionScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const { active, companions, lang, account, features, sessions, guardian, evolved, awake, awakeDay, bond, line, pendingStory, traceDay, sense, events, memories, know, clockShift, week, wx, acts: myActs, busyUntil, adv } = useApp();
  const busyOn = busyUntil > now();
  const [busyPick, setBusyPick] = useState(false);
  const hm = (t: number) => { const d = new Date(t), tm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, n = nowDate(), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime()) / 86400e3); return days === 0 ? tm : days >= 2 ? tr(`后天 ${tm}`, `${tm} in 2 days`) : tr(`明天 ${tm}`, `${tm} tomorrow`); };
  const done = todayMinutes(sessions);
  // Today's small goal follows the week plan (plan page) when something is planned for today.
  const planned = getWeek(week).days[todayIdx()];
  const goalMin = planned.kind === 'move' || planned.kind === 'light' ? planned.mins : 10;
  const goalAct = planned.kind === 'move' || planned.kind === 'light' ? (allActs(myActs)[planned.act] ?? allActs(myActs)[0]) : (['散步', 'walk'] as [string, string]);
  useFocusEffect(useCallback(() => { loadWeather(); }, []));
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
  // The companion waves when you arrive, and stands proud when you come back having moved.
  const [show, setShow] = useState<Show | undefined>();
  // Her head follows a finger anywhere on the page; the page stops scrolling while she is carried.
  const stage = useRef<StageRef>(null);
  const [carrying, setCarrying] = useState(false);
  const [wxOpen, setWxOpen] = useState(false);
  const seenMin = useRef<number | undefined>(undefined);
  useFocusEffect(useCallback(() => {
    const m = todayMinutes(useApp.getState().sessions);
    const k: Show['k'] | undefined = seenMin.current === undefined ? 'greet' : m > seenMin.current ? 'proud' : undefined;
    seenMin.current = m;
    if (k) setShow((x) => ({ k, n: (x?.n ?? 0) + 1 }));
  }, []));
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
    explore: useTarget('explore'), home: useTarget('home'), memory: useTarget('memory'), grow: useTarget('grow'),
  };
  useFocusEffect(useCallback(() => {
    const st = useApp.getState();
    if (st.tourDone || tour.active) return;
    const t = setTimeout(() => tour.start(GUIDES.home.steps()), 700);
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
        <ScrollView {...scroll} scrollEnabled={!carrying}
          onTouchStart={(e) => stage.current?.lookAt(e.nativeEvent.pageX, e.nativeEvent.pageY)} onTouchMove={(e) => stage.current?.lookAt(e.nativeEvent.pageX, e.nativeEvent.pageY)} onTouchEnd={() => stage.current?.lookAt()}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56 }} showsVerticalScrollIndicator={false}>
          <View style={s.head}>
            <Text style={F.h2}>Aetherspark</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <View {...T.watch}><Pill label={linked ? tr('⌚ 手表已连接', '⌚ Watch linked') : tr('⌚ 未连接', '⌚ No watch')} /></View>
              <Pressable onPress={() => setWxOpen((v) => !v)} hitSlop={8}><Pill label={wx ? `${wxSign(wx.code)} ${wx.temp}°C ${wxOpen ? '⌃' : '⌄'}` : '--°C'} /></Pressable>
            </View>
          </View>

          {wx && wxOpen ? (
            <Card style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <WxIcon code={wx.code} size={40} />
                <Text style={{ fontSize: 32, fontWeight: '900', color: C.ink }}>{`${wx.temp}°`}</Text>
                <Text style={[F.h3, { flex: 1 }]}>{`${wx.city} · ${wxWord(wx.code)[L]}`}</Text>
                <Pressable onPress={() => setWxOpen(false)} hitSlop={10}><Text style={[F.small, { color: C.leaf, fontWeight: '800' }]}>{tr('收起 ⌃', 'Close ⌃')}</Text></Pressable>
              </View>
              <WeatherDetail wx={wx} L={L} />
            </Card>
          ) : null}
          <View style={s.roster} {...T.roster}>
            {ORDER.filter((id) => companions.includes(id)).map((id) => {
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
              <Text style={s.homeChipText}>{tr('家园', 'Island')}</Text>
            </Pressable>}
          </View>

          <View {...T.stage}><Stage key={`${active}-${evolved}`} art={art} tap={tap} size={250} onPoke={() => poke(L === 0)}
            alive show={show} poses={active === 'lumi' && !evolved ? undefined : c.poses} onAct={(a) => { const l = c.acts[a]; if (l) say(l[L]); }}
            ref={stage} rig={active === 'kiri'} onDrag={setCarrying} /></View>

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
                <Text style={F.h3}>{planned.kind === 'rest' ? tr('今天休息，休息也算数', 'Rest today. Rest counts too') : tr(`一次 ${goalMin} 分钟的${goalAct[0]}`, `A ${goalMin}-minute ${goalAct[1].toLowerCase()}`)}</Text>
                <Text style={F.small}>{done >= goalMin ? tr(`完成了！今天动了 ${done} 分钟`, `Done! ${nOf(done, 'minute')} today`) : done > 0 ? tr(`已经 ${done} 分钟了`, `${nOf(done, 'minute')} so far`) : tr('还没开始，不着急', 'Not started yet. No rush')}</Text>
                <Bar value={Math.max(0.05, Math.min(1, done / goalMin))} color={C.leafBtn} />
              </View>
            </View>

            <View style={s.actions}>
              <Btn label={tr('和它聊天', 'Chat')} tone="blue" icon={<IconChat size={18} color={C.white} />} style={{ flex: 1 }} small onPress={() => router.push('/chat')} />
              <Btn label={tr('记一笔', 'Log')} tone="green" icon={<IconPen size={18} color={C.leafDeep} />} style={{ flex: 1 }} small onPress={() => setLogOpen(true)} />
            </View>
            <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); if (busyOn) setBusy(0); else setBusyPick(!busyPick); }} style={[s.busy, busyOn && s.busyOn]}>
              <Text style={{ fontSize: 15 }}>{busyOn ? '🔕' : '🔔'}</Text>
              <Text style={[F.small, { flex: 1, fontWeight: '700', color: busyOn ? C.ink : C.inkSoft }]}>{busyOn ? tr(`忙碌模式开着，到 ${hm(busyUntil)} 前我不来打扰`, `Busy mode on. I stay away until ${hm(busyUntil)}`) : tr('我现在在忙：先别提醒我', 'I am busy: hold the nudges')}</Text>
              <Text style={[F.small, { color: C.leaf, fontWeight: '800' }]}>{busyOn ? tr('结束', 'End') : busyPick ? tr('收起', 'Close') : tr('选时长', 'How long')}</Text>
            </Pressable>
            {busyPick && !busyOn ? (
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, marginRight: 58 }}>
                {([[2, '2小时', '2 h'], [6, '半天', '6 h'], [24, '1 天', '1 day'], [48, '2 天', '2 days']] as const).map(([h, zh, en]) => (
                  <Btn key={h} small tone="white" style={{ flex: 1 }} label={tr(zh, en)} onPress={() => { setBusy(h); setBusyPick(false); say(tr(`好，接下来 ${zh.replace(' ', '')}我安静点，你先忙。`, `Okay. I will keep quiet for ${en}. Go do your thing.`)); }} />
                ))}
              </View>
            ) : null}
          </Card></View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Pressable {...T.grow} onPress={() => router.push('/growth')} style={{ paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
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
            <Pressable onPress={() => router.push('/adventure')} style={s.adv}>
              <Text style={{ fontSize: 30 }}>🗺️</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#FFE3A3', fontWeight: '800', fontSize: 13 }}>{adv?.phase === 'walk' ? tr('冒险进行中', 'Adventure in progress') : adv?.phase === 'done' ? tr('今天的冒险走完了', "Today's adventure is done") : tr('今日冒险 · 任务', "Today's adventure · Quest")}</Text>
                <Text style={{ color: C.white, fontWeight: '800', fontSize: 16, marginTop: 2 }}>{adv ? tr(`${adv.phase === 'walk' ? '继续去' : adv.phase === 'done' ? '看看带回了什么 · ' : '去'} ${destOf(adv.dest).name[0]}`, `${adv.phase === 'walk' ? 'Carry on to' : adv.phase === 'done' ? 'See what came back · ' : 'To'} ${destOf(adv.dest).name[1]}`) : tr(`和${c.name[0]}走一条真实路线`, `Walk a real route with ${c.name[1]}`)}</Text>
                <Text style={{ color: '#D9DCF5', fontSize: 12, marginTop: 2 }}>{tr('路上采木材、捡石头，终点解一道谜', 'Gather wood and stone on the way, solve a puzzle at the end')}</Text>
              </View>
              <Text style={{ color: '#FFE3A3', fontWeight: '800', fontSize: 20 }}>›</Text>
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

const s = themed(() => StyleSheet.create({
  badge: { backgroundColor: C.tag, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 },
  badgeText: { fontSize: 11, fontWeight: '800', color: C.ink },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  story: { padding: 14, borderRadius: 18, backgroundColor: '#2B2F5A', borderWidth: 1.5, borderColor: '#FFE3A3', marginBottom: 10 },
  roster: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  ava: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine,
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
    backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine,
  },
  findIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: C.leafPale, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.04)' },
  busyOn: { backgroundColor: '#FFE9B8' },
  adv: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: '#2B2F5A', borderWidth: 1.5, borderColor: '#FFE3A3', marginBottom: 10 },
}));
