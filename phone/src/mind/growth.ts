import { nOf } from '../plural';
import { level, say } from '../bond';
import type { CompanionId } from '../lore';
import { now, useApp, type Ev, type Memory } from '../store';
import { DAY, SLOT_NAME, SLOTS, slotOf, type Slot } from './log';
import { profile, type Profile } from './profile';
import { forget } from './rules';

/**
 * GROWTH: a companion grows by understanding the user, not by being tapped.
 * - Understanding: 12 facets in four groups. A facet starts unknown, becomes a GUESS when the behaviour log is strong
 *   enough (always with its evidence), becomes KNOWN once the user says "yes, that is me" (or said it themselves in
 *   chat / onboarding / an agreed rule), and PROVEN after later behaviour agreed with it three times.
 *   A "no" is kept too: the companion admits it and does not bring that guess up again.
 * - In tune: every day the companion quietly predicts when the user will move (or that today is a rest day), from what
 *   it knew before that day. The share of right guesses over the last 14 days is the in-tune rate. A day with no
 *   movement never counts as a wrong guess.
 * - Stage (per companion): bond level (time together, bond.ts) AND facets known AND in-tune rate. Tapping alone
 *   cannot raise it. Nothing ever goes down as a punishment; a facet only goes back to a guess when the user says so.
 * Everything here is computed from the device log and stays on the phone (cloud.ts does not sync `know`).
 */
type W = [string, string];
export type FacetId = 'slot' | 'bad' | 'busyDay' | 'kind' | 'length' | 'play' | 'body' | 'life' | 'likes' | 'nudge' | 'device' | 'tired';
export type Group = 'rhythm' | 'taste' | 'life' | 'together';
export type FacetState = 'unknown' | 'guess' | 'known' | 'proven';
type Held = { v: string; text: W; why: W };
export type Facet = {
  id: FacetId; group: Group; name: W; state: FacetState;
  v?: string; text?: W; why?: W;
  /** Only ever learned from the user's own words. */
  said?: boolean;
  /** The user can simply pick (no guessing). */
  options?: { v: string; label: W }[];
  /** Times later behaviour agreed with it (0..3), when that can be checked. */
  proof?: number;
  /** Memory ids behind it (forgetting those forgets the facet). */
  mems?: string[];
  /** The user said this guess was wrong. */
  denied?: boolean;
};

export const GROUPS: { id: Group; name: W }[] = [
  { id: 'rhythm', name: ['节奏', 'Rhythm'] },
  { id: 'taste', name: ['喜好', 'Taste'] },
  { id: 'life', name: ['身体和生活', 'Body and life'] },
  { id: 'together', name: ['相处', 'Being together'] },
];

const WD: W[] = [['周日', 'Sundays'], ['周一', 'Mondays'], ['周二', 'Tuesdays'], ['周三', 'Wednesdays'], ['周四', 'Thursdays'], ['周五', 'Fridays'], ['周六', 'Saturdays']];
const sn = (v: string) => SLOT_NAME[v as Slot] ?? ['', ''];
const day0 = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const PROOF = 3;

type Ctx = { p: Profile; mems: Memory[]; ev: Ev[]; at: number; answers: ReturnType<typeof useApp.getState>['answers'] };
type Def = {
  id: FacetId; group: Group; name: W;
  said?: boolean;
  options?: { v: string; label: W }[];
  /** How a value reads in words. */
  label: (v: string) => W;
  /** Settled somewhere else already: an agreed rule, a chat memory, an onboarding answer. */
  given?: (c: Ctx) => (Held & { mems?: string[] }) | undefined;
  /** What the behaviour log suggests. */
  guess?: (c: Ctx) => Held | undefined;
  /** How many times behaviour after `since` agreed with value v. */
  proof?: (v: string, since: number, c: Ctx) => number;
};

