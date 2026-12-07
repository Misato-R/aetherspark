import { nOf } from '../plural';
import { now, useApp, type Ev, type Memory } from '../store';
import { DAY, dayKey, SLOT_NAME, SLOTS, slotOf, type Slot } from './log';

/**
 * Layer 2, UNDERSTAND: the user's profile, computed from the behaviour log every time it is needed (cheap: the log is
 * at most a few thousand events). Every number here can be traced back to events, and every insight carries its
 * evidence in words, so the companion can always say WHY it thinks something.
 */
export type SlotStat = { finishes: number; minutes: number; yes: number; later: number; no: number; opens: number };

export type Profile = {
  days: number; // days of history
  slots: Record<Slot, SlotStat>;
  bestSlot?: Slot; // where moving actually happens
  putOffs7: Record<Slot, number>; // "later" + "not today" in the last 7 days, per slot
  laterRun: Record<Slot, number>; // "later" in a row, per slot (reset by a "yes" in that slot)
  noRun: number; // "not today" in a row
  walk: number; stretch: number; // finishes in the last 14 days
  lastKinds: string[]; // kinds of the last finishes, newest first
  medianMin: number;
  week: number; lastWeek: number; // minutes this 7 days / the 7 before
  activeDays7: number;
  streak: number; // days in a row with a finish, up to today or yesterday
  idleDays: number; // whole days since the last finish (Infinity if never)
  quietWeekday?: number; // a weekday with opens but never a finish (0 = Sunday), if the data is strong enough
  doneToday: number; // minutes today
  answeredToday: { yes: number; later: number; no: number };
  nudgesToday: number;
  lastNudgeAt: number;
  lastAnswer?: Ev;
  explore: number; home: number; chats: number; pokes: number; watchUse: number;
  facts: Memory[]; // kept facts and likes from chat
  rules: Set<string>; // ids of kept rules
};

const empty = (): SlotStat => ({ finishes: 0, minutes: 0, yes: 0, later: 0, no: 0, opens: 0 });

export function profile(at = now()): Profile {
  const s = useApp.getState();
  const ev = s.events.filter((e) => e.t <= at);
  const slots = { morning: empty(), afternoon: empty(), evening: empty(), night: empty() } as Record<Slot, SlotStat>;
  const putOffs7 = { morning: 0, afternoon: 0, evening: 0, night: 0 } as Record<Slot, number>;
  const laterRun = { morning: 0, afternoon: 0, evening: 0, night: 0 } as Record<Slot, number>;
  let noRun = 0, walk = 0, stretch = 0, week = 0, lastWeek = 0;
  let explore = 0, home = 0, chats = 0, pokes = 0, watchUse = 0;
  const mins: number[] = [];
  const lastKinds: string[] = [];
  const finishDays = new Set<string>();
  const weekdayOpen = Array(7).fill(0), weekdayFinish = Array(7).fill(0);
  const today = dayKey(at);
  const answeredToday = { yes: 0, later: 0, no: 0 };
  let nudgesToday = 0, lastNudgeAt = 0, doneToday = 0;
  let lastAnswer: Ev | undefined;

  for (const e of ev) {
    const sl = slotOf(e.t);
    const age = at - e.t;
    const wd = new Date(e.t).getDay();
    if (e.src === 'watch') watchUse++;
    switch (e.k) {
      case 'open': slots[sl].opens++; weekdayOpen[wd]++; break;
      case 'finish': {
        const m = e.n ?? 0;
        slots[sl].finishes++; slots[sl].minutes += m; weekdayFinish[wd]++;
        finishDays.add(dayKey(e.t));
        if (age < 7 * DAY) week += m; else if (age < 14 * DAY) lastWeek += m;
        if (age < 14 * DAY) { if (e.v === 'stretch') stretch++; else if (e.v === 'walk') walk++; mins.push(m); }
        lastKinds.unshift(e.v ?? 'walk');
        if (dayKey(e.t) === today) doneToday += m;
        break;
      }
      case 'answer': {
        lastAnswer = e;
        if (e.v === 'yes') { slots[sl].yes++; laterRun[sl] = 0; noRun = 0; }
        if (e.v === 'later') { slots[sl].later++; laterRun[sl]++; if (age < 7 * DAY) putOffs7[sl]++; }
        if (e.v === 'no') { slots[sl].no++; noRun++; if (age < 7 * DAY) putOffs7[sl]++; }
        if (dayKey(e.t) === today && e.v) answeredToday[e.v as 'yes' | 'later' | 'no']++;
        break;
      }
      case 'nudge': if (dayKey(e.t) === today) nudgesToday++; lastNudgeAt = e.t; break;
      case 'explore': explore++; break;
      case 'home': home++; break;
      case 'chat': chats++; break;
      case 'poke': pokes++; break;
    }
  }

  // Best slot: where finishes (x2) and "yes" answers pile up; needs at least 3 finishes there.
  let bestSlot: Slot | undefined;
  let best = 0;
  for (const sl of SLOTS) {
    const score = slots[sl].finishes * 2 + slots[sl].yes;
    if (slots[sl].finishes >= 3 && score > best) { best = score; bestSlot = sl; }
  }

  let streak = 0;
  for (let d = 0; d < 60; d++) {
    const k = dayKey(at - d * DAY);
    if (finishDays.has(k)) streak++;
    else if (d > 0 || streak > 0) break; // today may still be empty
  }
  const last = [...ev].reverse().find((e) => e.k === 'finish');
  const idleDays = last ? Math.floor((startOfDay(at) - startOfDay(last.t)) / DAY) : Infinity;

  let activeDays7 = 0;
  for (let d = 0; d < 7; d++) if (finishDays.has(dayKey(at - d * DAY))) activeDays7++;

  // A weekday where the user often opens the app but never moves: at least 2 weeks of data and 2 opens that day.
  const firstT = ev[0]?.t ?? at;
  const days = Math.max(1, Math.ceil((at - firstT) / DAY));
  let quietWeekday: number | undefined;
  if (days >= 13 && finishDays.size >= 5) {
    for (let w = 0; w < 7; w++) if (weekdayOpen[w] >= 2 && weekdayFinish[w] === 0) { quietWeekday = w; break; }
  }

  mins.sort((a, b) => a - b);
  const medianMin = mins.length ? mins[Math.floor(mins.length / 2)] : 0;
  const kept = s.memories.filter((m) => m.status === 'kept');

  return {
    days, slots, bestSlot, putOffs7, laterRun, noRun, walk, stretch, lastKinds, medianMin, week, lastWeek, activeDays7,
    streak, idleDays, quietWeekday, doneToday, answeredToday, nudgesToday, lastNudgeAt, lastAnswer,
    explore, home, chats, pokes, watchUse,
    facts: kept.filter((m) => m.kind !== 'rule'),
    rules: new Set(kept.filter((m) => m.kind === 'rule').map((m) => m.id)),
  };
}

