import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { say } from '../bond';
import { cheer, gift, visit, type Pub } from '../cloud';
import { Island } from '../Island';
import { COMPANIONS } from '../lore';
import { ApiError } from '../net';
import { useApp, useTr } from '../store';
import { C, F } from '../theme';
import { Btn, Card, Page, Sky, Stat, TopBar } from '../ui';

/** Visiting a friend's island: your companion comes along; you can cheer and leave one material a day. */
export default function VisitScreen() {
  const tr = useTr();
  const { id } = useLocalSearchParams<{ id: string }>();
  const fid = Number(id);
  const { active, guardian, evolved, lang, mats } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const [data, setData] = useState<{ nickname: string; pub: Partial<Pub> } | null>(null);
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const [cheered, setCheered] = useState(false);

  useEffect(() => {
    let on = true;
    visit(fid).then((d) => { if (on) setData(d); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [fid]);

  const me = COMPANIONS[active].name[L];
  const give = async (item: 'wood' | 'stone') => {
    const what = item === 'wood' ? tr('一捆木材', 'a bundle of wood') : tr('一块石头', 'a stone');
    try {
      await gift(fid, item);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNote(tr(`${me}把${what}放在了${data?.nickname}的营火边。`, `${me} left ${what} by ${data?.nickname}'s campfire.`));
      say(tr(`礼物送到了，${data?.nickname}看到会开心的。`, `Gift delivered. ${data?.nickname} will be glad.`));
    } catch (e) {
      const k = e instanceof ApiError ? e.code : -1;
      setNote(k === 429 ? tr('今天已经给 TA 送过了，明天再来。', 'You already gave them something today. Come back tomorrow.')
        : k === 400 ? tr('你自己还没有这种材料，先去营火换一些。', 'You have none of that yet. Trade for some at your campfire.')
        : tr('连不上服务器，稍后再试。', 'Cannot reach the server. Try again later.'));
    }
  };
  const doCheer = async () => {
    try {
      await cheer(fid);
      setCheered(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNote(tr(`${me}替你喊了一声加油。`, `${me} shouted a cheer for you.`));
    } catch { setNote(tr('连不上服务器，稍后再试。', 'Cannot reach the server. Try again later.')); }
  };

  const p = data?.pub ?? {};
  const host = COMPANIONS[p.active ?? 'lumi'];
  return (
    <Sky>
      <Page tabs={false}>
        <TopBar back={tr('返回', 'Back')} title={data ? tr(`${data.nickname}的小岛`, `${data.nickname}'s island`) : tr('串门', 'Visiting')} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 14 }}>
          {failed && <Text style={F.body}>{tr('连不上服务器，没法去串门。', 'Cannot reach the server, so no visiting right now.')}</Text>}
          {data && (
            <>
              <Island companions={p.companions ?? ['lumi']} active={p.active} guardian={p.guardian} evolved={p.evolved ?? true}
                houses={p.houses ?? Math.max(0, (p.companions?.length ?? 1) - 1)} visitor={{ id: active, guardian, evolved }}
                caption={tr(`${me}跟着你来串门了`, `${me} came along`)} />
              <Card glow>
                <Text style={{ fontSize: 12, fontWeight: '800', color: C.leaf }}>{host.name[L]}</Text>
                <Text style={[F.body, { marginTop: 2 }]}>{p.line?.[L] ?? tr(`欢迎来玩！${data.nickname}今天${p.today ? `已经动了 ${p.today} 分钟` : '还没出门'}。`, `Welcome! ${data.nickname} ${p.today ? `has moved ${p.today} min today` : 'has not been out yet today'}.`)}</Text>
              </Card>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Stat value={`${p.today ?? 0}`} label={tr('今天分钟', 'min today')} tone="green" />
                <Stat value={`${p.week ?? 0}`} label={tr('本周分钟', 'min this week')} tone="blue" />
                <Stat value={`${(p.mats?.wood ?? 0) + (p.mats?.stone ?? 0)}`} label={tr('岛上材料', 'materials')} tone="purple" />
              </View>
              <Card>
                <Text style={F.h3}>{tr('留下点什么', 'Leave something')}</Text>
                <Text style={[F.small, { marginTop: 4 }]}>{tr(`从你自己的材料里送出，每天可以给一位好友送一次。你现在有木材 ${mats.wood}、石头 ${mats.stone}。`, `It comes from your own materials, once a day per friend. You have ${mats.wood} wood and ${mats.stone} stone.`)}</Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <Btn small style={{ flex: 1 }} tone="white" label={tr('送一捆木材', 'Give wood')} disabled={mats.wood < 1} onPress={() => give('wood')} />
                  <Btn small style={{ flex: 1 }} tone="white" label={tr('送一块石头', 'Give stone')} disabled={mats.stone < 1} onPress={() => give('stone')} />
                </View>
                <Btn small style={{ marginTop: 10 }} label={cheered ? tr('已打气 ✓', 'Cheered ✓') : tr('给 TA 打气', 'Cheer them on')} disabled={cheered} onPress={doCheer} />
                {note ? <Text style={[F.small, { marginTop: 10, color: C.leaf, fontWeight: '700' }]}>{note}</Text> : null}
              </Card>
            </>
          )}
        </ScrollView>
      </Page>
    </Sky>
  );
}
