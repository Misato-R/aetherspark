import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { IconIsland, IconQuest } from '../../icons';
import { COMPANIONS, ORDER } from '../../lore';
import { now, useApp, useTr } from '../../store';
import { C, F, TONE, themed } from '../../theme';
import { Bar, Btn, Card, Page, Raised, Sky } from '../../ui';
import { Hint, SparkFlow, Mark, useTourScroll } from '../../tour';
import { level, levelProgress } from '../../bond';
import { hhmm } from '../../mind/engine';
import { loadPersona, restore, scene, type SceneId } from '../../mind/demo';
import { useState } from 'react';

/** Presentation scenes (mind/demo.ts). `go` = where to land so the scene is in view at once. */
const SCENES: { id: SceneId; zh: string; en: string; subZh: string; subEn: string; go: string }[] = [
  { id: 'evolve', zh: '进化前一刻', en: 'Just before evolving', subZh: '觉醒 6/7，再动一次就进化', subEn: 'Awakening 6/7: one more move and Lumi evolves', go: '/' },
  { id: 'return', zh: '第二位伙伴回来前一刻', en: 'Second companion about to return', subZh: '踪迹 2/3，走一次或完成冒险就回来', subEn: 'Traces 2/3: one walk or adventure brings them back', go: '/explore' },
  { id: 'all', zh: '伙伴全部找回', en: 'Every companion found', subZh: '图鉴全亮，小岛住满，房子待修', subEn: 'Full book, full island, homes to repair', go: '/home' },
  { id: 'weeks', zh: '两周老用户', en: 'A user of two weeks', subZh: '数据、成长、提醒理由都有内容', subEn: 'Data, growth and nudge reasons all filled in', go: '/data' },
  { id: 'nudge', zh: '马上收到一条提醒', en: 'A nudge in a few seconds', subZh: '手机和手表同时提醒，三个回答', subEn: 'Phone and watch together, three answers', go: '/' },
  { id: 'idle', zh: '停了五天再回来', en: 'Back after five quiet days', subZh: '伙伴不责怪，从短一点开始', subEn: 'No blame; the companion starts smaller', go: '/' },
  { id: 'goal', zh: '冒险走到终点', en: 'Adventure at its end', subZh: '直接到终点，谜题待解', subEn: 'Straight to the end, puzzle waiting', go: '/adventure' },
  { id: 'rich', zh: '小岛物资充足', en: 'A well-stocked island', subZh: '足够的 Spark、木材和石头', subEn: 'Plenty of Spark, wood and stone', go: '/home' },
  { id: 'day1', zh: '新用户第一天', en: 'A new user, day one', subZh: '保留账号，进度回到刚完成引导', subEn: 'Keeps the account; progress back to day one', go: '/' },
];

const HOMES = ['kiri', 'van', 'dina'] as const;

function Row({ title, sub, onPress }: { title: string; sub: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={F.h3}>{title}</Text>
        <Text style={F.small}>{sub}</Text>
      </View>
      <Text style={[F.h3, { color: C.inkMute }]}>›</Text>
    </Pressable>
  );
}

