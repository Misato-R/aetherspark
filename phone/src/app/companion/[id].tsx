import { router, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COMPANIONS, PERSONA_CARD, STORY, type CompanionId } from '../../lore';
import { TRACES } from '../../mind/quests';
import { Stage } from '../../Stage';
import { useApp, useTr, type Guardian } from '../../store';
import { C, F, themed } from '../../theme';
import { Btn, Card, Page, Sky, Tag, TopBar } from '../../ui';

/** Companion book entry: origin story, and a silhouette until you meet them. */
export default function CompanionBook() {
  const tr = useTr();
  const { id } = useLocalSearchParams<{ id: CompanionId }>();
  const { companions, lang, traces, guardian, evolved } = useApp();
  const c = COMPANIONS[id ?? 'lumi'];
  const L = lang === 'zh' ? 0 : 1;
  const met = companions.includes(c.id);
  const pc = PERSONA_CARD[c.id];
  const n = c.id === 'lumi' ? 0 : (traces[c.id as Guardian] ?? (met ? TRACES : 0));
  const guardianPath = c.id === guardian && !evolved;
  return (
    <Sky night={!met}>
      <Page tabs={false}>
        <TopBar dark={!met} back={tr('返回', 'Back')} title={met ? c.name[L] : tr('还没相遇的伙伴', 'A companion not met yet')} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, gap: 14, paddingBottom: 20 }}>
          {met ? (
            <Stage art={c.art} tap={c.tap} size={260} />
          ) : (
            <View style={{ alignItems: 'center', height: 260, justifyContent: 'flex-end' }}>
              <Image source={c.art} style={{ width: 240, height: 240, tintColor: '#11143A', opacity: 0.85 }} resizeMode="contain" />
            </View>
          )}
          <Card glow>
            <Tag label={met ? c.name[L] : tr('还没相遇', 'Not met yet')} color={c.tag} />
            <Text style={[F.body, { marginTop: 8 }]}>{c.origin[L]}</Text>
            {!met && c.lost[L] ? (
              <Text style={[F.small, { marginTop: 10, color: C.inkSoft }]}>
                {tr(`线索：散步时留意「${c.lost[0]}」的踪迹。收集 3 缕踪迹，就能把它唤回来。`,
                  `Hint: watch for traces of its ${c.lost[1]} on your walks. Gather 3 traces to call it back.`)}
              </Text>
            ) : null}
          </Card>
          <Card>
            <Text style={s.h}>{tr('人设', 'Character')}</Text>
            {[[tr('性格', 'Nature'), pc.trait[L]], [tr('喜欢', 'Likes'), pc.likes[L]], [tr('原本住在', 'Home'), pc.home[L]]].map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                <Text style={[F.small, { width: 64, fontWeight: '800' }]}>{k}</Text>
                <Text style={[F.body, { flex: 1 }]}>{met || k !== tr('性格', 'Nature') ? v : '？？？'}</Text>
              </View>
            ))}
          </Card>
          {c.id !== 'lumi' && (
            <Card>
              <Text style={s.h}>{tr('故事', 'Story')}  {n}/{TRACES}</Text>
              {STORY[c.id as Guardian].map((ch, i) => (
                <Pressable key={i} disabled={i >= n} onPress={() => router.push({ pathname: '/story', params: { g: c.id, ch: String(i) } })} style={s.chap}>
                  <Text style={[F.body, { flex: 1, color: i < n ? C.ink : C.inkMute }]}>{i < n ? ch.title[L] : tr('还没捡到的踪迹', 'A trace not found yet')}</Text>
                  {i < n && <Text style={F.small}>›</Text>}
                </Pressable>
              ))}
              {guardianPath && <Text style={[F.small, { marginTop: 8 }]}>{tr('Lumi 正在借它的样子陪你；觉醒满 7 天，它就会回来。', 'Lumi is wearing its shape for now; at awakening 7 it comes back.')}</Text>}
            </Card>
          )}
          {met && <Btn label={tr(`看和${c.name[0]}的成长`, `Growth with ${c.name[1]}`)} tone="yellow" onPress={() => router.push({ pathname: '/growth', params: { id: c.id } })} />}
        </ScrollView>
      </Page>
    </Sky>
  );
}

const s = themed(() => StyleSheet.create({
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5 },
  chap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: C.cardLine },
}));