function startOfDay(t: number) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }

const WD: [string, string][] = [['周日', 'Sundays'], ['周一', 'Mondays'], ['周二', 'Tuesdays'], ['周三', 'Wednesdays'], ['周四', 'Thursdays'], ['周五', 'Fridays'], ['周六', 'Saturdays']];

/** What the companion has noticed, in words with the numbers behind it (memory page, AI prompt). */
export function insights(p: Profile): { text: [string, string]; why: [string, string] }[] {
  const out: { text: [string, string]; why: [string, string] }[] = [];
  if (p.bestSlot) {
    const st = p.slots[p.bestSlot];
    out.push({
      text: [`你最常在${SLOT_NAME[p.bestSlot][0]}动起来`, `You move most ${SLOT_NAME[p.bestSlot][1]}`],
      why: [`${st.finishes} 次运动、${st.yes} 次答应提醒都在这个时段`, `${nOf(st.finishes, 'session')} and ${nOf(st.yes, 'yes')} happened then`],
    });
  }
  for (const sl of SLOTS) {
    if (p.putOffs7[sl] >= 2) out.push({
      text: [`${SLOT_NAME[sl][0]}你常常不方便`, `${SLOT_NAME[sl][1]} is often a bad time`],
      why: [`最近 7 天在这个时段推掉了 ${p.putOffs7[sl]} 次`, `Put off ${nOf(p.putOffs7[sl], 'time')} in the last 7 days`],
    });
  }
  if (p.walk + p.stretch >= 3) {
    const fav = p.stretch > p.walk ? ['拉伸', 'stretching'] : ['散步', 'walking'];
    out.push({
      text: [`你更喜欢${fav[0]}，一般 ${p.medianMin} 分钟左右`, `You prefer ${fav[1]}, usually about ${nOf(p.medianMin, 'minute')}`],
      why: [`近两周散步 ${p.walk} 次、拉伸 ${p.stretch} 次`, `Last two weeks: ${nOf(p.walk, 'walk')}, ${nOf(p.stretch, 'stretch')}`],
    });
  }
  if (p.streak >= 2) out.push({ text: [`已经连续 ${p.streak} 天动起来了`, `${nOf(p.streak, 'day')} in a row`], why: ['每天都有完成的运动', 'A finished session each day'] });
  if (p.lastWeek > 0 || p.week > 0) {
    const d = p.week - p.lastWeek;
    out.push({
      text: d >= 0 ? [`这周比上周多动了 ${d} 分钟`, `${d} more minutes than last week`] : [`这周比上周少一些，也没关系`, 'A bit less than last week, and that is fine'],
      why: [`这 7 天 ${p.week} 分钟，之前 7 天 ${p.lastWeek} 分钟`, `${p.week} min these 7 days, ${p.lastWeek} the 7 before`],
    });
  }
  if (p.quietWeekday !== undefined) out.push({
    text: [`${WD[p.quietWeekday][0]}你好像特别忙`, `${WD[p.quietWeekday][1]} seem busy for you`],
    why: [`两周里${WD[p.quietWeekday][0]}打开过 app，但一次都没动`, `You opened the app on ${WD[p.quietWeekday][1]} but never moved`],
  });
  if (p.watchUse >= 3) out.push({ text: ['你经常用手表和我一起动', 'You often move with me on the watch'], why: [`${p.watchUse} 次操作来自手表`, `${nOf(p.watchUse, 'action')} came from the watch`] });
  return out;
}