export default function MeScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const { account, auth, companions, lang, features, sparks, active, evolved, awake, bond, display, remindOff, pauseUntil, busyUntil, answers, living } = useApp();
  const demo = useApp((x) => x.demo);
  const [open, setOpen] = useState(false);
  const run = async (f: () => Promise<unknown>, go: string) => { await f(); router.navigate(go as never); };
  const residents = HOMES.filter((id) => companions.includes(id));
  const filled = [answers.moveTime, answers.play, living, account?.nickname].filter(Boolean).length;
  const remindSub = remindOff ? tr('主动提醒关着', 'Nudges are off') : pauseUntil > now() ? tr('暂停中', 'Paused') : busyUntil > now() ? tr(`忙碌模式到 ${hhmm(busyUntil)}`, `Busy until ${hhmm(busyUntil)}`) : tr(`每天最多 ${answers.nudge === 'more' ? 4 : answers.nudge === 'less' ? 2 : 3} 次 · 23:00 到 7:00 安静`, `Up to ${answers.nudge === 'more' ? 4 : answers.nudge === 'less' ? 2 : 3} a day · quiet 23:00-7:00`);
  const setF = (k: 'explore' | 'home', v: boolean) => useApp.getState().set({ features: { ...useApp.getState().features, [k]: v } });
  const L = lang === 'zh' ? 0 : 1;
  const name = account?.nickname || tr('旅人', 'Traveller');
  return (
    <Sky>
      <Page>
        <ScrollView {...scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56, gap: 14 }} showsVerticalScrollIndicator={false}>
          <Text style={F.h1}>{tr('我的', 'Me')}</Text>
          <Hint id="me" zh="家园在这里。下面可以一键关掉探索或家园；所有引导都收在最下面的「引导与帮助」里。" en="Your island lives here. Below you can switch exploring or the island off; every guide is under Guides & help at the bottom." />
          <Mark id="me.hero"><Pressable style={s.hero} onPress={() => router.push('/account')}>
            <Image source={COMPANIONS[active].avatar} style={s.heroAva} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s.heroName}>{name} & {COMPANIONS[active].name[L]}</Text>
              <Text style={s.heroSub}>{auth ? tr(`${account?.email} · 已连云存档`, `${account?.email} · cloud save on`) : tr('游客模式 · 点这里注册，进度存到云端', 'Guest · tap to sign up and save to the cloud')}</Text>
              <Bar value={active === 'lumi' && !evolved ? Math.max(0.04, awake / 7) : Math.max(0.04, levelProgress(bond[active]))} color={C.tag} />
              <Text style={s.heroSub}>{active === 'lumi' && !evolved ? tr(`觉醒 ${awake}/7`, `Awakening ${awake}/7`) : tr(`羁绊 Lv${level(bond[active])}`, `Bond Lv${level(bond[active])}`)}</Text>
            </View>
            <Text style={{ color: C.white, fontWeight: '800', fontSize: 18 }}>›</Text>
          </Pressable></Mark>
          {features.home && (
            <Mark id="me.island"><Raised onPress={() => router.push('/home')} bg={C.leafBtn} edge={TONE.yellow.deep} radius={20} depth={7} face={s.homeCard}>
              <View style={s.homeIcon}><IconIsland size={26} color={C.white} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[F.h3, { color: C.white }]}>{tr('我的家园', 'My island')}</Text>
                <Text style={[F.small, { color: '#E3F0EA' }]}>{tr(`${residents.length}/3 位伙伴住在岛上 · ${sparks} 点 Spark`, `${residents.length}/3 companions live here · ${sparks} Spark`)}</Text>
                <View style={{ flexDirection: 'row', marginTop: 5 }}>
                  {HOMES.map((id, i) => {
                    const here = residents.includes(id);
                    return here
                      ? <Image key={id} source={COMPANIONS[id].avatar} style={[s.res, i > 0 && { marginLeft: -7 }]} />
                      : <View key={id} style={[s.res, s.resEmpty, i > 0 && { marginLeft: -7 }]}><Text style={{ color: '#E3F0EA', fontWeight: '900', fontSize: 12 }}>?</Text></View>;
                  })}
                </View>
              </View>
              <Text style={{ color: C.white, fontWeight: '800', fontSize: 15 }}>{tr('进去 ›', 'Go ›')}</Text>
            </Raised></Mark>
          )}
          <Card style={{ paddingVertical: 4 }}>
            <Row title={tr('好友', 'Friends')} sub={auth ? tr(`好友码 ${auth.code} · 打气、去小岛串门`, `Code ${auth.code} · cheer, visit islands`) : tr('注册后可以加好友、互相打气和串门', 'Sign up to add friends, cheer and visit')} onPress={() => router.push('/friends')} />
            <View style={{ marginBottom: -1 }}><Row title={tr('账号与云存档', 'Account & cloud save')} sub={auth ? tr('进度已保存到云端，重装后登录即可取回', 'Progress is saved; sign in again to restore it') : tr('现在是游客，数据只在这台手机', 'Guest for now; data stays on this phone')} onPress={() => router.push('/account')} /></View>
          </Card>
          <Mark id="me.book"><Card>
            <Text style={F.h3}>{tr('伙伴图鉴', 'Companion book')}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
              {ORDER.map((id) => {
                const met = companions.includes(id);
                return (
                  <Pressable key={id} onPress={() => router.push(`/companion/${id}`)} style={{ alignItems: 'center', gap: 4 }}>
                    <Image source={met ? COMPANIONS[id].avatar : COMPANIONS[id].art} style={[s.ava, !met && { opacity: 0.2, tintColor: C.ink, resizeMode: 'contain' }]} />
                    <Text style={[F.small, { color: C.ink, fontWeight: '800' }]}>{met ? COMPANIONS[id].name[L] : '???'}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card></Mark>
          <Card style={{ paddingVertical: 4 }}>
            <Row title={tr('世界与伙伴', 'World & companions')} sub={tr('以太、走散的守护者、每个伙伴的故事', 'Aether, the lost guardians, each companion’s story')} onPress={() => router.push('/world')} />
            <Row title={tr('伙伴成长', 'Companion growth')} sub={tr('阶段、了解、默契，以及它对你的猜想', 'Stage, understanding, in tune, and its guesses about you')} onPress={() => router.push('/growth')} />
            <View style={{ marginBottom: -1 }}><Row title={tr('我记得的事', 'What I remember')} sub={tr('记忆，以及它每次提醒的理由', 'Memories, and the reason behind each nudge')} onPress={() => router.push('/memory')} /></View>
          </Card>
          <Text style={s.group}>{tr('设置', 'Settings')}</Text>
          <Card style={{ paddingVertical: 4 }}>
            <Row title={tr('完善个人信息', 'About you')} sub={tr(`已填 ${filled}/4 项 · 都可以不填`, `${filled}/4 filled in · all optional`)} onPress={() => router.push('/settings/profile')} />
            <Row title={tr('界面设置', 'Display')} sub={`${display === 'auto' ? tr('自动昼夜', 'Auto day/night') : display === 'night' ? tr('夜晚', 'Night') : tr('白天', 'Day')} · ${lang === 'zh' ? '中文' : 'English'}`} onPress={() => router.push('/settings/display')} />
            <Row title={tr('提醒', 'Reminders')} sub={remindSub} onPress={() => router.push('/settings/remind')} />
            <View style={{ marginBottom: -1 }}><Row title={tr('隐私和数据', 'Privacy & data')} sub={tr('数据放在哪、伙伴用到什么、清理', 'Where data lives, what is used, clearing')} onPress={() => router.push('/settings/privacy')} /></View>
          </Card>
          <Mark id="me.switch"><Card style={{ paddingVertical: 4 }}>
            <View style={s.row}>
              <IconQuest size={22} color={C.leaf} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={F.h3}>{tr('探索与今日发现', 'Exploring & daily finds')}</Text>
                <Text style={F.small}>{features.explore ? tr('开着 · 首页会出现顺路的发现', 'On · finds appear on the companion page') : tr('关着 · 不会出现任务', 'Off · no finds will appear')}</Text>
              </View>
              <Switch value={features.explore} onValueChange={(v) => setF('explore', v)} trackColor={{ true: C.leafBtn, false: C.cardLine }} thumbColor={C.white} />
            </View>
            <View style={[s.row, { borderBottomWidth: 0 }]}>
              <IconIsland size={22} color={C.leaf} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={F.h3}>{tr('家园小岛', 'Home island')}</Text>
                <Text style={F.small}>{features.home ? tr('开着 · 运动换来的 Spark 可以建设小岛', 'On · Spark from moving builds your island') : tr('关着 · Spark 先帮你存着', 'Off · your Spark is kept for later')}</Text>
              </View>
              <Switch value={features.home} onValueChange={(v) => setF('home', v)} trackColor={{ true: C.leafBtn, false: C.cardLine }} thumbColor={C.white} />
            </View>
          </Card></Mark>
          <Card style={{ paddingVertical: 4 }}>
            <Mark id="me.guide"><Row title={tr('手表连接（开发）', 'Watch link (dev)')} sub="Hello Lumi" onPress={() => router.push('/dev/wear')} />
            <Row title={tr('引导与帮助', 'Guides & help')} sub={tr('重看任何一页的引导、图解、帮助按钮开关', 'Replay any guide, pictures, help button switch')} onPress={() => router.push('/guide')} /></Mark>
            <Row title={tr('演示场景', 'Demo scenes')} sub={demo ? tr('正在用演示数据 · 点开可以还原', 'Demo data is loaded · open to restore') : tr('一键切到演示要用的状态，随时能还原', 'Jump to a state for the presentation; restore any time')} onPress={() => setOpen(!open)} />
            {open && (
              <View style={s.demo}>
                <Text style={[F.small, { marginBottom: 2 }]}>{tr('场景只改数据，之后看到的都由真实规则算出。第一次载入前会自动存一份你现在的进度；演示数据不会进云存档。', 'A scene only changes data; what you then see is worked out by the real rules. Your progress is copied aside before the first scene, and demo data never reaches the cloud save.')}</Text>
                {demo ? <Btn small tone="yellow" label={tr('恢复演示前的数据', 'Restore my data')} onPress={() => run(restore, '/me')} /> : null}
                <Text style={s.demoH}>{tr('同一个系统，两位用户', 'One system, two users')}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Btn small tone="white" style={{ flex: 1 }} label={tr('用户 A · 傍晚', 'User A · evening')} onPress={() => run(() => loadPersona('a'), '/adventure')} />
                  <Btn small tone="white" style={{ flex: 1 }} label={tr('用户 B · 早上', 'User B · morning')} onPress={() => run(() => loadPersona('b'), '/adventure')} />
                </View>
                <Text style={s.demoH}>{tr('单个场景', 'Single scenes')}</Text>
                {SCENES.map((x) => (
                  <Pressable key={x.id} onPress={() => run(() => scene(x.id), x.go)} style={[s.scene, demo === x.id && s.sceneOn]}>
                    <Text style={[F.small, { color: C.ink, fontWeight: '800' }]}>{tr(x.zh, x.en)}</Text>
                    <Text style={F.small}>{tr(x.subZh, x.subEn)}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Row title={tr('重新体验开场（开发）', 'Replay onboarding (dev)')} sub={tr('清空本地数据', 'Clears local data')} onPress={() => useApp.getState().reset()} />
          </Card>
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  hero: {
    flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: '#437568', borderRadius: 20, padding: 16,
  },
  heroAva: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.peach, borderWidth: 3, borderColor: C.white },
  heroName: { fontSize: 20, fontWeight: '900', color: C.white },
  heroSub: { fontSize: 12.5, fontWeight: '600', color: '#E3F0EA' },
  homeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 },
  homeIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  res: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.white, backgroundColor: C.peach },
  resEmpty: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.45)', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  group: { fontSize: 13, fontWeight: '800', color: C.inkSoft, marginBottom: -6, marginLeft: 4 },
  demo: { paddingVertical: 10, gap: 8, borderBottomWidth: 1, borderColor: C.cardLine },
  demoH: { fontSize: 12.5, fontWeight: '800', color: C.leaf, marginTop: 4 },
  scene: { backgroundColor: C.cream, borderRadius: 12, borderWidth: 1.5, borderColor: C.cardLine, paddingVertical: 8, paddingHorizontal: 12, gap: 1 },
  sceneOn: { borderColor: C.leafBtn, backgroundColor: C.leafPale },
  ava: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.tag },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.cardLine },
}));
