import { themed } from '../../theme';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import LumiWear, { WearNode } from '../../../modules/lumi-wear';

// Aetherspark palette
const C = {
  leaf: '#437568',
  btn: '#5e9a88',
  mint: '#e7efeb',
  mintLine: '#c3d6cc',
  ink: '#563653',
  tag: '#F2C66D',
};

type Line = { who: 'phone' | 'watch'; text: string; at: string };
const now = () => new Date().toLocaleTimeString().slice(0, 8);

export default function WearDev() {
  const [nodes, setNodes] = useState<WearNode[]>([]);
  const [log, setLog] = useState<Line[]>([]);
  const [status, setStatus] = useState('正在寻找手表…');

  const refresh = async () => {
    try {
      const n = await LumiWear.getConnectedNodes();
      setNodes(n);
      setStatus(n.length ? `已连接：${n.map((x) => x.name).join('、')}` : '没有找到配对的手表');
    } catch (e: any) {
      setStatus('连接出错：' + (e?.message ?? e));
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dev screen: one lookup on open
    refresh();
    const sub = LumiWear.addListener('onMessage', (m) =>
      setLog((l) => [{ who: 'watch', text: m.text, at: now() }, ...l])
    );
    return () => sub.remove();
  }, []);

  const send = async () => {
    const text = 'Hello Lumi，来自手机 👋';
    try {
      const count = await LumiWear.sendMessage('/lumi/hello', text);
      setLog((l) => [{ who: 'phone', text: count ? text : '（没有手表收到）', at: now() }, ...l]);
    } catch (e: any) {
      setStatus('发送失败：' + (e?.message ?? e));
    }
  };

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <Image source={require('../../../assets/lumi/lumi-icon.png')} style={s.lumi} />
      <Text style={s.title}>Hello Lumi</Text>
      <Text style={s.status} onPress={refresh}>{status}</Text>

      <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]} onPress={send}>
        <Text style={s.btnText}>发消息给手表</Text>
      </Pressable>

      <ScrollView style={s.log} contentContainerStyle={{ gap: 8 }}>
        {log.map((l, i) => (
          <View key={i} style={[s.bubble, l.who === 'watch' ? s.fromWatch : s.fromPhone]}>
            <Text style={s.bubbleWho}>{l.who === 'watch' ? '⌚ 手表' : '📱 手机'} · {l.at}</Text>
            <Text style={s.bubbleText}>{l.text}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.mint, alignItems: 'center', paddingTop: 72, paddingHorizontal: 20 },
  lumi: { width: 132, height: 132, borderRadius: 28 },
  title: { fontSize: 28, fontWeight: '700', color: C.ink, marginTop: 14 },
  status: { fontSize: 14, color: C.leaf, marginTop: 6 },
  btn: {
    marginTop: 22, backgroundColor: C.btn, borderBottomWidth: 5, borderBottomColor: C.leaf,
    paddingVertical: 14, paddingHorizontal: 34, borderRadius: 18,
  },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  log: { alignSelf: 'stretch', marginTop: 24 },
  bubble: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.mintLine },
  fromPhone: { backgroundColor: '#fff' },
  fromWatch: { backgroundColor: C.tag },
  bubbleWho: { fontSize: 12, color: C.leaf, marginBottom: 2 },
  bubbleText: { fontSize: 15, color: C.ink },
}));
