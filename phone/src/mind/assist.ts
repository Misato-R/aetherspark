import { nOf } from '../plural';
import { router } from 'expo-router';
import { useApp } from '../store';
import { emptySlot, MEAL_NAMES, ruleMeals, slotView } from './meals';
import { actName, DAY_NAMES, doneDays, getWeek, nextSession, ruleWeek, saveWeek, todayIdx, type WDay, type Week } from './plan';

/**
 * The companion as an assistant inside the chat (ported from the Unity version, LumiAppAssist.cs). Besides talking it can
 * OFFER TO DO things in the app: lighten the week, rest today, shorten / extend / postpone the next session, plan the
 * week, switch on busy mode, open a page. It never changes anything on its own: every action is offered with two
 * buttons under the reply and only runs when the user says yes. With AI the model decides when to offer one (a
 * [do=...] tag in its reply); without AI the same offers come from simple patterns in what the user typed.
 */
type W2 = [string, string];
export type Offer = { id: string; ask: W2; yes: W2; run: () => W2 | null };
export const DO_IDS = ['lighter_week', 'rest_today', 'shorten', 'extend', 'postpone', 'plan_week', 'busy', 'meals', 'open_plan', 'open_food', 'open_data'];

const blank = (): WDay => ({ kind: '', act: 0, mins: 20, time: '18:30' });
const copy = (w: Week): Week => ({ ...w, days: w.days.map((d) => ({ ...d })) });
const done = () => doneDays(useApp.getState().sessions);

/** The rest of this week in words. */
export function weekLine(w = getWeek()): W2 {
  const zh: string[] = [], en: string[] = [];
  for (let i = todayIdx(); i < 7; i++) {
    const d = w.days[i];
    if (d.kind === '') continue;
    const day = i === todayIdx() ? (['今天', 'today'] as W2) : DAY_NAMES[i];
    if (d.kind === 'rest') { zh.push(`${day[0]}休息`); en.push(`${day[1]} rest`); } else { zh.push(`${day[0]} ${d.time} ${actName(d.act)[0]} ${d.mins} 分钟`); en.push(`${day[1]} ${d.time} ${actName(d.act)[1].toLowerCase()} ${d.mins} min`); }
  }
  return zh.length ? [zh.join('，'), en.join(', ')] : ['还没有安排', 'nothing planned yet'];
}

/** For the AI: the plan as it is now, and how to offer an action. */
export function planForAI(): string {
  const w = getWeek();
  const n = nextSession(w, done());
  return [
    `This week's plan from today on (the user's own app data): ${weekLine(w)[1]}. Next session: ${n ? `${n.i === todayIdx() ? 'today' : DAY_NAMES[n.i][1]} ${n.d.time}, ${actName(n.d.act)[1]}, ${n.d.mins} min` : 'none'}.`,
    'You can OFFER to do one thing in the app by ending your reply with a tag on its own, exactly [do=ID]. The app then shows Yes / No buttons; nothing changes unless the user taps Yes, so phrase your reply as an offer or question, never as if it were already done.',
    'IDs: lighter_week (rest today and 5 minutes off each later session), rest_today, shorten (next session 5 min shorter), extend (5 min longer), postpone (move the next session to the next free day), plan_week (you plan the rest of the week from their data), busy (busy mode for 24 h: no nudges), meals (you choose three meals for today from their food needs), open_plan, open_food, open_data (open that page).',
    'Offer one only when it clearly helps what they just said (tired or not wanting to move: lighter_week or rest_today; asking for a plan: plan_week; asking what to eat: meals; a deadline or very busy: busy; asking to see their plan or numbers: open_plan or open_data). At most one tag, and most replies have none.',
  ].join('\n');
}

