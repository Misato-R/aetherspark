import { nOf } from '../plural';
import { SERVER } from '../net';
import { nowDate, useApp, type Session } from '../store';

/**
 * The week plan, for real (ported from the Unity version, LumiAppWeek.cs). Two ways to make it:
 *   I plan it          the user taps a day and decides what, when and how long (or rest / nothing)
 *   companion plans it  the companion looks at what the app really knows (the last 7 days of activity, the time of day
 *                       the user said suits them, the forecast) and PROPOSES a week. Every day says why, and nothing is
 *                       applied until the user accepts. With the AI server up the proposal is written by AI; otherwise
 *                       it comes from the same rules, and the card says which.
 * The plan is kept per week. "Next activity" is read from it; -5 / +5 minutes, postpone and rest-today change it.
 */
export type Kind = 'move' | 'light' | 'rest' | '';
export type WDay = { kind: Kind; act: number; mins: number; time: string; pal?: boolean; why?: [string, string] };
export type Week = { weekId: string; mode: 'me' | 'pal'; src?: 'pal'; ai?: boolean; sum?: [string, string]; days: WDay[] };
/** Today's weather and the days ahead for the user's city (Open-Meteo, no key; city-level position only). */
export type Wx = { at: number; city: string; lat: number; lon: number; temp: number; code: number; feels?: number; wind?: number; humid?: number; daily: { code: number; max: number; min: number; rain?: number; uv?: number; rise?: string; set?: string }[] };

export const BUILT_IN: [string, string][] = [['散步', 'Walk'], ['拉伸', 'Stretch'], ['有氧', 'Cardio'], ['力量训练', 'Strength']];
export const TIMES = ['7:30', '12:30', '18:30', '20:30'];
export const DAY_SHORT: [string, string][] = [['一', 'Mo'], ['二', 'Tu'], ['三', 'We'], ['四', 'Th'], ['五', 'Fr'], ['六', 'Sa'], ['日', 'Su']];
export const DAY_NAMES: [string, string][] = [['周一', 'Mon'], ['周二', 'Tue'], ['周三', 'Wed'], ['周四', 'Thu'], ['周五', 'Fri'], ['周六', 'Sat'], ['周日', 'Sun']];
const DEFAULT_CITY = { city: 'Birmingham', lat: 52.48, lon: -1.9 };

const blank = (): WDay => ({ kind: '', act: 0, mins: 20, time: '18:30' });
export const todayIdx = () => (nowDate().getDay() + 6) % 7;
/** The date of a day of this week (0 = Monday). */
export function dayDate(i: number) { const d = nowDate(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i - todayIdx()); return d; }
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const weekId = () => ymd(dayDate(0));
/** Month/day in Chinese, day/month in English (the same order as the data page). */
export const shortDate = (i: number, en = useApp.getState().lang === 'en') => { const d = dayDate(i); return en ? `${d.getDate()}/${d.getMonth() + 1}` : `${d.getMonth() + 1}/${d.getDate()}`; };

/** All activities: the four built in, then the ones the user added. */
export function acts(mine: string[] = useApp.getState().acts): [string, string][] { return [...BUILT_IN, ...mine.map((a) => [a, a] as [string, string])]; }
export function actName(i: number): [string, string] { const a = acts(); return a[i] ?? a[0]; }
/** The kind of session the timer runs for an activity. */
export const sessionKind = (act: number): Session['kind'] => (act === 0 ? 'walk' : act === 1 ? 'stretch' : 'free');

/** This week's plan; a new week starts empty (and keeps the way the user likes to plan). */
export function getWeek(w: Week | undefined = useApp.getState().week): Week {
  if (w && w.weekId === weekId() && w.days?.length === 7) return w;
  return { weekId: weekId(), mode: w?.mode ?? 'pal', days: [0, 1, 2, 3, 4, 5, 6].map(blank) };
}
export function saveWeek(w: Week) { useApp.getState().set({ week: { ...w, days: w.days.map((d) => ({ ...d })) } }); }