const kept = (c: Ctx, id: string) => c.mems.find((m) => m.id === id && m.status === 'kept');
const after = (c: Ctx, since: number, k: Ev['k']) => c.ev.filter((e) => e.k === k && e.t > since);
const fromMems = (c: Ctx, prefix: string): (Held & { mems: string[] }) | undefined => {
  const ms = c.mems.filter((m) => m.status === 'kept' && m.id.startsWith(prefix));
  if (!ms.length) return undefined;
  return { v: ms.map((m) => m.id).join('|'), text: [ms.map((m) => m.text[0]).join('、'), ms.map((m) => m.text[1]).join(', ')], why: ms[ms.length - 1].why, mems: ms.map((m) => m.id) };
};
/** Days fully over since `since` on which `test(day start)` holds. */
const daysSince = (c: Ctx, since: number, test: (t0: number) => boolean) => {
  let n = 0;
  for (let t = day0(since) + DAY; t < day0(c.at); t += DAY) if (test(t)) n++;
  return n;
};
const movedOn = (c: Ctx, t0: number, slot?: string) => c.ev.some((e) => e.k === 'finish' && e.t >= t0 && e.t < t0 + DAY && (!slot || slotOf(e.t) === slot));

const DEFS: Def[] = [
  {
    id: 'slot', group: 'rhythm', name: ['最常动的时段', 'When you usually move'],
    label: (v) => [`你最常在${sn(v)[0]}动`, `You mostly move ${sn(v)[1]}`],
    given: (c) => {
      const sl = SLOTS.find((x) => kept(c, `best:${x}`));
      return sl ? { v: sl, text: [`你最常在${sn(sl)[0]}动`, `You mostly move ${sn(sl)[1]}`], why: kept(c, `best:${sl}`)!.why, mems: [`best:${sl}`] } : undefined;
    },
    guess: (c) => {
      const b = c.p.bestSlot;
      if (b) return { v: b, text: [`你最常在${sn(b)[0]}动`, `You mostly move ${sn(b)[1]}`], why: [`${c.p.slots[b].finishes} 次运动、${c.p.slots[b].yes} 次答应提醒都在这个时段`, `${nOf(c.p.slots[b].finishes, 'session')} and ${nOf(c.p.slots[b].yes, 'yes')} happened then`] };
      const mt = c.answers.moveTime;
      const sl = mt === 'morning' ? 'morning' : mt === 'noon' ? 'afternoon' : mt === 'evening' ? 'evening' : undefined;
      return sl ? { v: sl, text: [`你大概会在${sn(sl)[0]}动`, `You probably move ${sn(sl)[1]}`], why: ['开场问答里你选了这个时段，我还没亲眼见过', 'You picked this in the first questions; I have not seen it yet'] } : undefined;
    },
    proof: (v, since, c) => after(c, since, 'finish').filter((e) => slotOf(e.t) === v).length,
  },
  {
    id: 'bad', group: 'rhythm', name: ['不方便的时段', 'A bad time for you'],
    label: (v) => [`${sn(v)[0]}你常常不方便`, `${sn(v)[1]} is often a bad time`],
    given: (c) => {
      for (const sl of SLOTS) for (const r of [`quiet:${sl}`, `later30:${sl}`]) {
        const m = kept(c, r);
        if (m) return { v: sl, text: [`${sn(sl)[0]}你常常不方便`, `${sn(sl)[1]} is often a bad time`], why: m.why, mems: [r] };
      }
      return undefined;
    },
    guess: (c) => {
      const sl = [...SLOTS].sort((a, b) => c.p.putOffs7[b] - c.p.putOffs7[a])[0];
      return c.p.putOffs7[sl] >= 2 ? { v: sl, text: [`${sn(sl)[0]}你常常不方便`, `${sn(sl)[1]} is often a bad time`], why: [`最近 7 天在这个时段推掉了 ${c.p.putOffs7[sl]} 次`, `Put off ${nOf(c.p.putOffs7[sl], 'time')} in the last 7 days`] } : undefined;
    },
    proof: (v, since, c) => daysSince(c, since, (t0) => movedOn(c, t0) && !movedOn(c, t0, v)),
  },
  {
    id: 'busyDay', group: 'rhythm', name: ['特别忙的星期几', 'Your busy weekday'],
    label: (v) => [`${WD[+v][0]}你特别忙`, `${WD[+v][1]} are busy for you`],
    guess: (c) => {
      const w = c.p.quietWeekday;
      return w === undefined ? undefined : { v: String(w), text: [`${WD[w][0]}你特别忙`, `${WD[w][1]} are busy for you`], why: [`两周里${WD[w][0]}打开过 app，但一次都没动`, `You opened the app on ${WD[w][1]} but never moved`] };
    },
    proof: (v, since, c) => daysSince(c, since, (t0) => new Date(t0).getDay() === +v && !movedOn(c, t0)),
  },
  {
    id: 'kind', group: 'taste', name: ['走路还是拉伸', 'Walking or stretching'],
    label: (v) => (v === 'stretch' ? ['你更喜欢拉伸', 'You prefer stretching'] : ['你更喜欢走路', 'You prefer walking']),
    given: (c) => (kept(c, 'stretchFirst') ? { v: 'stretch', text: ['你更喜欢拉伸', 'You prefer stretching'], why: kept(c, 'stretchFirst')!.why, mems: ['stretchFirst'] } : undefined),
    guess: (c) => {
      if (c.p.walk + c.p.stretch < 3) return undefined;
      const st = c.p.stretch > c.p.walk;
      return { v: st ? 'stretch' : 'walk', text: st ? ['你更喜欢拉伸', 'You prefer stretching'] : ['你更喜欢走路', 'You prefer walking'], why: [`近两周散步 ${c.p.walk} 次、拉伸 ${c.p.stretch} 次`, `Last two weeks: ${nOf(c.p.walk, 'walk')}, ${nOf(c.p.stretch, 'stretch')}`] };
    },
    proof: (v, since, c) => after(c, since, 'finish').filter((e) => (e.v ?? 'walk') === v).length,
  },
  {
    id: 'length', group: 'taste', name: ['一次动多久', 'How long you go'],
    label: (v) => [`你一次通常动 ${v} 分钟左右`, `You usually go for about ${nOf(Number(v), 'minute')}`],
    guess: (c) => (c.p.walk + c.p.stretch >= 3 && c.p.medianMin > 0
      ? { v: String(c.p.medianMin), text: [`你一次通常动 ${c.p.medianMin} 分钟左右`, `You usually go for about ${nOf(c.p.medianMin, 'minute')}`], why: [`近两周 ${c.p.walk + c.p.stretch} 次运动里，中间那次是 ${c.p.medianMin} 分钟`, `The middle one of your last ${nOf(c.p.walk + c.p.stretch, 'session')} was ${nOf(c.p.medianMin, 'minute')}`] }
      : undefined),
    proof: (v, since, c) => after(c, since, 'finish').filter((e) => Math.abs((e.n ?? 0) - +v) <= 3).length,
  },
  {
    id: 'play', group: 'taste', name: ['探索还是家园', 'Exploring or home'],
    options: [{ v: 'explore', label: ['更爱探索', 'Exploring'] }, { v: 'home', label: ['更爱家园', 'The island'] }, { v: 'both', label: ['都喜欢', 'Both'] }],
    label: (v) => (v === 'explore' ? ['比起家园，你更爱出门探索', 'You like exploring more than home'] : v === 'home' ? ['比起探索，你更爱布置家园', 'You like home more than exploring'] : ['探索和家园你都喜欢', 'You like both exploring and home']),
    given: (c) => {
      const a = c.answers.play;
      return a && a !== 'later' ? { v: a, text: a === 'explore' ? ['比起家园，你更爱出门探索', 'You like exploring more than home'] : a === 'home' ? ['比起探索，你更爱布置家园', 'You like home more than exploring'] : ['探索和家园你都喜欢', 'You like both exploring and home'], why: ['开场问答里你自己选的', 'You chose this in the first questions'] } : undefined;
    },
    guess: (c) => (c.p.explore + c.p.home >= 3
      ? { v: c.p.explore >= c.p.home ? 'explore' : 'home', text: c.p.explore >= c.p.home ? ['比起家园，你更爱出门探索', 'You like exploring more than home'] : ['比起探索，你更爱布置家园', 'You like home more than exploring'], why: [`探索 ${c.p.explore} 次、家园 ${c.p.home} 次`, `${c.p.explore} explores, ${c.p.home} home visits`] }
      : undefined),
    proof: (v, since, c) => (v === 'home' ? after(c, since, 'home').length : v === 'explore' ? after(c, since, 'explore').length : after(c, since, 'home').length + after(c, since, 'explore').length),
  },
  { id: 'body', group: 'life', name: ['身体上要注意的', 'Your body'], said: true, label: () => ['', ''], given: (c) => fromMems(c, 'body:') },
  { id: 'life', group: 'life', name: ['生活里的固定安排', 'Your routine'], said: true, label: () => ['', ''], given: (c) => fromMems(c, 'fact:') },
  { id: 'likes', group: 'life', name: ['喜欢的东西', 'Things you like'], said: true, label: () => ['', ''], given: (c) => fromMems(c, 'like:') },
  {
    id: 'nudge', group: 'together', name: ['提醒多少合适', 'How often to nudge'],
    options: [{ v: 'more', label: ['多一点', 'More'] }, { v: 'normal', label: ['正常', 'Normal'] }, { v: 'less', label: ['少一点', 'Less'] }],
    label: (v) => (v === 'more' ? ['你想让我多来几次', 'You want me around more'] : v === 'less' ? ['你想让我少来一点', 'You want fewer nudges'] : ['现在的提醒次数刚好', 'The usual number of nudges suits you']),
    given: (c) => {
      const m = kept(c, 'fewer');
      if (m) return { v: 'less', text: ['你想让我少来一点', 'You want fewer nudges'], why: m.why, mems: ['fewer'] };
      const a = c.answers.nudge;
      return a ? { v: a, text: a === 'more' ? ['你想让我多来几次', 'You want me around more'] : a === 'less' ? ['你想让我少来一点', 'You want fewer nudges'] : ['现在的提醒次数刚好', 'The usual number of nudges suits you'], why: ['你自己选的', 'You chose this yourself'] } : undefined;
    },
  },
  {
    id: 'device', group: 'together', name: ['手机还是手表', 'Phone or watch'],
    label: (v) => (v === 'watch' ? ['你常用手表和我一起动', 'You often move with me on the watch'] : ['你基本只用手机找我', 'You mostly reach me on the phone']),
    guess: (c) => {
      const fin = c.ev.filter((e) => e.k === 'finish').length;
      if (c.p.watchUse >= 3) return { v: 'watch', text: ['你常用手表和我一起动', 'You often move with me on the watch'], why: [`${c.p.watchUse} 次操作来自手表`, `${nOf(c.p.watchUse, 'action')} came from the watch`] };
      if (fin >= 5) return { v: 'phone', text: ['你基本只用手机找我', 'You mostly reach me on the phone'], why: [`${fin} 次运动里手表只用了 ${c.p.watchUse} 次`, `${nOf(fin, 'session')}, only ${c.p.watchUse} watch actions`] };
      return undefined;
    },
    proof: (v, since, c) => c.ev.filter((e) => e.t > since && (v === 'watch' ? e.src === 'watch' : e.k === 'finish' && e.src !== 'watch')).length,
  },
  {
    id: 'tired', group: 'together', name: ['累的时候想要什么', 'When you are tired'],
    options: [{ v: 'quiet', label: ['安静陪着', 'Quiet company'] }, { v: 'advice', label: ['给点小建议', 'A small suggestion'] }],
    label: (v) => (v === 'quiet' ? ['你累的时候，想让我安静陪着', 'When tired, you want quiet company'] : ['你累的时候，想听一个小建议', 'When tired, you like a small suggestion']),
  },
];

