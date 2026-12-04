import * as Haptics from 'expo-haptics';
import { say } from '../bond';
import { now, useApp, type ArItem, type ArKind, type Sense } from '../store';
import { dayKey, record } from './log';
import { onActivity, plan } from './quests';

/**
 * AR find. During a walk the watch "senses" something nearby (buzz + a prompt); the user can lift the phone and look
 * around through the camera. Items sit at fixed directions around them; the companion stands in the view, points the
 * way and reacts. If today's story trace is still out there it is sealed: three glyphs around the user must be tapped
 * in the order the companion's riddle gives. At most once a day, never required.
 */
export const GLYPHS = ['moon', 'star', 'sun'] as const;
export type Glyph = (typeof GLYPHS)[number];
export const GLYPH_ART: Record<Glyph, string> = { moon: '☾', star: '✦', sun: '☀' };

export const REWARD: Record<Exclude<ArKind, 'seal'>, { zh: string; en: string; give: () => void }> = {
  wood: { zh: '一捆木材', en: 'a bundle of wood', give: () => { const s = useApp.getState(); s.set({ mats: { ...s.mats, wood: s.mats.wood + 1 } }); } },
  stone: { zh: '一块石头', en: 'a stone', give: () => { const s = useApp.getState(); s.set({ mats: { ...s.mats, stone: s.mats.stone + 1 } }); } },
  spark: { zh: '一团以太（+5 Spark）', en: 'a wisp of aether (+5 Spark)', give: () => { const s = useApp.getState(); s.set({ sparks: s.sparks + 5 }); } },
};

function makeSense(): Sense {
  const p = plan();
  const items: ArItem[] = [
    { id: 'w', kind: 'wood', yaw: 65, y: 0.1 },
    { id: 's', kind: 'stone', yaw: -105, y: 0.18 },
    { id: 'a', kind: 'spark', yaw: 125, y: -0.12 },
  ];
  const seal = p && p.state === 'open' ? { g: p.g, ch: p.ch } : undefined;
  if (seal) items.push({ id: 'seal', kind: 'seal', yaw: -25, y: 0 });
  return { at: now(), items, seal };
}

/** Called while a session runs. Fires once a day after a couple of minutes of moving. */
export function maybeSense(minutes: number) {
  const s = useApp.getState();
  if (minutes < 2 || s.sense || s.senseDay === dayKey(now())) return;
  fire();
}

/** The sense itself (also the demo trigger). */
export function fire() {
  const s = useApp.getState();
  const zh = s.lang === 'zh';
  s.set({ sense: makeSense(), senseDay: dayKey(now()) });
  record('sense', 'ar');
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  say(zh ? `等等……附近有东西在发光。举起手机看看？` : `Wait… something is glowing nearby. Lift your phone and look?`);
}

export function dismissSense() { useApp.getState().set({ sense: undefined }); }

export function collect(id: string, zh: boolean): string {
  const s = useApp.getState();
  const se = s.sense;
  if (!se) return '';
  const it = se.items.find((x) => x.id === id);
  if (!it || it.got || it.kind === 'seal') return '';
  REWARD[it.kind].give();
  s.set({ sense: { ...se, items: se.items.map((x) => (x.id === id ? { ...x, got: true } : x)) } });
  record('ar', it.kind);
  return zh ? REWARD[it.kind].zh : REWARD[it.kind].en;
}

/** The seal is broken: the trace is found (counts like going on purpose). */
export function breakSeal(zh: boolean) {
  const s = useApp.getState();
  const se = s.sense;
  if (!se?.seal) return undefined;
  s.set({ sense: { ...se, items: se.items.map((x) => (x.kind === 'seal' ? { ...x, got: true } : x)) } });
  record('ar', 'seal');
  return onActivity(0, zh, true);
}

export function finishSense() {
  const s = useApp.getState();
  if (s.sense) s.set({ sense: undefined });
}
