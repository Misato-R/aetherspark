import * as Haptics from 'expo-haptics';
import { COMPANIONS, type CompanionId } from './lore';
import { record } from './mind/log';
import { now, nowDate, useApp, type Guardian } from './store';

/**
 * The companion system (V4 rules, now real instead of demo buttons):
 * - Awakening 0..7: one point a day, for finishing any movement (phone or watch) or answering Lumi. At 7/7 Lumi has
 *   gathered enough light and evolves into the guardian chosen in onboarding (it wore that guardian's trace until then).
 * - Bond per companion: pokes (5 a day count), chats (5 a day count) and minutes moved together. Levels 1..5.
 * Every change also reaches the watch (wear.ts pushes the store), so both screens always agree.
 */
export const AWAKE_MAX = 7;
const LEVELS = [0, 6, 18, 36, 60]; // points needed for Lv1..Lv5
const today = () => nowDate().toDateString();

export function level(points = 0) {
  let l = 1;
  LEVELS.forEach((p, i) => { if (points >= p) l = i + 1; });
  return l;
}
/** Progress inside the current level, 0..1 (1 at max level). */
export function levelProgress(points = 0) {
  const l = level(points);
  if (l >= LEVELS.length) return 1;
  return (points - LEVELS[l - 1]) / (LEVELS[l] - LEVELS[l - 1]);
}

/** Who is on screen: before evolution Lumi wears the guardian's trace. */
export function shapeOf(id: CompanionId): 'lumi' | 'trace' | 'full' {
  const s = useApp.getState();
  if (id !== 'lumi') return 'full';
  return s.evolved ? 'lumi' : 'trace';
}

export const TRACE_ART = {
  kiri: require('../assets/companions/lumi-trace-kiri.png'),
  van: require('../assets/companions/lumi-trace-van.png'),
  dina: require('../assets/companions/lumi-trace-dina.png'),
} as const;

export function say(text: string, from: 'phone' | 'watch' = 'phone') {
  useApp.getState().set({ line: { text, from, at: now() } });
}

function freshDaily() {
  const s = useApp.getState();
  return s.daily.day === today() ? s.daily : { day: today(), pokes: 0, chats: 0 };
}

/** Add bond points; returns true on a level up (and says so). */
export function addBond(id: CompanionId, pts: number, zh: boolean, from: 'phone' | 'watch' = 'phone') {
  const s = useApp.getState();
  const before = s.bond[id] ?? 0;
  const after = before + pts;
  s.set({ bond: { ...s.bond, [id]: after } });
  if (level(after) > level(before)) {
    const n = COMPANIONS[id].name[zh ? 0 : 1];
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    say(zh ? `和${n}的羁绊升到 Lv${level(after)} 了！` : `Bond with ${n} is now Lv${level(after)}!`, from);
    return true;
  }
  return false;
}

/** A poke from the phone or the watch: a line, and a bond point (the first 5 a day). */
export function poke(zh: boolean, from: 'phone' | 'watch' = 'phone') {
  const s = useApp.getState();
  const c = COMPANIONS[s.active];
  const d = freshDaily();
  const lines = c.id === 'lumi' && !s.evolved ? [...c.pokes, ...TRACE_POKES[s.guardian]] : c.pokes;
  const p = lines[Math.floor(Math.random() * lines.length)];
  s.set({ daily: { ...d, pokes: d.pokes + 1 } });
  record('poke', undefined, undefined, from);
  say(p[zh ? 0 : 1], from);
  if (d.pokes < 5) addBond(s.active, 1, zh, from);
}

/** A chat message counts once each, 5 a day. */
export function chatted(zh: boolean) {
  const s = useApp.getState();
  const d = freshDaily();
  s.set({ daily: { ...d, chats: d.chats + 1 } });
  record('chat');
  if (d.chats < 5) addBond(s.active, 1, zh);
}

/** Movement or an answer: one awakening point a day. Returns true if it counted today. */
export function creditAwake(): boolean {
  const s = useApp.getState();
  if (s.evolved || s.awakeDay === today() || s.awake >= AWAKE_MAX) return false;
  s.set({ awake: s.awake + 1, awakeDay: today() });
  return true;
}

/** Demo only: pretend another day has passed with movement (presentation can't wait 7 days). */
export function demoNextDay() {
  const s = useApp.getState();
  if (s.evolved) return;
  s.set({ awake: Math.min(AWAKE_MAX, s.awake + 1), awakeDay: today() });
}

export const ready = () => { const s = useApp.getState(); return !s.evolved && s.awake >= AWAKE_MAX; };

/** The evolution itself: Lumi becomes the guardian, who joins the roster and becomes active. */
export function evolve() {
  const s = useApp.getState();
  const g: Guardian = s.guardian;
  s.set({
    evolved: true,
    active: g,
    companions: s.companions.includes(g) ? s.companions : [...s.companions, g],
    bond: { ...s.bond, [g]: Math.max(s.bond[g] ?? 0, s.bond.lumi ?? 0) },
  });
}

/** Extra poke lines while Lumi wears a guardian's trace. */
const TRACE_POKES: Record<Guardian, [string, string][]> = {
  kiri: [['咦，我身后怎么有条尾巴？', 'Huh, why do I have a tail?'], ['耳朵痒痒的……像狐狸一样。', 'My ears tingle… like a fox.']],
  van: [['头顶那圈光，好像有人在等它回来。', 'The ring of light above me… someone is waiting for it.'], ['我的手臂变得好结实！', 'My arms feel so sturdy!']],
  dina: [['背上长出小刺了！吼～', 'Little spikes on my back! Roar~'], ['尾巴甩一甩，好想跑起来。', 'My tail swishes. I want to run.']],
};

export const GUARDIAN_HINT: Record<Guardian, [string, string]> = {
  kiri: ['一对狐耳和一条尾巴', 'fox ears and a tail'],
  van: ['头顶的光环和一双机械手臂', 'a halo and two mechanical arms'],
  dina: ['背上的小刺和一条恐龙尾巴', 'little back spikes and a dino tail'],
};