function ctx(at: number): Ctx {
  const s = useApp.getState();
  return { p: profile(at), mems: s.memories, ev: s.events.filter((e) => e.t <= at), at, answers: s.answers };
}

export function facets(at = now(), c: Ctx = ctx(at)): Facet[] {
  const know = useApp.getState().know;
  return DEFS.map((d): Facet => {
    const base = { id: d.id, group: d.group, name: d.name, said: d.said, options: d.options };
    const k = know[d.id];
    const settle = (h: Held, since: number, mems?: string[]): Facet => {
      const proof = d.proof ? Math.min(PROOF, d.proof(h.v, since, c)) : undefined;
      return { ...base, state: proof !== undefined && proof >= PROOF ? 'proven' : 'known', v: h.v, text: h.text, why: h.why, proof, mems };
    };
    // The user's own latest word wins; then things settled elsewhere; then a guess from behaviour.
    if (k?.ok) return settle({ v: k.v, text: d.label(k.v), why: d.options ? ['你自己选的', 'You chose this yourself'] : ['你确认过这条猜想', 'You confirmed this guess'] }, k.at);
    const g = d.given?.(c);
    if (g && !(k && !k.ok && k.v === g.v)) {
      // An agreed rule or a chat memory counts from the moment it was kept; an onboarding answer from the very start.
      const since = Math.max(0, ...c.mems.filter((m) => g.mems?.includes(m.id)).map((m) => m.at));
      return settle(g, since, g.mems);
    }
    const guess = d.guess?.(c);
    if (guess) {
      if (k && !k.ok && k.v === guess.v) return { ...base, state: 'unknown', denied: true, v: guess.v, text: guess.text };
      return { ...base, state: 'guess', ...guess };
    }
    return { ...base, state: 'unknown' };
  });
}