/** Days of this week on which the user really moved (from finished sessions). */
export function doneDays(sessions: Session[]): boolean[] {
  const keys = [0, 1, 2, 3, 4, 5, 6].map((i) => dayDate(i).toDateString());
  const out = keys.map(() => false);
  for (const s of sessions) { const i = keys.indexOf(new Date(s.at).toDateString()); if (i >= 0) out[i] = true; }
  return out;
}
/** The next planned session from today on that has not been done yet. */
export function nextSession(w: Week, done: boolean[]): { i: number; d: WDay } | null {
  for (let i = todayIdx(); i < 7; i++) if ((w.days[i].kind === 'move' || w.days[i].kind === 'light') && !done[i]) return { i, d: w.days[i] };
  return null;
}

/* ---------- weather ---------- */

/** Words for a WMO weather code. */
export function wxWord(code: number): [string, string] {
  if (code >= 95) return ['雷暴', 'Thunderstorm'];
  if (code >= 71 && code <= 77) return ['下雪', 'Snow'];
  if (code >= 85 && code <= 86) return ['阵雪', 'Snow showers'];
  if (code >= 51) return ['有雨', 'Rain'];
  if (code >= 45) return ['有雾', 'Fog'];
  if (code >= 3) return ['阴天', 'Overcast'];
  if (code >= 1) return ['多云', 'Partly cloudy'];
  return ['晴', 'Clear'];
}
/** 0 = fine outdoors, 1 = wet or snowy, 2 = storm or very hot, -1 = no forecast for that day. */
export function outdoor(day: number, wx?: Wx): number {
  const k = day - todayIdx();
  const d = wx?.daily[k];
  if (!d || k < 0) return -1;
  if (d.code >= 95 || d.max >= 32) return 2;
  return d.code >= 51 ? 1 : 0;
}
/** Fetches the weather for the saved city (or the default one). Quietly keeps what there was when anything fails. */
export async function loadWeather(force = false): Promise<void> {
  const st = useApp.getState();
  const old = st.wx;
  if (!force && old && old.feels !== undefined && Date.now() - old.at < 30 * 60e3) return;
  const at = old ?? DEFAULT_CITY;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${at.lat}&longitude=${at.lon}&current=temperature_2m,weather_code,apparent_temperature,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset&timezone=auto&forecast_days=7`;
    const r = await fetch(u, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) return;
    const j = await r.json();
    const daily = (j.daily?.weather_code ?? []).map((c: number, i: number) => ({ code: c, max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]), rain: j.daily.precipitation_probability_max?.[i] ?? undefined, uv: j.daily.uv_index_max?.[i] == null ? undefined : Math.round(j.daily.uv_index_max[i]), rise: j.daily.sunrise?.[i], set: j.daily.sunset?.[i] }));
    st.set({ wx: { at: Date.now(), city: at.city, lat: at.lat, lon: at.lon, temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, feels: Math.round(j.current.apparent_temperature ?? j.current.temperature_2m), wind: Math.round(j.current.wind_speed_10m ?? 0), humid: Math.round(j.current.relative_humidity_2m ?? 0), daily } });
  } catch { /* offline: the card says so */ }
}
/** The user typed a city: look it up (Open-Meteo geocoding) and use it from now on. False when it was not found. */
export async function setCity(name: string, zh: boolean): Promise<boolean> {
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name.trim())}&count=1&language=${zh ? 'zh' : 'en'}`, { signal: AbortSignal.timeout(9000) });
    const g = (await r.json()).results?.[0];
    if (!g) return false;
    const old = useApp.getState().wx;
    useApp.getState().set({ wx: { at: 0, temp: old?.temp ?? 0, code: old?.code ?? 0, daily: [], city: g.name, lat: g.latitude, lon: g.longitude } });
    await loadWeather(true);
    return true;
  } catch { return false; }
}

/* ---------- the companion's suggestion ---------- */

/** What the suggestion is based on: the last 7 days of finished sessions, and the time of day the user said suits them. */
export function basis() {
  const st = useApp.getState();
  const from = nowDate().getTime() - 7 * 864e5;
  const recent = st.sessions.filter((s) => new Date(s.at).getTime() >= from);
  const mins = recent.reduce((a, s) => a + s.minutes, 0);
  const pref = st.answers.moveTime ?? 'any';
  const time = pref === 'morning' ? '7:30' : pref === 'noon' ? '12:30' : '18:30';
  const prefWord: [string, string] = pref === 'morning' ? ['早上', 'mornings'] : pref === 'noon' ? ['中午', 'midday'] : pref === 'evening' ? ['傍晚', 'evenings'] : ['没有固定时间', 'no fixed time'];
  return { mins, count: recent.length, time, pref, prefWord };
}

