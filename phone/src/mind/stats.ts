import { nOf } from '../plural';
import { nowDate, useApp, type Session } from '../store';
import { C } from '../theme';

/**
 * The numbers behind the data page (ported from the Unity version, LumiAppV32.cs "data metrics").
 * REAL metrics (active minutes, sessions) are counted from the sessions the user finished or logged on this phone.
 * WATCH metrics (steps, calories, heart rate, sleep) have no source yet in this build, so they are shown as SAMPLE
 * data and always labelled as such. Every series ends today; `n` is 7 or 30 days.
 */
type W2 = [string, string];
export type MKey = 'active' | 'sessions' | 'steps' | 'kcal' | 'heart' | 'sleep';
export type Metric = {
  key: MKey; n: W2; unit: W2; kind: 'bar' | 'line'; agg: 'sum' | 'avg'; fmt: 0 | 1; real: boolean; color: string;
  /** Sample data per weekday (Mon first); b is the second series (heart: daily average). */
  base?: number[]; base2?: number[]; prev?: number;
  target?: number; band?: [number, number]; read: W2; pal: W2;
};
const DAY = 864e5;
export const METRICS: Metric[] = [
  { key: 'active', n: ['活动时间', 'Active time'], unit: ['分钟', 'min'], kind: 'bar', agg: 'sum', fmt: 0, real: true, color: C.leafBtn,
    read: ['每次运动结束或者记一笔，分钟数都会算进来。世界卫生组织建议成年人每周做 150 到 300 分钟中等强度的活动，任何一点都比没有好。', 'Every finished or logged activity adds its minutes here. WHO suggests 150 to 300 minutes of moderate activity a week for adults; any amount beats none.'],
    pal: ['', ''] },
  { key: 'sessions', n: ['运动次数', 'Sessions'], unit: ['次', ''], kind: 'bar', agg: 'sum', fmt: 0, real: true, color: C.blue,
    read: ['一次散步、一次拉伸、一次探索，都算一次。没动的日子是休息，也算数。', 'A walk, a stretch, an exploration: each counts as one. A day without any is rest, and that counts too.'],
    pal: ['', ''] },
  { key: 'steps', n: ['步数', 'Steps'], unit: ['步', 'steps'], kind: 'bar', agg: 'avg', fmt: 0, real: false, color: C.tag, base: [2300, 5100, 9200, 2400, 4600, 7900, 2100], prev: 4300, target: 6000,
    read: ['柱子是每天的步数，虚线是 6,000 步的参考线。走得少的日子，通常坐得比较久。', 'Bars are steps per day; the dashed line marks 6,000. Low days usually mean long sitting.'],
    pal: ['走一点算一点。哪天步数少，不用补，第二天出门转一圈就好。', 'Every bit counts. A low day needs no making up: a short walk the next day is enough.'] },
  { key: 'kcal', n: ['热量消耗', 'Calories burned'], unit: ['千卡', 'kcal'], kind: 'bar', agg: 'sum', fmt: 0, real: false, color: C.coral, base: [180, 260, 420, 190, 240, 380, 150], prev: 1580,
    read: ['这是活动消耗的热量，不含基础代谢。动得多的日子，消耗也明显更高。', 'This is the energy used by activity, not your resting metabolism. Busier days clearly burn more.'],
    pal: ['数字只是参考，别为了它硬撑。吃好、睡好比什么都重要。', 'The number is only a guide. Do not push for it. Eating and sleeping well matter more.'] },
  { key: 'heart', n: ['心率', 'Heart rate'], unit: ['次/分', 'bpm'], kind: 'line', agg: 'avg', fmt: 0, real: false, color: C.coralDeep, base: [68, 67, 65, 69, 66, 64, 66], base2: [82, 88, 96, 80, 86, 94, 78], prev: 68, band: [60, 100],
    read: ['线是每天的静息心率，圆点是全天平均心率。浅色区域是成年人常见的范围，每分钟 60 到 100 次。', 'The line is your resting heart rate and the dots the daily average. The shaded band is the usual adult range, 60 to 100 a minute.'],
    pal: ['心跳稳稳的就好。要是哪天突然很快、还心慌，别硬撑，去看医生。', 'Steady is good. If it ever races with palpitations, do not push on. See a doctor.'] },
  { key: 'sleep', n: ['睡眠', 'Sleep'], unit: ['小时', 'h'], kind: 'bar', agg: 'avg', fmt: 1, real: false, color: C.purple, base: [6.1, 7.2, 6.8, 5.9, 6.5, 7.6, 7.0], prev: 6.6, target: 7,
    read: ['柱子是每晚睡了多久，虚线是 7 小时。大多数成年人每晚需要 7 小时以上。', 'Bars are hours slept each night; the dashed line marks 7. Most adults need 7 or more.'],
    pal: ['睡得少的第二天别硬练，轻一点或者休息都可以。', 'After a short night, do not train hard. Go lighter or rest.'] },
];
export const metric = (k: string) => METRICS.find((m) => m.key === k) ?? METRICS[0];