/** "Yes, that is me" / "no, that is wrong" to a guess, or a pick among options. */
export function confirm(id: FacetId, v: string, ok: boolean) {
  const s = useApp.getState();
  s.set({ know: { ...s.know, [id]: { v, at: now(), ok } } });
  // Picking how often to be nudged really changes the nudge cap (engine.ts reads answers.nudge).
  if (id === 'nudge' && ok && (v === 'more' || v === 'normal' || v === 'less')) s.set({ answers: { ...useApp.getState().answers, nudge: v } });
}

/** Forget one facet: the confirmation, and any memory behind it. */
export function unlearn(f: Facet) {
  const s = useApp.getState();
  const { [f.id]: _gone, ...rest } = s.know;
  s.set({ know: rest });
  f.mems?.forEach((m) => forget(m));
}

// ---- In tune: one quiet prediction a day ---------------------------------------------------------------------------

export type DayGuess = { t0: number; guess?: Slot | 'rest'; moved: Slot[]; result: 'hit' | 'miss' | 'rest' | 'none' };

function guessFor(p: Profile, t0: number): Slot | 'rest' | undefined {
  if (p.quietWeekday !== undefined && new Date(t0).getDay() === p.quietWeekday) return 'rest';
  return p.bestSlot;
}

/** The last `n` whole days, oldest first: what the companion would have guessed that morning, and what happened. */
export function guesses(at = now(), n = 14): DayGuess[] {
  const ev = useApp.getState().events;
  const out: DayGuess[] = [];
  for (let d = n; d >= 1; d--) {
    const t0 = day0(at) - d * DAY;
    const moved = [...new Set(ev.filter((e) => e.k === 'finish' && e.t >= t0 && e.t < t0 + DAY).map((e) => slotOf(e.t)))];
    const guess = guessFor(profile(t0), t0);
    const result = guess === undefined ? 'none'
      : guess === 'rest' ? (moved.length ? 'miss' : 'hit')
      : moved.includes(guess) ? 'hit' : moved.length ? 'miss' : 'rest'; // a day off is never a wrong guess
    out.push({ t0, guess, moved, result });
  }
  return out;
}

