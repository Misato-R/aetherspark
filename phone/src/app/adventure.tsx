import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TRACE_ART } from '../bond';
import { CampusMap, type Pin } from '../CampusMap';
import { COMPANIONS, STORY } from '../lore';
import { another, CURIOS, curioOf, DESTS, destOf, gather, GATHER_LINE, giveUp, reset, sealDone, skipStop, solve, START, start, today, walkTo, type Adventure, type Stop, type StopKind } from '../mind/adventure';
import { along, type P } from '../mind/campus';
import { now, useApp, useTr } from '../store';
import { C, F, themed } from '../theme';
import { Btn, Card, Page, Pill, Sky, Stat, Tag, TopBar } from '../ui';

type W2 = [string, string];
const ICON: Record<StopKind, string> = { tree: '🌳', stone: '🪨', spark: '✨', curio: '❓', rest: '🪑', goal: '🔒' };
const KIND: Record<StopKind, W2> = { tree: ['木材', 'Wood'], stone: ['石头', 'Stone'], spark: ['以太', 'Aether'], curio: ['特殊物品', 'Something odd'], rest: ['歇脚', 'A rest'], goal: ['终点', 'The end'] };
const PUZZLE: Record<Adventure['puzzle'], W2> = { riddle: ['地点谜题', 'A riddle about the place'], echo: ['光点回声', 'Echo of lights'], seal: ['镜头里的封印', 'A seal through the lens'] };
const REST: W2[] = [
  ['坐一会儿吧。走路不是比赛，歇够了再走，路又不会跑。', 'Sit a while. A walk is not a race. The road is not going anywhere.'],
  ['你听，这里比路上安静。我喜欢和你这样坐着。', 'Listen. It is quieter here than on the road. I like sitting with you like this.'],
];
const GLYPHS = ['☾', '✦', '☀', '❄'];
const anyOf = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function Dot({ k, done, big }: { k: StopKind; done?: boolean; big?: boolean }) {
  return <View style={[s.dot, big && { width: 44, height: 44, borderRadius: 22 }, done && { opacity: 0.45 }]}><Text style={{ fontSize: big ? 22 : 16 }}>{done ? '✓' : ICON[k]}</Text></View>;
}

/** Remember a short pattern of lights and tap it back. Needs no camera and no walking about. */
function Echo({ onDone, zh }: { onDone: () => void; zh: boolean }) {
  const [seq, setSeq] = useState<number[]>(() => Array.from({ length: 4 }, () => Math.floor(Math.random() * 4)));
  const [lit, setLit] = useState(-1);
  const [n, setN] = useState(-1); // -1 = showing, otherwise how many the user got right
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (n !== -1) return;
    const ts: ReturnType<typeof setTimeout>[] = [];
    seq.forEach((g, i) => { ts.push(setTimeout(() => setLit(g), 500 + i * 750)); ts.push(setTimeout(() => setLit(-1), 500 + i * 750 + 480)); });
    ts.push(setTimeout(() => setN(0), 500 + seq.length * 750));
    return () => ts.forEach(clearTimeout);
  }, [seq, n]);
  const tap = (g: number) => {
    if (n < 0) return;
    if (g !== seq[n]) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setMsg(zh ? '顺序不对，再看一遍。' : 'Not quite. Watch once more.');
      setSeq(Array.from({ length: 4 }, () => Math.floor(Math.random() * 4))); setN(-1);
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setLit(g); setTimeout(() => setLit(-1), 180);
    if (n + 1 === seq.length) onDone(); else { setN(n + 1); setMsg(''); }
  };
  return (
    <View>
      <Text style={F.small}>{n < 0 ? (zh ? '看好四个光点亮起的顺序……' : 'Watch the order the four lights come on…') : (zh ? `照刚才的顺序点回去（${n}/4）` : `Tap them back in the same order (${n}/4)`)}</Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        {GLYPHS.map((g, i) => (
          <Pressable key={g} onPress={() => tap(i)} style={[s.pad, lit === i && s.padOn]}><Text style={{ fontSize: 26, color: lit === i ? C.ink : C.inkMute }}>{g}</Text></Pressable>
        ))}
      </View>
      {msg ? <Text style={[F.small, { marginTop: 8, color: C.coralDeep, fontWeight: '700' }]}>{msg}</Text> : null}
      {n >= 0 ? <Pressable onPress={() => { setMsg(''); setN(-1); }} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}><Text style={{ color: C.leaf, fontWeight: '800', fontSize: 13 }}>{zh ? '↻ 再看一遍' : '↻ Show me again'}</Text></Pressable> : null}
    </View>
  );
}

