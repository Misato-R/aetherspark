import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { addBond, level, say } from './bond';
import type { CompanionId } from './lore';
import { api, ApiError } from './net';
import { now, todayMinutes, useApp, type Guardian, type Social } from './store';

/**
 * Accounts, cloud save and friends, against the local server (net.ts).
 *
 * What leaves the phone: progress (companions, Spark, materials, bond, sessions, story traces) so it can be restored
 * after signing in again, and a small public card friends can see. What never leaves: memories, the behaviour log,
 * the intervention decisions and chat. The password is sent once to sign in and is not kept on the phone.
 */
type S = ReturnType<typeof useApp.getState>;

const SAVED = ['answers', 'awakened', 'firstQuest', 'companions', 'active', 'sparks', 'features', 'display', 'living', 'guardian', 'awake', 'awakeDay',
  'evolved', 'bond', 'mats', 'islets', 'repaired', 'relics', 'curios', 'traces', 'traceDay', 'tourDone', 'tips', 'prologueSeen'] as const;

/** What a friend may see. */
export type Pub = {
  active: CompanionId; guardian: Guardian; evolved: boolean; companions: CompanionId[];
  lvl: number; today: number; week: number; sparks: number; mats: { wood: number; stone: number };
  houses?: number; line?: [string, string];
};
export type Friend = { id: number; nickname: string; code: string; demo: boolean; pub: Partial<Pub>; at?: number };
type User = { id: number; nickname: string; email: string; code: string };

function progressOf(s: S) {
  const out: Record<string, unknown> = { sessions: s.sessions.slice(-150) };
  for (const k of SAVED) out[k] = s[k];
  return out;
}
function pubOf(s: S): Pub {
  const weekAgo = now() - 7 * 86400_000;
  return {
    active: s.active, guardian: s.guardian, evolved: s.evolved, companions: s.companions,
    lvl: level(s.bond[s.active]), today: todayMinutes(s.sessions),
    week: s.sessions.filter((x) => new Date(x.at).getTime() > weekAgo).reduce((a, x) => a + x.minutes, 0),
    sparks: s.sparks, mats: s.mats,
  };
}

const account = (u: User) => ({ nickname: u.nickname, email: u.email, guest: false, createdAt: new Date().toISOString() });

/** New account: this phone's progress becomes the first cloud save. */
export async function signUp(email: string, password: string, nickname: string) {
  const r = await api<{ token: string; user: User }>('POST', '/api/register', { email, password, nickname }, '');
  useApp.getState().set({ auth: { token: r.token, id: r.user.id, code: r.user.code }, account: account(r.user) });
  await push(true);
}

/** Existing account: the cloud save replaces this phone's progress. Returns true when a finished onboarding came back. */
export async function signIn(email: string, password: string): Promise<boolean> {
  const r = await api<{ token: string; user: User }>('POST', '/api/login', { email, password }, '');
  // Read the save before `auth` is set, so the auto-save below cannot overwrite it with this phone's state.
  const st = await api<{ progress: Partial<S> | null }>('GET', '/api/state', undefined, r.token);
  const p = st.progress && Object.keys(st.progress).length ? st.progress : {};
  useApp.getState().set({ ...p, auth: { token: r.token, id: r.user.id, code: r.user.code }, account: account(r.user), syncedAt: Date.now() });
  return !!p.awakened;
}

/** Signing out keeps what is on the phone and goes back to guest. */
export function signOut() {
  const s = useApp.getState();
  s.set({ auth: undefined, feed: [], syncedAt: 0, account: s.account ? { ...s.account, guest: true, email: undefined } : undefined });
}

let lastPushed = '';
export async function push(force = false): Promise<boolean> {
  const s = useApp.getState();
  if (!s.auth || s.demo) return false; // demo scenes never overwrite the real cloud save
  const payload = JSON.stringify({ progress: progressOf(s), pub: pubOf(s) });
  if (!force && payload === lastPushed) return true;
  try {
    await api('PUT', '/api/state', JSON.parse(payload));
    lastPushed = payload;
    useApp.getState().set({ syncedAt: Date.now() });
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.code === 401) signOut(); // the server forgot this session (e.g. its data was reset)
    return false;
  }
}

// ---- friends ----
export const friends = () => api<Friend[]>('GET', '/api/friends');
export const addFriend = (code: string) => api<{ friend: { id: number; nickname: string } }>('POST', '/api/friends', { code });
export const cheer = (id: number) => api('POST', `/api/friends/${id}/cheer`, { companion: useApp.getState().active });
export const visit = (id: number) => api<{ nickname: string; pub: Partial<Pub> }>('POST', `/api/friends/${id}/visit`);
/** Give one of your own materials. The server allows one gift per friend per day. */
export async function gift(id: number, item: 'wood' | 'stone') {
  const s = useApp.getState();
  if (s.mats[item] < 1) throw new ApiError(400, 'none');
  await api('POST', `/api/friends/${id}/gift`, { item });
  const m = useApp.getState().mats;
  useApp.getState().set({ mats: { ...m, [item]: m[item] - 1 } });
}

const MAT: Record<'wood' | 'stone', [string, string]> = { wood: ['一捆木材', 'a bundle of wood'], stone: ['一块石头', 'a stone'] };
export function socialText(e: Social, zh: boolean): string {
  const it = MAT[e.item ?? 'wood'][zh ? 0 : 1];
  if (e.kind === 'cheer') return zh ? `${e.from}${e.back ? '也' : ''}给你打气了！` : `${e.from} cheered ${e.back ? 'back' : 'you on'}!`;
  if (e.kind === 'gift') return zh ? `${e.from}${e.back ? '回送' : '送来'}了${it}。` : `${e.from} sent ${e.back ? 'back ' : ''}${it}.`;
  if (e.kind === 'visit') return zh ? `${e.from}来你的小岛串门了。` : `${e.from} visited your island.`;
  return zh ? `${e.from}加你为好友了。` : `${e.from} added you as a friend.`;
}

/** What friends did since the last look: apply gifts, a bond point for a cheer, and let the companion say it. */
export async function checkInbox() {
  if (!useApp.getState().auth) return;
  let events: Social[];
  try { events = await api<Social[]>('GET', '/api/inbox'); } catch { return; }
  if (!events.length) return;
  const zh = useApp.getState().lang === 'zh';
  for (const e of events) {
    const s = useApp.getState();
    if (e.kind === 'gift') s.set({ mats: { ...s.mats, [e.item ?? 'wood']: s.mats[e.item ?? 'wood'] + 1 } });
    if (e.kind === 'cheer') addBond(s.active, 1, zh);
  }
  const s = useApp.getState();
  s.set({ feed: [...events].reverse().concat(s.feed).slice(0, 20) });
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  say(socialText(events[events.length - 1], zh)); // shows on the companion page and on the watch
}

/** Mounted once at the root: saves progress shortly after it changes and looks at the inbox while the app is open. */
export function useCloud() {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const off = useApp.subscribe((s, prev) => {
      if (!s.auth) return;
      if (s.auth === prev.auth && s.sessions === prev.sessions && SAVED.every((k) => s[k] === prev[k])) return;
      clearTimeout(t);
      t = setTimeout(() => { push(); }, 2500);
    });
    const poll = setInterval(() => { if (AppState.currentState === 'active') checkInbox(); }, 8000);
    checkInbox();
    return () => { off(); clearTimeout(t); clearInterval(poll); };
  }, []);
}
