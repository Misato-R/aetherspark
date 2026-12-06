import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home3D, type Home3DRef, type HomePick } from '../Home3D';
import { ROOM_PROPS } from '../home3d/room';
import { HOMES, type HomeId } from '../home3d/world';
import { COMPANIONS } from '../lore';
import { record } from '../mind/log';
import { TRACES } from '../mind/quests';
import { nowDate, useApp, useTr } from '../store';
import { C, F } from '../theme';
import { Mark } from '../tour';
import { Btn, Pill, Tag, TopBar } from '../ui';

type W2 = [string, string];
const HOUSE: Record<HomeId, { name: W2; about: W2 }> = {
  kiri: { name: ['小雾的狐火小社', "Kiri's foxfire shrine"], about: ['朱红的柱子，屋脊上一对狐耳，门前还有一座小小的鸟居。风铃是她自己挂的。', 'Vermilion posts, a pair of fox ears on the ridge and a tiny gate out front. She hung the wind chime herself.'] },
  van: { name: ['老范的守夜塔', "Van's night-watch tower"], about: ['高台上的圆塔，顶上的蓝色光环整夜亮着。他说这座岛的夜由他来守。', 'A round tower on the terrace, its blue halo lit all night. He says the island’s nights are his to keep.'] },
  dina: { name: ['Dina 的蛋壳屋', "Dina's eggshell house"], about: ['一颗大蛋壳做的家，门口放着枕头，旁边挂着沙袋。先睡一觉，再打一套拳。', 'A home made from a big eggshell, a pillow by the door and a punch bag beside it. A nap first, then a round of boxing.'] },
};
const HI: Record<HomeId, { day: W2[]; night: W2[] }> = {
  kiri: { day: [['哼，我才没有在等你。只是刚好路过门口。', 'Hmph, I was not waiting for you. I just happened to pass the door.'], ['院子里的风铃是我挂的，不用谢。', 'I hung the wind chime in the yard. No need to thank me.'], ['这片草地，归我巡逻。', 'This lawn is mine to patrol.']], night: [['这么晚还不睡？……我给你留了灯。', 'Still up this late? …I left a light on for you.']] },
  van: { day: [['我在。', 'I am here.'], ['今天天气还行，适合走一走。你觉得呢？', 'The weather is fair today, good for a walk. What do you think?'], ['轻点，我关节有点响。', 'Gently. My joints creak a little.']], night: [['我在。灯给你留着。', 'I am here. The light stays on for you.'], ['今天辛苦了。门我看着。', 'You worked hard today. I will watch the door.']] },
  dina: { day: [['唔……我没睡，我在思考。', 'Mm… I was not asleep. I was thinking.'], ['今天去哪儿跑？我发带都戴好了！', 'Where are we running today? My headband is already on!'], ['嘿嘿，你戳我，我就有力气了。', 'Hehe, poke me and I have energy again.']], night: [['呼啊……今天也辛苦啦。我先睡为敬。', 'Yaaawn… well done today. I shall sleep first, with respect.'], ['梦里我跑赢你了。嘿嘿，只是梦里。', 'I beat you in a dream. Hehe, only in a dream.']] },
};
const GREET: Record<HomeId, W2> = {
  kiri: ['进来吧。……鞋子脱在门口。', 'Come in. …Shoes off at the door.'],
  van: ['欢迎。地方小，你随便坐。', 'Welcome. It is a small place. Sit wherever you like.'],
  dina: ['欢迎来我家！……我刚刚没在睡觉。', 'Welcome to my home! …I was not asleep just now.'],
};
/** Building at the campfire. Spark comes from moving, wood and stone from adventures (or a trade); both are needed. */
type Cost = { sparks: number; wood: number; stone: number };
const ISLET: { name: W2; about: W2; line: W2; cost: Cost }[] = [
  { name: ['花田小岛', 'Flower-field islet'], about: ['从东边的海里升起一座开满花的小岛，有风车和长椅。', 'An islet full of flowers rises from the sea to the east, with a windmill and a bench.'], line: ['东边的海里冒出了一座开满花的小岛！', 'An islet full of flowers has risen from the sea to the east!'], cost: { sparks: 10, wood: 4, stone: 2 } },
  { name: ['观星小岛', 'Star-watching islet'], about: ['北边的观星小岛，有望远镜和野餐垫，晚上能看星星。', 'A star-watching islet to the north, with a telescope and a picnic blanket for the night sky.'], line: ['北边多了一座观星小岛，今晚可以一起看星星了。', 'There is a star-watching islet to the north now. We can watch the stars together tonight.'], cost: { sparks: 20, wood: 6, stone: 4 } },
];
const REPAIR: Cost = { sparks: 5, wood: 2, stone: 1 };
const REPAIR_LINE: Record<HomeId, W2> = {
  kiri: ['……修得还不错嘛。哼，谢谢你。', '…Not bad at all. Hmph, thank you.'],
  van: ['屋顶不漏了。今晚的岗，我站得更安心。', 'The roof no longer leaks. I will stand tonight’s watch with an easier mind.'],
  dina: ['哇，新家亮晶晶的！我要在这里睡个好觉……啊不对，是练拳！', 'Wow, the new home sparkles! I shall have a good sleep here… no wait, boxing practice!'],
};
const anyOf = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const TRADES = [
  { k: 'wood' as const, cost: 10, zh: '木材', en: 'wood' },
  { k: 'stone' as const, cost: 15, zh: '石头', en: 'stone' },
];

