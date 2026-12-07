import AsyncStorage from '@react-native-async-storage/async-storage';
import { ORDER, type CompanionId } from '../lore';
import { now, useApp, type Ev, type Guardian, type Memory, type Session } from '../store';
import { seedDemo } from './act';
import * as adventure from './adventure';
import { DAY } from './log';
import { previewNext, reschedule } from './notify';
import { TRACES } from './quests';

/**
 * Demo scenes for the presentation (Me page, bottom). A scene only writes state; everything shown afterwards is worked
 * out by the same rules a real user gets. Before the first scene the current progress is copied aside, and
 * "restore" puts it back. While a scene is loaded (`demo` is set) nothing is pushed to the cloud save.
 */
const BACKUP = 'aetherspark-demo-backup';
type S = ReturnType<typeof useApp.getState>;

const data = (s: S) => Object.fromEntries(Object.entries(s).filter(([k, v]) => typeof v !== 'function' && k !== 'live'));

async function keep() {
  if (await AsyncStorage.getItem(BACKUP)) return; // the first copy is the real one
  await AsyncStorage.setItem(BACKUP, JSON.stringify(data(useApp.getState())));
}

/** Put back what was there before the first scene. Returns false if there was nothing to restore. */
export async function restore(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(BACKUP);
  if (!raw) return false;
  useApp.setState({ ...JSON.parse(raw), demo: undefined, live: undefined });
  await AsyncStorage.removeItem(BACKUP);
  reschedule();
  return true;
}

const others = (g: Guardian) => (ORDER.filter((id) => id !== 'lumi' && id !== g) as Guardian[]);
const fresh = { traceDay: '', traceSkip: '', pendingStory: undefined, adv: undefined, advSkip: [], sense: undefined, senseDay: '', pendingNudge: undefined, line: undefined, busyUntil: 0, pauseUntil: 0, remindOff: false };
/** Move the app clock so that "now" is today at this hour. */
const clockTo = (h: number, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime() - Date.now(); };

// ------------------------------------------------------------------ two invented users
export type Persona = {
  id: 'a' | 'b'; name: [string, string]; guardian: Guardian;
  hour: number; mins: [number, number]; morning: 'later' | 'yes'; chatEvery: number;
  moveTime: 'morning' | 'evening'; nudge: 'less' | 'more';
  mem: { id: string; kind: Memory['kind']; text: [string, string]; quote: string }[];
  clock: [number, number];
};
export const PERSONAS: Record<'a' | 'b', Persona> = {
  // A: moves in the evening for a few minutes, puts mornings off, has a sore knee, likes walking by water
  a: {
    id: 'a', name: ['小安', 'An'], guardian: 'kiri', hour: 18, mins: [7, 9], morning: 'later', chatEvery: 5,
    moveTime: 'evening', nudge: 'less',
    mem: [
      { id: 'body:膝盖不太好', kind: 'fact', text: ['膝盖不太好', 'a sore knee'], quote: '最近膝盖有点不舒服，不想走太久' },
      { id: 'like:在水边走', kind: 'like', text: ['喜欢在水边走', 'likes walking by the water'], quote: '我喜欢在水边慢慢走，很安静' },
    ],
    clock: [18, 10],
  },
  // B: moves in the morning for twenty minutes, says yes to almost everything, chats a lot, likes painting and photos
  b: {
    id: 'b', name: ['小贝', 'Bea'], guardian: 'dina', hour: 8, mins: [18, 22], morning: 'yes', chatEvery: 1,
    moveTime: 'morning', nudge: 'more',
    mem: [
      { id: 'like:画画和拍照', kind: 'like', text: ['喜欢画画和拍照', 'likes painting and taking photos'], quote: '周末我一般去画画，路上喜欢拍照' },
    ],
    clock: [8, 30],
  },
};

function history(p: Persona, active: CompanionId, t0: number) {
  const day0 = new Date(t0); day0.setHours(0, 0, 0, 0);
  const at = (d: number, h: number, m = 0) => day0.getTime() - d * DAY + (h * 60 + m) * 60e3;
  const ev: Ev[] = [], sessions: Session[] = [];
  let r = p.id === 'a' ? 7 : 19;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  for (let d = 14; d >= 1; d--) {
    ev.push({ t: at(d, 7, 40), k: 'open', src: 'demo' });
    if (p.morning === 'later') { // a morning nudge that keeps being put off
      ev.push({ t: at(d, 9, 30), k: 'nudge', v: 'notif', src: 'demo' });
      ev.push({ t: at(d, 9, 32), k: 'answer', v: rnd() < 0.75 ? 'later' : 'no', src: 'demo' });
    }
    if (p.id === 'a' && d % 6 === 0) continue; // A skips a day now and then
    ev.push({ t: at(d, p.hour, 5), k: 'nudge', v: 'notif', src: 'demo' });
    ev.push({ t: at(d, p.hour, 6), k: 'answer', v: 'yes', src: 'demo' });
    const min = p.mins[0] + Math.round(rnd() * (p.mins[1] - p.mins[0]));
    ev.push({ t: at(d, p.hour, 8), k: 'start', v: 'walk', n: min, src: 'demo' });
    ev.push({ t: at(d, p.hour, 8 + min), k: 'finish', v: 'walk', n: min, src: d % 3 === 0 ? 'watch' : 'demo' });
    sessions.push({ kind: 'walk', minutes: min, at: new Date(at(d, p.hour, 8)).toISOString(), companion: active, sparks: Math.min(20, min) });
    if (d % p.chatEvery === 0) ev.push({ t: at(d, 20, 10), k: 'chat', src: 'demo' });
    if (rnd() < 0.4) ev.push({ t: at(d, 20, 30), k: 'poke', src: 'demo' });
  }
  ev.sort((x, y) => x.t - y.t);
  const memories: Memory[] = p.mem.map((m, i) => ({
    id: m.id, kind: m.kind, text: m.text, source: 'chat', at: at(11 - i * 3, 20, 12), status: 'kept',
    why: [`你在聊天里说：「${m.quote}」`, `You said in chat: "${m.quote}"`],
  }));
  return { ev, sessions, memories, at };
}

