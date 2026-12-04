import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp, useTr } from '../../store';
import { C, F } from '../../theme';
import { Btn, Card, Page, Sky } from '../../ui';

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/**
 * Sign-up. The server side (Supabase Auth) is not connected yet: for now the profile is kept
 * on the phone and the password is NOT stored. Swap `register` for supabase.auth.signUp later.
 */
export default function Account() {
  const tr = useTr();
  const [nick, setNick] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');

  const go = (guest: boolean) => {
    const nickname = nick.trim();
    if (!nickname) return setErr(tr('先告诉我怎么称呼你吧', 'Tell me what to call you first'));
    if (!guest) {
      if (!emailOk(email)) return setErr(tr('邮箱格式好像不太对', 'That email looks off'));
      if (pw.length < 8) return setErr(tr('密码至少 8 位', 'Password needs at least 8 characters'));
    }
    useApp.getState().set({
      account: { nickname, email: guest ? undefined : email.trim(), guest, createdAt: new Date().toISOString() },
    });
    router.replace('/onboarding/awaken');
  };

  return (
    <Sky night>
      <Page tabs={false}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 14, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
            <Text style={[F.h1, { color: C.white, textAlign: 'center' }]}>{tr('旅人，你好', 'Hello, traveller')}</Text>
            <Text style={[F.body, { color: '#D6DAFF', textAlign: 'center' }]}>
              {tr('留下你的名字，火花醒来时会第一个记住它。', 'Leave your name. The spark will remember it first when it wakes.')}
            </Text>
            <Card>
              <Text style={s.label}>{tr('怎么称呼你', 'What should we call you')}</Text>
              <TextInput value={nick} onChangeText={(t) => { setNick(t); setErr(''); }} placeholder={tr('昵称', 'Nickname')} placeholderTextColor={C.inkMute} style={s.input} maxLength={16} />
              <Text style={s.label}>{tr('邮箱', 'Email')}</Text>
              <TextInput value={email} onChangeText={(t) => { setEmail(t); setErr(''); }} placeholder="you@example.com" placeholderTextColor={C.inkMute} style={s.input} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
              <Text style={s.label}>{tr('密码', 'Password')}</Text>
              <TextInput value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} placeholder={tr('至少 8 位', 'At least 8 characters')} placeholderTextColor={C.inkMute} style={s.input} secureTextEntry autoComplete="new-password" />
              {err ? <Text style={s.err}>{err}</Text> : null}
              <Btn label={tr('注册并继续', 'Sign up & continue')} tone="yellow" style={{ marginTop: 14 }} onPress={() => go(false)} />
              <View style={s.or}><View style={s.line} /><Text style={F.small}>{tr('或者', 'or')}</Text><View style={s.line} /></View>
              <Btn label={tr('先以游客身份体验', 'Try as a guest first')} tone="white" onPress={() => go(true)} />
              <Text style={[F.small, { marginTop: 10, textAlign: 'center' }]}>
                {tr('游客数据只存在这台手机，之后随时可以注册同步。', 'Guest data stays on this phone. You can sign up and sync any time.')}
              </Text>
            </Card>
          </ScrollView>
        </KeyboardAvoidingView>
      </Page>
    </Sky>
  );
}

const s = StyleSheet.create({
  label: { ...F.small, color: C.ink, fontWeight: '800', marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 2, borderColor: C.cardLine, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 16, fontWeight: '700', color: C.ink, backgroundColor: '#F7FAFF',
  },
  err: { color: C.coralDeep, fontWeight: '800', marginTop: 10 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12 },
  line: { flex: 1, height: 2, backgroundColor: C.cardLine },
});
