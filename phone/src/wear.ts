import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AWAKE_MAX, level, levelProgress, poke, ready } from './bond';
import { answer } from './mind/act';
import { forWatch, gather, here, skipStop } from './mind/adventure';
import { dismissSense } from './mind/sense';
import { COMPANIONS } from './lore';
import { now, todayMinutes, useApp } from './store';

/**
 * Phone <-> watch link (Wear OS Data Layer through modules/lumi-wear).
 * The phone owns the state. It pushes a small JSON on /lumi/state whenever anything the watch shows changes;
 * the watch sends commands on /lumi/cmd: sync, poke, start:walk, start:stretch, pause, resume, finish, end.
 */
import LumiWear from '../modules/lumi-wear';

const Wear: typeof LumiWear | null = LumiWear ?? null;

type Cmd = 'pause' | 'resume' | 'finish' | 'end';
const listeners = new Set<(c: Cmd) => void>();
/** The session screen listens here for the watch's pause / resume / finish / end. */
export function onWatchCmd(fn: (c: Cmd) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function watchState() {
  const s = useApp.getState();
  const zh = s.lang === 'zh';
  const c = COMPANIONS[s.active];
  const art = s.active === 'lumi' ? (s.evolved ? 'lumi' : `lumi_trace_${s.guardian}`) : s.active;
  return {
    id: s.active, name: c.name[zh ? 0 : 1], art, tag: c.tag, zh,
    awake: s.awake, awakeMax: AWAKE_MAX, evolved: s.evolved, ready: ready(),
    lvl: level(s.bond[s.active]), lvlP: levelProgress(s.bond[s.active]),
    line: s.line && (s.live || now() - s.line.at < 30 * 60e3) ? s.line.text : c.hello[zh ? 0 : 1], lineFrom: s.line?.from ?? 'phone', lineAt: s.line?.at ?? 0,
    today: todayMinutes(s.sessions), goal: 10, sparks: s.sparks,
    live: s.live ?? null,
    sense: s.sense && !s.sense.opened ? { at: s.sense.at, seal: !!s.sense.seal } : null,
    adv: forWatch(),
    nudge: s.pendingNudge && !s.live ? { text: s.pendingNudge.text[zh ? 0 : 1], why: s.pendingNudge.why[0]?.[zh ? 0 : 1] ?? '', at: s.pendingNudge.at } : null,
  };
}

let timer: ReturnType<typeof setTimeout> | undefined;
let lastSent = '';
export function pushToWatch(now = false) {
  if (!Wear) return;
  clearTimeout(timer);
  const send = () => {
    const j = JSON.stringify(watchState());
    if (j === lastSent) return;
    lastSent = j;
    Wear!.sendMessage('/lumi/state', j).catch(() => {});
  };
  if (now) send(); else timer = setTimeout(send, 150);
}

/** Mount once in the root layout. */
export function useWearSync() {
  useEffect(() => {
    if (!Wear) return;
    const off = useApp.subscribe(() => pushToWatch());
    const sub = Wear.addListener('onMessage', (m) => {
      if (m.path !== '/lumi/cmd') return;
      const s = useApp.getState();
      const zh = s.lang === 'zh';
      const cmd = m.text.trim();
      if (cmd === 'sync') { lastSent = ''; pushToWatch(true); }
      else if (cmd === 'poke') poke(zh, 'watch');
      else if (cmd === 'ar') { if (s.awakened && s.sense) router.push('/ar'); }
      else if (cmd === 'sense:no') dismissSense();
      else if (cmd === 'adv:gather') { const at = here(); if (at) gather(at.id, 'watch'); }
      else if (cmd === 'adv:skip') { const at = here(); if (at && at.kind !== 'goal') skipStop(at.id); }
      else if (cmd === 'adv:lens') { const at = here(); if (at && at.kind !== 'goal' && at.kind !== 'rest') router.push({ pathname: '/gather', params: { id: at.id } }); }
      else if (cmd.startsWith('answer:')) {
        const v = cmd.slice(7) as 'yes' | 'later' | 'no';
        const n = s.pendingNudge;
        answer(v, 'watch');
        if (v === 'yes' && n && s.awakened && !s.live) router.push({ pathname: '/session', params: { kind: n.kind, minutes: String(n.minutes), from: 'watch' } });
      }
      else if (cmd.startsWith('start:')) {
        if (!s.awakened) return;
        const kind = cmd.slice(6) === 'stretch' ? 'stretch' : 'walk';
        if (s.live) return; // already moving
        router.push({ pathname: '/session', params: { kind, minutes: kind === 'stretch' ? '5' : '10', from: 'watch' } });
      } else if (['pause', 'resume', 'finish', 'end'].includes(cmd)) listeners.forEach((f) => f(cmd as Cmd));
    });
    lastSent = '';
    pushToWatch(true);
    return () => { off(); sub.remove(); };
  }, []);
}

/** Whether a watch is linked right now (checked every few seconds while the screen is shown). */
export function useWatchLinked() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!Wear) return;
    let live = true;
    const check = () => Wear!.getConnectedNodes().then((n) => live && setOn(n.length > 0)).catch(() => live && setOn(false));
    check();
    const t = setInterval(check, 5000);
    return () => { live = false; clearInterval(t); };
  }, []);
  return on;
}
