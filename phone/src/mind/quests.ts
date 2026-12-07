import { nOf } from '../plural';
import { say } from '../bond';
import { COMPANIONS, ORDER, STORY } from '../lore';
import { now, useApp, type Guardian } from '../store';
import { dayKey, SLOT_NAME, slotOf } from './log';
import { profile, type Profile } from './profile';

/**
 * Story quests (user test feedback). Rules taken from what they said:
 *  - on the way, not a detour: a trace is found by any walk or logged activity that is long enough, at the time the
 *    user usually moves; going out on purpose ("出发") also works;
 *  - occasional, not a daily chore: at most one trace a day, nothing expires, "not today" costs nothing;
 *  - a story with suspense: each trace is a chapter of a lost guardian's story ending on a question; three bring them back;
 *  - the card says why it was placed there (a tester: say what it is based on).
 */
export const TRACES = 3;
const SHORT: Record<string, [string, string]> = { morning: ['上午', 'AM'], afternoon: ['下午', 'PM'], evening: ['傍晚', 'Evening'], night: ['深夜', 'Night'] };

/** Whose traces are on the road now: the first lost guardian, skipping the one Lumi is turning into. */
export function target(): Guardian | undefined {
  const s = useApp.getState();
  return (ORDER.filter((id) => id !== 'lumi') as Guardian[]).find(
    (g) => !s.companions.includes(g) && (s.evolved || g !== s.guardian) && (s.traces[g] ?? 0) < TRACES,
  );
}

export type Plan = {
  g: Guardian;
  ch: number; // chapter index to find next
  minutes: number;
  slot: [string, string];
  slotShort: [string, string];
  why: [string, string][];
  state: 'open' | 'foundToday' | 'skipped';
};

export function plan(p: Profile = profile()): Plan | undefined {
  const g = target();
  if (!g) return undefined;
  const s = useApp.getState();
  const ch = s.traces[g] ?? 0;
  const body = p.facts.find((m) => m.id.startsWith('body:'));
  const minutes = Math.max(5, Math.min(15, Math.round((p.medianMin || 8) / 5) * 5));
  const sl = p.bestSlot ?? slotOf(now());
  const why: [string, string][] = [];
  if (p.bestSlot) why.push([`你最常在${SLOT_NAME[sl][0]}动（${p.slots[sl].finishes} 次），所以踪迹放在${SLOT_NAME[sl][0]}的路上`, `You move most ${SLOT_NAME[sl][1]} (${nOf(p.slots[sl].finishes, 'time')}), so the trace sits on that walk`]);
  else why.push(['还不了解你的习惯，先放在你现在附近', 'I do not know your habits yet, so it is near you for now']);
  why.push(p.medianMin
    ? [`大约 ${minutes} 分钟就能遇到，你平时一次走 ${p.medianMin} 分钟左右`, `About ${nOf(minutes, 'minute')} in; you usually go for about ${p.medianMin}`]
    : [`走 ${minutes} 分钟左右就能遇到`, `About ${nOf(minutes, 'minute')} of walking`]);
  if (body) why.push([`记得${body.text[0]}，挑的是平路`, `Minding ${body.text[1]}, so it is a flat route`]);
  why.push(['顺路就行：只要你平常走够这么久，就会自己捡到', 'On the way is enough: walk that long as usual and you pick it up']);
  const today = dayKey(now());
  const state = s.traceDay === today ? 'foundToday' : s.traceSkip === today ? 'skipped' : 'open';
  return { g, ch, minutes, slot: SLOT_NAME[sl], slotShort: SHORT[sl], why, state };
}

export function skipToday() { useApp.getState().set({ traceSkip: dayKey(now()) }); }

/**
 * Called whenever an activity is finished (timer, watch or 记一笔). Picks up today's trace if it is long enough.
 * `onPurpose` = started from the find page: the trace is there whatever the length.
 */
export function onActivity(minutes: number, zh: boolean, onPurpose = false): { g: Guardian; ch: number; back: boolean } | undefined {
  const p = plan();
  if (!p || p.state === 'foundToday') return undefined;
  if (!onPurpose && minutes < p.minutes) return undefined;
  const s = useApp.getState();
  const n = (s.traces[p.g] ?? 0) + 1;
  const back = n >= TRACES;
  s.set({
    traces: { ...s.traces, [p.g]: n },
    traceDay: dayKey(now()),
    pendingStory: { g: p.g, ch: p.ch },
    ...(back ? { companions: s.companions.includes(p.g) ? s.companions : [...s.companions, p.g] } : {}),
  });
  const c = COMPANIONS[p.g];
  const t = STORY[p.g][p.ch].title;
  say(back ? (zh ? `${c.name[0]}回来了！` : `${c.name[1]} is back!`) : (zh ? `路上捡到一缕踪迹：${t[0]}` : `Found a trace on the way: ${t[1]}`));
  return { g: p.g, ch: p.ch, back };
}