/** A time for a session today: the one asked for when it is still ahead, otherwise the next usual slot (or in half an hour). */
function laterToday(time: string): string {
  const d = nowDate(), cur = d.getHours() * 60 + d.getMinutes();
  const mins = (t: string) => Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]);
  if (mins(time) > cur + 10) return time;
  const slot = TIMES.find((t) => mins(t) > cur + 10);
  if (slot) return slot;
  const m = Math.min(23 * 60 + 30, Math.ceil((cur + 30) / 30) * 30);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** The rule-based week: a few sessions on every other day, indoors when the forecast is bad, Sunday off. */
export function ruleWeek(variant: number): Week {
  const { mins: active, count, time, prefWord } = basis();
  const wx = useApp.getState().wx;
  const today = todayIdx();
  const o: Week = { weekId: weekId(), mode: 'pal', src: 'pal', days: [0, 1, 2, 3, 4, 5, 6].map(blank) };
  const target = active < 30 ? 2 : 3;
  const mins = active >= 150 ? 25 : active >= 60 ? 20 : 15;
  const free: number[] = [];
  for (let i = today; i < 6; i++) free.push(i);
  if (today === 6) free.push(6); // asked on a Sunday: there is still today
  const pick: number[] = [];
  const start = free.length > 0 ? variant % Math.max(1, Math.min(2, free.length)) : 0;
  for (let i = start; i < free.length && pick.length < target; i += 2) pick.push(free[i]);
  for (let i = 0; i < free.length && pick.length < target; i++) if (!pick.includes(free[i]) && !pick.includes(free[i] - 1) && !pick.includes(free[i] + 1)) pick.push(free[i]);
  let n = 0;
  for (const d of pick.sort((a, b) => a - b)) {
    const od = outdoor(d, wx), weekend = d >= 5;
    const day = o.days[d];
    day.pal = true; day.kind = 'move'; day.time = weekend ? '10:00' : time; day.mins = mins + (weekend ? 10 : 0);
    if (od >= 1) {
      day.act = 1; day.mins = Math.min(day.mins, 15);
      day.why = od === 2 ? ['预报有雷暴或高温，改成在家拉伸。', 'Storms or heat are forecast, so stretching at home instead.'] : ['预报有雨雪，安排在家拉伸，一样算数。', 'Rain or snow is forecast, so stretching at home. It counts just the same.'];
    } else {
      day.act = (n + variant) % 3 === 1 ? 2 : 0;
      day.why = [
        (od === 0 ? '预报天气不错，适合出门' : '这天还没有预报，先按平常排') + (day.act === 2 ? '，做点有氧。' : '，散步就好。') + (weekend ? '周末时间宽裕，多 10 分钟。' : ''),
        (od === 0 ? 'The forecast looks fine for going out' : 'No forecast for this day yet, so a usual day') + (day.act === 2 ? ', so a little cardio.' : ', so a walk is enough.') + (weekend ? ' More time at the weekend, so 10 minutes extra.' : ''),
      ];
    }
    n++;
  }
  o.days[today].time = laterToday(o.days[today].time);
  if (o.days[6].kind === '') { const t = o.days[6]; t.pal = true; t.kind = 'rest'; t.why = ['留一天完整休息，休息也算数。', 'One full day of rest. Rest counts too.']; }
  const sessions = o.days.filter((d) => d.kind === 'move').length;
  o.sum = [
    `我看了你最近 7 天的活动（${active} 分钟，${count} 次）、你说方便的时间（${prefWord[0]}）和这几天的天气预报，这周排了 ${sessions} 次运动${active < 30 ? '。最近动得不多，所以从少一点、短一点开始' : ''}。`,
    `I looked at your last 7 days (${active} min in ${nOf(count, 'session')}), the time you said suits you (${prefWord[1]}) and the forecast, and planned ${nOf(sessions, 'session')}${active < 30 ? '. You have not moved much lately, so we start small and short' : ''}.`,
  ];
  return o;
}