/** The home island in 3D: companions who came back live here, Lumi keeps the campfire, and the fire is where Spark is traded. */
export default function HomeScreen() {
  useEffect(() => { record('home'); }, []);
  const tr = useTr();
  const ins = useSafeAreaInsets();
  const { sparks, lang, mats, companions, traces, islets, repaired } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const island = useRef<Home3DRef>(null);
  const [pick, setPick] = useState<HomePick>(null);
  const [nightSet, setNightSet] = useState<boolean | null>(null);
  const [last, setLast] = useState('');
  const [shown, setShown] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'trade' | 'build'>('trade');
  const [note, setNote] = useState('');
  const [room, setRoom] = useState<HomeId | null>(null);
  useFocusEffect(useCallback(() => { setShown(true); return () => setShown(false); }, []));
  const hour = nowDate().getHours();
  const night = nightSet ?? (hour < 6 || hour >= 19);
  const residents = HOMES.filter((id) => companions.includes(id));
  const left = (id: HomeId) => Math.max(0, TRACES - (traces[id] ?? 0));
  const labels = { camp: tr('旅行者营地', "Travellers' camp"), ...Object.fromEntries(HOMES.map((id) => [id, tr(`等待新邻居 · 踪迹 ${TRACES - left(id)}/${TRACES}`, `Waiting for a neighbour · ${TRACES - left(id)}/${TRACES}`)])) };

  const onPick = (p: HomePick) => {
    if (busy) return;
    if (room) {
      if (p?.kind === 'host') { const lines = night ? HI[p.id].night : HI[p.id].day; island.current?.say(p.id, anyOf(lines)[L]); setPick(null); }
      else if (p?.kind === 'prop') { const it = ROOM_PROPS[p.id].find((x) => x.id === p.prop); if (it) island.current?.say(p.id, it.line[L]); setPick(p); }
      return;
    }
    setLast(''); setNote('');
    if (p?.kind === 'fire') {
      if (pick?.kind === 'fire') return;
      setPick(null); setBusy(true);
      island.current?.fire(tr('坐下歇歇吧，把路上捡到的东西放进火里。', 'Sit and rest a while. Put what you found on the road into the fire.'), () => { setBusy(false); setPick({ kind: 'fire' }); });
      return;
    }
    setPick(p);
    if (!p) return;
    island.current?.focus(p);
    if (p.kind === 'pal') { const lines = night ? HI[p.id].night : HI[p.id].day; island.current?.say(p.id, anyOf(lines)[L]); }
    if (p.kind === 'lumi') island.current?.say('lumi', night ? tr('火我看着呢。你也早点休息。', 'I am minding the fire. You rest early too.') : tr('营火一直烧着。攒了 Spark 就来换材料吧。', 'The fire is always lit. Bring your Spark and trade for materials.'));
  };
  const trade = (t: (typeof TRADES)[number]) => {
    const st = useApp.getState();
    if (st.sparks < t.cost) return;
    st.set({ sparks: st.sparks - t.cost, mats: { ...st.mats, [t.k]: st.mats[t.k] + 1 } });
    setLast(tr(`花了 ${t.cost} Spark（${st.sparks} → ${st.sparks - t.cost}），得到 1 ${t.zh}（${st.mats[t.k]} → ${st.mats[t.k] + 1}）。`,
      `Spent ${t.cost} Spark (${st.sparks} → ${st.sparks - t.cost}), got 1 ${t.en} (${st.mats[t.k]} → ${st.mats[t.k] + 1}).`));
  };
  const close = () => { setPick(null); island.current?.overview(); };
  const can = (c: Cost) => sparks >= c.sparks && mats.wood >= c.wood && mats.stone >= c.stone;
  const costText = (c: Cost) => tr(`${c.sparks} Spark · 木材 ${c.wood} · 石头 ${c.stone}`, `${c.sparks} Spark · ${c.wood} wood · ${c.stone} stone`);
  const pay = (c: Cost) => { const st = useApp.getState(); return { sparks: st.sparks - c.sparks, mats: { wood: st.mats.wood - c.wood, stone: st.mats.stone - c.stone } }; };
  const expand = () => {
    const it = ISLET[islets];
    if (!it || !can(it.cost)) return;
    setPick(null); setBusy(true);
    island.current?.raise(islets, () => { setBusy(false); setNote(it.line[L]); });
    useApp.getState().set({ ...pay(it.cost), islets: islets + 1 });
  };
  const repair = (id: HomeId) => {
    if (repaired.includes(id) || !can(REPAIR)) return;
    setPick(null); setBusy(true);
    island.current?.repair(id, REPAIR_LINE[id][L], () => { setBusy(false); setNote(tr(`${HOUSE[id].name[0]}修好了，门口多了花盆和小旗子。`, `${HOUSE[id].name[1]} is repaired: planters and a little flag by the door.`)); });
    useApp.getState().set({ ...pay(REPAIR), repaired: [...repaired, id] });
  };
  const enter = (id: HomeId) => { setPick(null); setRoom(id); island.current?.enter(id, GREET[id][L]); };
  const leave = useCallback(() => { if (!room) return; island.current?.leave(); setPick({ kind: 'house', id: room }); setRoom(null); }, [room]);
  useEffect(() => {
    if (!room) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
    return () => sub.remove();
  }, [room, leave]);
  const prop = room && pick?.kind === 'prop' ? ROOM_PROPS[room].find((x) => x.id === pick.prop) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: night ? '#1c2547' : '#bfe9f5' }}>
      <Home3D ref={island} style={StyleSheet.absoluteFill} residents={residents} night={night} paused={!shown} islets={islets} repaired={repaired as HomeId[]} labels={labels} onPick={onPick} />
      <View style={{ paddingTop: ins.top + 8 }} pointerEvents="box-none">
        <TopBar back={room ? tr('出门', 'Leave') : tr('返回', 'Back')} onBack={room ? leave : undefined} right={<Pill label={`✦ ${sparks} Spark`} />} />
      </View>
      <View style={[s.tools, { top: ins.top + 64 }]}>
        {room ? null : <Pressable style={s.tool} onPress={() => island.current?.turn(-Math.PI / 4)}><Text style={s.toolText}>↺</Text></Pressable>}
        {room ? null : <Pressable style={s.tool} onPress={() => island.current?.turn(Math.PI / 4)}><Text style={s.toolText}>↻</Text></Pressable>}
        <Pressable style={s.tool} onPress={() => setNightSet(!night)}><Text style={s.toolText}>{night ? '☀' : '☾'}</Text></Pressable>
        {room ? null : <Pressable style={s.tool} onPress={close}><Text style={[s.toolText, { fontSize: 13 }]}>{tr('全景', 'All')}</Text></Pressable>}
      </View>

      <View style={[s.sheet, { paddingBottom: Math.max(ins.bottom, 10) + 10 }]} pointerEvents="box-none">
        {busy ? null : room ? (
          <View style={[s.card, { paddingRight: 72 }]}>
            <View style={s.row}><Tag label={tr(`${HOUSE[room].name[0]} · 室内`, `Inside ${HOUSE[room].name[1]}`)} color={COMPANIONS[room].tag} /><Pressable onPress={leave} hitSlop={10}><Text style={s.x}>{tr('出门', 'Leave')}</Text></Pressable></View>
            {prop ? <>
              <Text style={[F.h2, { marginTop: 8 }]}>{prop.name[L]}</Text>
              <Text style={[F.body, { marginTop: 4 }]}>{tr(`${COMPANIONS[room].name[0]}：「${prop.line[0]}」`, `${COMPANIONS[room].name[1]}: "${prop.line[1]}"`)}</Text>
            </> : <Text style={[F.small, { marginTop: 8 }]}>{tr(`点屋里的东西，听${COMPANIONS[room].name[0]}讲讲它的来历。`, `Tap the things in the room and ${COMPANIONS[room].name[1]} will tell you about them.`)}</Text>}
          </View>
        ) : pick?.kind === 'fire' ? (
          <View style={s.card}>
            <View style={s.row}>
              <View style={s.tabs}>
                {(['trade', 'build'] as const).map((k) => (
                  <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}><Text style={[s.tabText, tab === k && { color: C.ink }]}>{k === 'trade' ? tr('兑换', 'Trade') : tr('建造', 'Build')}</Text></Pressable>
                ))}
              </View>
              <Pressable onPress={close} hitSlop={10}><Text style={s.x}>{tr('关闭', 'Close')}</Text></Pressable>
            </View>
            <Text style={[F.small, { marginTop: 8, color: C.inkSoft, fontWeight: '700' }]}>{tr(`你有 ${sparks} Spark · 木材 ${mats.wood} · 石头 ${mats.stone}`, `You have ${sparks} Spark · ${mats.wood} wood · ${mats.stone} stone`)}</Text>
            {tab === 'trade' ? <>
              <Text style={[F.small, { marginTop: 6 }]}>{tr('材料主要在冒险路上收集；不够的时候可以用运动攒的 Spark 换。每次都写清楚花了多少、得到什么。', 'Materials mostly come from adventures; when short, trade the Spark you earned by moving. Every trade shows what it costs and what you get.')}</Text>
              {TRADES.map((t) => (
                <View key={t.k} style={s.trade}>
                  <Text style={[F.body, { flex: 1 }]}>{tr(`${t.cost} Spark → 1 ${t.zh}`, `${t.cost} Spark → 1 ${t.en}`)}</Text>
                  <Btn small label={tr('换', 'Trade')} tone={sparks >= t.cost ? 'yellow' : 'white'} disabled={sparks < t.cost} onPress={() => trade(t)} />
                </View>
              ))}
              {last ? <Text style={[F.small, { marginTop: 8, color: C.leaf, fontWeight: '700' }]}>{last}</Text> : null}
            </> : <>
              <View style={s.trade}>
                {ISLET[islets] ? <>
                  <View style={{ flex: 1 }}>
                    <Text style={F.body}>{tr(`扩建：${ISLET[islets].name[0]}`, `Expand: ${ISLET[islets].name[1]}`)}</Text>
                    <Text style={F.small}>{ISLET[islets].about[L]}</Text>
                    <Text style={[F.small, s.cost]}>{costText(ISLET[islets].cost)}</Text>
                  </View>
                  <Btn small label={tr('扩建', 'Expand')} tone={can(ISLET[islets].cost) ? 'yellow' : 'white'} disabled={!can(ISLET[islets].cost)} onPress={expand} />
                </> : <Text style={[F.small, { flex: 1 }]}>{tr('附近的海域都开发完了。', 'The nearby waters are all built on.')}</Text>}
              </View>
              {residents.map((id) => (
                <View key={id} style={s.trade}>
                  <View style={{ flex: 1 }}>
                    <Text style={F.body}>{tr(`修缮：${HOUSE[id].name[0]}`, `Repair: ${HOUSE[id].name[1]}`)}</Text>
                    <Text style={F.small}>{repaired.includes(id) ? tr('已经修好了，门口多了花盆和小旗子。', 'Repaired: planters and a little flag by the door.') : tr('刚搬来，墙上还钉着木板。', 'Just moved in. There are still boards nailed to the wall.')}</Text>
                    {repaired.includes(id) ? null : <Text style={[F.small, s.cost]}>{costText(REPAIR)}</Text>}
                  </View>
                  <Btn small label={repaired.includes(id) ? tr('已修缮', 'Done') : tr('修缮', 'Repair')} tone={!repaired.includes(id) && can(REPAIR) ? 'yellow' : 'white'} disabled={repaired.includes(id) || !can(REPAIR)} onPress={() => repair(id)} />
                </View>
              ))}
            </>}
          </View>
        ) : pick?.kind === 'house' ? (
          <View style={s.card}>
            <View style={s.row}><Tag label={HOUSE[pick.id].name[L]} color={COMPANIONS[pick.id].tag} /><Pressable onPress={close} hitSlop={10}><Text style={s.x}>{tr('关闭', 'Close')}</Text></Pressable></View>
            <Text style={[F.body, { marginTop: 8 }]}>{HOUSE[pick.id].about[L]}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Btn small label={tr('进入室内', 'Go inside')} tone="yellow" style={{ flex: 1 }} onPress={() => enter(pick.id)} />
              <Btn small label={tr(`${COMPANIONS[pick.id].name[0]}的故事`, `${COMPANIONS[pick.id].name[1]}'s story`)} tone="white" style={{ flex: 1 }} onPress={() => router.push(`/companion/${pick.id}`)} />
            </View>
          </View>
        ) : pick?.kind === 'plot' ? (
          <View style={s.card}>
            <View style={s.row}><Tag label={tr('空地', 'Empty plot')} color={C.tag} /><Pressable onPress={close} hitSlop={10}><Text style={s.x}>{tr('关闭', 'Close')}</Text></Pressable></View>
            <Text style={[F.body, { marginTop: 8 }]}>{tr(`这里还空着。出门再找到 ${left(pick.id)} 缕踪迹，就会有新伙伴想搬来。`, `Nobody lives here yet. Find ${left(pick.id)} more ${left(pick.id) === 1 ? 'trace' : 'traces'} on your walks and a new companion will want to move in.`)}</Text>
          </View>
        ) : pick?.kind === 'pal' ? (
          <View style={s.card}>
            <View style={s.row}><Tag label={COMPANIONS[pick.id].name[L]} color={COMPANIONS[pick.id].tag} /><Pressable onPress={close} hitSlop={10}><Text style={s.x}>{tr('关闭', 'Close')}</Text></Pressable></View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Btn small label={tr('再戳一下', 'Poke again')} tone="white" style={{ flex: 1 }} onPress={() => onPick(pick)} />
              <Btn small label={tr('去聊天', 'Chat')} tone="yellow" style={{ flex: 1 }} onPress={() => { useApp.getState().set({ active: pick.id }); router.push('/chat'); }} />
            </View>
          </View>
        ) : (
          <View style={s.card}>
            {note ? <Text style={[F.body, { marginBottom: 8, color: C.leaf, fontWeight: '700' }]}>{note}</Text> : null}
            <Text style={F.small}>{tr('拖动可以移动视角，双指缩放。点一下伙伴、房子或营火看看。', 'Drag to move around, pinch to zoom. Tap a companion, a house or the campfire.')}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Mark id="island.trade" style={{ flex: 1 }}><Btn small label={tr('营火兑换', 'Campfire trade')} tone="yellow" onPress={() => onPick({ kind: 'fire' })} /></Mark>
              <Btn small label={tr('去朋友的小岛', "Friends' islands")} tone="white" style={{ flex: 1 }} onPress={() => router.push('/friends')} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  tools: { position: 'absolute', right: 14, gap: 8 },
  tool: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.cardLine },
  toolText: { fontSize: 20, fontWeight: '800', color: C.ink },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  card: { backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 20, padding: 14, borderWidth: 1.5, borderColor: C.cardLine },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  x: { fontSize: 13, fontWeight: '800', color: C.leaf },
  trade: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  tabs: { flexDirection: 'row', backgroundColor: C.leafPale, borderRadius: 12, padding: 3 },
  tab: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 10 },
  tabOn: { backgroundColor: C.white },
  tabText: { fontSize: 14, fontWeight: '800', color: C.inkSoft },
  cost: { marginTop: 2, color: C.ink, fontWeight: '700' },
});
