import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { say } from '../bond';
import { addFriend, cheer, checkInbox, friends as loadFriends, socialText, type Friend } from '../cloud';
import { COMPANIONS } from '../lore';
import { ApiError } from '../net';
import { useApp, useTr } from '../store';
import { C, F, themed } from '../theme';
import { Btn, Card, Page, Sky, Tag, TopBar } from '../ui';

/**
 * Friends (test: testers asked for links between users). Add by friend code, see who moved today, send a cheer,
 * visit their island. No ranking: it shows what a friend did, not who did more.
 */
export default function FriendsScreen() {
  const tr = useTr();
  const { auth, lang, active, feed } = useApp();
  const zh = lang === 'zh';
  const L = zh ? 0 : 1;
  const [list, setList] = useState<Friend[] | null>(null);
  const [off, setOff] = useState(false);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [cheered, setCheered] = useState<number[]>([]);

  const load = useCallback(async () => {
    if (!useApp.getState().auth) return;
    try { setList(await loadFriends()); setOff(false); } catch { setOff(true); }
    checkInbox();
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const add = async () => {
    const c = code.trim().toUpperCase();
    if (c.length < 4) return setNote(tr('好友码是 6 位的字母和数字。', 'A friend code is 6 letters and digits.'));
    try {
      const r = await addFriend(c);
      setCode('');
      setNote(tr(`已经和${r.friend.nickname}成为好友。`, `You and ${r.friend.nickname} are friends now.`));
      load();
    } catch (e) {
      const k = e instanceof ApiError ? e.code : -1;
      setNote(k === 404 ? tr('没找到这个好友码。', 'No one has that code.') : tr('连不上服务器，稍后再试。', 'Cannot reach the server. Try again later.'));
    }
  };

  const doCheer = async (f: Friend) => {
    try {
      await cheer(f.id);
      setCheered((x) => [...x, f.id]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      say(tr(`我把你的打气带给${f.nickname}了！`, `I carried your cheer to ${f.nickname}!`));
      setNote(tr(`${COMPANIONS[active].name[0]}把打气带给${f.nickname}了。`, `${COMPANIONS[active].name[1]} carried your cheer to ${f.nickname}.`));
    } catch {
      setNote(tr('连不上服务器，稍后再试。', 'Cannot reach the server. Try again later.'));
    }
  };

  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={tr('好友', 'Friends')} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 14 }} keyboardShouldPersistTaps="handled">
          {!auth ? (
            <Card glow>
              <Text style={F.h3}>{tr('注册后可以加好友', 'Sign up to add friends')}</Text>
              <Text style={[F.body, { marginTop: 6 }]}>{tr('游客的数据只在这台手机上，别人找不到你。注册后会得到一个好友码，可以互相打气、去对方的小岛串门。', 'Guest data stays on this phone, so nobody can find you. An account gives you a friend code: cheer each other on and visit islands.')}</Text>
              <Btn label={tr('去注册或登录', 'Sign up or sign in')} style={{ marginTop: 12 }} onPress={() => router.push('/account')} />
            </Card>
          ) : (
            <>
              <Card glow>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={F.small}>{tr('我的好友码', 'My friend code')}</Text>
                    <Text style={s.code}>{auth.code}</Text>
                  </View>
                  <Text style={[F.small, { flex: 1 }]}>{tr('把它发给朋友，对方输入后你们就互为好友。', 'Send it to a friend. Once they enter it you are friends both ways.')}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <TextInput value={code} onChangeText={(t) => { setCode(t); setNote(''); }} placeholder={tr('输入朋友的好友码', "A friend's code")} placeholderTextColor={C.inkMute} style={s.input} autoCapitalize="characters" maxLength={6} />
                  <Btn small label={tr('添加', 'Add')} onPress={add} />
                </View>
                {note ? <Text style={[F.small, { marginTop: 8, color: C.leaf, fontWeight: '700' }]}>{note}</Text> : null}
              </Card>

              {off && <Text style={F.small}>{tr('连不上服务器（电脑上的 server 没开）。', 'Cannot reach the server (is it running on the PC?).')}</Text>}
              {list?.map((f) => {
                const c = COMPANIONS[f.pub.active ?? 'lumi'];
                const today = f.pub.today ?? 0;
                return (
                  <Card key={f.id}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Image source={c.avatar} style={s.ava} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={F.h3} numberOfLines={1}>{f.nickname}</Text>
                          {f.demo && <Tag label={tr('示例', 'demo')} color={C.cardLine} />}
                        </View>
                        <Text style={F.small}>{tr(`和${c.name[0]}一起 · 羁绊 Lv${f.pub.lvl ?? 1}`, `With ${c.name[1]} · Bond Lv${f.pub.lvl ?? 1}`)}</Text>
                        <Text style={[F.small, { color: today ? C.leaf : C.inkMute, fontWeight: '700' }]}>
                          {today ? tr(`今天动了 ${today} 分钟`, `Moved ${today} min today`) : tr('今天还没动', 'Has not moved yet today')}{tr(` · 本周 ${f.pub.week ?? 0} 分钟`, ` · ${f.pub.week ?? 0} min this week`)}
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                      <Btn small style={{ flex: 1 }} tone={cheered.includes(f.id) ? 'white' : 'yellow'} disabled={cheered.includes(f.id)}
                        label={cheered.includes(f.id) ? tr('已打气 ✓', 'Cheered ✓') : today ? tr('为 TA 鼓掌', 'Applaud') : tr('给 TA 打气', 'Cheer on')} onPress={() => doCheer(f)} />
                      <Btn small style={{ flex: 1 }} tone="white" label={tr('去小岛串门', 'Visit island')} onPress={() => router.push({ pathname: '/visit', params: { id: String(f.id) } })} />
                    </View>
                  </Card>
                );
              })}
              {list && !list.length && <Text style={F.small}>{tr('还没有好友。', 'No friends yet.')}</Text>}

              {feed.length > 0 && (
                <Card>
                  <Text style={F.h3}>{tr('最近', 'Lately')}</Text>
                  {feed.slice(0, 6).map((e) => (
                    <View key={e.id} style={s.feed}>
                      <Text style={[F.body, { flex: 1 }]}>{socialText(e, zh)}</Text>
                      <Text style={F.small}>{new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                    </View>
                  ))}
                </Card>
              )}
              <Text style={[F.small, { textAlign: 'center' }]}>{tr(`这里没有排行榜。好友只能看到你的伙伴、分钟数和小岛，看不到${COMPANIONS[active].name[L]}记得的事和聊天。`, `No leaderboard here. Friends only see your companion, minutes and island, never what ${COMPANIONS[active].name[L]} remembers or your chat.`)}</Text>
            </>
          )}
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  code: { fontSize: 26, fontWeight: '900', color: C.leaf, letterSpacing: 4 },
  input: { flex: 1, borderWidth: 2, borderColor: C.cardLine, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9, fontSize: 16, fontWeight: '700', color: C.ink, backgroundColor: C.cream, letterSpacing: 2 },
  ava: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.peach, borderWidth: 2, borderColor: C.tag },
  feed: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
}));
