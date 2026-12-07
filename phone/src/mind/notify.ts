import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { creditAwake } from '../bond';
import { COMPANIONS } from '../lore';
import { now, useApp, type Decision } from '../store';
import { logDecision, nextFire } from './engine';
import { record } from './log';

/**
 * Real system notifications for the engine's decisions, with the three V4 answers as buttons.
 * Only ONE nudge is ever scheduled: the next one the engine would choose. Every answer, open and session re-plans it,
 * so the schedule always follows what the companion has just learned.
 */
const CAT = 'nudge';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let ready = '';
async function setup() {
  const lang = useApp.getState().lang;
  if (ready === lang) return; // the channel name and the answer buttons follow the app language
  ready = lang;
  const zh = lang === 'zh';
  // eslint-disable-next-line import/namespace -- enum re-exported by expo-notifications
  await Notifications.setNotificationChannelAsync(CAT, { name: zh ? '伙伴提醒' : 'Companion nudges', importance: Notifications.AndroidImportance.HIGH, vibrationPattern: [0, 120, 80, 160] });
  await Notifications.setNotificationCategoryAsync(CAT, [
    { identifier: 'yes', buttonTitle: zh ? '好' : 'Okay', options: { opensAppToForeground: true } },
    { identifier: 'later', buttonTitle: zh ? '等一下' : 'Later', options: { opensAppToForeground: false } },
    { identifier: 'no', buttonTitle: zh ? '今天不了' : 'Not today', options: { opensAppToForeground: false } },
  ]);
  const p = await Notifications.getPermissionsAsync();
  if (!p.granted) await Notifications.requestPermissionsAsync();
}

function content(d: Decision): Notifications.NotificationContentInput {
  const s = useApp.getState();
  const zh = s.lang === 'zh';
  const c = COMPANIONS[s.active];
  return {
    title: c.name[zh ? 0 : 1],
    body: d.text[zh ? 0 : 1],
    subtitle: d.why[0]?.[zh ? 0 : 1],
    categoryIdentifier: CAT,
    data: { kind: d.kind ?? 'walk', minutes: d.minutes ?? 10, at: d.at, act: d.act, why: d.why.map((w) => w[zh ? 0 : 1]).join(' · ') },
  };
}

/** Plan the next nudge and replace whatever was scheduled. */
export async function reschedule() {
  try {
    await setup();
    const s = useApp.getState();
    if (s.scheduled) await Notifications.cancelScheduledNotificationAsync(s.scheduled.id).catch(() => {});
    const d = nextFire(now());
    if (!d) { s.set({ scheduled: undefined }); return; }
    const realAt = d.at - s.clockShift;
    const id = await Notifications.scheduleNotificationAsync({
      content: content(d),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Math.max(realAt, Date.now() + 2000)), channelId: CAT },
    });
    useApp.getState().set({ scheduled: { id, at: d.at } });
    logDecision({ ...d, channel: 'plan' });
  } catch {
    // notifications unavailable (e.g. permission refused): the in-app nudge still works
  }
}

/** Demo: show the next planned nudge in a few seconds instead of waiting for its time. */
export async function previewNext(): Promise<Decision | undefined> {
  await setup();
  const d = nextFire(now());
  if (!d) return undefined;
  const s = useApp.getState();
  if (s.scheduled) await Notifications.cancelScheduledNotificationAsync(s.scheduled.id).catch(() => {});
  // Move the app clock to the planned moment, so what follows (answers, gaps) happens at that time.
  s.set({ clockShift: s.clockShift + Math.max(0, d.at - now()) });
  const id = await Notifications.scheduleNotificationAsync({
    content: content(d),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 4, channelId: CAT },
  });
  useApp.getState().set({ scheduled: { id, at: d.at } });
  setTimeout(() => toWatch(d), 4000);
  return d;
}

/** Hand a nudge to the watch too, so it buzzes and can be answered on the wrist. */
export function toWatch(d: Decision) {
  if (d.act !== 'nudge' && d.act !== 'care') return;
  useApp.getState().set({ pendingNudge: { text: d.text, why: d.why, kind: d.kind ?? 'walk', minutes: d.minutes ?? 10, at: d.at } });
}

/** When a scheduled nudge has gone off, count it once (it may have fired while the app was closed). */
function markFired() {
  const s = useApp.getState();
  if (s.scheduled && s.scheduled.at <= now()) {
    if (!s.events.some((e) => e.k === 'nudge' && e.t === s.scheduled!.at)) {
      s.set({ events: [...s.events, { t: s.scheduled.at, k: 'nudge' as const, v: 'notif', src: 'notif' as const }].sort((a, b) => a.t - b.t) });
    }
    s.set({ scheduled: undefined });
  }
}

/** Mount once in the root layout. */
export function useNudges() {
  useEffect(() => {
    markFired();
    record('open');
    reschedule();
    const recv = Notifications.addNotificationReceivedListener((n) => {
      markFired();
      const data = n.request.content.data as { kind?: 'walk' | 'stretch'; minutes?: number; at?: number };
      const zh = useApp.getState().lang === 'zh';
      const body = n.request.content.body ?? '';
      if (!useApp.getState().pendingNudge) useApp.getState().set({ pendingNudge: { text: zh ? [body, body] : [body, body], why: [], kind: data.kind ?? 'walk', minutes: data.minutes ?? 10, at: data.at ?? now() } });
    });
    const resp = Notifications.addNotificationResponseReceivedListener((r) => {
      markFired();
      const a = r.actionIdentifier;
      const data = r.notification.request.content.data as { kind?: string; minutes?: number };
      Notifications.dismissNotificationAsync(r.notification.request.identifier).catch(() => {});
      if (a === 'yes' || a === 'later' || a === 'no') { creditAwake(); useApp.getState().set({ pendingNudge: undefined }); } // answering at all counts (V4)
      if (a === 'yes') {
        record('answer', 'yes', undefined, 'notif');
        if (useApp.getState().awakened) router.push({ pathname: '/session', params: { kind: data.kind ?? 'walk', minutes: String(data.minutes ?? 10) } });
      } else if (a === 'later') record('answer', 'later', undefined, 'notif');
      else if (a === 'no') record('answer', 'no', undefined, 'notif');
      else record('open', 'notif', undefined, 'notif');
      reschedule();
    });
    return () => { recv.remove(); resp.remove(); };
  }, []);
}
