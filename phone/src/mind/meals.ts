import { nOf } from '../plural';
import { SERVER } from '../net';
import { nowDate, useApp } from '../store';
import { actName, getWeek, outdoor, todayIdx, wxWord } from './plan';
import { RECIPES, type Recipe } from './recipes';

/**
 * Today's meals (ported from the Unity version, LumiAppMeals.cs). The companion RECOMMENDS breakfast, lunch and dinner
 * with a reason for each (today's activity, the weather, what the user said they want); nothing changes until the user
 * accepts. With the AI server up the meals are written by AI; otherwise they come from the built-in recipes, and the
 * card says which. Scope: ordinary balanced home meals. No calorie or weight targets, no supplements, things the user
 * avoids are never suggested, and the page says it does not replace a doctor or dietitian.
 */
type W2 = [string, string];
export type MealSlot = { id?: string; name?: string; ing?: string[]; steps?: string[]; mins?: number; pal?: boolean; ai?: boolean; why?: W2 };
export type MealDay = { date: string; slots: MealSlot[]; ai?: boolean; sum?: W2 };
export type FoodPrefs = { goal: 'balanced' | 'recover' | 'light' | 'quick'; avoid: string[]; maxMins: number; want: string };

export const MEAL_KEYS = ['b', 'l', 'd'] as const;
export const MEAL_NAMES: W2[] = [['早餐', 'Breakfast'], ['午餐', 'Lunch'], ['晚餐', 'Dinner']];
export const GOALS: [FoodPrefs['goal'], string, string][] = [['balanced', '均衡', 'Balanced'], ['recover', '运动后恢复', 'After exercise'], ['light', '清淡', 'Light'], ['quick', '省时', 'Quick']];
export const AVOIDS: [string, string, string][] = [['veg', '素食', 'Vegetarian'], ['seafood', '不吃海鲜', 'No seafood'], ['nuts', '不吃坚果', 'No nuts'], ['dairy', '不喝牛奶', 'No dairy'], ['egg', '不吃蛋', 'No egg'], ['gluten', '不吃麸质', 'No gluten'], ['soy', '不吃豆制品', 'No soy']];

export const emptySlot = (s?: MealSlot) => !s || (!s.id && !s.name);
const today = () => nowDate().toDateString();
export function getMeals(m: MealDay | undefined = useApp.getState().meals): MealDay {
  if (m && m.date === today() && m.slots?.length === 3) return m;
  return { date: today(), slots: [{}, {}, {}] };
}
export const recipeOf = (id?: string): Recipe | undefined => RECIPES.find((r) => r.id === id);
/** What a slot shows, in the language asked for. */
export function slotView(s: MealSlot, L: 0 | 1) {
  const r = recipeOf(s.id);
  return {
    name: r ? r.n[L] : s.name ?? '',
    ing: r && !s.ing?.length ? r.ing.map((x) => x[L]) : s.ing ?? [],
    steps: r ? r.steps.map((x) => x[L]) : s.steps ?? [],
    mins: r ? r.mins : s.mins ?? 0,
  };
}
function allowed(r: Recipe, p: FoodPrefs) {
  for (const a of p.avoid) {
    if (a === 'veg') { if (r.has.includes('meat') || r.has.includes('seafood')) return false; } else if (r.has.includes(a)) return false;
  }
  return p.maxMins <= 0 || r.mins <= p.maxMins;
}
function context() {
  const st = useApp.getState();
  const d = getWeek().days[todayIdx()];
  const moved = d.kind === 'move' || d.kind === 'light';
  const cold = !!st.wx && (st.wx.temp <= 8 || outdoor(todayIdx(), st.wx) >= 1);
  return { d, moved, cold, wx: st.wx, p: st.food };
}