export function tune(days: DayGuess[]) {
  const hit = days.filter((d) => d.result === 'hit').length;
  const counted = hit + days.filter((d) => d.result === 'miss').length;
  return { hit, counted, rate: counted ? hit / counted : 0 };
}

/** Today's guess in the companion's own voice. */
export function todayGuess(id: CompanionId, at = now()): { guess?: Slot | 'rest'; minutes: number; text: W; done: boolean } {
  const t0 = day0(at);
  const p = profile(t0);
  const guess = guessFor(p, t0);
  const m = p.medianMin || 10;
  const done = useApp.getState().events.some((e) => e.k === 'finish' && e.t >= t0 && e.t <= at && (guess === undefined || guess === 'rest' || slotOf(e.t) === guess));
  if (guess === undefined) return { minutes: m, done, text: ['还在认识你。再一起过几天，我就敢猜你的今天了。', 'Still getting to know you. A few more days and I will dare to guess your day.'] };
  const [zs, es] = guess === 'rest' ? ['', ''] : SLOT_NAME[guess];
  const T: Record<CompanionId, { go: W; rest: W }> = {
    lumi: { go: [`我猜你今天会在${zs}动，大概 ${m} 分钟。对不对？`, `My guess: you will move ${es} today, about ${nOf(m, 'minute')}. Right?`], rest: ['我猜今天是你的休息日。我就安静亮着。', 'My guess: today is your rest day. I will just glow quietly.'] },
    kiri: { go: [`哼，我赌你今天${zs}会出门，${m} 分钟左右。才不是在等你。`, `Hmph. I bet you go out ${es} today, ${nOf(m, 'minute')} or so. Not that I am waiting.`], rest: ['今天你大概很忙。……门我自己守就行。', 'You are probably busy today. …I can keep the gate myself.'] },
    van: { go: [`预测：今天${zs}，约 ${m} 分钟。把握一般，我不太确定。`, `Prediction: ${es} today, about ${nOf(m, 'minute')}. Medium confidence. I am not too sure.`], rest: ['预测：今天你需要安静。我守着，不打扰。', 'Prediction: you need quiet today. I will keep watch and not disturb you.'] },
    dina: { go: [`今天${zs}对吧！${m} 分钟！我先热身！`, `${es} today, right? ${nOf(m, 'minute')}! I will warm up!`], rest: ['今天休息？那我先睡一会儿……呼……', 'Rest day? Then I will nap first… zzz…'] },
  };
  return { guess, minutes: m, done, text: guess === 'rest' ? T[id].rest : T[id].go };
}

