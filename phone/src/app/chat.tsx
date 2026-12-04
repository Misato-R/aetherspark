import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { chatted } from '../bond';
import { learnFrom } from '../mind/extract';
import { aiOnline, askCompanion, careLine, scripted, type Turn } from '../ai';
import { COMPANIONS } from '../lore';
import { useApp, useTr } from '../store';
import { C, F } from '../theme';
import { Page, Sky, TopBar } from '../ui';
import { Hint } from '../tour';

/** Chat with the active companion. AI through the local proxy when it is up, scripted lines otherwise. */
export default function ChatScreen() {
  const tr = useTr();
  const { active, lang } = useApp();
  const zh = lang === 'zh';
  const c = COMPANIONS[active];
  const [turns, setTurns] = useState<Turn[]>([{ role: 'assistant', content: c.hello[zh ? 0 : 1] }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [memo, setMemo] = useState<string | undefined>();
  const list = useRef<FlatList<Turn>>(null);

  useEffect(() => { aiOnline().then(setOnline); }, []);

  const quick = [tr('分析一下我这周', 'How was my week?'), tr('帮我排下周计划', 'Plan next week'), tr('我有点累', 'I am a bit tired')];

  const send = async (raw: string) => {
    const msg = raw.trim();
    if (!msg || busy) return;
    setText('');
    setMemo(undefined);
    const next: Turn[] = [...turns, { role: 'user', content: msg }];
    setTurns(next);
    chatted(zh);
    const care = careLine(msg, zh);
    if (care) { setTurns([...next, { role: 'assistant', content: care }]); return; }
    setBusy(true);
    // The API wants the first message from the user: drop the companion's greeting when sending.
    const reply = online ? await askCompanion(active, next.slice(1), zh) : null;
    const after: Turn[] = [...next, { role: 'assistant', content: reply ?? scripted(active, msg, zh) }];
    setTurns(after);
    setBusy(false);
    // Lasting facts from what they said become memories (forgettable on the memory page).
    const learned = await learnFrom(msg);
    if (learned.length) setMemo(learned.map((f) => (zh ? f.zh : f.en)).join(zh ? '、' : ', '));
  };

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={c.name[zh ? 0 : 1]} right={
          <View style={[s.badge, { backgroundColor: online ? C.leafPale : C.cream }]}>
            <Text style={[F.small, { color: online ? C.leaf : C.inkSoft }]}>{online == null ? '…' : online ? 'AI' : tr('离线台词', 'Offline')}</Text>
          </View>
        } />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <FlatList
            ref={list}
            data={turns}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={{ padding: 18, gap: 10 }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            ListHeaderComponent={<Hint id="chat" zh="可以和我随便聊，也可以直接问：这周动得怎么样、帮我排下周计划。你说过的喜好和身体情况，我会记下来（在「我记得的事」里能删）。右上角的 AI 表示我在用智能回复。" en="Chat about anything, or ask me directly: how was my week, plan next week. I remember your likes and body limits (deletable under What I remember). AI at the top right means smart replies are on." />}
            renderItem={({ item }) => (
              <View style={[s.bubble, item.role === 'user' ? s.me : s.them]}>
                <Text style={[F.body, item.role === 'user' && { color: C.white }]}>{item.content}</Text>
              </View>
            )}
            ListFooterComponent={memo && !busy ? (
              <Pressable onPress={() => router.push('/memory')} style={s.memo}>
                <Text style={[F.small, { color: C.leaf }]}>{tr(`我记下了：${memo}。可以在「我记得的事」里让我忘掉 ›`, `Noted: ${memo}. You can make me forget it under What I remember ›`)}</Text>
              </Pressable>
            ) : busy ? <Text style={[F.small, { marginTop: 6 }]}>{tr(`${c.name[0]}在想……`, `${c.name[1]} is thinking…`)}</Text> : undefined}
          />
          <View style={s.quick}>
            {quick.map((q) => (
              <Pressable key={q} onPress={() => send(q)} style={s.chip}><Text style={[F.small, { color: C.ink }]}>{q}</Text></Pressable>
            ))}
          </View>
          <View style={s.bar}>
            <TextInput value={text} onChangeText={setText} placeholder={tr('说点什么…', 'Say something…')} placeholderTextColor={C.inkMute}
              style={s.input} onSubmitEditing={() => send(text)} returnKeyType="send" />
            <Pressable onPress={() => send(text)} style={s.send}><Text style={{ color: C.white, fontWeight: '800' }}>{tr('发送', 'Send')}</Text></Pressable>
          </View>
        </KeyboardAvoidingView>
      </Page>
    </Sky>
  );
}

const s = StyleSheet.create({
  memo: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: C.leafPale },
  badge: { paddingHorizontal: 10, height: 30, borderRadius: 10, justifyContent: 'center' },
  bubble: { maxWidth: '84%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  them: { alignSelf: 'flex-start', backgroundColor: C.white, borderWidth: 1.5, borderColor: C.cardLine },
  me: { alignSelf: 'flex-end', backgroundColor: C.blue },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 18, paddingBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.cardLine },
  bar: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingBottom: 6 },
  input: { flex: 1, borderRadius: 14, borderWidth: 1.5, borderColor: C.cardLine, backgroundColor: C.white, paddingHorizontal: 14, fontSize: 15, color: C.ink },
  send: { paddingHorizontal: 16, borderRadius: 14, backgroundColor: C.leafBtn, justifyContent: 'center' },
});
