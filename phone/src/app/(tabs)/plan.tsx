import { nOf } from '../../plural';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { IconBolt } from '../../icons';
import { COMPANIONS } from '../../lore';
import {
  acts as allActs, aiWeek, basis, DAY_NAMES, DAY_SHORT, doneDays, getWeek, loadWeather, nextSession, outdoor, ruleWeek, saveWeek, sessionKind,
  setCity, shortDate, TIMES, todayIdx, wxWord, type Kind, type WDay, type Week,
} from '../../mind/plan';
import { useApp, useTr } from '../../store';
import { C, F, themed } from '../../theme';
import { Hint, Mark, useTourScroll } from '../../tour';
import { Btn, Card, Page, Pill, Sky, Tag } from '../../ui';
import { Meals } from '../../Meals';
import { WeatherDetail, WxIcon } from '../../Weather';

type W2 = [string, string];
const TONE_OF: Record<string, { bg: string; ink: string }> = themed(() => ({
  done: { bg: C.tag, ink: '#29252C' }, move: { bg: C.leafBtn, ink: C.white }, light: { bg: C.blue, ink: C.white }, rest: { bg: C.purple, ink: C.white }, free: { bg: C.card, ink: C.inkMute },
}));
const GLYPH: Record<string, string> = { done: '✓', move: '', light: '~', rest: '☾', free: '' };
const LABEL: Record<string, W2> = { done: ['完成', 'Done'], move: ['运动', 'Move'], light: ['轻量', 'Light'], rest: ['休息', 'Rest'], free: ['没安排', 'Open'] };

function Dot({ k, size = 38 }: { k: string; size?: number }) {
  const t = TONE_OF[k];
  return (
    <View style={[s.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg }]}>
      {k === 'move' ? <IconBolt size={size * 0.5} color={t.ink} /> : <Text style={{ color: t.ink, fontWeight: '900', fontSize: size * 0.45 }}>{GLYPH[k]}</Text>}
    </View>
  );
}
function Seg({ items, on, pick }: { items: string[]; on: number; pick: (i: number) => void }) {
  return (
    <View style={s.seg}>
      {items.map((x, i) => (
        <Pressable key={x} onPress={() => pick(i)} style={[s.segItem, i === on && s.segOn]}><Text style={[s.segText, i === on && { color: C.white }]} numberOfLines={1}>{x}</Text></Pressable>
      ))}
    </View>
  );
}
function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}><Text style={[s.chipText, on && { color: C.white }]}>{label}</Text></Pressable>;
}

