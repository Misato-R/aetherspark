import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COMPANIONS } from './lore';
import { aiMeals, AVOIDS, emptySlot, getMeals, GOALS, MEAL_NAMES, ruleMeals, slotView, swapMeal, type MealDay } from './mind/meals';
import { useApp, useTr } from './store';
import { C, F, themed } from './theme';
import { Btn, Card, Tag } from './ui';

type W2 = [string, string];

function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}><Text style={[s.chipText, on && { color: C.white }]}>{label}</Text></Pressable>;
}

/** The Recipes tab of the plan page: today's three meals (recommended by the companion, accepted by the user) and the user's food needs. */
export function Meals() {
  const tr = useTr();
  const { lang, active, meals: stored, food } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const pet = c.name[L];
  const day = getMeals(stored);
  const [offer, setOffer] = useState<MealDay | null>(null);
  const [busy, setBusy] = useState(false);
  const [variant, setVariant] = useState(0);
  const [open, setOpen] = useState(-1);
  const [note, setNote] = useState<W2 | null>(null);
  const [want, setWant] = useState(food.want);
  const show = offer ?? day;
  const any = show.slots.some((x) => !emptySlot(x));
  const save = (d: MealDay) => useApp.getState().set({ meals: d });
  const pref = (p: Partial<typeof food>) => useApp.getState().set({ food: { ...food, ...p } });

  const suggest = async (v: number) => {
    useApp.getState().set({ food: { ...useApp.getState().food, want: want.trim() } });
    setVariant(v); setOpen(-1); setBusy(true);
    const rules = ruleMeals(v);
    const ai = await aiMeals(v, L === 0);
    setOffer(ai ?? rules); setBusy(false);
    setNote(['我想了三餐，你看看合不合口味。', 'I have thought of three meals. See whether they suit you.']);
  };
  const swap = (i: number) => {
    const sw = swapMeal(i, day.slots[i], variant);
    setVariant(variant + 1);
    if (!sw) { setNote(['按你现在的要求，这一餐我没有别的食谱了。放宽一点试试？', 'With your current needs I have no other recipe for this meal. Loosen them a little?']); return; }
    save({ ...day, slots: day.slots.map((x, k) => (k === i ? sw : x)) });
    setNote(['换了一个，你看看。', 'Swapped. Have a look.']);
  };

  return (
    <>
      <Card glow>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Image source={c.avatar} style={s.ava} />
          <View style={{ flex: 1, gap: 6 }}>
            <Tag label={pet} color={c.tag} />
            <Text style={F.body}>{(note ?? (any ? ['今天的三餐在这儿。不合口味就换，不吃的东西告诉我，我不会再提。', 'Here are today\'s meals. Swap anything you do not fancy, and tell me what you avoid so I never suggest it.']
              : ['今天吃什么还没定。要我推荐吗？', 'Nothing decided for today\'s meals yet. Shall I suggest some?']))[L]}</Text>
          </View>
        </View>
      </Card>

      <Card>
        <Text style={F.h3}>{tr('今天的三餐', "Today's meals")}</Text>
        {offer ? (
          <View style={[s.sugg, s.suggNew]}>
            <Text style={s.suggH}>{tr(`✦ 这是${pet}的推荐（还没采用）`, `✦ ${pet}'s suggestion (not applied yet)`)}</Text>
            {offer.sum ? <Text style={F.small}>{offer.sum[L]}</Text> : null}
            <Text style={[F.small, { color: C.inkMute }]}>{offer.ai ? tr('由 AI 根据今天的活动、天气和你的饮食需求生成。', "Written by AI from today's activity, the weather and your food needs.")
              : tr('从内置食谱里按规则挑选（没有连上 AI）。依据：今天的活动、天气和你的饮食需求。', "Picked from the built-in recipes by rules (AI not connected). Based on: today's activity, the weather and your food needs.")}</Text>
          </View>
        ) : null}
        {show.slots.map((slot, i) => {
          const v = slotView(slot, L);
          const empty = emptySlot(slot);
          return (
            <View key={i} style={[s.meal, i === 2 && { borderBottomWidth: 0 }]}>
              <Pressable onPress={() => { if (!empty) setOpen(open === i ? -1 : i); }} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={s.mealTag}><Text style={s.mealTagText}>{MEAL_NAMES[i][L]}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={[F.body, { fontWeight: '800', color: empty ? C.inkMute : C.ink }]}>{empty ? tr('还没定', 'Not decided') : v.name}{slot.pal && !empty ? ' ✦' : ''}</Text>
                  {!empty && v.mins > 0 ? <Text style={F.small}>{tr(`约 ${v.mins} 分钟`, `About ${v.mins} min`)}</Text> : null}
                </View>
                {!empty ? <Text style={F.small}>{open === i ? '⌃' : '⌄'}</Text> : null}
              </Pressable>
              {!empty && slot.why ? <Text style={[F.small, { marginTop: 4 }]}>{slot.why[L]}</Text> : null}
              {open === i && !empty ? (
                <View style={s.detail}>
                  <Text style={s.q}>{tr('食材', 'Ingredients')}</Text>
                  <Text style={F.small}>{v.ing.join(L === 0 ? '、' : ', ')}</Text>
                  <Text style={s.q}>{tr('做法', 'Steps')}</Text>
                  {v.steps.map((x, k) => <Text key={k} style={F.small}>{`${k + 1}. ${x}`}</Text>)}
                  {!offer ? (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <Chip label={tr('换一个', 'Another')} onPress={() => swap(i)} />
                      <Chip label={tr('这餐不吃', 'Skip this meal')} onPress={() => { save({ ...day, slots: day.slots.map((x, k) => (k === i ? {} : x)) }); setOpen(-1); }} />
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
        {offer ? (
          <View style={s.row}>
            <Btn small label={tr('采用', 'Use these')} tone="yellow" style={{ flex: 1 }} onPress={() => { save(offer); setOffer(null); setNote(['好，今天就吃这些。想换哪一餐，点它就行。', 'Okay, these are today\'s meals. Tap any meal to change it.']); }} />
            <Btn small label={tr('换一版', 'Another set')} tone="white" style={{ flex: 1 }} onPress={() => suggest(variant + 1)} />
            <Btn small label={tr('不用了', 'No thanks')} tone="white" style={{ flex: 1 }} onPress={() => { setOffer(null); setNote(['好，那就不改。', 'Okay, nothing changes.']); }} />
          </View>
        ) : busy ? <Text style={[F.small, { marginTop: 12 }]}>{tr(`${pet}正在想……`, `${pet} is thinking…`)}</Text>
          : <Btn small label={any ? tr(`✦ 让${pet}重新推荐`, `✦ Ask ${pet} again`) : tr(`✦ 让${pet}推荐三餐`, `✦ Ask ${pet} for three meals`)} tone="yellow" style={{ marginTop: 12 }} onPress={() => suggest(any ? variant + 1 : 0)} />}
      </Card>

      <Card>
        <Text style={F.h3}>{tr('我的饮食需求', 'My food needs')}</Text>
        <Text style={[F.small, { marginTop: 2 }]}>{tr(`${pet}推荐时会照着这些来。不吃的东西绝不会出现。`, `${pet} follows these when suggesting. Things you avoid never appear.`)}</Text>
        <Text style={s.q}>{tr('想要', 'I want')}</Text>
        <View style={s.chips}>{GOALS.map(([k, zh, en]) => <Chip key={k} label={tr(zh, en)} on={food.goal === k} onPress={() => pref({ goal: k })} />)}</View>
        <Text style={s.q}>{tr('不吃', 'I avoid')}</Text>
        <View style={s.chips}>{AVOIDS.map(([k, zh, en]) => <Chip key={k} label={tr(zh, en)} on={food.avoid.includes(k)} onPress={() => pref({ avoid: food.avoid.includes(k) ? food.avoid.filter((x) => x !== k) : [...food.avoid, k] })} />)}</View>
        <Text style={s.q}>{tr('每餐时间', 'Time per meal')}</Text>
        <View style={s.chips}>{([[0, '不限', 'No limit'], [15, '15 分钟内', 'Within 15 min'], [25, '25 分钟内', 'Within 25 min']] as const).map(([m, zh, en]) => <Chip key={m} label={tr(zh, en)} on={food.maxMins === m} onPress={() => pref({ maxMins: m })} />)}</View>
        <Text style={s.q}>{tr('想吃的，或者家里有的', 'What I fancy, or have at home')}</Text>
        <TextInput value={want} onChangeText={setWant} onEndEditing={() => pref({ want: want.trim() })} maxLength={40} placeholder={tr('比如：番茄、想喝汤', 'e.g. tomatoes, something soupy')} placeholderTextColor={C.inkMute} style={s.input} />
        <Btn small label={tr('按这些需求搭配三餐', 'Build meals around these')} tone="blue" style={{ marginTop: 10 }} onPress={() => suggest(variant + 1)} />
      </Card>
      <Text style={[F.small, { color: C.inkMute, textAlign: 'center' }]}>{tr('这里只是普通的家常搭配建议，不能代替医生或营养师。有疾病、过敏或特殊饮食要求，请听专业人士的。', 'These are ordinary home-meal ideas and do not replace a doctor or dietitian. With a condition, an allergy or special dietary needs, follow professional advice.')}</Text>
    </>
  );
}

const s = themed(() => StyleSheet.create({
  ava: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.card, borderWidth: 2, borderColor: C.cardLine },
  sugg: { marginTop: 10, padding: 10, borderRadius: 14, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine, gap: 4 },
  suggNew: { backgroundColor: C.peach, borderColor: C.yellowLine },
  suggH: { fontSize: 14, fontWeight: '800', color: C.ink },
  meal: { paddingVertical: 12, borderBottomWidth: 1, borderColor: C.cardLine },
  mealTag: { width: 52, height: 30, borderRadius: 10, backgroundColor: C.leafPale, alignItems: 'center', justifyContent: 'center' },
  mealTagText: { fontSize: 12, fontWeight: '800', color: C.leaf },
  detail: { marginTop: 8, padding: 10, borderRadius: 12, backgroundColor: C.cream, gap: 3 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, height: 36, borderRadius: 12, borderWidth: 1.5, borderColor: C.cardLine, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.leafBtn, borderColor: C.leaf },
  chipText: { fontSize: 14, fontWeight: '700', color: C.ink },
  q: { fontSize: 13, fontWeight: '800', color: C.leaf, marginTop: 8, marginBottom: 4 },
  input: { height: 44, borderRadius: 14, borderWidth: 2, borderColor: C.cardLine, backgroundColor: C.card, paddingHorizontal: 12, fontSize: 15, color: C.ink },
}));
