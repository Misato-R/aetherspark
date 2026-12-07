import { nOf } from '../plural';
import { COMPANIONS } from '../lore';
import { now, useApp, type Decision } from '../store';
import { DAY, dayKey, SLOT_HOURS, SLOT_NAME, slotOf, type Slot } from './log';
import { profile, type Profile } from './profile';

/**
 * Layer 3, ACT: decides whether the companion should reach out at a given moment, how, and why.
 * Order: hard holds (night, busy, rules the user agreed to, "not today", caps, gaps), then what to do
 * (care after a lapse, praise when today's goal is met, otherwise a nudge shaped by the profile).
 * Every decision carries its reasons, shown under "why now?" and on the memory page.
 */
export const GOAL = 10;
const GAP = 2 * 3600e3;

type W = [string, string];

function preferredSlot(p: Profile): Slot | undefined {
  for (const sl of ['morning', 'afternoon', 'evening'] as Slot[]) if (p.rules.has(`best:${sl}`)) return sl;
  if (p.bestSlot && p.bestSlot !== 'night') return p.bestSlot;
  const mt = useApp.getState().answers.moveTime;
  return mt === 'morning' ? 'morning' : mt === 'noon' ? 'afternoon' : mt === 'evening' ? 'evening' : undefined;
}

export function cap(p: Profile) {
  if (p.rules.has('fewer')) return 1;
  const n = useApp.getState().answers.nudge;
  return n === 'more' ? 4 : n === 'less' ? 2 : 3;
}