export function makeDo(id: string): Offer | null {
  const w = copy(getWeek());
  const today = todayIdx();
  const n = nextSession(w, done());
  switch (id) {
    case 'lighter_week':
      if (!w.days.slice(today).some((d) => d.kind === 'move' || d.kind === 'light')) return makeDo('rest_today');
      return {
        id, ask: ['要不要我把这周的安排减轻一点？今天休息，后面每次少 5 分钟。', 'Shall I make this week lighter? Rest today, and 5 minutes off each later session.'], yes: ['好，帮我减轻', 'Yes, lighten it'],
        run: () => {
          w.days[today] = { ...blank(), kind: 'rest' };
          for (let i = today + 1; i < 7; i++) if (w.days[i].kind === 'move') { w.days[i].mins = Math.max(5, w.days[i].mins - 5); w.days[i].pal = false; }
          saveWeek(w);
          return [`改好了。${weekLine(w)[0]}。想恢复随时说。`, `Done. ${weekLine(w)[1]}. Say the word if you want it back.`];
        },
      };
    case 'rest_today':
      if (w.days[today].kind === 'rest') return null;
      return {
        id, ask: ['要不要我把今天记成休息日？', 'Shall I mark today as a rest day?'], yes: ['好，今天休息', 'Yes, rest today'],
        run: () => { w.days[today] = { ...blank(), kind: 'rest' }; saveWeek(w); return ['记好了，今天休息。好好歇着，休息也算数。', 'Marked. Today is a rest day. Rest well. It counts too.']; },
      };
    case 'shorten': case 'extend': {
      if (!n) return null;
      const to = id === 'extend' ? Math.min(90, n.d.mins + 5) : Math.max(5, n.d.mins - 5);
      if (to === n.d.mins) return null;
      return {
        id, ask: [`要不要我把下一次${actName(n.d.act)[0]}改成 ${to} 分钟？`, `Shall I change the next ${actName(n.d.act)[1].toLowerCase()} to ${nOf(to, 'minute')}?`], yes: ['好，改吧', 'Yes, change it'],
        run: () => { n.d.mins = to; n.d.pal = false; saveWeek(w); return [`改好了，下一次是 ${to} 分钟。`, `Done. The next one is ${nOf(to, 'minute')}.`]; },
      };
    }
    case 'postpone': {
      if (!n) return null;
      let free = -1;
      for (let i = n.i + 1; i < 7; i++) if (w.days[i].kind === '') { free = i; break; }
      if (free < 0) return makeDo('rest_today');
      const from: W2 = n.i === today ? ['今天', "today's"] : [DAY_NAMES[n.i][0], `${DAY_NAMES[n.i][1]}'s`];
      return {
        id, ask: [`要不要我把${from[0]}的${actName(n.d.act)[0]}挪到${DAY_NAMES[free][0]}？`, `Shall I move ${from[1]} ${actName(n.d.act)[1].toLowerCase()} to ${DAY_NAMES[free][1]}?`], yes: ['好，挪过去', 'Yes, move it'],
        run: () => { w.days[free] = { ...n.d, pal: false }; w.days[n.i] = blank(); saveWeek(w); return [`挪好了，改到${DAY_NAMES[free][0]} ${n.d.time}。`, `Moved to ${DAY_NAMES[free][1]} at ${n.d.time}.`]; },
      };
    }
    case 'plan_week':
      return {
        id, ask: ['要不要我看看你的数据，把这周剩下的几天排好？', 'Shall I look at your data and plan the rest of this week?'], yes: ['好，帮我排', 'Yes, plan it'],
        run: () => {
          const o = ruleWeek(0);
          for (let i = 0; i < today; i++) o.days[i] = w.days[i];
          saveWeek(o);
          return [`排好了：${weekLine(o)[0]}。每一天的理由在「计划」里，不合适就改。`, `Planned: ${weekLine(o)[1]}. The reason for each day is on the Plan page. Change anything that does not fit.`];
        },
      };
    case 'busy':
      if (useApp.getState().busyUntil > Date.now() + useApp.getState().clockShift) return null;
      return {
        id, ask: ['要不要开 24 小时忙碌模式？这段时间我不催你运动。', 'Shall I switch on busy mode for 24 hours? I will not nudge you to move in that time.'], yes: ['好，开吧', 'Yes, switch it on'],
        run: () => { const st = useApp.getState(); st.set({ busyUntil: Date.now() + st.clockShift + 24 * 3600e3 }); return ['开好了。接下来 24 小时我少说话，你先忙。', 'It is on. For 24 hours I will say little. Go and do your thing.']; },
      };
    case 'meals':
      return {
        id, ask: ['要不要我按你的口味和今天的情况，把今天三餐定下来？', "Shall I choose today's three meals for you, from your tastes and how today looks?"], yes: ['好，帮我定', 'Yes, choose them'],
        run: () => {
          const o = ruleMeals(Math.floor(Math.random() * 3));
          useApp.getState().set({ meals: o });
          const zh = o.slots.map((s, i) => `${MEAL_NAMES[i][0]}${emptySlot(s) ? '还没找到合适的' : slotView(s, 0).name}`), en = o.slots.map((s, i) => `${MEAL_NAMES[i][1]}: ${emptySlot(s) ? 'nothing fits yet' : slotView(s, 1).name}`);
          return [`定好了。${zh.join('；')}。做法在「计划 → 食谱」里，不合口味就换。`, `Settled. ${en.join('; ')}. The recipes are under Plan → Recipes. Swap anything you do not fancy.`];
        },
      };
    case 'open_plan': case 'open_food': case 'open_data': {
      const p: W2 = id === 'open_plan' ? ['计划', 'Plan'] : id === 'open_food' ? ['食谱', 'Recipes'] : ['数据', 'Data'];
      return {
        id, ask: [`要我带你去「${p[0]}」页面吗？`, `Shall I take you to the ${p[1]} page?`], yes: ['好，带我去', 'Yes, take me there'],
        run: () => { if (id !== 'open_data') useApp.getState().set({ planTab: id === 'open_food' ? 'food' : 'act' }); router.dismissAll(); router.navigate(id === 'open_data' ? '/data' : '/plan'); return null; },
      };
    }
  }
  return null;
}