/** One meal from the built-in recipes: allowed ones, ranked by the user's goal, today's activity, the weather and their wish. */
export function pickMeal(i: number, variant: number): MealSlot {
  const { moved, cold, p } = context();
  const pool = RECIPES.filter((r) => r.meal === MEAL_KEYS[i] && allowed(r, p));
  if (!pool.length) return {};
  const want = p.want.toLowerCase().split(/[\s,，、；;和]+/).filter(Boolean);
  const score = (r: Recipe) => {
    let sc = 0;
    if (p.goal === 'recover' && r.tags.includes('protein')) sc += 3;
    if (p.goal === 'light' && r.tags.includes('light')) sc += 3;
    if (p.goal === 'quick' && r.tags.includes('quick')) sc += 3;
    if (i > 0 && moved && r.tags.includes('protein')) sc += 2;
    if (cold && r.tags.includes('warm')) sc += 2;
    for (const w of want) if (r.n[0].includes(w) || r.n[1].toLowerCase().includes(w) || r.ing.some((x) => x[0].includes(w) || x[1].toLowerCase().includes(w)) || (w.includes('汤') && r.tags.includes('warm'))) sc += 4;
    return sc;
  };
  const ranked = [...pool].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  const pick = ranked[variant % Math.min(ranked.length, 3)];
  const s: MealSlot = { id: pick.id, pal: true };
  if (want.length && score(pick) >= 4) s.why = [`按你说的「${p.want}」挑的。`, `Picked for what you said: “${p.want}”.`];
  else if (i > 0 && moved && pick.tags.includes('protein')) s.why = ['今天有运动，这一餐蛋白质多一点，帮身体恢复。', 'You are active today, so this meal has a little more protein for recovery.'];
  else if (cold && pick.tags.includes('warm')) s.why = ['今天外面冷或者有雨，吃点热乎的。', 'It is cold or wet out today, so something warm.'];
  else if (p.goal === 'quick' && pick.tags.includes('quick')) s.why = [`你想省时间，这个 ${pick.mins} 分钟就好。`, `You wanted quick, and this takes ${nOf(pick.mins, 'minute')}.`];
  else if (p.goal === 'light' && pick.tags.includes('light')) s.why = ['你想吃清淡一点，这个不油腻。', 'You wanted something light, and this is not heavy.'];
  else s.why = ['蔬菜、主食、蛋白质都有，一顿普通的均衡饭。', 'Vegetables, grains and protein: an ordinary balanced meal.'];
  return s;
}
export function ruleMeals(variant: number): MealDay {
  const { d, wx, p } = context();
  const slots = [0, 1, 2].map((i) => pickMeal(i, variant));
  const act: W2 = d.kind === 'move' || d.kind === 'light' ? [`今天有 ${d.mins} 分钟${actName(d.act)[0]}`, `today has ${d.mins} min of ${actName(d.act)[1].toLowerCase()}`] : d.kind === 'rest' ? ['今天休息', 'today is a rest day'] : ['今天没有安排运动', 'no activity is planned today'];
  const w: W2 = wx ? [`，天气${wxWord(wx.code)[0]} ${wx.temp}°`, `, the weather is ${wxWord(wx.code)[1].toLowerCase()}, ${wx.temp}°`] : ['', ''];
  const miss = slots.some((s) => emptySlot(s));
  return {
    date: today(), slots,
    sum: [`我看了一下：${act[0]}${w[0]}。${p.avoid.length ? '你不吃的东西我都避开了。' : ''}${miss ? '有一餐按你现在的要求找不到合适的，放宽一点试试。' : ''}`,
      `I checked: ${act[1]}${w[1]}. ${p.avoid.length ? 'I left out everything you avoid. ' : ''}${miss ? 'For one meal nothing fits your current needs. Try loosening them a little.' : ''}`],
  };
}
/** Another built-in recipe for one meal, different from the current one. null when nothing else fits. */
export function swapMeal(i: number, cur: MealSlot, variant: number): MealSlot | null {
  for (let v = 1; v <= 4; v++) { const s = pickMeal(i, variant + v); if (!emptySlot(s) && s.id !== cur.id) return s; }
  return null;
}

/** The same three meals written by AI through the local server. null when there is no usable answer. */
export async function aiMeals(variant: number, zh: boolean): Promise<MealDay | null> {
  const { d, wx, p } = context();
  const sys = 'You suggest one day of ordinary, balanced home meals (breakfast, lunch, dinner) for the user of a gentle wellness companion app. '
    + 'Follow the balanced plate: about half vegetables and fruit, a quarter whole grains, a quarter protein; water as the drink. Simple dishes a beginner can cook. '
    + "Never mention calories, weight, dieting, supplements or medical claims. NEVER include anything from the user's avoid list, not even as an option. "
    + 'Reply with JSON only: {"summary": string, "meals": [{"meal": "b" | "l" | "d", "name": string, "ingredients": [string], "steps": [string], "mins": number, "why": string}]}. '
    + 'Exactly three meals. 3 to 6 ingredients with rough home amounts, 2 or 3 short steps, one short plain sentence for "why" naming the data it relies on. Use only the data given. '
    + `"summary" is one or two warm sentences saying what you took into account. Write everything in ${zh ? 'Simplified Chinese, casual and friendly, addressing the user as 你 (never 您)' : 'English'}.`;
  const user = `Today's activity: ${d.kind === 'move' || d.kind === 'light' ? `${nOf(d.mins, 'minute')} of ${actName(d.act)[1]}` : d.kind === 'rest' ? 'rest day' : 'none planned'}. Weather: ${wx ? `${wxWord(wx.code)[1]}, ${wx.temp} C` : 'unknown'}.\n`
    + `What the user wants: ${GOALS.find((g) => g[0] === p.goal)![2]}. Avoid list: ${p.avoid.length ? p.avoid.map((a) => AVOIDS.find((x) => x[0] === a)?.[2]).join(', ') : 'nothing'}. Time per meal: ${p.maxMins > 0 ? `at most ${nOf(p.maxMins, 'minute')}` : 'no limit'}.\n`
    + (p.want ? `They said: "${p.want.slice(0, 80)}" (a wish or what they have at home; use it where it fits).\n` : '') + (variant > 0 ? 'They asked for a different set than before.\n' : '');
  try {
    const r = await fetch(`${SERVER}/v1/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ max_tokens: 2000, system: sys, messages: [{ role: 'user', content: user }], output_config: { effort: 'low' } }),
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const raw: string = (j.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const ai = JSON.parse(m[0]) as { summary?: string; meals?: { meal: string; name?: string; ingredients?: string[]; steps?: string[]; mins?: number; why?: string }[] };
    const slots: MealSlot[] = [{}, {}, {}];
    for (const a of ai.meals ?? []) {
      const i = MEAL_KEYS.indexOf(a.meal as 'b');
      if (i < 0 || !a.name || !a.ingredients?.length) continue;
      const why = (a.why ?? '').trim();
      slots[i] = { name: a.name.trim(), ing: a.ingredients.slice(0, 8).map(String), steps: (a.steps ?? []).slice(0, 4).map(String), mins: Math.max(0, Math.min(90, Number(a.mins) || 0)), pal: true, ai: true, why: [why, why] };
    }
    if (slots.some((s) => emptySlot(s))) return null;
    const sum = (ai.summary ?? '').trim();
    return { date: today(), slots, ai: true, sum: [sum, sum] };
  } catch { return null; }
}
