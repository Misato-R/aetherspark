import { nOf } from '../plural';
import { now, useApp, type Memory } from '../store';
import { DAY, SLOT_NAME, SLOTS, type Slot } from './log';
import type { Profile } from './profile';

/**
 * Changes the companion may make to its own behaviour. V4 principle: it says what it noticed, asks, and only changes
 * anything after a yes. A no is remembered too (never asked again); a forgotten rule may be asked again after 7 days.
 */
export type Adapt = {
  id: string;
  due: (p: Profile) => boolean;
  q: (p: Profile) => [string, string];
  item: [string, string];
  why: (p: Profile) => [string, string];
  yes: [string, string];
};

const sn = (sl: Slot) => SLOT_NAME[sl];

export const ADAPTS: Adapt[] = [
  ...SLOTS.filter((sl) => sl !== 'night').flatMap((sl): Adapt[] => [
    {
      id: `quiet:${sl}`,
      due: (p) => p.putOffs7[sl] >= 3,
      q: (p) => [`我发现${sn(sl)[0]}你最近推掉了 ${p.putOffs7[sl]} 次。以后${sn(sl)[0]}我就不主动找你了，好吗？`,
        `You put me off ${nOf(p.putOffs7[sl], 'time')} ${sn(sl)[1]} this week. Shall I stay quiet ${sn(sl)[1]} from now on?`],
      item: [`${sn(sl)[0]}不主动提醒`, `No nudges ${sn(sl)[1]}`],
      why: (p) => [`7 天内${sn(sl)[0]}推掉了 ${p.putOffs7[sl]} 次`, `Put off ${nOf(p.putOffs7[sl], 'time')} in 7 days`],
      yes: [`好，${sn(sl)[0]}我安静待着。`, `Okay, I will keep quiet ${sn(sl)[1]}.`],
    },
    {
      id: `later30:${sl}`,
      due: (p) => p.laterRun[sl] >= 2 && !p.rules.has(`quiet:${sl}`),
      q: () => [`${sn(sl)[0]}你常选「等一下」。以后${sn(sl)[0]}我晚半小时再来，好吗？`, `You often say "later" ${sn(sl)[1]}. Shall I come half an hour later then?`],
      item: [`${sn(sl)[0]}的提醒晚 30 分钟`, `Nudges ${sn(sl)[1]} come 30 minutes later`],
      why: (p) => [`${sn(sl)[0]}连续 ${p.laterRun[sl]} 次选了「等一下」`, `"Later" ${nOf(p.laterRun[sl], 'time')} in a row`],
      yes: ['好，我会晚一点再来。', 'Okay, I will come a little later.'],
    },
    {
      id: `best:${sl}`,
      due: (p) => p.bestSlot === sl && p.slots[sl].finishes >= 4,
      q: (p) => [`你好像最常在${sn(sl)[0]}动起来（${p.slots[sl].finishes} 次）。以后我主要在${sn(sl)[0]}来找你，好吗？`,
        `You move most ${sn(sl)[1]} (${nOf(p.slots[sl].finishes, 'time')}). Shall I mostly come to you then?`],
      item: [`主要在${sn(sl)[0]}提醒`, `Nudge mostly ${sn(sl)[1]}`],
      why: (p) => [`${p.slots[sl].finishes} 次运动在${sn(sl)[0]}完成`, `${nOf(p.slots[sl].finishes, 'session')} ${sn(sl)[1]}`],
      yes: [`好，以后我主要在${sn(sl)[0]}来。`, `Okay, I will mostly come ${sn(sl)[1]}.`],
    },
  ]),
  {
    id: 'stretchFirst',
    due: (p) => p.lastKinds.length >= 2 && p.lastKinds[0] === 'stretch' && p.lastKinds[1] === 'stretch',
    q: () => ['你最近两次都选了拉伸。以后我先问拉伸，好吗？', 'You chose stretching the last two times. Shall I offer stretching first?'],
    item: ['先推荐拉伸，而不是走路', 'Offer stretching first, not walking'],
    why: () => ['最近两次完成的都是拉伸', 'The last two sessions were stretches'],
    yes: ['好，以后我先问拉伸。', 'Okay, stretching first from now on.'],
  },
  {
    id: 'fewer',
    due: (p) => p.noRun >= 2,
    q: () => ['最近两次你都说「今天不了」。要不要我少来一点，每天最多一次？', 'You said "not today" twice in a row. Shall I come less, at most once a day?'],
    item: ['少提醒：每天最多 1 次', 'Fewer nudges: at most once a day'],
    why: (p) => [`连续 ${p.noRun} 次选了「今天不了」`, `"Not today" ${nOf(p.noRun, 'time')} in a row`],
    yes: ['好，每天我最多来一次。', 'Okay, at most once a day.'],
  },
];

/** The next question the companion would like to ask, if any. */
export function pendingAsk(p: Profile): Adapt | undefined {
  const mems = useApp.getState().memories;
  const t = now();
  return ADAPTS.find((a) => {
    const m = mems.find((x) => x.id === a.id);
    if (m && (m.status !== 'forgotten' || t - m.at < 7 * DAY)) return false;
    return a.due(p);
  });
}

export function answerAsk(a: Adapt, yes: boolean, p: Profile) {
  const s = useApp.getState();
  const mem: Memory = { id: a.id, kind: 'rule', text: a.item, why: a.why(p), source: 'behaviour', at: now(), status: yes ? 'kept' : 'declined' };
  s.set({ memories: [...s.memories.filter((m) => m.id !== a.id), mem] });
}

export function forget(id: string) {
  const s = useApp.getState();
  s.set({ memories: s.memories.map((m) => (m.id === id ? { ...m, status: 'forgotten', at: now() } : m)) });
}

export function remember(m: Omit<Memory, 'at' | 'status'>) {
  const s = useApp.getState();
  if (s.memories.some((x) => x.id === m.id && x.status === 'kept')) return false;
  s.set({ memories: [...s.memories.filter((x) => x.id !== m.id), { ...m, at: now(), status: 'kept' }] });
  return true;
}
