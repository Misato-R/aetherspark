import type { Adventure } from './mind/adventure';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CompanionId } from './lore';
import type { Week, Wx } from './mind/plan';
import type { FoodPrefs, MealDay } from './mind/meals';

export type Lang = 'zh' | 'en';
export type Account = { nickname: string; email?: string; guest: boolean; createdAt: string };
/** Signed in to the server (cloud.ts). The password is never kept on the phone. */
export type Auth = { token: string; id: number; code: string };
/** Something a friend did (cloud.ts inbox). */
export type Social = { id: number; kind: 'cheer' | 'visit' | 'gift' | 'friend'; from: string; fromId: number; at: number; item?: 'wood' | 'stone'; back?: boolean };
export type Answers = {
  moveTime?: 'morning' | 'noon' | 'evening' | 'any';
  nudge?: 'more' | 'normal' | 'less';
  play?: 'both' | 'explore' | 'home' | 'later';
};

export type Guardian = 'kiri' | 'van' | 'dina';
export type ArKind = 'wood' | 'stone' | 'spark' | 'seal';
export type ArItem = { id: string; kind: ArKind; yaw: number; y: number; got?: boolean };
export type Sense = { at: number; items: ArItem[]; seal?: { g: Guardian; ch: number }; opened?: boolean; done?: boolean };
/** The session running right now (phone is the source of truth; the watch mirrors and controls it). */
export type Live = { kind: Session['kind']; goal: number; sec: number; running: boolean; stage: number; from: 'phone' | 'watch'; done?: { minutes: number; sparks: number; awake: number; awakeUp: boolean; lvl: number } };
export type Session = { kind: 'walk' | 'stretch' | 'explore' | 'free'; minutes: number; at: string; companion: CompanionId; sparks: number };

/** One thing the user did, kept on the device (mind/log.ts). t = ms on the app clock (see now()). */
export type Ev = {
  t: number;
  k: 'open' | 'nudge' | 'answer' | 'start' | 'finish' | 'abandon' | 'poke' | 'chat' | 'explore' | 'home' | 'busy' | 'sense' | 'ar';
  v?: string; n?: number; src?: 'phone' | 'watch' | 'notif' | 'demo';
};
/** Something the companion remembers. Rules change its behaviour and are only kept after the user said yes. */
export type Memory = {
  id: string;
  kind: 'rule' | 'fact' | 'like';
  text: [string, string];
  why: [string, string];
  source: 'behaviour' | 'chat' | 'onboarding';
  at: number;
  status: 'kept' | 'declined' | 'forgotten';
};
/** Growth (mind/growth.ts): what the user confirmed (ok) or corrected (not ok) about one thing the companion thought it knew. */
export type Know = { v: string; at: number; ok: boolean };
/** A decision of the intervention engine, kept for the "recent decisions" list. */
export type Decision = {
  at: number;
  act: 'nudge' | 'care' | 'praise' | 'hold';
  kind?: 'walk' | 'stretch';
  minutes?: number;
  text: [string, string];
  why: [string, string][];
  channel: 'app' | 'notif' | 'watch' | 'plan';
};

type State = {
  lang: Lang;
  prologueSeen: boolean;
  account?: Account;
  auth?: Auth;
  /** Last cloud save (ms), and what friends did lately (newest first, capped). */
  syncedAt: number;
  feed: Social[];
  answers: Answers;
  awakened: boolean; // Lumi awakened = onboarding finished
  firstQuest: 'none' | 'accepted' | 'later' | 'done';
  companions: CompanionId[]; // met companions (Lumi always first)
  active: CompanionId;
  sparks: number;
  /** Explore and home are on by default (test: 7 of 8 users); the switch lives on the Me page. */
  features: { explore: boolean; home: boolean };
  /** Me > 界面设置: day, night, or by the clock (night outside 6:00 to 18:00). */
  display: 'auto' | 'day' | 'night';
  /** A demo scene is loaded (mind/demo.ts): nothing is pushed to the cloud save, and the weather is taken as fair. */
  demo?: string;
  /** Me > 提醒: no nudges at all, or none until a moment (pause for some days). */
  remindOff: boolean;
  pauseUntil: number;
  /** Me > 隐私和数据: only what the user tells us; it softens outdoor suggestions. */
  living?: 'city' | 'suburb' | 'rural';
  /** Finished activity sessions (newest last). */
  sessions: Session[];
  /** Chosen in onboarding: whose trace Lumi wears, and who Lumi becomes at awakening 7/7. */
  guardian: Guardian;
  /** Awakening 0..7: one point a day for moving or answering Lumi (V4 rule). */
  awake: number;
  awakeDay: string;
  evolved: boolean;
  /** Bond points per companion; daily caps on pokes and chats live in `daily`. */
  bond: Partial<Record<CompanionId, number>>;
  daily: { day: string; pokes: number; chats: number };
  /** The companion's latest line and where it came from (shown on phone and watch). */
  line?: { text: string; from: 'phone' | 'watch'; at: number };
  live?: Live;
  /** Behaviour log, newest last, capped (mind/log.ts). */
  events: Ev[];
  memories: Memory[];
  decisions: Decision[];
  /** Busy mode: no nudges until this time. */
  busyUntil: number;
  /** Demo time machine: added to Date.now() everywhere the companion looks at the clock. */
  clockShift: number;
  /** The notification currently scheduled (so it can be replaced). */
  scheduled?: { id: string; at: number };
  /** A nudge waiting for an answer on the watch (mirrors the phone's notification / in-app nudge). */
  /** Guidance: the companion-page tour has been seen; one-time page hints seen (tour.tsx). */
  tourDone: boolean;
  /** Materials traded at the island campfire. */
  mats: { wood: number; stone: number };
  /** Building at the campfire: how many islets are raised (0 to 2), and which homes are repaired. */
  islets: number;
  repaired: string[];
  /** Adventures (mind/adventure.ts): the one proposed or in progress, places already offered today, keepsakes found. */
  adv?: Adventure;
  advSkip?: string[];
  relics: string[];
  /** Odd little things found on adventures (ids from mind/adventure CURIOS). */
  curios: string[];
  tips: Record<string, boolean>;
  /** The help button in the corner (guide.tsx) can be switched off on the guide page. */
  helpOff: boolean;
  /** Where the user dragged the help button to (offset from its corner; x is 0 or the left edge). */
  helpPos?: { x: number; y: number };
  /** Height of the companion's area above the chat panel (0 = default); the user drags the panel edge to change it. */
  chatH: number;
  /** The week plan (mind/plan.ts), activities the user added, and the cached weather for their city. */
  week?: Week;
  acts: string[];
  wx?: Wx;
  /** Plan page: which tab is open, today's meals and the user's food needs (mind/meals.ts). */
  planTab: 'act' | 'food';
  meals?: MealDay;
  food: FoodPrefs;
  /** Story quests (mind/quests.ts): traces found per guardian, the day of the last find, a day the user said not today, and a chapter waiting to be read. */
  traces: Partial<Record<Guardian, number>>;
  traceDay: string;
  traceSkip: string;
  pendingStory?: { g: Guardian; ch: number };
  /** AR find (mind/sense.ts): the watch sensed something nearby; items placed around the user, one per day. */
  sense?: Sense;
  senseDay: string;
  /** Growth: confirmed or corrected understanding per facet, and the growth stage already shown per companion. Stays on the phone. */
  know: Record<string, Know>;
  stageSeen: Partial<Record<CompanionId, number>>;
  pendingNudge?: { text: [string, string]; why: [string, string][]; kind: 'walk' | 'stretch'; minutes: number; at: number };
  set: (p: Partial<State>) => void;
  reset: () => void;
};