/** The same week written by AI through the local server. null when there is no usable answer (the caller keeps the rules). */
export async function aiWeek(variant: number, zh: boolean): Promise<Week | null> {
  const { mins, count, time, prefWord } = basis();
  const wx = useApp.getState().wx;
  const today = todayIdx();
  const names = acts();
  const fc: string[] = [];
  for (let i = today; i < 7; i++) { const od = outdoor(i, wx); const dd = wx?.daily[i - today]; fc.push(`${DAY_NAMES[i][1]}: ${od < 0 || !dd ? 'no forecast' : `${wxWord(dd.code)[1]}, ${dd.min} to ${dd.max} C, ${od === 0 ? 'fine for outdoors' : od === 1 ? 'better indoors' : 'stay indoors'}`}`); }
  const sys = 'You plan one gentle week of everyday movement for the user of a wellness companion app. General wellness only: no medical advice, no calorie or weight targets, nothing strenuous. '
    + 'Reply with JSON only, no other text: {"summary": string, "days": [{"day": 0-6 (0 = Monday), "kind": "move" | "light" | "rest", "act": one of the activity names given, "mins": 5-45 in steps of 5, "time": "H:MM", "why": string}]}. '
    + 'Only include days from today onwards. At most 3 "move" days, never two in a row, at least one "rest" day, "light" means 10 minutes or less. Each "why" is one short plain sentence naming the data it relies on. '
    + `"summary" is one or two sentences in the companion's warm voice saying which data you looked at. Write "summary" and "why" in ${zh ? 'Simplified Chinese, casual and friendly, addressing the user as 你 (never 您)' : 'English'}. Use only the data given; do not invent sleep, heart rate or calendar data. If today is the last day of the week, one short session today is fine and no rest day is needed.`;
  const hm = nowDate();
  const user = `Today is ${DAY_NAMES[today][1]} (day ${today}), the time is ${hm.getHours()}:${String(hm.getMinutes()).padStart(2, '0')} (a session today must be later than this). Activities: ${names.map((a) => a[zh ? 0 : 1]).join(', ')}.\n`
    + `Last 7 days: ${mins} active minutes in ${nOf(count, 'session')}.\nPreferred time of day: ${prefWord[1]} (use ${time} on weekdays unless a day needs otherwise).\n`
    + `Forecast: ${fc.join('; ')}.\nCalendar: not connected.\n${variant > 0 ? 'The user asked for a different version than before: vary the days or activities.\n' : ''}`;
  try {
    const r = await fetch(`${SERVER}/v1/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ max_tokens: 1500, system: sys, messages: [{ role: 'user', content: user }], output_config: { effort: 'low' } }),
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const raw: string = (j.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const ai = JSON.parse(m[0]) as { summary?: string; days?: { day: number; kind: string; act?: string; mins?: number; time?: string; why?: string }[] };
    if (!ai.days?.length) return null;
    const o: Week = { weekId: weekId(), mode: 'pal', src: 'pal', ai: true, days: [0, 1, 2, 3, 4, 5, 6].map(blank) };
    let moves = 0;
    for (const a of ai.days) {
      if (!(a.day >= today && a.day <= 6) || (a.kind !== 'move' && a.kind !== 'light' && a.kind !== 'rest')) continue;
      if (a.kind === 'move' && ++moves > 3) continue;
      const d = o.days[a.day];
      d.pal = true; d.kind = a.kind;
      const ix = names.findIndex((p) => p[0] === a.act || p[1].toLowerCase() === String(a.act ?? '').toLowerCase());
      d.act = ix >= 0 ? ix : a.kind === 'light' ? 1 : 0;
      d.mins = Math.max(5, Math.min(a.kind === 'light' ? 10 : 45, Math.round((a.mins ?? 20) / 5) * 5));
      d.time = /^\d{1,2}:\d{2}$/.test(a.time ?? '') ? a.time! : time;
      const why = (a.why ?? '').trim();
      d.why = [why, why];
    }
    const sum = (ai.summary ?? '').trim();
    o.sum = [sum, sum];
    for (const d of o.days) d.time = d === o.days[today] ? laterToday(d.time) : d.time;
    return o.days.some((d) => d.kind !== '') ? o : null;
  } catch { return null; }
}