/** The plan page: the weather, this week (planned by the user or proposed by the companion), the next activity, and the kind of activity. */
export default function PlanScreen() {
  const tr = useTr();
  const scroll = useTourScroll();
  const { lang, active, sessions, week: stored, wx, acts: mine, planTab } = useApp();
  const foodTab = planTab === 'food';
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const pet = c.name[L];
  const w = getWeek(stored);
  const names = allActs(mine);
  const actOf = (i: number) => (names[i] ?? names[0])[L];
  const done = doneDays(sessions);
  const today = todayIdx();
  const [offer, setOffer] = useState<Week | null>(null);
  const [busy, setBusy] = useState(false);
  const [variant, setVariant] = useState(0);
  const [edit, setEdit] = useState(-1);
  const [note, setNote] = useState<W2 | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [cityText, setCityText] = useState<string | null>(null);
  const [cityMiss, setCityMiss] = useState(false);
  const [wxOpen, setWxOpen] = useState(false);

  useFocusEffect(useCallback(() => { loadWeather(); }, []));

  /** Change the saved week (a copy is edited, then stored). */
  const change = (f: (x: Week) => void, say?: W2) => {
    const x: Week = { ...w, days: w.days.map((d) => ({ ...d })) };
    f(x); saveWeek(x);
    if (say) setNote(say);
  };
  const show = offer ?? w;
  const any = show.days.some((d) => d.kind !== '');
  const next = nextSession(w, done);
  const restToday = w.days[today].kind === 'rest';

  const suggest = async (v: number) => {
    setVariant(v); setEdit(-1); setBusy(true);
    const rules = ruleWeek(v);
    const ai = await aiWeek(v, L === 0);
    setOffer(ai ?? rules); setBusy(false);
    setNote(['我排了一份，你看看。不合适就说。', 'I have put a week together. Have a look, and say so if it does not fit.']);
  };
  const accept = () => {
    if (!offer) return;
    const days = offer.days.map((d, i) => (i < today ? w.days[i] : d)); // days already past stay as they were
    saveWeek({ ...offer, mode: w.mode, src: 'pal', days });
    setOffer(null);
    setNote(['好，就按这份来。哪天不合适，点那一天改就行。', 'Okay, we go with this. If a day does not suit you, tap it and change it.']);
  };
  const editDay = (i: number, f: (d: WDay) => void) => change((x) => { f(x.days[i]); x.days[i].pal = false; }, ['好，记下了。', 'Okay, noted.']);
  const setKind = (i: number, k: Kind) => editDay(i, (d) => { d.kind = k; if (k === 'light') { d.mins = Math.min(d.mins, 10); if (d.act !== 1) d.act = 1; } });

  const postpone = () => {
    if (!next) return;
    let to = -1;
    for (let i = next.i + 1; i < 7; i++) if (w.days[i].kind === '') { to = i; break; }
    if (to < 0) { setNote(['这周后面没有空的日子了。要不改成休息？', 'There is no free day left this week. Make it a rest day instead?']); return; }
    change((x) => { x.days[to] = { ...x.days[next.i], pal: false }; x.days[next.i] = { kind: '', act: 0, mins: 20, time: '18:30' }; },
      [`好，挪到${DAY_NAMES[to][0]}。今天你先忙。`, `Okay, moved to ${DAY_NAMES[to][1]}. Take care of today first.`]);
  };
  const setAct = (i: number) => {
    const say: W2 = i === 3 ? ['好，换成力量训练。量力而行，酸了就告诉我，下次减一点。', 'Okay, strength training. Go easy, and tell me if you are sore so we do less next time.']
      : [`好，换成${names[i][0]}。`, `Okay, ${names[i][1].toLowerCase()} it is.`];
    if (next) change((x) => { x.days[next.i].act = i; x.days[next.i].pal = false; }, say);
    else setNote(['这周还没有要做的安排。先在上面排一天，再来换活动。', 'Nothing is planned yet. Plan a day above first, then change the activity.']);
  };
  const addAct = () => {
    const n = (adding ?? '').trim().slice(0, 12);
    setAdding(null);
    if (!n || names.some((a) => a[0] === n || a[1].toLowerCase() === n.toLowerCase())) return;
    useApp.getState().set({ acts: [...mine, n] });
    if (next) change((x) => { x.days[next.i].act = names.length; x.days[next.i].pal = false; }, [`好，「${n}」加进来了，下一次就做它。`, `Okay, “${n}” is added, and it is next.`]);
  };
  const saveCity = async () => {
    const n = (cityText ?? '').trim();
    if (!n) { setCityText(null); return; }
    const ok = await setCity(n, L === 0);
    setCityMiss(!ok);
    if (ok) setCityText(null);
  };

  const od = outdoor(today, wx);
  const wxTip: W2 = !wx ? ['还没拿到天气，联网后会自动更新。', 'No weather yet. It updates once you are online.']
    : od === 2 ? ['今天不适合在外面动，在家拉伸就好。', 'Not a day for moving outdoors. A stretch at home is enough.']
    : od === 1 ? ['外面有雨雪，想动的话在家拉伸，一样算数。', 'Wet outside. If you feel like moving, stretch at home. It counts the same.']
    : wx.temp <= 3 ? ['外面很冷，出门多穿一层，先热身。', 'Cold out. Add a layer and warm up first.']
    : ['天气不错，适合出门走走。', 'Good weather for a walk outside.'];
  const b = basis();

  return (
    <Sky>
      <Page>
        <ScrollView {...scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 56, gap: 14 }} showsVerticalScrollIndicator={false}>
          <View style={s.head}>
            <Text style={F.h1}>{tr('计划', 'Plan')}</Text>
            <Pill label={foodTab ? tr('今天', 'Today') : tr('本周', 'This week')} />
          </View>
          <Seg items={[tr('活动', 'Activity'), tr('食谱', 'Recipes')]} on={foodTab ? 1 : 0} pick={(i) => useApp.getState().set({ planTab: i === 1 ? 'food' : 'act' })} />
          {foodTab ? <Meals /> : <>
          <Hint id="plan" zh="这是这周的计划。可以自己点某一天来排，也可以让我看着你的数据排一份建议，你点采用才算数。" en="This is the week's plan. Tap a day to plan it yourself, or let me propose a week from your data. Nothing counts until you accept." />

          <Card>
            <Pressable onPress={() => setWxOpen(!wxOpen)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {wx ? <WxIcon code={wx.code} size={34} /> : null}
              <Text style={s.temp}>{wx ? `${wx.temp}°` : '--'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={F.h3}>{wx ? `${wx.city} · ${wxWord(wx.code)[L]}` : tr('天气', 'Weather')}</Text>
                <Text style={F.small}>{wx?.daily[0] ? tr(`今天 ${wx.daily[0].min}° 到 ${wx.daily[0].max}°`, `Today ${wx.daily[0].min}° to ${wx.daily[0].max}°`) : tr('正在获取', 'Loading')}</Text>
              </View>
              <Chip label={tr('换城市', 'City')} onPress={() => { setCityMiss(false); setCityText(cityText === null ? '' : null); }} />
            </Pressable>
            {cityText !== null ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput value={cityText} onChangeText={setCityText} autoFocus placeholder={tr('输入城市名', 'Type a city')} placeholderTextColor={C.inkMute} style={s.input} onSubmitEditing={saveCity} returnKeyType="done" />
                <Btn small label={tr('确定', 'OK')} tone="yellow" onPress={saveCity} />
              </View>
            ) : null}
            {cityMiss ? <Text style={[F.small, { color: C.coralDeep, marginTop: 6 }]}>{tr('没找到这个城市，换个写法试试。', 'City not found. Try another spelling.')}</Text> : null}
            <Text style={[F.small, { marginTop: 8 }]}>{wxTip[L]}</Text>
            {wx && wxOpen ? <View style={{ marginTop: 10 }}><WeatherDetail wx={wx} L={L} /></View> : null}
            <Pressable onPress={() => setWxOpen(!wxOpen)} hitSlop={8}><Text style={[F.small, { color: C.leaf, fontWeight: '800', marginTop: 6 }]}>{wxOpen ? tr('收起 ⌃', 'Less ⌃') : tr('今天的详细天气和后面几天 ⌄', "Today's details and the days ahead ⌄")}</Text></Pressable>
          </Card>

          <Card glow>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Image source={c.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 6 }}>
                <Tag label={pet} color={c.tag} />
                <Text style={F.body}>{(note ?? ['这周的安排在这儿。哪天不合适，直接改就行，不用解释。', 'Here is this week. If a day does not suit you, just change it. No explanation needed.'])[L]}</Text>
              </View>
            </View>
          </Card>

          <Mark id="plan.week"><Card>
            <Text style={F.h3}>{tr('本周安排', 'This week')}</Text>
            <Text style={[F.small, { marginTop: 2 }]}>{`${shortDate(0)} - ${shortDate(6)}`}</Text>
            <Seg items={[tr('我自己排', 'I plan it'), tr(`${pet}帮我排`, `${pet} plans it`)]} on={w.mode === 'me' ? 0 : 1}
              pick={(i) => { if (i === 0) setOffer(null); setEdit(-1); change((x) => { x.mode = i === 0 ? 'me' : 'pal'; }); }} />
            <Text style={[F.small, { marginTop: 8 }]}>{w.mode === 'me' ? tr('点一下某一天，自己定做什么、几点、多久。', 'Tap a day and decide what, when and how long.')
              : tr(`${pet}会看你的数据排一份建议，每一天都会说明理由。采用之前什么都不会改，采用之后也能再改。`, `${pet} looks at your data and proposes a week, with a reason for every day. Nothing changes until you accept, and you can still edit afterwards.`)}</Text>

            {offer ? (
              <View style={[s.sugg, s.suggNew]}>
                <Text style={s.suggH}>{tr(`✦ 这是${pet}的建议（还没采用）`, `✦ ${pet}'s suggestion (not applied yet)`)}</Text>
                {offer.sum ? <Text style={F.small}>{offer.sum[L]}</Text> : null}
                <Text style={[F.small, { color: C.inkMute }]}>{offer.ai ? tr('由 AI 根据这些数据生成：最近 7 天的活动、你方便的时间、这几天的天气。', 'Written by AI from: your last 7 days of activity, the time that suits you, the forecast.')
                  : tr('按固定规则生成（没有连上 AI）。依据：最近 7 天的活动、你方便的时间、这几天的天气。', 'Made by fixed rules (AI not connected). Based on: your last 7 days of activity, the time that suits you, the forecast.')}</Text>
              </View>
            ) : w.src === 'pal' && any ? (
              <View style={s.sugg}>
                <Text style={s.suggH}>{tr(`本周安排来自${pet}的建议，你已采用`, `This week follows ${pet}'s suggestion, which you accepted`)}</Text>
                <Text style={[F.small, { color: C.inkMute }]}>{tr('带 ✦ 的日子是建议的，点任意一天都可以改。', 'Days marked ✦ were suggested. Tap any day to change it.')}</Text>
              </View>
            ) : null}

            <View style={s.week}>
              {show.days.map((d, i) => {
                const k = done[i] && (!offer || i < today) ? 'done' : d.kind || 'free';
                return (
                  <Pressable key={i} onPress={() => { if (!offer) setEdit(edit === i ? -1 : i); }} style={[s.stone, i === edit && s.stoneEdit]}>
                    <View style={i === today ? s.todayRing : s.ring}><Dot k={k} /></View>
                    <Text style={[s.dayName, d.pal && k !== 'done' && { color: C.coralDeep }]}>{DAY_SHORT[i][L]}{d.pal && k !== 'done' ? ' ✦' : ''}</Text>
                    <Text style={[s.dayDate, i === today && { color: C.leaf, fontWeight: '800' }]}>{shortDate(i)}</Text>
                    <Text style={s.dayLab} numberOfLines={1}>{i === today ? tr('今天', 'Today') : k === 'move' || k === 'light' ? d.time : k === 'free' ? '' : LABEL[k][L]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={s.legend}>
              {(['done', 'move', 'light', 'rest', 'free'] as const).map((k) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Dot k={k} size={16} /><Text style={F.small}>{LABEL[k][L]}</Text></View>
              ))}
            </View>

            {offer ? (
              <>
                <View style={{ marginTop: 10, gap: 8 }}>
                  {offer.days.map((d, i) => (i < today || d.kind === '' ? null : (
                    <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                      <Dot k={d.kind} size={22} />
                      <View style={{ flex: 1 }}>
                        <Text style={[F.body, { fontWeight: '800' }]}>{d.kind === 'rest' ? tr(`${DAY_NAMES[i][0]} · 休息`, `${DAY_NAMES[i][1]} · rest`) : tr(`${DAY_NAMES[i][0]} ${d.time} · ${actOf(d.act)} ${d.mins} 分钟`, `${DAY_NAMES[i][1]} ${d.time} · ${actOf(d.act)}, ${d.mins} min`)}</Text>
                        {d.why ? <Text style={F.small}>{d.why[L]}</Text> : null}
                      </View>
                    </View>
                  )))}
                </View>
                <View style={s.row}>
                  <Btn small label={tr('采用', 'Use this')} tone="yellow" style={{ flex: 1 }} onPress={accept} />
                  <Btn small label={tr('换一版', 'Another')} tone="white" style={{ flex: 1 }} onPress={() => suggest(variant + 1)} />
                  <Btn small label={tr('不用了', 'No thanks')} tone="white" style={{ flex: 1 }} onPress={() => { setOffer(null); setNote(['好，那就不改。想要的时候再叫我。', 'Okay, nothing changes. Ask me whenever you like.']); }} />
                </View>
              </>
            ) : edit >= 0 ? (
              <View style={s.editor}>
                <Text style={s.suggH}>{tr(`${DAY_NAMES[edit][0]}${edit === today ? '（今天）' : ''} · 你来定`, `${DAY_NAMES[edit][1]}${edit === today ? ' (today)' : ''} · your call`)}</Text>
                {w.days[edit].pal && w.days[edit].why ? <Text style={F.small}>{tr(`✦ ${pet}的建议理由：${w.days[edit].why![0]}`, `✦ Why ${pet} suggested this: ${w.days[edit].why![1]}`)}</Text> : null}
                <View style={s.chips}>
                  {([['move', '运动', 'Move'], ['light', '轻量', 'Light'], ['rest', '休息', 'Rest'], ['', '不安排', 'Nothing']] as const).map(([k, zh, en]) => (
                    <Chip key={en} label={tr(zh, en)} on={w.days[edit].kind === k} onPress={() => setKind(edit, k)} />
                  ))}
                </View>
                {w.days[edit].kind === 'move' || w.days[edit].kind === 'light' ? (
                  <>
                    <Text style={s.q}>{tr('做什么', 'What')}</Text>
                    <View style={s.chips}>{names.map((a, i) => <Chip key={a[1]} label={a[L]} on={w.days[edit].act === i} onPress={() => editDay(edit, (d) => { d.act = i; })} />)}</View>
                    <Text style={s.q}>{tr('几点', 'When')}</Text>
                    <View style={s.chips}>{[...new Set([...TIMES, w.days[edit].time])].sort((x, y) => parseFloat(x.replace(':', '.')) - parseFloat(y.replace(':', '.'))).map((t) => <Chip key={t} label={t} on={w.days[edit].time === t} onPress={() => editDay(edit, (d) => { d.time = t; })} />)}</View>
                    <Text style={s.q}>{tr('多久', 'How long')}</Text>
                    <View style={[s.chips, { alignItems: 'center' }]}>
                      <Chip label="−5" onPress={() => editDay(edit, (d) => { d.mins = Math.max(5, d.mins - 5); })} />
                      <Text style={[F.h3, { minWidth: 76, textAlign: 'center' }]}>{tr(`${w.days[edit].mins} 分钟`, `${w.days[edit].mins} min`)}</Text>
                      <Chip label="+5" onPress={() => editDay(edit, (d) => { d.mins = Math.min(90, d.mins + 5); })} />
                    </View>
                  </>
                ) : null}
                <Btn small label={tr('好了', 'Done')} tone="yellow" style={{ marginTop: 10 }} onPress={() => setEdit(-1)} />
              </View>
            ) : w.mode === 'pal' ? (
              busy ? <Text style={[F.small, { marginTop: 12 }]}>{tr(`${pet}正在看你的数据……`, `${pet} is looking at your data…`)}</Text>
                : <Btn small label={w.src === 'pal' && any ? tr(`✦ 再听听${pet}的建议`, `✦ Hear ${pet}'s advice again`) : tr(`✦ 听听${pet}的建议`, `✦ Hear ${pet}'s advice`)} tone="yellow" style={{ marginTop: 12 }} onPress={() => suggest(0)} />
            ) : !any ? <Text style={[F.small, { marginTop: 12 }]}>{tr('这周还没有安排。点上面任意一天开始。', 'Nothing planned yet this week. Tap any day above to start.')}</Text> : null}
            {w.mode === 'pal' && !offer && edit < 0 ? <Text style={[F.small, { color: C.inkMute, marginTop: 8 }]}>{tr(`${pet}现在能看到的：最近 7 天动了 ${b.mins} 分钟（${b.count} 次）、你方便的时间（${b.prefWord[0]}）、天气预报。日历还没有接入。`, `What ${pet} can see now: ${b.mins} min in ${nOf(b.count, 'session')} over 7 days, the time that suits you (${b.prefWord[1]}), the forecast. No calendar connected yet.`)}</Text> : null}
          </Card></Mark>

          <Mark id="plan.next"><Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <IconBolt />
              <Text style={F.h3}>{tr('下一次运动', 'Next activity')}</Text>
            </View>
            <Text style={[F.h2, { marginTop: 8 }]}>{!next ? (restToday ? tr('今天休息。休息也算数。', 'Rest today. Rest counts too.') : tr('这周没有安排了。想动的时候，在上面排一天。', 'Nothing else planned this week. Plan a day above whenever you like.'))
              : tr(`${next.i === today ? '今天' : DAY_NAMES[next.i][0]} ${next.d.time} · ${actOf(next.d.act)} ${next.d.mins} 分钟`, `${next.i === today ? 'Today' : DAY_NAMES[next.i][1]} ${next.d.time} · ${actOf(next.d.act)}, ${next.d.mins} min`)}</Text>
            {next?.d.pal && next.d.why ? <Text style={[F.small, { marginTop: 4 }]}>{tr(`✦ ${pet}的建议：${next.d.why[0]}`, `✦ ${pet}'s suggestion: ${next.d.why[1]}`)}</Text> : null}
            {next ? (
              <>
                {next.i === today ? <Btn label={tr('现在开始', 'Start now')} tone="yellow" style={{ marginTop: 12 }} onPress={() => router.push({ pathname: '/session', params: { kind: sessionKind(next.d.act), minutes: String(next.d.mins) } })} /> : null}
                <View style={s.row}>
                  <Btn small label={tr('−5 分钟', '−5 min')} tone="green" style={{ flex: 1 }} onPress={() => { const m = Math.max(5, next.d.mins - 5); change((x) => { x.days[next.i].mins = m; x.days[next.i].pal = false; }, [`好，改成 ${m} 分钟。动一点也算数。`, `Okay, ${nOf(m, 'minute')} it is. A little still counts.`]); }} />
                  <Btn small label={tr('+5 分钟', '+5 min')} tone="green" style={{ flex: 1 }} onPress={() => { const m = Math.min(90, next.d.mins + 5); change((x) => { x.days[next.i].mins = m; x.days[next.i].pal = false; }, [`好，加到 ${m} 分钟。累了随时可以停。`, `Okay, up to ${nOf(m, 'minute')}. Stop whenever you are tired.`]); }} />
                </View>
                <View style={[s.row, { marginTop: 8 }]}>
                  <Btn small label={tr('推迟', 'Postpone')} tone="blue" style={{ flex: 1 }} onPress={postpone} />
                  <Btn small label={tr('今天休息', 'Rest today')} tone="purple" style={{ flex: 1 }} onPress={() => change((x) => { x.days[today] = { kind: 'rest', act: 0, mins: 20, time: '18:30' }; }, ['好，今天休息。我把它记成休息日，一样算数。', 'Okay, rest today. I will log it as a rest day, and it counts just the same.'])} />
                </View>
              </>
            ) : null}
            {note ? <Text style={[F.small, { color: C.leaf, fontWeight: '700', marginTop: 10 }]}>{`${pet}：${note[L]}`}</Text> : null}
          </Card></Mark>

          <Card>
            <Text style={F.h3}>{tr('换一种活动', 'Change the activity')}</Text>
            <Text style={[F.small, { marginTop: 2 }]}>{tr('改的是下一次运动做什么。', 'This changes what the next activity is.')}</Text>
            <View style={[s.chips, { marginTop: 10 }]}>
              {names.map((a, i) => <Chip key={a[1]} label={a[L]} on={!!next && next.d.act === i} onPress={() => setAct(i)} />)}
              <Chip label="+" onPress={() => setAdding(adding === null ? '' : null)} />
            </View>
            {adding !== null ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput value={adding} onChangeText={setAdding} autoFocus maxLength={12} placeholder={tr('比如：羽毛球、瑜伽', 'e.g. badminton, yoga')} placeholderTextColor={C.inkMute} style={s.input} onSubmitEditing={addAct} returnKeyType="done" />
                <Btn small label={tr('添加', 'Add')} tone="yellow" onPress={addAct} />
              </View>
            ) : null}
          </Card>
          </>}
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine },
  temp: { fontSize: 34, fontWeight: '900', color: C.ink, minWidth: 62 },
  input: { flex: 1, height: 44, borderRadius: 14, borderWidth: 2, borderColor: C.cardLine, backgroundColor: C.card, paddingHorizontal: 12, fontSize: 15, color: C.ink },
  seg: { flexDirection: 'row', marginTop: 10, backgroundColor: C.cream, borderRadius: 14, borderWidth: 1.5, borderColor: C.cardLine, padding: 3 },
  segItem: { flex: 1, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: { backgroundColor: C.leafBtn },
  segText: { fontSize: 14, fontWeight: '800', color: C.inkSoft },
  sugg: { marginTop: 10, padding: 10, borderRadius: 14, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine, gap: 4 },
  suggNew: { backgroundColor: C.peach, borderColor: C.yellowLine },
  suggH: { fontSize: 14, fontWeight: '800', color: C.ink },
  week: { flexDirection: 'row', marginTop: 12 },
  stone: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 6, borderRadius: 12 },
  stoneEdit: { backgroundColor: C.leafPale },
  ring: { padding: 3, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
  todayRing: { padding: 3, borderRadius: 30, borderWidth: 2, borderColor: C.leaf },
  dot: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.cardLine },
  dayName: { fontSize: 13, fontWeight: '800', color: C.ink },
  dayDate: { fontSize: 11, color: C.inkMute },
  dayLab: { fontSize: 11, color: C.inkSoft, height: 15 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  editor: { marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, height: 36, borderRadius: 12, borderWidth: 1.5, borderColor: C.cardLine, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.leafBtn, borderColor: C.leaf },
  chipText: { fontSize: 14, fontWeight: '700', color: C.ink },
  q: { fontSize: 13, fontWeight: '800', color: C.leaf, marginTop: 6 },
}));
