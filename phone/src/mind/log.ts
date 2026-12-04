import { now, useApp, type Ev } from '../store';

/**
 * Layer 1, RECORD: every meaningful thing the user does, with its time, kept only on this device.
 * The log is the single source for the profile (profile.ts); nothing is inferred from anywhere else.
 */
const CAP = 3000;

export function record(k: Ev['k'], v?: string, n?: number, src: Ev['src'] = 'phone') {
  const s = useApp.getState();
  const ev: Ev = { t: now(), k, ...(v !== undefined ? { v } : {}), ...(n !== undefined ? { n } : {}), src };
  const events = s.events.length >= CAP ? [...s.events.slice(-CAP + 1), ev] : [...s.events, ev];
  s.set({ events });
}

/** Parts of the day (V4): morning 7-12, afternoon 12-18, evening 18-23, late night 23-7. */
export type Slot = 'morning' | 'afternoon' | 'evening' | 'night';
export const SLOTS: Slot[] = ['morning', 'afternoon', 'evening', 'night'];
export const SLOT_NAME: Record<Slot, [string, string]> = {
  morning: ['上午', 'in the morning'],
  afternoon: ['下午', 'in the afternoon'],
  evening: ['傍晚和晚上', 'in the evening'],
  night: ['深夜', 'late at night'],
};
/** Where each part of the day starts (hour), used to schedule a nudge inside a slot. */
export const SLOT_HOURS: Record<Slot, [number, number]> = { morning: [7, 12], afternoon: [12, 18], evening: [18, 23], night: [23, 31] };

export function slotOf(t: number): Slot {
  const h = new Date(t).getHours();
  return h >= 7 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : h >= 18 && h < 23 ? 'evening' : 'night';
}

export const DAY = 864e5;
export const dayKey = (t: number) => new Date(t).toDateString();