/** Midnight, `back` days before today (on the app clock). */
export function dayStart(back = 0) { const d = nowDate(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); return d; }
const round = (v: number, f: number) => (f ? Math.round(v * 10) / 10 : Math.round(v));

function bucket(sessions: Session[], n: number, skip = 0) {
  const mins = Array(n).fill(0) as number[], cnt = Array(n).fill(0) as number[];
  const end = dayStart(-1 + skip).getTime();
  for (const x of sessions) {
    const back = Math.floor((end - 1 - new Date(x.at).getTime()) / DAY);
    if (back >= 0 && back < n) { mins[n - 1 - back] += x.minutes; cnt[n - 1 - back] += 1; }
  }
  return { mins, cnt };
}
function sample(m: Metric, arr: number[], n: number) {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const d = dayStart(n - 1 - i);
    const wd = (d.getDay() + 6) % 7;
    let seed = (Math.floor(d.getTime() / DAY) * 9301 + 49297 + arr.length * 131) % 233280;
    seed = (seed * 9301 + 49297) % 233280;
    out.push(round(arr[wd] * (i >= n - 7 ? 1 : 0.75 + (seed / 233280) * 0.5), m.fmt));
  }
  return out;
}
/** The last n days of a metric, oldest first; b is the second series when there is one. */
export function series(m: Metric, n: number, sessions = useApp.getState().sessions): { a: number[]; b?: number[] } {
  if (m.real) { const k = bucket(sessions, n); return { a: m.key === 'active' ? k.mins : k.cnt }; }
  return { a: sample(m, m.base!, n), b: m.base2 ? sample(m, m.base2, n) : undefined };
}
export const agg = (m: Metric, a: number[]) => (a.length ? (m.agg === 'sum' ? a.reduce((x, y) => x + y, 0) : a.reduce((x, y) => x + y, 0) / a.length) : 0);
/** The same figure for the n days before these n days (real metrics), or the sample's earlier value. */
export function before(m: Metric, n: number, sessions = useApp.getState().sessions) {
  if (m.real) { const k = bucket(sessions, n, n); return agg(m, m.key === 'active' ? k.mins : k.cnt); }
  return (m.prev ?? 0) * (m.agg === 'sum' ? n / 7 : 1);
}
export const fmt = (v: number, f: number) => (f ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'));
const WD: W2[] = [['一', 'Mon'], ['二', 'Tue'], ['三', 'Wed'], ['四', 'Thu'], ['五', 'Fri'], ['六', 'Sat'], ['日', 'Sun']];
export const WD_LONG: W2[] = [['周一', 'Monday'], ['周二', 'Tuesday'], ['周三', 'Wednesday'], ['周四', 'Thursday'], ['周五', 'Friday'], ['周六', 'Saturday'], ['周日', 'Sunday']];
/** Label of day i in an n-day series: weekday for a week, day of the month for 30 days. */
export function dayLabel(i: number, n: number, L: 0 | 1, long = false) {
  const d = dayStart(n - 1 - i);
  if (i === n - 1 && (long || n <= 7)) return L ? 'Today' : '今天';
  if (n > 7) return long ? (L ? `${d.getDate()}/${d.getMonth() + 1}` : `${d.getMonth() + 1} 月 ${d.getDate()} 日`) : `${d.getDate()}`;
  return (long ? WD_LONG : WD)[(d.getDay() + 6) % 7][L];
}

export const KIND_NAME: Record<Session['kind'], W2> = { walk: ['散步', 'Walk'], stretch: ['拉伸', 'Stretch'], explore: ['探索', 'Explore'], free: ['其他运动', 'Other activity'] };

/** The last 7 days in the companion's words, from real sessions only. */
export function weekWords(sessions: Session[]): W2 {
  const { mins, cnt } = bucket(sessions, 7);
  const n = cnt.reduce((a, b) => a + b, 0), total = mins.reduce((a, b) => a + b, 0);
  if (!n) return ['这 7 天还没有运动记录。不急，想动的时候点下面的「开始运动」，或者记一笔。休息也算数。', 'No activity in the last 7 days yet. No rush: tap Start below when you feel like moving, or log one. Rest counts too.'];
  const best = mins.indexOf(Math.max(...mins));
  const prev = bucket(sessions, 7, 7).mins.reduce((a, b) => a + b, 0);
  const cmp: W2 = prev ? (total >= prev ? [`比再往前 7 天多了 ${total - prev} 分钟。`, `That is ${nOf(total - prev, 'minute')} more than the 7 days before. `] : ['比再往前 7 天少一点，没关系。', 'A little less than the 7 days before, and that is fine. ']) : ['', ''];
  return [`这 7 天你动了 ${n} 次，一共 ${total} 分钟，${dayLabel(best, 7, 0, true)}最多。${cmp[0]}数字只是参考，你的感觉更重要。`,
    `You moved ${n} ${n === 1 ? 'time' : 'times'} in the last 7 days, ${nOf(total, 'minute')} in all, most on ${dayLabel(best, 7, 1, true)}. ${cmp[1]}Numbers are only a guide. How you feel matters more.`];
}
/** What the companion says on a real metric's page. */
export function palWords(m: Metric, n: number, sessions: Session[]): W2 {
  if (!m.real) return m.pal;
  const a = series(m, n, sessions).a, total = a.reduce((x, y) => x + y, 0);
  if (!total) return ['这里还是空的。动一次，哪怕 5 分钟，这里就会有第一根柱子。', 'Nothing here yet. Move once, even for 5 minutes, and the first bar appears.'];
  if (m.key === 'active' && n === 7) return total >= 150 ? [`这 7 天有 ${total} 分钟，已经到 150 了。接下来按舒服的节奏来就好。`, `${nOf(total, 'minute')} in 7 days: past 150 already. Keep to whatever pace feels good.`] : [`这 7 天有 ${total} 分钟，离 150 还差 ${150 - total}。不急，一天十来分钟就够了。`, `${nOf(total, 'minute')} in 7 days, ${150 - total} short of 150. No rush: ten minutes or so a day gets there.`];
  const days = a.filter((x) => x > 0).length;
  return [`这 ${n} 天里有 ${days} 天动过。没动的日子是休息，我也记成好事。`, `You moved on ${days} of these ${nOf(n, 'day')}. The other days were rest, and I count those as good too.`];
}

export type Badge = { icon: 'bolt' | 'star' | 'flame' | 'clock'; tone: string; text: W2 };
/** Badges earned from real sessions. They are never taken away within the page's 7 days and never punish a quiet day. */
export function badges(sessions: Session[]): Badge[] {
  const { mins, cnt } = bucket(sessions, 7);
  const n = cnt.reduce((a, b) => a + b, 0), total = mins.reduce((a, b) => a + b, 0);
  const out: Badge[] = [];
  if (!n) return out;
  out.push({ icon: 'bolt', tone: C.leafBtn, text: [`动了 ${n} 次`, `Moved ${n} ${n === 1 ? 'time' : 'times'}`] });
  const best = mins.indexOf(Math.max(...mins));
  out.push({ icon: 'star', tone: C.tag, text: [`${dayLabel(best, 7, 0, true)}最多`, `Best day: ${dayLabel(best, 7, 1, true)}`] });
  let run = 0, top = 0;
  for (const c of cnt) { run = c ? run + 1 : 0; top = Math.max(top, run); }
  if (top >= 2) out.push({ icon: 'flame', tone: C.coralDeep, text: [`连着 ${top} 天`, `${nOf(top, 'day')} in a row`] });
  if (total >= 150) out.push({ icon: 'clock', tone: C.blue, text: ['满 150 分钟', '150 minutes'] });
  return out;
}