/** A complete, believable user: works on a phone that has never been set up, too. */
export async function loadPersona(id: 'a' | 'b') {
  await keep();
  const p = PERSONAS[id];
  const s = useApp.getState();
  const clockShift = clockTo(...p.clock);
  const { ev, sessions, memories, at } = history(p, p.guardian, Date.now() + clockShift);
  s.set({
    ...fresh,
    demo: `persona-${id}`,
    clockShift,
    account: s.auth ? s.account : { nickname: p.name[s.lang === 'zh' ? 0 : 1], guest: true, createdAt: new Date().toISOString() },
    prologueSeen: true, awakened: true, firstQuest: 'done', tourDone: true,
    answers: { moveTime: p.moveTime, nudge: p.nudge, play: 'both' },
    features: { explore: true, home: true },
    guardian: p.guardian, evolved: true, awake: 7, companions: ['lumi', p.guardian], active: p.guardian,
    bond: { [p.guardian]: 40 },
    events: ev, sessions, memories, decisions: [],
    sparks: sessions.reduce((a, x) => a + x.sparks, 0), mats: { wood: 6, stone: 4 },
    traces: {}, relics: [], curios: [], repaired: [], islets: 0,
    know: { slot: { v: p.moveTime, at: at(10, 20), ok: true } }, stageSeen: {},
    week: undefined, meals: undefined,
  });
  reschedule();
}

// ------------------------------------------------------------------ scenes on the current user
export type SceneId = 'evolve' | 'return' | 'all' | 'weeks' | 'nudge' | 'idle' | 'goal' | 'rich' | 'day1';

export async function scene(id: SceneId) {
  await keep();
  const s = useApp.getState();
  const g = s.guardian;
  const mark = { demo: id };
  if (id === 'evolve') {
    s.set({ ...fresh, ...mark, evolved: false, awake: 6, awakeDay: '', active: 'lumi', companions: s.companions.filter((c) => c !== g) });
  } else if (id === 'return') {
    const next = others(g)[0];
    s.set({ ...fresh, ...mark, evolved: true, awake: 7, active: g, companions: ['lumi', g], traces: { [next]: TRACES - 1 } });
  } else if (id === 'all') {
    s.set({ ...fresh, ...mark, evolved: true, awake: 7, active: g, companions: [...ORDER], traces: Object.fromEntries(others(g).map((x) => [x, TRACES])), bond: { ...s.bond, [g]: Math.max(s.bond[g] ?? 0, 40) }, repaired: [], mats: { wood: Math.max(s.mats.wood, 12), stone: Math.max(s.mats.stone, 12) } });
  } else if (id === 'weeks') {
    s.set({ ...fresh, ...mark });
    seedDemo();
  } else if (id === 'nudge') {
    s.set({ ...mark, busyUntil: 0, pauseUntil: 0, remindOff: false, pendingNudge: undefined });
    if (!useApp.getState().sessions.length) seedDemo();
    await previewNext();
  } else if (id === 'idle') {
    s.set({ ...fresh, ...mark });
    seedDemo(); // two weeks of history ending yesterday...
    const st = useApp.getState();
    st.set({ clockShift: st.clockShift + 5 * DAY }); // ...then five quiet days
  } else if (id === 'goal') {
    s.set({ ...fresh, ...mark });
    const a = adventure.today();
    useApp.getState().set({ adv: { ...a, phase: 'walk', pos: Math.max(0, a.len - 12), stops: a.stops.map((x) => (x.kind === 'goal' ? x : { ...x, done: 'skip' as const })) } });
  } else if (id === 'rich') {
    s.set({ ...mark, sparks: Math.max(s.sparks, 300), mats: { wood: Math.max(s.mats.wood, 40), stone: Math.max(s.mats.stone, 40) } });
  } else if (id === 'day1') {
    s.set({
      ...fresh, ...mark, clockShift: 0, evolved: false, awake: 0, awakeDay: '', active: 'lumi', companions: ['lumi'], bond: {},
      sessions: [], events: [], memories: [], decisions: [], sparks: 0, mats: { wood: 0, stone: 0 }, traces: {}, relics: [], curios: [],
      repaired: [], islets: 0, know: {}, stageSeen: {}, week: undefined, meals: undefined, firstQuest: 'none', tips: {}, tourDone: false,
    });
  }
  if (id !== 'nudge') reschedule();
  void now;
}