// ---- Stage ---------------------------------------------------------------------------------------------------------

export const STAGES: { name: W; bond: number; know: number; rate: number }[] = [
  { name: ['初识', 'New'], bond: 1, know: 0, rate: 0 },
  { name: ['熟悉', 'Familiar'], bond: 2, know: 3, rate: 0 },
  { name: ['默契', 'In tune'], bond: 3, know: 6, rate: 0.6 },
  { name: ['知己', 'Kindred'], bond: 5, know: 9, rate: 0.75 },
];
/** Guesses that must have been checked before the in-tune rate counts towards a stage. */
export const MIN_COUNTED = 5;

/** What each companion says once it reaches a stage (design doc, section 4.5). */
export const STAGE_LINE: Record<CompanionId, W[]> = {
  lumi: [
    ['你是谁呀？我可以跟着你吗？', 'Who are you? May I follow you?'],
    ['我开始记得你的节奏了。', 'I am starting to remember your rhythm.'],
    ['今天的你，我大概猜得到了。', 'I can more or less guess your day now.'],
    ['你看，这是我自己的样子。是照着你长的。', 'Look, this is my own shape. It grew after you.'],
  ],
  kiri: [
    ['哼，我只是刚好路过。', 'Hmph. I just happened to pass by.'],
    ['这条路你常走吧。……我可没有特意记。', 'You walk this way a lot. …Not that I made a note of it.'],
    ['我就知道你今天会来。不愧是我。', 'I knew you would come today. As expected of me.'],
    ['我在等你。……就说这一次。', 'I was waiting for you. …I will only say it once.'],
  ],
  van: [
    ['检测到新的人。开始记录。', 'New person detected. Logging started.'],
    ['记录更新：你回来的时间，我大致有数了。', 'Log updated: I roughly know when you come home.'],
    ['你今天累了。守护灯已开，我在。', 'You are tired today. Guardian light on. I am here.'],
    ['这枚新齿轮给你看。我从 1 重新数的，数的是你回来的夜晚。', 'Look at this new cog. I started counting from 1 again: the nights you came home.'],
  ],
  dina: [
    ['吼！你跑得快吗？', 'Roar! Are you fast?'],
    ['你停我也停。呼……', 'You stop, I stop. Zzz…'],
    ['我快追上你了！再来两分钟？', 'I am catching up! Two more minutes?'],
    ['头巾给你。我们去看最远的地方。', 'The headband is yours. Let us go and see the furthest place.'],
  ],
};