export default function AdventureScreen() {
  const tr = useTr();
  const ins = useSafeAreaInsets();
  const { lang, active, evolved, guardian, relics, curios, adv: stored, mats } = useApp();
  const [open, setOpen] = useState<'' | 'stops' | 'why'>('');
  const zh = lang === 'zh', L = zh ? 0 : 1;
  const c = COMPANIONS[active];
  const face = active === 'lumi' && !evolved ? TRACE_ART[guardian] : c.avatar;
  useEffect(() => { today(); }, []);
  const a = stored;

  // demo walking: the emulator has no GPS, so the walk along the route is simulated
  const [pos, setPos] = useState(a?.pos ?? 0);
  const [going, setGoing] = useState(true);
  const [fast, setFast] = useState(false);
  const [safety, setSafety] = useState<Stop | null>(null);
  const [said, setSaid] = useState<{ id: string; text: string } | null>(null);
  const [wrong, setWrong] = useState(false);
  const [story, setStory] = useState<ReturnType<typeof solve>>();
  const posRef = useRef(pos);
  const hereStop = a && a.phase === 'walk' ? a.stops.find((st) => !st.done && pos >= st.at - 4) : undefined;
  const hold = !!hereStop || !!said;
  useEffect(() => {
    if (!a || a.phase !== 'walk' || !going || hold) return;
    const speed = (a.len / 30) * (fast ? 2.5 : 1);
    let last = Date.now(), sent = 0;
    const t = setInterval(() => {
      const n = Date.now(), dt = Math.min(0.3, (n - last) / 1000); last = n;
      const next = a.stops.find((st) => !st.done);
      const p = Math.min(posRef.current + speed * dt, next ? next.at : a.len);
      posRef.current = p; setPos(p);
      if (n - sent > 1000 || (next && p >= next.at - 4)) { sent = n; walkTo(p); }
    }, 100);
    return () => clearInterval(t);
  }, [a, going, hold, fast]);
  useEffect(() => { if (hereStop) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); }, [hereStop?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // back from the lens: a gathered stop shows its result; a broken seal ends the adventure
  useFocusEffect(useCallback(() => { sealDone(); setSafety(null); }, []));

  const me: P | undefined = a ? along(a.line, pos).p : undefined;
  const walked = useMemo(() => { if (!a) return []; const w = along(a.line, pos); return [...a.line.slice(0, w.i + 1), w.p]; }, [a, pos]);
  const fit = useMemo(() => {
    if (!a) return { cx: 0, cy: 0, span: 600 };
    const xs = a.line.map((p) => p[0]), ys = a.line.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, span: Math.max(260, (x1 - x0) * 1.25, (y1 - y0) * 1.25 * 1.3) };
  }, [a]);
  if (!a) return <Sky><Page tabs={false}><TopBar back={tr('返回', 'Back')} /></Page></Sky>;

  const d = destOf(a.dest);
  const pins: Pin[] = [
    { id: 'start', p: START.p, node: <View style={s.dot}><Text style={{ fontSize: 15 }}>🚉</Text></View> },
    ...a.stops.map((st) => ({ id: st.id, p: st.p, node: <Dot k={st.kind} done={!!st.done} big={st.kind === 'goal'} />, size: st.kind === 'goal' ? 44 : 34 })),
    ...(a.phase !== 'brief' && me ? [{ id: 'me', p: me, node: <Image source={face} style={s.me} />, size: 46, z: 5 }] : []),
  ];
  const end = a.line[a.line.length - 1];
  const labels = [{ p: [end[0], end[1] + (a.phase === 'brief' ? fit.span * 0.06 : 24)] as P, text: d.name[L] }];
  const prizeText: W2 = a.prize.kind === 'trace'
    ? [`一缕${COMPANIONS[a.prize.g].lost[0]}的踪迹（第 ${a.prize.ch + 1} 缕）`, `A trace of a lost ${COMPANIONS[a.prize.g].lost[1]} (number ${a.prize.ch + 1})`]
    : relics.includes(a.prize.id) ? d.relic : ['一件还没见过的纪念品', 'A keepsake you have not seen yet'];

  const palGather = (st: Stop) => {
    const what = gather(st.id, 'pal');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const line = st.kind === 'rest' ? anyOf(REST)[L] : GATHER_LINE[active][st.kind as 'tree' | 'stone' | 'spark' | 'curio'][L];
    setSaid({ id: st.id, text: `${line}${st.kind === 'rest' ? '' : tr(`\n拿到了${what}。`, `\nGot ${what}.`)}` });
  };
  const openLens = (st: Stop) => {
    setSafety(null);
    if (st.kind === 'goal') { useApp.getState().set({ sense: { at: now(), items: [{ id: 'seal', kind: 'seal', yaw: -25, y: 0 }], seal: a.prize.kind === 'trace' ? { g: a.prize.g, ch: a.prize.ch } : undefined, opened: true } }); router.push('/ar'); }
    else router.push({ pathname: '/gather', params: { id: st.id } });
  };
  const finish = () => { const r = solve(); setStory(r); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
  const night = (() => { const h = new Date(now()).getHours(); return h >= 19 || h < 6; })();

  const by = (...ks: StopKind[]) => a.stops.filter((st) => ks.includes(st.kind));
  const mat = by('tree', 'stone'), aeth = by('spark'), odd = by('curio'), rest = by('rest');

  // ---------------------------------------------------------------- the briefing
  if (a.phase === 'brief') {
    return (
      <Sky>
        <Page tabs={false}>
          <TopBar back={tr('返回', 'Back')} title={tr('今日冒险', "Today's adventure")} right={<Pill label={tr('想去再去', 'Only if you like')} />} />
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 14 }} showsVerticalScrollIndicator={false}>
            <View style={s.mapCard}>
              <CampusMap style={{ height: 190 }} cx={fit.cx} cy={fit.cy} span={fit.span} route={a.line} pins={pins} labels={labels} />
              <Text style={s.credit}>© OpenStreetMap</Text>
            </View>
            <Card glow>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Image source={face} style={s.face} />
                <View style={{ flex: 1 }}>
                  <Text style={F.small}>{tr(`和${c.name[0]}一起 · 从${START.name[0]}出发`, `With ${c.name[1]} · from ${START.name[1]}`)}</Text>
                  <Text style={F.h2}>{tr(`去 ${d.name[0]}`, `To ${d.name[1].replace(/^The /, 'the ')}`)}</Text>
                </View>
              </View>
              <Text style={[F.body, { marginTop: 8 }]}>{d.about[L]}</Text>
              <View style={[s.stats, { marginTop: 10 }]}>
                <Stat value={tr(`${Math.round(a.len)} 米`, `${Math.round(a.len)} m`)} label={tr('真实路线', 'Real route')} tone="green" />
                <Stat value={tr(`${a.minutes} 分`, `${a.minutes} min`)} label={tr('慢慢走', 'At an easy pace')} tone="blue" />
                <Stat value={`${a.stops.length - 1}`} label={tr('路上的发现', 'Discoveries')} tone="purple" />
              </View>
            </Card>

            <Btn label={tr(`带上${c.name[0]}出发`, `Set off with ${c.name[1]}`)} tone="yellow" onPress={() => { posRef.current = 0; setPos(0); setGoing(true); start(); }} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn small label={tr('换一个地方', 'Another place')} tone="white" style={{ flex: 1 }} onPress={() => another()} />
              <Btn small label={tr('今天不了', 'Not today')} tone="white" style={{ flex: 1 }} onPress={() => router.back()} />
            </View>
            <Card style={{ paddingVertical: 12 }}>
              <Pressable onPress={() => setOpen(open === 'stops' ? '' : 'stops')} style={s.fold}>
                <Text style={s.h}>{tr('路上可能遇到', 'You may come across')}</Text>
                <Text style={s.more}>{open === 'stops' ? tr('收起', 'Less') : tr('展开', 'More')}</Text>
              </Pressable>
              {open !== 'stops' ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {mat.length ? <Tag label={`${mat.map((st) => ICON[st.kind]).join('')} ${tr('基础材料', 'Materials')}`} color={C.leafPale} /> : null}
                  {aeth.length ? <Tag label={`✨ ${tr('以太', 'Aether')}`} color={C.leafPale} /> : null}
                  {odd.length ? <Tag label={`❓ ${tr('特殊物品', 'Something odd')}`} color={C.tag} /> : null}
                  <Tag label={`🔒 ${PUZZLE[a.puzzle][L]}`} color={C.leafPale} />
                </View>
              ) : (
                <>
                  {([[tr('基础材料', 'Materials'), mat], [tr('以太', 'Aether'), aeth], [tr('特殊物品', 'Something odd'), odd], [tr('歇脚', 'A rest'), rest]] as [string, Stop[]][]).filter(([, l]) => l.length).map(([title, l]) => (
                    <View key={title}>
                      <Text style={s.group}>{title}</Text>
                      {l.map((st) => (
                        <View key={st.id} style={s.item}>
                          <Dot k={st.kind} />
                          <View style={{ flex: 1 }}>
                            <Text style={F.h3}>{KIND[st.kind][L]} · <Text style={F.small}>{tr(`约 ${Math.round(st.at / 10) * 10} 米处`, `about ${Math.round(st.at / 10) * 10} m in`)}</Text></Text>
                            <Text style={F.small}>{st.hint[L]}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  ))}
                  <Text style={s.group}>{tr('终点', 'The end')}</Text>
                  <View style={s.item}>
                    <Dot k="goal" />
                    <View style={{ flex: 1 }}>
                      <Text style={F.h3}>{PUZZLE[a.puzzle][L]}</Text>
                      <Text style={F.small}>{tr(`解开以后：${prizeText[0]}。提示：${d.spot[0]}。`, `Behind it: ${prizeText[1]}. Hint: ${d.spot[1]}.`)}</Text>
                    </View>
                  </View>
                </>
              )}
            </Card>

            <Card style={{ paddingVertical: 12 }}>
              <Pressable onPress={() => setOpen(open === 'why' ? '' : 'why')} style={s.fold}>
                <Text style={s.h}>{tr('为什么是这条路', 'Why this way')}</Text>
                <Text style={s.more}>{open === 'why' ? tr('收起', 'Less') : tr(`展开 ${a.why.length} 条`, `All ${a.why.length}`)}</Text>
              </Pressable>
              {(open === 'why' ? a.why : a.why.slice(0, 1)).map((w, i) => <Text key={i} numberOfLines={open === 'why' ? undefined : 1} style={[F.small, { marginTop: 4 }]}>· {w[L]}</Text>)}
            </Card>

            <Text style={[F.small, { textAlign: 'center' }]}>{tr('镜头只在你站稳以后才打开。走路的时候看路，手表上的伙伴会提醒你。', 'The lens only opens once you are standing still. Watch the road while you walk; the companion on your watch will tell you when.')}</Text>

            <Card>
              <Text style={s.h}>{tr(`特殊物品 ${curios.length}/${CURIOS.length}`, `Odd finds ${curios.length}/${CURIOS.length}`)}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {CURIOS.map((x) => <Tag key={x.id} label={curios.includes(x.id) ? `${x.icon} ${x.name[L]}` : '？？？'} color={curios.includes(x.id) ? C.tag : C.leafPale} />)}
              </View>
            </Card>
            <Card>
              <Text style={s.h}>{tr(`纪念品 ${relics.length}/${DESTS.length}`, `Keepsakes ${relics.length}/${DESTS.length}`)}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {DESTS.map((x) => <Tag key={x.key} label={relics.includes(x.key) ? x.relic[L] : `？ · ${x.name[L]}`} color={relics.includes(x.key) ? C.tag : C.leafPale} />)}
              </View>
            </Card>
          </ScrollView>
        </Page>
      </Sky>
    );
  }

  // ---------------------------------------------------------------- walking and the end
  const next = a.stops.find((st) => !st.done);
  const toNext = next ? Math.max(0, Math.round(next.at - pos)) : 0;
  const done = a.phase === 'done';
  return (
    <View style={{ flex: 1, backgroundColor: '#F6EBCF' }}>
      <CampusMap style={StyleSheet.absoluteFill} cx={me?.[0] ?? 0} cy={(me?.[1] ?? 0) + 55} span={300} route={a.line} walked={walked} pins={pins} labels={labels} />
      <View style={{ paddingTop: ins.top + 8 }} pointerEvents="box-none">
        <TopBar back={tr('返回', 'Back')} right={<Pill label={done || a.len - pos < 6 ? tr(`到了 · ${d.name[0]}`, `Arrived · ${d.name[1]}`) : tr(`${d.name[0]} · 还有 ${Math.max(0, Math.round(a.len - pos))} 米`, `${d.name[1]} · ${Math.max(0, Math.round(a.len - pos))} m`)} />} />
      </View>
      {!done ? <View style={[s.demo, { top: ins.top + 62 }]}><Text style={s.demoText}>{tr('演示行走：模拟器没有 GPS，用模拟的步行代替，不计入运动数据', 'Demo walk: no GPS on the emulator, so the walk is simulated and not logged as exercise')}</Text></View> : null}

      <View style={[s.sheet, { paddingBottom: Math.max(ins.bottom, 10) + 10 }]} pointerEvents="box-none">
        {done ? (
          <View style={s.card}>
            <Text style={F.h2}>{a.solved ? tr(`到 ${d.name[0]} 了，谜也解开了`, `You reached ${d.name[1]} and solved it`) : tr('这次先到这里', 'That is it for this time')}</Text>
            <Text style={[F.body, { marginTop: 6 }]}>{tr(`带回去：木材 ${a.got.wood}、石头 ${a.got.stone}、Spark ${a.got.sparks}。`, `Bringing home: ${a.got.wood} wood, ${a.got.stone} stone, ${a.got.sparks} Spark.`)}</Text>
            {a.got.curio ? <View style={s.prize}><Text style={{ fontSize: 22 }}>{curioOf(a.got.curio).icon}</Text><View style={{ flex: 1 }}><Text style={F.small}>{tr('特殊物品', 'An odd find')}</Text><Text style={F.h3}>{curioOf(a.got.curio).name[L]}</Text><Text style={F.small}>{curioOf(a.got.curio).note[L]}</Text></View></View> : null}
            <Text style={F.small}>{tr(`现在一共有木材 ${mats.wood}、石头 ${mats.stone}，可以回岛上的营火那里建造。`, `You now have ${mats.wood} wood and ${mats.stone} stone to build with at the island campfire.`)}</Text>
            {a.solved && a.prize.kind === 'relic' ? <View style={s.prize}><Text style={{ fontSize: 22 }}>🎁</Text><View style={{ flex: 1 }}><Text style={F.small}>{tr('纪念品', 'Keepsake')}</Text><Text style={F.h3}>{d.relic[L]}</Text></View></View> : null}
            {a.solved && a.prize.kind === 'trace' ? <View style={s.prize}><Text style={{ fontSize: 22 }}>📜</Text><View style={{ flex: 1 }}><Text style={F.small}>{story?.back ? tr('有人回来了', 'Someone is back') : tr(`踪迹 ${a.prize.ch + 1}/3`, `Trace ${a.prize.ch + 1}/3`)}</Text><Text style={F.h3}>{STORY[a.prize.g][a.prize.ch].title[L]}</Text></View></View> : null}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {a.solved && a.prize.kind === 'trace' ? <Btn small label={tr('读这缕踪迹', 'Read the trace')} tone="yellow" style={{ flex: 1 }} onPress={() => router.push('/story')} /> : null}
              <Btn small label={tr('带回小岛', 'Take it home')} tone={a.solved && a.prize.kind === 'trace' ? 'white' : 'yellow'} style={{ flex: 1 }} onPress={() => router.replace('/home')} />
              <Btn small label={tr('再去一处', 'Another one')} tone="white" style={{ flex: 1 }} onPress={() => { another(); posRef.current = 0; setPos(0); setSaid(null); }} />
            </View>
          </View>
        ) : said ? (
          <View style={s.card}>
            <View style={s.who}><Image source={face} style={s.face} /><Text style={[F.body, { flex: 1 }]}>{said.text}</Text></View>
            <Btn small label={tr('继续走', 'Walk on')} tone="yellow" style={{ marginTop: 10 }} onPress={() => { setSaid(null); setGoing(true); }} />
          </View>
        ) : safety ? (
          <View style={s.card}>
            <Text style={F.h3}>{tr('先站稳，再打开镜头', 'Stand still first, then open the lens')}</Text>
            <Text style={[F.body, { marginTop: 6 }]}>{tr('走到路边或空地上。不要在马路中间、台阶上和水边看屏幕。', 'Step to the side of the path or onto open ground. Never look at the screen in the road, on steps or at the water’s edge.')}</Text>
            {night ? <Text style={[F.small, { marginTop: 4, color: C.coralDeep, fontWeight: '700' }]}>{tr('现在天黑了，建议不开镜头，让伙伴去就好。', 'It is dark now. Better to leave the lens closed and let your companion go.')}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Btn small label={tr('我站好了，打开镜头', 'I am standing still. Open it')} tone="yellow" style={{ flex: 3 }} onPress={() => openLens(safety)} />
              <Btn small label={tr('算了', 'Never mind')} tone="white" style={{ flex: 1 }} onPress={() => setSafety(null)} />
            </View>
          </View>
        ) : hereStop && hereStop.kind === 'goal' ? (
          <View style={s.card}>
            <View style={s.row}><Tag label={tr(`终点 · ${PUZZLE[a.puzzle][0]}`, `The end · ${PUZZLE[a.puzzle][1]}`)} color={c.tag} /><Text style={F.small}>{d.name[L]}</Text></View>
            {a.puzzle === 'riddle' && d.riddle ? <>
              <Text style={[F.body, { marginTop: 8 }]}>{d.riddle.q[L]}</Text>
              <View style={{ gap: 8, marginTop: 10 }}>
                {d.riddle.a.map((opt, i) => <Btn key={i} small tone="white" label={opt[L]} onPress={() => { if (i === d.riddle!.ok) finish(); else { setWrong(true); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}); } }} />)}
              </View>
              {wrong ? <Text style={[F.small, { marginTop: 8, color: C.coralDeep, fontWeight: '700' }]}>{tr(`${c.name[0]}：不对哦。抬头再看一眼，不着急。`, `${c.name[1]}: not that one. Look again, no hurry.`)}</Text> : null}
            </> : a.puzzle === 'echo' ? <View style={{ marginTop: 8 }}><Echo zh={zh} onDone={finish} /></View> : <>
              <Text style={[F.body, { marginTop: 8 }]}>{tr(`${c.name[0]}：踪迹就在这里，可是被封印着。打开镜头，按顺序点亮周围的三个符号。`, `${c.name[1]}: the trace is right here, but it is sealed. Open the lens and light the three glyphs around you in order.`)}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn small label={tr('打开镜头', 'Open the lens')} tone="yellow" style={{ flex: 1 }} onPress={() => setSafety(hereStop)} />
              </View>
            </>}
            <Pressable onPress={() => giveUp()} hitSlop={8} style={{ alignSelf: 'center', marginTop: 10 }}><Text style={[F.small, { color: C.leaf, fontWeight: '700' }]}>{tr('今天先不解，直接回去', 'Leave it for today')}</Text></Pressable>
          </View>
        ) : hereStop ? (
          <View style={s.card}>
            <View style={s.row}><Tag label={tr(`发现 · ${KIND[hereStop.kind][0]}`, `Found · ${KIND[hereStop.kind][1]}`)} color={c.tag} /><Text style={{ fontSize: 22 }}>{ICON[hereStop.kind]}</Text></View>
            <View style={[s.who, { marginTop: 8 }]}>
              <Image source={face} style={s.face} />
              <Text style={[F.body, { flex: 1 }]}>{hereStop.kind === 'rest'
                ? tr(`${c.name[0]}：前面有张长椅。要不要坐一会儿？`, `${c.name[1]}: there is a bench ahead. Shall we sit a while?`)
                : hereStop.kind === 'tree' ? tr(`${c.name[0]}：看，${hereStop.place[0]}。挑一棵，我去采点木材？`, `${c.name[1]}: look, ${hereStop.place[1].toLowerCase()}. Pick one and I will fetch some wood?`)
                : hereStop.kind === 'stone' ? tr(`${c.name[0]}：这里有${hereStop.place[0]}。带两块回去盖房子？`, `${c.name[1]}: ${hereStop.place[1].toLowerCase()} here. Take a couple home to build with?`)
                : hereStop.kind === 'curio' ? tr(`${c.name[0]}：等等，草丛里有个不属于这里的东西。我去看看？`, `${c.name[1]}: wait, something in the grass does not belong here. Shall I look?`)
                : tr(`${c.name[0]}：${hereStop.place[0]}旁边有东西在发光，是以太！`, `${c.name[1]}: something glows beside ${hereStop.place[1]}. Aether!`)}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Btn small label={hereStop.kind === 'rest' ? tr('坐一会儿', 'Sit a while') : tr(`让${c.name[0]}去`, `Send ${c.name[1]}`)} tone="yellow" style={{ flex: 1 }} onPress={() => palGather(hereStop)} />
              {hereStop.kind !== 'rest' ? <Btn small label={tr('用镜头看', 'Use the lens')} tone="white" style={{ flex: 1 }} onPress={() => setSafety(hereStop)} /> : null}
              <Btn small label={tr('不了', 'Skip')} tone="white" onPress={() => skipStop(hereStop.id)} />
            </View>
          </View>
        ) : (
          <View style={s.card}>
            <View style={s.who}>
              <Image source={face} style={s.face} />
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{next ? tr(`下一处：${KIND[next.kind][0]} · ${toNext} 米`, `Next: ${KIND[next.kind][1].toLowerCase()} · ${toNext} m`) : ''}</Text>
                <Text style={F.small} numberOfLines={2}>{next?.hint[L]}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Btn small label={going ? tr('停一下', 'Pause') : tr('继续走', 'Walk on')} tone={going ? 'white' : 'yellow'} style={{ flex: 1 }} onPress={() => setGoing(!going)} />
              <Btn small label={fast ? tr('正常速度', 'Normal speed') : tr('走快一点', 'Faster')} tone="white" style={{ flex: 1 }} onPress={() => setFast(!fast)} />
              <Btn small label={tr('放弃', 'Stop')} tone="white" onPress={() => { reset(); router.back(); }} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  fold: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  more: { color: C.leaf, fontWeight: '800', fontSize: 13 },
  group: { fontSize: 11.5, fontWeight: '800', color: C.inkMute, marginTop: 12 },
  mapCard: { borderRadius: 20, overflow: 'hidden', borderWidth: 1.5, borderColor: C.cardLine },
  credit: { position: 'absolute', right: 8, bottom: 4, fontSize: 9, color: '#9A8562' },
  face: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine },
  me: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.card, borderWidth: 2.5, borderColor: '#3F8F6B' },
  stats: { flexDirection: 'row', gap: 8, marginTop: 12 },
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 10 },
  dot: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#C4A77B' },
  demo: { position: 'absolute', left: 14, right: 14, alignItems: 'center' },
  demoText: { fontSize: 11, color: '#7A5E3A', backgroundColor: 'rgba(255,248,230,0.92)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', textAlign: 'center' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  card: { backgroundColor: 'rgba(255,255,255,0.97)', borderRadius: 20, padding: 14, borderWidth: 1.5, borderColor: C.cardLine },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  who: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  prize: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 10, padding: 10, borderRadius: 14, backgroundColor: C.peach },
  pad: { flex: 1, height: 62, borderRadius: 16, backgroundColor: C.leafPale, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.leafLine },
  padOn: { backgroundColor: '#FFE3A3', borderColor: '#F2C66D' },
}));