const has = (t: string, re: RegExp) => re.test(t);
/** Without AI: what the user typed decides whether an action is offered. */
export function detectDo(text: string): Offer | null {
  const t = text.toLowerCase();
  if (has(t, /今天.*(休息|不练|不动)|rest today|skip today/)) return makeDo('rest_today');
  if (has(t, /(排|安排|定).*(计划|这周|一周|下周)|(计划|这周|一周).*(排|安排|定)|plan (my|the|this|next) week|make.*plan/)) return makeDo('plan_week');
  if (has(t, /吃什么|吃啥|晚饭|午饭|早饭|早餐|午餐|晚餐|食谱|菜谱|what (should|can|to) (i )?eat|dinner|lunch|breakfast|recipe|meal/)) return makeDo('meals');
  if (has(t, /推迟|改天|明天再|换一天|postpone|another day|move it/)) return makeDo('postpone');
  if (has(t, /缩短|短一点|少练|太长|shorter|shorten|too long/)) return makeDo('shorten');
  if (has(t, /延长|多练|加长|久一点|longer|extend/)) return makeDo('extend');
  if (has(t, /截止|加班|赶\s*ddl|deadline|忙不过来|太忙|swamped|overtime|very busy/)) return makeDo('busy');
  if (has(t, /累|不想动|没力气|没劲|不想练|tired|exhausted|worn out|do not feel like|don'?t feel like/)) return makeDo('lighter_week');
  if (has(t, /(看|打开).*(计划|安排)|show.*plan|open.*plan/)) return makeDo('open_plan');
  return null;
}
/** The AI's raw reply: takes a [do=ID] tag out of the text and turns it into an offer. */
export function takeDo(raw: string): { text: string; offer: Offer | null } {
  const m = raw.match(/[[［]\s*do\s*[=:]\s*([a-z_]+)\s*[\]］]/i);
  if (!m) return { text: raw, offer: null };
  const id = m[1].toLowerCase();
  return { text: raw.replace(m[0], '').trim(), offer: DO_IDS.includes(id) ? makeDo(id) : null };
}
