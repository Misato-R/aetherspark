import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, PanResponder, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { chatted, TRACE_ART } from '../bond';
import { learnFrom } from '../mind/extract';
import { BRIGHT, EMOTE, HOLD, moodOf, trickOf, type Mood } from '../mind/mood';
import { detectDo, takeDo, type Offer } from '../mind/assist';
import { KiriAction, SPECIAL_MS, type Special } from '../KiriRig';
import { aiOnline, askCompanion, careLine, scripted, type Turn } from '../ai';
import { COMPANIONS } from '../lore';
import { DESK, DeskStage, deskLine } from '../DeskStage';
import { Stage } from '../Stage';
import { useApp, useTr } from '../store';
import { C, F, TONE, themed } from '../theme';
import { Page, Raised, Sky, TopBar } from '../ui';
import { Hint, Mark } from '../tour';

/** How much of the companion is hidden behind the table edge, and the colour of the paws resting on it. */
const SINK: Partial<Record<string, number>> = { lumi: 0.07 };
/** The smallest the companion's area gets (also its size while the keyboard is up). */
const MIN_ROOM = 120;
const PAW: Partial<Record<string, string>> = { kiri: '#FDEBD6', van: '#93A5B4', dina: '#C5D2CB' };

/**
 * Chat with the active companion. The companion stays on screen and acts out a mood for each message (mind/mood.ts).
 * AI through the local server when it is up, scripted lines otherwise.
 */
