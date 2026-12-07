import { nOf } from './plural';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { addBond, AWAKE_MAX, say } from './bond';
import { logActivity } from './mind/act';
import { useApp, useTr } from './store';
import { C, F, TONE, themed } from './theme';
import { Btn, Raised } from './ui';

const KINDS = [
  { v: 'walk' as const, zh: '散步', en: 'Walk' },
  { v: 'stretch' as const, zh: '拉伸', en: 'Stretch' },
  { v: 'free' as const, zh: '其他运动', en: 'Other' },
];
const MINS = [5, 10, 20, 30];

/** 记一笔: what and how long, then exactly what it changed (Spark before → after, awakening / bond). */
export function LogSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useTr();
  const zh = useApp((s) => s.lang === 'zh');
  const [kind, setKind] = useState<'walk' | 'stretch' | 'free'>('walk');
  const [min, setMin] = useState(10);
  const [done, setDone] = useState<string | null>(null);
  const [trace, setTrace] = useState(false);

  const save = () => {
    const r = logActivity(kind, min);
    const st = useApp.getState();
    const lvlUp = addBond(st.active, Math.ceil(min / 2), zh);
    const k = KINDS.find((x) => x.v === kind)!;
    const lines = [
      tr(`记下了：${k.zh} ${min} 分钟。`, `Logged: ${k.en.toLowerCase()}, ${nOf(min, 'minute')}.`),
      `Spark ${r.before} → ${r.before + r.got} (+${r.got})`,
      st.active === 'lumi' && !st.evolved
        ? (r.awakeUp ? tr(`觉醒 +1 · ${r.awake}/${AWAKE_MAX}`, `Awakening +1 · ${r.awake}/${AWAKE_MAX}`) : tr('今天的觉醒已经算过了', 'Awakening already counted today'))
        : (lvlUp ? tr('羁绊升级了！', 'Bond levelled up!') : tr('羁绊 +' + Math.ceil(min / 2), 'Bond +' + Math.ceil(min / 2))),
    ];
    if (r.trace) lines.push(r.trace.back ? tr('顺路捡到最后一缕踪迹，有人回来了！', 'The last trace on the way: someone is back!') : tr(`顺路捡到一缕踪迹（${r.trace.ch + 1}/3）`, `Picked up a trace on the way (${r.trace.ch + 1}/3)`));
    setTrace(!!r.trace);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (!r.trace) say(tr(`${k.zh} ${min} 分钟，我记住啦。`, `${nOf(min, 'minute')} of ${k.en.toLowerCase()}. Got it.`));
    setDone(lines.join('\n'));
  };
  const close = () => { setDone(null); onClose(); };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.back} onPress={close} />
      <View style={s.sheet}>
        <Text style={F.h2}>{tr('记一笔', 'Log it')}</Text>
        {done ? (
          <>
            <Text style={[F.body, { lineHeight: 24 }]}>{done}</Text>
            {trace && <Btn label={tr('看看这缕踪迹', 'Read the trace')} tone="purple" onPress={() => { close(); router.push('/story'); }} />}
            <Btn label={tr('好', 'OK')} tone={trace ? 'white' : 'yellow'} onPress={close} />
          </>
        ) : (
          <>
            <Text style={F.small}>{tr('没用计时也没关系，做过的运动在这里补记，一样算数。', 'Moved without the timer? Log it here, it counts the same.')}</Text>
            <View style={s.row}>
              {KINDS.map((k) => (
                <Raised key={k.v} onPress={() => setKind(k.v)} bg={kind === k.v ? C.leafBtn : C.card} edge={kind === k.v ? TONE.yellow.deep : TONE.white.deep} radius={13} depth={4} face={s.chip}>
                  <Text style={[s.chipText, kind === k.v && { color: C.white }]}>{tr(k.zh, k.en)}</Text>
                </Raised>
              ))}
            </View>
            <View style={s.row}>
              {MINS.map((m) => (
                <Raised key={m} onPress={() => setMin(m)} bg={min === m ? C.leafBtn : C.card} edge={min === m ? TONE.yellow.deep : TONE.white.deep} radius={13} depth={4} face={s.chip}>
                  <Text style={[s.chipText, min === m && { color: C.white }]}>{tr(`${m} 分钟`, `${m} min`)}</Text>
                </Raised>
              ))}
            </View>
            <Text style={F.small}>{tr(`会得到 ${Math.min(20, min)} 点 Spark，并计入今天的小目标。`, `You get ${Math.min(20, min)} Spark and it counts towards today's goal.`)}</Text>
            <View style={s.row}>
              <Btn label={tr('取消', 'Cancel')} tone="white" style={{ flex: 1 }} onPress={close} />
              <Btn label={tr('记下', 'Save')} tone="yellow" style={{ flex: 1 }} onPress={save} />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(28,32,48,0.4)' },
  sheet: { backgroundColor: C.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, gap: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7 },
  chipText: { fontWeight: '700', color: C.ink },
}));