/** What each companion says when the user answers one of its guesses. */
export const GUESS_REPLY: Record<CompanionId, { yes: W; no: W }> = {
  lumi: { yes: ['记住啦！火苗亮了一点点。', 'Got it! My flame grew a tiny bit.'], no: ['啊，我看错了。这条我不再提。', 'Oh, I got that wrong. I will not bring it up again.'] },
  kiri: { yes: ['哼，我就说吧。不愧是我。', 'Hmph, told you. As expected of me.'], no: ['……看走眼了。就这一次。', '…I misjudged. Just this once.'] },
  van: { yes: ['已确认。记录更新。', 'Confirmed. Log updated.'], no: ['判断有误。已撤回，不再提起。', 'Wrong call. Withdrawn; I will not raise it again.'] },
  dina: { yes: ['猜对啦！吼！', 'I got it! Roar!'], no: ['诶？猜错了……那我不猜这个了。', 'Eh? Wrong… I will stop guessing that one.'] },
};

/** How the stage changes the way the companion talks (ai.ts adds this to the chat prompt). */
export const STAGE_TONE = [
  'You have only just met: be curious and polite, ask rather than assume, do not claim to know their habits.',
  'You are getting familiar: you may mention ONE habit you noticed, lightly, and check whether you got it right.',
  'You are in tune: you may gently predict what they will do today and tease them about being right; still never push.',
  'You are close: you may be openly fond, and may share a small piece of your own worry or story when it fits.',
];

export type Need = { label: W; have: string; ok: boolean };
export type Growth = {
  stage: number; bondLv: number; facets: Facet[]; known: number; days: DayGuess[];
  rate: number; counted: number; hit: number; needs: Need[];
};

export function growth(id: CompanionId, at = now()): Growth {
  const s = useApp.getState();
  const fs = facets(at);
  const known = fs.filter((f) => f.state === 'known' || f.state === 'proven').length;
  const days = guesses(at);
  const { hit, counted, rate } = tune(days);
  const bondLv = level(s.bond[id] ?? 0);
  const ok = (i: number) => bondLv >= STAGES[i].bond && known >= STAGES[i].know && (STAGES[i].rate === 0 || (counted >= MIN_COUNTED && rate >= STAGES[i].rate));
  let stage = 0;
  while (stage < STAGES.length - 1 && ok(stage + 1)) stage++;
  const nx = STAGES[stage + 1];
  const needs: Need[] = !nx ? [] : [
    { label: [`羁绊 Lv${nx.bond}`, `Bond Lv${nx.bond}`], have: `Lv${bondLv}`, ok: bondLv >= nx.bond },
    { label: [`了解 ${nx.know} 格`, `${nx.know} things known`], have: `${known}`, ok: known >= nx.know },
    ...(nx.rate ? [{ label: [`默契 ${Math.round(nx.rate * 100)}%（至少对过 ${MIN_COUNTED} 天）`, `In tune ${Math.round(nx.rate * 100)}% (at least ${nOf(MIN_COUNTED, 'day')} checked)`] as W, have: counted ? `${Math.round(rate * 100)}% · ${counted}` : '0', ok: counted >= MIN_COUNTED && rate >= nx.rate }] : []),
  ];
  return { stage, bondLv, facets: fs, known, days, rate, counted, hit, needs };
}

/** Called when the growth is shown: if the stage went up since last time, the companion says its new line once. */
export function celebrate(id: CompanionId, g: Growth, zh: boolean): W | undefined {
  const s = useApp.getState();
  const seen = s.stageSeen[id] ?? 0;
  if (g.stage === seen) return undefined;
  s.set({ stageSeen: { ...s.stageSeen, [id]: g.stage } });
  if (g.stage < seen) return undefined;
  const line = STAGE_LINE[id][g.stage];
  say(line[zh ? 0 : 1]);
  return line;
}

/** For the chat prompt: stage, tone, and what the user confirmed about themselves. */
export function growthForAI(id: CompanionId): string {
  const g = growth(id);
  const knownText = g.facets.filter((f) => (f.state === 'known' || f.state === 'proven') && f.text?.[1]).map((f) => f.text![1]).join('; ');
  return `Relationship stage: ${STAGES[g.stage].name[1]} (${g.stage + 1} of 4). ${STAGE_TONE[g.stage]}${knownText ? ` Things the user confirmed about themselves: ${knownText}.` : ''}`;
}