export default function ChatScreen() {
  const tr = useTr();
  const { active, lang, guardian, evolved, chatH } = useApp();
  const win = useWindowDimensions();
  const zh = lang === 'zh';
  const c = COMPANIONS[active];
  const trace = active === 'lumi' && !evolved;
  const art = trace ? TRACE_ART[guardian] : c.art;
  const tap = trace ? TRACE_ART[guardian] : c.tap;
  const [turns, setTurns] = useState<Turn[]>([{ role: 'assistant', content: c.hello[zh ? 0 : 1] }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [memo, setMemo] = useState<string | undefined>();
  const [mood, setMood] = useState<{ k: Mood; n: number }>({ k: 'idle', n: 0 });
  const [typing, setTyping] = useState(false);
  const list = useRef<FlatList<Turn>>(null);
  const calm = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Kiri's own moves (meditating, the kunai, the ninja run): asked for in words or with a double tap. She climbs onto the table for them.
  // Something the companion offers to do in the app (mind/assist.ts): shown with Yes / No under its reply.
  const [offer, setOffer] = useState<Offer | null>(null);
  const [trick, setTrick] = useState<{ k: Special; n: number } | null>(null);
  const trickEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const turn = useRef(0);
  const perform = (k: Special, ms = SPECIAL_MS[k]) => {
    clearTimeout(trickEnd.current);
    setTrick((x) => ({ k, n: (x?.n ?? 0) + 1 }));
    trickEnd.current = setTimeout(() => setTrick(null), ms);
  };

  useEffect(() => { aiOnline().then(setOnline); }, []);
  useEffect(() => { if (!offer) return; const id = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 250); return () => clearTimeout(id); }, [offer]);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => { a.remove(); b.remove(); clearTimeout(calm.current); clearTimeout(trickEnd.current); };
  }, []);

  /** Act a mood out, then settle (thinking lasts until the answer comes). */
  const act = (k: Mood) => {
    clearTimeout(calm.current);
    setMood((m) => ({ k, n: m.n + 1 }));
    if (k !== 'think') calm.current = setTimeout(() => setMood((m) => ({ k: 'idle', n: m.n + 1 })), HOLD[k] ?? 2600);
  };

  const quick = [tr('分析一下我这周', 'How was my week?'), tr('帮我排下周计划', 'Plan next week'), tr('我有点累', 'I am a bit tired')];

  const send = async (raw: string) => {
    const msg = raw.trim();
    if (!msg || busy) return;
    setText('');
    setMemo(undefined);
    setOffer(null);
    const next: Turn[] = [...turns, { role: 'user', content: msg }];
    setTurns(next);
    chatted(zh);
    const care = careLine(msg, zh);
    if (care) { setTurns([...next, { role: 'assistant', content: care }]); act('care'); return; }
    setBusy(true);
    act('think');
    // The API wants the first message from the user: drop the companion's greeting when sending.
    const ans = online ? await askCompanion(active, next.slice(1), zh) : null;
    const got = ans ? takeDo(ans) : { text: scripted(active, msg, zh), offer: detectDo(msg) };
    const reply = got.text || scripted(active, msg, zh);
    setTurns([...next, { role: 'assistant', content: reply }]);
    setOffer(got.offer);
    setBusy(false);
    const tk = active === 'kiri' ? trickOf(msg, reply) : undefined;
    if (tk) { act('nod'); perform(tk, tk === 'meditate' ? 9000 : undefined); } else act(moodOf(msg, reply));
    // Lasting facts from what they said become memories (forgettable on the memory page).
    const learned = await learnFrom(msg);
    if (learned.length) setMemo(learned.map((f) => (zh ? f.zh : f.en)).join(zh ? '、' : ', '));
  };

  // The companion's area above the chat panel. It starts roomy so the companion is easy to see, and the user can
  // drag the panel's top edge to give more room to either side. The companion grows with the room it has.
  const desk = trace ? undefined : DESK[active];
  const sink = trace ? 0.2 : SINK[active] ?? 0.25;
  const maxH = Math.round(win.height * 0.56);
  const [room, setRoom] = useState(() => (chatH > 0 ? chatH : Math.round(Math.min(maxH, win.height * 0.34))));
  const [grip] = useState(() => {
    let from = 0, cur = room;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { from = cur; },
      onPanResponderMove: (_, gs) => { const v = Math.round(Math.max(MIN_ROOM, Math.min(maxH, from + gs.dy))); cur = v; setRoom(v); },
      onPanResponderRelease: () => useApp.getState().set({ chatH: cur }),
      onPanResponderTerminate: () => useApp.getState().set({ chatH: cur }),
    });
  });
  const H = typing ? Math.min(room, MIN_ROOM) : room;
  // Companions with desk poses lean on the table themselves (drawn in front of it, after the table).
  const unit = Math.min(H / deskLine(1), (win.width - 6) / 480);
  const size = Math.min(H / (1 - sink), win.width * 0.86);
  const trickSize = Math.min(H * 1.05, win.width * 0.8);
  const paw = trace || desk ? undefined : PAW[active];
  // Paws leave the table while the companion jumps or waves.
  const up = BRIGHT.includes(mood.k);
  const emote = EMOTE[mood.k];

  const bubble = emote ? (
    <Animated.View key={mood.n} entering={ZoomIn.springify().damping(9)} style={[s.emote, typing && s.emoteSmall, desk && s.emoteDesk]}>
      <Text style={[s.emoteText, mood.k === 'care' && { color: C.coralDeep }]}>{emote}</Text>
    </Animated.View>
  ) : null;

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={c.name[zh ? 0 : 1]} right={
          <View style={[s.badge, { backgroundColor: online ? C.leafPale : C.cream }]}>
            <Text style={[F.small, { color: online ? C.leaf : C.inkSoft }]}>{online == null ? '…' : online ? 'AI' : tr('离线台词', 'Offline')}</Text>
          </View>
        } />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          {/* The companion stands behind the "table" the conversation lies on: its legs are hidden by the table edge. */}
          {desk ? <View style={{ height: H }} /> : (
          <View style={[s.stage, { height: H }]}>
            <View style={{ width: size, height: size, position: 'absolute', top: H - size * (1 - sink) }}>
              <Stage key={`${active}-${evolved}`} art={art} tap={tap} size={size} mood={mood} />
              {bubble}
            </View>
          </View>
          )}
          <View style={s.desk}>
            <View {...grip.panHandlers} hitSlop={{ top: 14, bottom: 12 }} style={s.lip}><View style={[s.grip, { right: undefined, left: 26 }]} /><View style={s.grip} /></View>
            {paw && !up ? (
              <>
                <View style={[s.paw, { backgroundColor: paw, left: '50%', marginLeft: -size * 0.27 - 15 }]} />
                <View style={[s.paw, { backgroundColor: paw, left: '50%', marginLeft: size * 0.27 - 15 }]} />
              </>
            ) : null}
          <FlatList
            ref={list}
            data={turns}
            keyExtractor={(_, i) => String(i)}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12, gap: 10 }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            ListHeaderComponent={<Hint id="chat" zh="可以和我随便聊，也可以直接问：这周动得怎么样、帮我排下周计划。你说过的喜好和身体情况，我会记下来（在「我记得的事」里能删）。右上角的 AI 表示我在用智能回复。" en="Chat about anything, or ask me directly: how was my week, plan next week. I remember your likes and body limits (deletable under What I remember). AI at the top right means smart replies are on." />}
            renderItem={({ item }) => (
              <View style={[s.bubble, item.role === 'user' ? s.me : s.them]}>
                <Text style={[F.body, item.role === 'user' && { color: C.white }]}>{item.content}</Text>
              </View>
            )}
            ListFooterComponent={offer && !busy ? (
              <View style={s.offer}>
                <Text style={[F.small, { color: C.ink, fontWeight: '700' }]}>{`✦ ${offer.ask[zh ? 0 : 1]}`}</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <Raised onPress={() => { const o = offer; setOffer(null); const said = o.run(); if (said) { setTurns((x) => [...x, { role: 'assistant', content: said[zh ? 0 : 1] }]); act('cheer'); } }} bg={C.leafBtn} edge={TONE.yellow.deep} radius={13} depth={4} face={s.chip}>
                    <Text style={[F.small, { color: C.white, fontWeight: '800' }]}>{offer.yes[zh ? 0 : 1]}</Text>
                  </Raised>
                  <Raised onPress={() => { setOffer(null); setTurns((x) => [...x, { role: 'assistant', content: tr('好，那就不改。想改的时候再说。', 'Okay, nothing changes. Tell me whenever you want to.') }]); act('nod'); }} bg={C.card} edge={TONE.white.deep} radius={13} depth={4} face={s.chip}>
                    <Text style={[F.small, { color: C.ink, fontWeight: '700' }]}>{tr('不用了', 'No, leave it')}</Text>
                  </Raised>
                </View>
              </View>
            ) : memo && !busy ? (
              <Pressable onPress={() => router.push('/memory')} style={s.memo}>
                <Text style={[F.small, { color: C.leaf }]}>{tr(`我记下了：${memo}。可以在「我记得的事」里让我忘掉 ›`, `Noted: ${memo}. You can make me forget it under What I remember ›`)}</Text>
              </Pressable>
            ) : busy ? <Text style={[F.small, { marginTop: 6 }]}>{tr(`${c.name[0]}在想……`, `${c.name[1]} is thinking…`)}</Text> : undefined}
          />
          <Mark id="chat.quick" style={s.quick}>
            {quick.map((q) => (
              <Raised key={q} onPress={() => send(q)} bg={C.card} edge={TONE.white.deep} radius={13} depth={4} face={s.chip}>
                <Text style={[F.small, { color: C.ink, fontWeight: '700' }]}>{q}</Text>
              </Raised>
            ))}
          </Mark>
          <View style={s.bar}>
            <TextInput value={text} onChangeText={setText} placeholder={tr(`跟${c.name[0]}说点什么…`, `Say something to ${c.name[1]}…`)} placeholderTextColor={C.inkMute}
              style={s.input} onSubmitEditing={() => send(text)} returnKeyType="send" />
            <Raised onPress={() => send(text)} bg={C.leafBtn} edge={TONE.yellow.deep} radius={16} depth={5} face={s.send}>
              <Text style={s.sendText}>{tr('发送', 'Send')}</Text>
            </Raised>
          </View>
          </View>
          {desk ? <DeskStage art={desk} unit={unit} top={H - deskLine(unit)} mood={mood} typing={typing || text.length > 0} hidden={!!trick}
            onTrick={active === 'kiri' ? () => { perform((['meditate', 'throw', 'run'] as Special[])[turn.current % 3]); turn.current += 1; } : undefined}>{bubble}</DeskStage> : null}
          {trick && desk ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: (win.width - trickSize) / 2, top: H + 8 - trickSize * 0.905, width: trickSize, height: trickSize }}>
              <KiriAction key={trick.n} name={trick.k} size={trickSize} />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  stage: { alignItems: 'center' },
  desk: {
    flex: 1, marginHorizontal: 10, backgroundColor: C.cream, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    borderBottomLeftRadius: 22, borderBottomRightRadius: 22, borderWidth: 2, borderBottomWidth: 5, borderColor: '#DDBE94', paddingBottom: 4,
  },
  grip: { position: 'absolute', right: 26, top: 5, width: 44, height: 6, borderRadius: 3, backgroundColor: '#C9A678' },
  lip: { height: 18, backgroundColor: '#EBD3B3', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderBottomWidth: 4, borderBottomColor: '#DDBE94' },
  paw: { position: 'absolute', top: -13, width: 30, height: 24, borderRadius: 12, borderWidth: 3, borderColor: '#43283F' },
  emote: {
    position: 'absolute', right: -6, top: 4, minWidth: 44, height: 44, paddingHorizontal: 10, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine, borderBottomWidth: 5, borderBottomColor: TONE.white.deep,
  },
  emoteDesk: { position: 'relative', right: 0, top: 0 },
  emoteSmall: { right: -30, top: -2, minWidth: 36, height: 36 },
  emoteText: { fontSize: 19, fontWeight: '900', color: C.leaf },
  offer: { alignSelf: 'stretch', marginTop: 2, padding: 12, borderRadius: 14, backgroundColor: C.peach, borderWidth: 1.5, borderColor: C.yellowLine },
  memo: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: C.leafPale },
  badge: { paddingHorizontal: 10, height: 30, borderRadius: 10, justifyContent: 'center' },
  bubble: { maxWidth: '84%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, borderWidth: 2, borderBottomWidth: 5 },
  them: { alignSelf: 'flex-start', backgroundColor: C.card, borderColor: C.cardLine, borderBottomColor: TONE.white.deep, borderTopLeftRadius: 6 },
  me: { alignSelf: 'flex-end', backgroundColor: C.blue, borderColor: C.blueDeep, borderBottomColor: TONE.blue.deep, borderTopRightRadius: 6 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingBottom: 6 },
  input: { flex: 1, height: 50, borderRadius: 16, borderWidth: 2, borderColor: C.cardLine, backgroundColor: C.card, paddingHorizontal: 14, fontSize: 15, color: C.ink },
  send: { height: 45, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: C.white, fontWeight: '900', fontSize: 15, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0 },
}));