const initial = {
  lang: 'zh' as Lang,
  prologueSeen: false,
  account: undefined,
  auth: undefined,
  syncedAt: 0,
  feed: [] as Social[],
  answers: {},
  awakened: false,
  firstQuest: 'none' as const,
  companions: ['lumi'] as CompanionId[],
  active: 'lumi' as CompanionId,
  sparks: 0,
  features: { explore: true, home: true },
  display: 'day' as 'auto' | 'day' | 'night',
  demo: undefined as string | undefined,
  remindOff: false,
  pauseUntil: 0,
  living: undefined,
  sessions: [] as Session[],
  guardian: 'kiri' as Guardian,
  awake: 0,
  awakeDay: '',
  evolved: false,
  bond: {} as Partial<Record<CompanionId, number>>,
  daily: { day: '', pokes: 0, chats: 0 },
  line: undefined,
  live: undefined,
  events: [] as Ev[],
  memories: [] as Memory[],
  decisions: [] as Decision[],
  busyUntil: 0,
  clockShift: 0,
  scheduled: undefined,
  pendingNudge: undefined,
  tourDone: false,
  mats: { wood: 0, stone: 0 },
  islets: 0,
  repaired: [] as string[],
  adv: undefined as Adventure | undefined,
  advSkip: [] as string[],
  relics: [] as string[],
  curios: [] as string[],
  tips: {} as Record<string, boolean>,
  helpOff: false,
  chatH: 0,
  week: undefined as Week | undefined,
  acts: [] as string[],
  wx: undefined as Wx | undefined,
  planTab: 'act' as 'act' | 'food',
  meals: undefined as MealDay | undefined,
  food: { goal: 'balanced', avoid: [], maxMins: 0, want: '' } as FoodPrefs,
  traces: {} as Partial<Record<Guardian, number>>,
  traceDay: '',
  traceSkip: '',
  pendingStory: undefined,
  sense: undefined,
  senseDay: '',
  know: {} as Record<string, Know>,
  stageSeen: {} as Partial<Record<CompanionId, number>>,
};

export const useApp = create<State>()(
  persist(
    (set) => ({
      ...initial,
      set: (p) => set(p),
      reset: () => set({ ...initial }),
    }),
    { name: 'aetherspark-app', storage: createJSONStorage(() => AsyncStorage), partialize: ({ live, ...rest }) => rest },
  ),
);

// What the companion last said is kept as text in one language: drop it when the language changes.
useApp.subscribe((s, p) => { if (s.lang !== p.lang && s.line) useApp.setState({ line: undefined }); });

/** The app clock: real time plus the demo time machine. Use this instead of Date.now() for anything the companion judges. */
export const now = () => Date.now() + useApp.getState().clockShift;
export const nowDate = () => new Date(now());

/** Minutes moved today, from the finished sessions. */
export function todayMinutes(sessions: Session[]) {
  const d = nowDate().toDateString();
  return sessions.filter((x) => new Date(x.at).toDateString() === d).reduce((a, x) => a + x.minutes, 0);
}

/** Inline bilingual string: tr('伙伴', 'Companion'). */
export function useTr() {
  const lang = useApp((s) => s.lang);
  return (zh: string, en: string) => (lang === 'zh' ? zh : en);
}
