import { onActivity } from './quests';
import { creditAwake } from '../bond';
import { now, useApp, type Ev, type Memory, type Session } from '../store';
import { DAY, record } from './log';
import { reschedule } from './notify';

/** An answer to a nudge (in the app, the notification or the watch). Answering at all counts towards awakening (V4). */
export function answer(v: 'yes' | 'later' | 'no', src: Ev['src'] = 'phone') {
  record('answer', v, undefined, src);
  useApp.getState().set({ pendingNudge: undefined });
  creditAwake();
  reschedule();
}

export function setBusy(hours: number) {
  useApp.getState().set({ busyUntil: hours > 0 ? now() + hours * 3600e3 : 0 });
  record('busy', hours > 0 ? 'on' : 'off', hours);
  reschedule();
}

/**
 * Demo: two weeks of a believable user, so the presentation can show what the system learns.
 * An evening walker (about 12 minutes), who keeps putting off morning nudges, is always busy on Wednesdays,
 * stretched twice late at night, and mentioned a sore knee and a love of cats in chat. Replaces the local log.
 * For the growth page: they confirmed one of the companion's guesses early on and walked with it enough for bond Lv4.
 */
export function seedDemo() {
  const s = useApp.getState();
  const t0 = now();
  const day0 = new Date(t0); day0.setHours(0, 0, 0, 0);
  const at = (d: number, h: number, m = 0) => day0.getTime() - d * DAY + (h * 60 + m) * 60e3;
  const ev: Ev[] = [];
  const sessions: Session[] = [];
  let r = 7;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  const odd = new Date(at(6, 12)).getDay() === 3 ? 5 : 6;
  for (let d = 14; d >= 1; d--) {
    const wd = new Date(at(d, 12)).getDay();
    ev.push({ t: at(d, 8, 40), k: 'open', src: 'demo' });
    ev.push({ t: at(d, 9, 30), k: 'nudge', v: 'notif', src: 'demo' });
    ev.push({ t: at(d, 9, 32), k: 'answer', v: d <= 3 || rnd() < 0.6 ? 'later' : 'no', src: 'demo' });
    ev.push({ t: at(d, 19, 5), k: 'open', src: 'demo' });
    if (wd === 3) continue; // Wednesdays: opens the app, never moves
    const h = d === odd ? 15 : 19; // one day the walk happened in the afternoon: a day the companion guessed wrong
    ev.push({ t: at(d, h, 30), k: 'nudge', v: 'notif', src: 'demo' });
    ev.push({ t: at(d, h, 31), k: 'answer', v: 'yes', src: 'demo' });
    const min = 10 + Math.round(rnd() * 5);
    ev.push({ t: at(d, h, 32), k: 'start', v: 'walk', n: min, src: 'demo' });
    ev.push({ t: at(d, h, 32 + min), k: 'finish', v: 'walk', n: min, src: d % 3 === 0 ? 'watch' : 'demo' });
    sessions.push({ kind: 'walk', minutes: min, at: new Date(at(d, h, 32)).toISOString(), companion: s.active, sparks: min });
    if (rnd() < 0.5) ev.push({ t: at(d, 19, 50), k: 'poke', src: 'demo' });
    if (d === 9 || d === 5) {
      ev.push({ t: at(d, 22, 10), k: 'finish', v: 'stretch', n: 5, src: 'demo' });
      sessions.push({ kind: 'stretch', minutes: 5, at: new Date(at(d, 22, 10)).toISOString(), companion: s.active, sparks: 5 });
    }
    if (d % 4 === 0) ev.push({ t: at(d, 20, 10), k: 'chat', src: 'demo' });
    if (d % 5 === 0) ev.push({ t: at(d, 20, 15), k: 'explore', src: 'demo' });
  }
  ev.push({ t: Math.min(t0, at(0, 8, 40)), k: 'open', src: 'demo' });
  ev.sort((a, b) => a.t - b.t);
  const mem = (id: string, kind: Memory['kind'], text: [string, string], quote: string, d: number): Memory => ({
    id, kind, text, source: 'chat', at: at(d, 20, 12), status: 'kept',
    why: [`你在聊天里说：「${quote}」`, `You said in chat: "${quote}"`],
  });
  s.set({
    events: ev,
    sessions,
    sparks: sessions.reduce((a, x) => a + x.sparks, 0),
    memories: [
      mem('body:膝盖不太好', 'fact', ['膝盖不太好', 'a sore knee'], '最近膝盖有点不舒服，不想跑步', 12),
      mem('like:猫', 'like', ['喜欢猫', 'likes cats'], '今天路上看到一只橘猫，我超喜欢猫', 8),
    ],
    decisions: [],
    busyUntil: 0,
    // Growth (mind/growth.ts): one guess was confirmed early on (and has come true since); the rest wait to be answered live.
    know: { slot: { v: 'evening', at: at(10, 20), ok: true } },
    stageSeen: {},
    bond: { ...s.bond, [s.active]: Math.max(s.bond[s.active] ?? 0, 40) },
  });
  reschedule();
}

/** Demo: move the app clock forward. */
export function jump(hours: number) {
  const s = useApp.getState();
  s.set({ clockShift: s.clockShift + hours * 3600e3 });
  reschedule();
}
export function resetClock() { useApp.getState().set({ clockShift: 0 }); reschedule(); }

/**
 * "记一笔": log something done without the timer (test: two testers did not know what logging did, so it now
 * says exactly what changed). Counts like a finished session.
 */
export function logActivity(kind: 'walk' | 'stretch' | 'free', minutes: number) {
  const s = useApp.getState();
  const got = Math.max(1, Math.min(20, minutes));
  const before = s.sparks;
  s.set({ sparks: s.sparks + got, sessions: [...s.sessions, { kind, minutes, at: new Date(now()).toISOString(), companion: s.active, sparks: got }] });
  record('finish', kind, minutes, 'phone');
  const awakeUp = creditAwake();
  reschedule();
  const trace = onActivity(minutes, s.lang === 'zh');
  return { got, before, awakeUp, awake: useApp.getState().awake, trace };
}
