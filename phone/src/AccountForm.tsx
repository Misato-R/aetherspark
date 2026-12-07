import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { signIn, signUp } from './cloud';
import { ApiError } from './net';
import { useApp, useTr } from './store';
import { C, F, themed } from './theme';
import { Btn, Card } from './ui';

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/**
 * Sign up / sign in against the local server (cloud.ts). The password goes to the server once and is not kept on the
 * phone. Autofill is off so the system's "save password?" sheet does not pop up in the middle of a demo.
 * `onGuest` shows the "try as a guest" way (onboarding only): everything then stays on this phone.
 */
export function AccountForm({ onDone, onGuest }: { onDone: (restored: boolean) => void; onGuest?: () => void }) {
  const tr = useTr();
  const [mode, setMode] = useState<'up' | 'in'>('up');
  const [nick, setNick] = useState(() => useApp.getState().account?.nickname ?? '');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const up = mode === 'up';

  const submit = async () => {
    const nickname = nick.trim();
    if (up && !nickname) return setErr(tr('先告诉我怎么称呼你吧', 'Tell me what to call you first'));
    if (!emailOk(email)) return setErr(tr('邮箱格式好像不太对', 'That email looks off'));
    if (pw.length < 8) return setErr(tr('密码至少 8 位', 'Password needs at least 8 characters'));
    setBusy(true);
    try {
      if (up) { await signUp(email.trim(), pw, nickname); onDone(false); } else onDone(await signIn(email.trim(), pw));
    } catch (e) {
      const c = e instanceof ApiError ? e.code : -1;
      setErr(c === 0 ? tr('连不上服务器（电脑上的 server 没开）。' + (onGuest ? '可以先以游客身份体验，之后再注册。' : '稍后再试。'), 'Cannot reach the server (is it running on the PC?). ' + (onGuest ? 'You can try as a guest and sign up later.' : 'Try again later.'))
        : c === 409 ? tr('这个邮箱已经注册过了，直接登录吧。', 'That email is already registered. Sign in instead.')
        : c === 401 ? tr('邮箱或密码不对。', 'Wrong email or password.')
        : tr('没成功，再试一次。', 'That did not work. Try again.'));
      if (c === 409) setMode('in');
    } finally {
      setBusy(false);
    }
  };

  const guest = () => {
    const nickname = nick.trim();
    if (!nickname) return setErr(tr('先告诉我怎么称呼你吧', 'Tell me what to call you first'));
    useApp.getState().set({ account: { nickname, guest: true, createdAt: new Date().toISOString() } });
    onGuest?.();
  };

  return (
    <Card>
      <View style={s.tabs}>
        {(['up', 'in'] as const).map((m) => (
          <Pressable key={m} onPress={() => { setMode(m); setErr(''); }} style={[s.tab, mode === m && s.tabOn]}>
            <Text style={[s.tabText, mode === m && { color: C.white }]}>{m === 'up' ? tr('注册', 'Sign up') : tr('登录', 'Sign in')}</Text>
          </Pressable>
        ))}
      </View>
      {up && (
        <>
          <Text style={s.label}>{tr('怎么称呼你', 'What should we call you')}</Text>
          <TextInput value={nick} onChangeText={(t) => { setNick(t); setErr(''); }} placeholder={tr('昵称', 'Nickname')} placeholderTextColor={C.inkMute} style={s.input} maxLength={16} />
        </>
      )}
      <Text style={s.label}>{tr('邮箱', 'Email')}</Text>
      <TextInput value={email} onChangeText={(t) => { setEmail(t); setErr(''); }} placeholder="you@example.com" placeholderTextColor={C.inkMute} style={s.input} autoCapitalize="none" keyboardType="email-address" autoComplete="off" importantForAutofill="no" />
      <Text style={s.label}>{tr('密码', 'Password')}</Text>
      <TextInput value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} placeholder={tr('至少 8 位', 'At least 8 characters')} placeholderTextColor={C.inkMute} style={s.input} secureTextEntry autoComplete="off" importantForAutofill="no" />
      {err ? <Text style={s.err}>{err}</Text> : null}
      {busy
        ? <ActivityIndicator color={C.leaf} style={{ marginTop: 22, marginBottom: 8 }} />
        : <Btn label={up ? tr('注册并继续', 'Sign up & continue') : tr('登录，取回我的进度', 'Sign in & restore my progress')} tone="yellow" style={{ marginTop: 14 }} onPress={submit} />}
      <Text style={[F.small, { marginTop: 10, textAlign: 'center' }]}>
        {up
          ? tr('账号用来在云端保存进度、加好友。记忆、行为记录和聊天只留在这台手机。', 'The account saves your progress and lets you add friends. Memories, the behaviour log and chat stay on this phone.')
          : tr('登录后会用云端的存档替换这台手机上的进度。', 'Signing in replaces the progress on this phone with your cloud save.')}
      </Text>
      <Text style={[F.small, { marginTop: 4, textAlign: 'center', color: C.inkMute }]}>{tr('这是课程原型的演示服务器，请不要用你常用的密码。', 'This is a course prototype server. Please do not use a password you use elsewhere.')}</Text>
      {onGuest && up && (
        <>
          <View style={s.or}><View style={s.line} /><Text style={F.small}>{tr('或者', 'or')}</Text><View style={s.line} /></View>
          <Btn label={tr('先以游客身份体验', 'Try as a guest first')} tone="white" onPress={guest} />
          <Text style={[F.small, { marginTop: 10, textAlign: 'center' }]}>
            {tr('游客数据只存在这台手机，之后随时可以在“我的”里注册同步。', 'Guest data stays on this phone. You can sign up from Me any time.')}
          </Text>
        </>
      )}
    </Card>
  );
}

const s = themed(() => StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: C.cream, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: C.cardLine },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  tabOn: { backgroundColor: C.leafBtn },
  tabText: { fontSize: 14, fontWeight: '800', color: C.inkSoft },
  label: { ...F.small, color: C.ink, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 2, borderColor: C.cardLine, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 16, fontWeight: '700', color: C.ink, backgroundColor: C.cream,
  },
  err: { color: C.coralDeep, fontWeight: '800', marginTop: 10 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12 },
  line: { flex: 1, height: 2, backgroundColor: C.cardLine },
}));
