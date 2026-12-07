import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccountForm } from '../AccountForm';
import { push, signOut } from '../cloud';
import { useApp, useTr } from '../store';
import { C, F, themed } from '../theme';
import { Btn, Card, Page, Sky, TopBar } from '../ui';

/** Account page from Me: a guest can sign up or sign in here; a signed-in user sees what is saved and where. */
export default function AccountScreen() {
  const tr = useTr();
  const { account, auth, syncedAt } = useApp();
  const [note, setNote] = useState('');
  const sync = async () => setNote((await push(true)) ? tr('已保存到云端。', 'Saved to the cloud.') : tr('连不上服务器，稍后会自动再试。', 'Cannot reach the server. It will retry by itself.'));
  const time = syncedAt ? new Date(syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={tr('账号与云存档', 'Account & cloud save')} />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 14 }} keyboardShouldPersistTaps="handled">
            {auth ? (
              <>
                <Card glow>
                  <Text style={F.h2}>{account?.nickname}</Text>
                  <Text style={F.small}>{account?.email}</Text>
                  <View style={s.code}>
                    <Text style={F.small}>{tr('我的好友码', 'My friend code')}</Text>
                    <Text style={s.codeText}>{auth.code}</Text>
                  </View>
                  <Text style={[F.small, { marginTop: 10 }]}>{time ? tr(`上次保存到云端：${time}`, `Last cloud save: ${time}`) : tr('还没保存过', 'Not saved yet')}</Text>
                  {note ? <Text style={[F.small, { color: C.leaf, fontWeight: '700', marginTop: 4 }]}>{note}</Text> : null}
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                    <Btn small label={tr('现在保存', 'Save now')} style={{ flex: 1 }} onPress={sync} />
                    <Btn small tone="white" label={tr('好友', 'Friends')} style={{ flex: 1 }} onPress={() => router.push('/friends')} />
                  </View>
                </Card>
                <Card>
                  <Text style={F.h3}>{tr('云端存了什么', 'What is in the cloud')}</Text>
                  <Text style={[F.body, { marginTop: 6 }]}>{tr('· 进度：伙伴、觉醒和羁绊、Spark、材料、运动记录、故事踪迹\n· 好友能看到的名片：当前伙伴、今天和本周的分钟数、小岛', '· Progress: companions, awakening and bond, Spark, materials, sessions, story traces\n· The card friends see: your companion, minutes today and this week, your island')}</Text>
                  <Text style={[F.h3, { marginTop: 12 }]}>{tr('只留在这台手机的', 'What stays on this phone')}</Text>
                  <Text style={[F.body, { marginTop: 6 }]}>{tr('· 伙伴记得的事、行为记录、提醒判断、聊天内容', '· What the companion remembers, the behaviour log, nudge decisions, chat')}</Text>
                </Card>
                <Btn tone="white" label={tr('退出登录（手机上的进度会保留）', 'Sign out (progress stays on this phone)')} onPress={() => { signOut(); router.back(); }} />
              </>
            ) : (
              <>
                <Text style={F.body}>{tr('注册后，进度会保存到云端，换手机或重装也能取回；还可以加好友、互相打气和串门。', 'With an account your progress is saved to the cloud and can be restored on another phone. You can also add friends, cheer each other on and visit islands.')}</Text>
                <AccountForm onDone={() => router.back()} />
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  code: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: C.cream, borderWidth: 1, borderColor: C.cardLine, alignItems: 'center', gap: 2 },
  codeText: { fontSize: 28, fontWeight: '900', color: C.leaf, letterSpacing: 6 },
}));