export function decide(at = now(), p: Profile = profile(at)): Decision {
  const s = useApp.getState();
  const c = COMPANIONS[s.active];
  const zh = (z: string, e: string): W => [z, e];
  const sl = slotOf(at);
  const why: W[] = [];
  const hold = (text: W, ...more: W[]): Decision => ({ at, act: 'hold', text, why: [...why, ...more], channel: 'app' });
  const h = new Date(at).getHours() + new Date(at).getMinutes() / 60;

  // --- hard holds
  if (sl === 'night') return hold(zh('深夜不打扰', 'No nudges late at night'), zh('23:00 到 7:00 安静时段', 'Quiet hours 23:00-7:00'));
  if (s.remindOff) return hold(zh('你关掉了主动提醒', 'You turned nudges off'), zh('在「我的 › 提醒」里可以重新打开', 'Turn them back on under Me › Reminders'));
  if (s.pauseUntil > at) return hold(zh('提醒暂停中', 'Nudges are paused'), zh(`到 ${new Date(s.pauseUntil).getMonth() + 1} 月 ${new Date(s.pauseUntil).getDate()} 日 ${hhmm(s.pauseUntil)}`, `Until ${new Date(s.pauseUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${hhmm(s.pauseUntil)}`));
  if (s.busyUntil > at) return hold(zh('你开了忙碌模式', 'Busy mode is on'), zh(`到 ${hhmm(s.busyUntil)} 结束`, `Until ${hhmm(s.busyUntil)}`));
  if (p.rules.has(`quiet:${sl}`)) return hold(zh(`你说过${SLOT_NAME[sl][0]}别找你`, `You asked me to keep quiet ${SLOT_NAME[sl][1]}`), zh('记忆：这个时段不主动提醒', 'Memory: quiet in this part of the day'));
  if (p.answeredToday.no > 0) return hold(zh('你今天说过「今天不了」', 'You said "not today" today'), zh('说了不了，今天就不再来', 'After "not today", nothing more today'));
  if (p.doneToday >= GOAL) {
    const praised = s.decisions.some((d) => d.act === 'praise' && dayKey(d.at) === dayKey(at));
    if (praised) return hold(zh('今天的小目标已经完成', 'Today’s small goal is done'), zh(`今天 ${p.doneToday} 分钟`, `${p.doneToday} min today`));
    return {
      at, act: 'praise', channel: 'app',
      text: p.streak >= 3
        ? zh(`连续 ${p.streak} 天了，今天也完成了。${c.name[0]}很开心。`, `${nOf(p.streak, 'day')} in a row, and today is done too. ${c.name[1]} is happy.`)
        : zh(`今天动了 ${p.doneToday} 分钟，小目标完成啦。`, `${nOf(p.doneToday, 'minute')} today. Small goal done.`),
      why: [zh(`今天 ${p.doneToday} 分钟 ≥ 目标 ${GOAL}`, `${p.doneToday} min today ≥ goal ${GOAL}`), ...(p.streak >= 2 ? [zh(`连续 ${p.streak} 天`, `${p.streak}-day streak`)] : [])],
    };
  }
  if (p.nudgesToday >= cap(p)) return hold(zh('今天已经提醒够了', 'Enough nudges for today'), zh(`今天 ${p.nudgesToday} 次，上限 ${cap(p)}`, `${p.nudgesToday} today, limit ${cap(p)}`));
  if (at - p.lastNudgeAt < GAP) return hold(zh('刚提醒过', 'Just nudged'), zh('两次提醒至少隔 2 小时', 'At least 2 h between nudges'));
  const la = p.lastAnswer;
  if (la?.v === 'later') {
    const wait = (p.rules.has(`later30:${slotOf(la.t)}`) ? 60 : 30) * 60e3;
    if (at - la.t < wait) return hold(zh('你说了「等一下」', 'You said "later"'), zh(`等 ${wait / 60e3} 分钟再来`, `Waiting ${nOf(wait / 60e3, 'minute')}`));
  }
  const pref = preferredSlot(p);
  if (p.rules.has(`best:${pref}`) && pref !== sl) return hold(zh(`等到${SLOT_NAME[pref!][0]}再来`, `Waiting until ${SLOT_NAME[pref!][1]}`), zh('记忆：主要在这个时段提醒', 'Memory: nudge mostly then'));
  if (pref && pref !== sl && h < SLOT_HOURS[pref][0]) return hold(zh(`你通常${SLOT_NAME[pref][0]}才动`, `You usually move ${SLOT_NAME[pref][1]}`), zh(`${SLOT_NAME[pref][0]}的成功率最高`, 'That is when it works best'));
  // inside the preferred slot, not right at its start: 30 minutes in (60 with "later30")
  if (pref === sl) {
    const start = SLOT_HOURS[sl][0] + (p.rules.has(`later30:${sl}`) ? 1 : 0.5);
    if (h < start) return hold(zh('还早一点', 'A little early'), zh(`${fmtH(start)} 后再来`, `After ${fmtH(start)}`));
  }

  // --- what to do
  const body = p.facts.find((m) => m.id.startsWith('body:'));
  const kind: 'walk' | 'stretch' = p.rules.has('stretchFirst') || (p.stretch > p.walk + 1) ? 'stretch' : 'walk';
  const usual = Math.max(5, Math.min(20, Math.round((p.medianMin || 10) / 5) * 5));
  const minutes = body && usual > 10 ? usual - 5 : usual; // a body limit: never longer than usual, a bit shorter if long
  if (pref === sl) why.push(zh(`你常在${SLOT_NAME[sl][0]}动起来`, `You usually move ${SLOT_NAME[sl][1]}`));
  if (p.medianMin) why.push(zh(`你一般动 ${p.medianMin} 分钟`, `You usually go for ${nOf(p.medianMin, 'minute')}`));
  if (p.rules.has('stretchFirst')) why.push(zh('记忆：先推荐拉伸', 'Memory: stretching first'));
  if (body) why.push(zh(`记得：${body.text[0]}，所以轻一点`, `Remembered: ${body.text[1]}, so gentler`));
  why.push(zh(`今天还差 ${GOAL - p.doneToday} 分钟`, `${nOf(GOAL - p.doneToday, 'minute')} left today`));

  const what = kind === 'stretch' ? zh(`拉伸 ${minutes} 分钟`, `stretch for ${nOf(minutes, 'minute')}`) : zh(`散步 ${minutes} 分钟`, `walk for ${nOf(minutes, 'minute')}`);
  if (p.idleDays >= 2 && p.idleDays !== Infinity) {
    return {
      at, act: 'care', kind, minutes, channel: 'app',
      text: zh(`${p.idleDays} 天没一起出门了，最近还好吗？想的话，就${what[0]}，不想也没关系。`, `${nOf(p.idleDays, 'day')} since we last went out. How are you? If you like, ${what[1]}. If not, that is fine.`),
      why: [zh(`已经 ${p.idleDays} 天没有运动`, `${nOf(p.idleDays, 'day')} without moving`), ...why],
    };
  }
  const like = p.facts.find((m) => m.kind === 'like');
  return {
    at, act: 'nudge', kind, minutes, channel: 'app',
    text: like && kind === 'walk'
      ? zh(`要不要${body ? '慢慢' : ''}${what[0]}？顺路说不定能碰到${like.text[0].replace(/^喜欢/, '')}。`, `Fancy a ${minutes}-minute walk? Maybe something you like (${like.text[1]}) is on the way.`)
      : zh(`现在${body ? '慢慢' : ''}${what[0]}，好吗？`, `How about we ${body ? 'gently ' : ''}${what[1]} now?`),
    why: like && kind === 'walk' ? [...why, zh(`记得你${like.text[0]}`, `Remembered: ${like.text[1]}`)] : why,
  };
}

/** The next moment (on the app clock) the engine would reach out, scanning the next 36 hours in 15-minute steps. */
export function nextFire(from = now()): Decision | undefined {
  const step = 15 * 60e3;
  const t0 = Math.ceil(from / step) * step;
  for (let t = t0; t < from + 1.5 * DAY; t += step) {
    const d = decide(t);
    if (d.act === 'nudge' || d.act === 'care') return d;
  }
  return undefined;
}

export function logDecision(d: Decision) {
  const s = useApp.getState();
  const last = s.decisions[s.decisions.length - 1];
  if (last && last.act === d.act && last.text[0] === d.text[0] && d.at - last.at < 30 * 60e3) return;
  s.set({ decisions: [...s.decisions.slice(-59), d] });
}

export const hhmm = (t: number) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fmtH = (h: number) => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;
