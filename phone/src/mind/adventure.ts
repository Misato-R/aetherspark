import { nOf } from '../plural';
/**
 * Adventures: the quest director. One adventure is a real walk on campus, made for this user from what the app knows:
 *  - habits (how long they usually move, at what time of day),
 *  - likes they mentioned in chat (water, plants, art, history: they pick the kind of place),
 *  - health notes (a sore knee or back: no steps, a shorter way, a bench to rest on),
 *  - now (dark: lit streets and a puzzle that needs no walking about; rain: a shorter way).
 * The route runs along real streets and paths. Along it are discoveries tied to real things the map knows: trees
 * (wood), steps, walls and water (stone), artworks and plaques (aether), benches (a rest). At the end waits a puzzle,
 * and behind it a story trace of a lost guardian or a keepsake. What is gathered builds the home island.
 * Every adventure says why it looks the way it does. Nothing expires and nothing is required.
 */
import { addBond, say } from '../bond';
import type { CompanionId } from '../lore';
import { now, useApp, type Guardian } from '../store';
import { along, dist, MAP, nearPoly, route, type P } from './campus';
import { dayKey, record, SLOT_NAME, slotOf } from './log';
import { profile, type Profile } from './profile';
import { onActivity, plan } from './quests';

type W2 = [string, string];
export type Theme = 'landmark' | 'green' | 'art' | 'water';
export type StopKind = 'tree' | 'stone' | 'spark' | 'curio' | 'rest' | 'goal';
export type Stop = { id: string; kind: StopKind; at: number; p: P; place: W2; hint: W2; item?: string; done?: 'lens' | 'pal' | 'watch' | 'skip' };
export type PuzzleKind = 'seal' | 'echo' | 'riddle';
export type Prize = { kind: 'trace'; g: Guardian; ch: number } | { kind: 'relic'; id: string };
export type Adventure = {
  day: string; dest: string; theme: Theme; line: P[]; len: number; minutes: number; stepsM: number; litM: number;
  stops: Stop[]; puzzle: PuzzleKind; prize: Prize; why: W2[];
  phase: 'brief' | 'walk' | 'done'; pos: number; solved?: boolean; got: { wood: number; stone: number; sparks: number; curio?: string };
};

/** Special finds: odd little things that have no business lying on a campus path. Collected, never spent. */
export type Curio = { id: string; icon: string; name: W2; note: W2 };
export const CURIOS: Curio[] = [
  { id: 'kunai', icon: '🗡️', name: ['一把旧苦无', 'An old kunai'], note: ['柄上缠着褪色的布条，像是哪位忍者赶路时掉的。', 'Faded cloth around the grip. Some ninja in a hurry must have dropped it.'] },
  { id: 'cap', icon: '🧢', name: ['核子可乐瓶盖', 'A Nuka-Cola bottle cap'], note: ['据说在某片废土上，这东西能当钱用。', 'They say that in a certain wasteland this passes for money.'] },
  { id: 'candy', icon: '🍬', name: ['神奇糖果', 'A rare candy'], note: ['传说吃了能立刻升一级。伙伴盯着它看了很久。', 'Said to raise you one level on the spot. Your companion stared at it for a long time.'] },
  { id: 'mushroom', icon: '🍄', name: ['红底白点的蘑菇', 'A red mushroom with white spots'], note: ['水管工见了会很高兴。别吃。', 'A plumber would be delighted. Do not eat it.'] },
  { id: 'ring', icon: '💍', name: ['一枚金环', 'A golden ring'], note: ['转起来会叮的一声。跑得很快的蓝色家伙也许在找它。', 'It chimes when it spins. A very fast blue fellow may be looking for it.'] },
  { id: 'heart', icon: '❤️', name: ['心之容器的碎片', 'A piece of a heart container'], note: ['集齐四片会有好事发生。', 'Collect four and something good happens.'] },
  { id: 'ball', icon: '🔴', name: ['红白相间的小球', 'A small red and white ball'], note: ['中间有个按钮。里面是空的，大概。', 'There is a button in the middle. It is empty. Probably.'] },
  { id: 'star', icon: '🟠', name: ['带星星的橙色珠子', 'An orange orb with stars on it'], note: ['上面有四颗星。集齐七颗可以许愿。', 'Four stars on it. Seven of these grant a wish.'] },
  { id: 'towel', icon: '🧣', name: ['一条毛巾', 'A towel'], note: ['星际漫游者最有用的东西。不要恐慌。', 'The most useful thing a galactic hitchhiker can carry. Do not panic.'] },
  { id: 'cube', icon: '🧊', name: ['印着爱心的方块', 'A cube with a heart on it'], note: ['它不会说话，也不会威胁要捅你。蛋糕是个谎言。', 'It does not speak and will never threaten to stab you. The cake is a lie.'] },
];
export const curioOf = (id?: string) => CURIOS.find((c) => c.id === id) ?? CURIOS[0];

type Riddle = { q: W2; a: W2[]; ok: number };
type Dest = { key: string; find: string; name: W2; theme: Theme; about: W2; relic: W2; spot: W2; riddle?: Riddle };
export const START: { name: W2; p: P } = { name: ['大学车站', 'University station'], p: MAP.named['University Station (Exit Only)'] };
export const DESTS: Dest[] = [
  { key: 'oldjoe', find: 'Joseph Chamberlain Memorial Clock Tower', name: ['Old Joe 钟楼', 'Old Joe clock tower'], theme: 'landmark',
    about: ['校园正中的红砖钟楼，在哪儿都能看见它。', 'The red-brick clock tower in the middle of campus. You can see it from everywhere.'],
    relic: ['钟楼的小齿轮', 'A small gear from the clock tower'], spot: ['钟楼脚下，朝着广场的那一侧', 'At the foot of the tower, on the side facing the square'],
    riddle: { q: ['抬头看看钟楼：它一共有几面钟？', 'Look up at the tower: how many clock faces does it have?'], a: [['两面', 'Two'], ['四面', 'Four'], ['六面', 'Six']], ok: 1 } },
  { key: 'greenheart', find: 'Green Heart', name: ['Green Heart 绿地', 'The Green Heart'], theme: 'green',
    about: ['图书馆和钟楼之间的一大片草坡，适合慢慢走。', 'The wide grassy slope between the library and the tower. Good for a slow walk.'],
    relic: ['四叶草书签', 'A four-leaf clover bookmark'], spot: ['草坡中间，能同时看见图书馆和钟楼的地方', 'In the middle of the slope, where you can see both the library and the tower'] },
  { key: 'barber', find: 'The Barber Institute of Fine Arts', name: ['Barber 美术馆', 'The Barber Institute'], theme: 'art',
    about: ['校园东门边的美术馆，门前有一座骑马的雕像。', 'The art gallery by the east gate, with a statue of a rider out front.'],
    relic: ['一小片画框金箔', 'A flake of gold leaf from a picture frame'], spot: ['美术馆门前，雕像的影子里', 'In front of the gallery, in the shadow of the statue'],
    riddle: { q: ['美术馆门前有一座骑马的雕像。马上是哪位国王？看看底座。', 'A statue of a rider stands in front of the gallery. Which king is it? Check the base.'], a: [['乔治一世', 'George I'], ['亨利八世', 'Henry VIII'], ['理查一世', 'Richard I']], ok: 0 } },
  { key: 'canal', find: 'Worcester & Birmingham Canal', name: ['运河边', 'The canal side'], theme: 'water',
    about: ['车站旁的老运河，水很静，偶尔有窄船经过。', 'The old canal by the station. Still water, and a narrowboat now and then.'],
    relic: ['船夫的小铜铃', "A boatman's little brass bell"], spot: ['运河边的纤道上，靠水的一侧', 'On the towpath, on the side by the water'],
    riddle: { q: ['这条运河的名字里有两座城市。一座是伯明翰，另一座是？路牌上有写。', 'The canal is named after two cities. One is Birmingham. The other? The sign says it.'], a: [['伍斯特', 'Worcester'], ['牛津', 'Oxford'], ['考文垂', 'Coventry']], ok: 0 } },
  { key: 'muirhead', find: 'Muirhead Tower', name: ['Muirhead 塔楼', 'Muirhead Tower'], theme: 'landmark',
    about: ['Green Heart 尽头的高楼，楼下有间咖啡店。', 'The tall block at the end of the Green Heart, with a café underneath.'],
    relic: ['一枚旧门牌', 'An old door number'], spot: ['塔楼底下的柱子之间', 'Between the pillars under the tower'] },
  { key: 'winterbourne', find: 'Winterbourne Botanic Gardens', name: ['Winterbourne 植物园', 'Winterbourne gardens'], theme: 'green',
    about: ['校园东北角的老花园，要多走一段路。', 'The old garden at the north-east corner of campus. A longer walk.'],
    relic: ['一片压花标本', 'A pressed flower'], spot: ['植物园门口的石墙边', 'By the stone wall at the garden gate'] },
  { key: 'pool', find: 'Edgbaston Pool', name: ['Edgbaston 湖', 'Edgbaston Pool'], theme: 'water',
    about: ['树林后面的一片湖，是这张地图上最远的地方。', 'A lake behind the woods. The farthest place on this map.'],
    relic: ['湖边的白鹅卵石', 'A white pebble from the lake shore'], spot: ['树林尽头，看得见水的地方', 'At the end of the woods, where you can see the water'] },
];
export const destOf = (key: string) => DESTS.find((d) => d.key === key) ?? DESTS[0];
const THEME_WORDS: Record<Theme, RegExp> = {
  water: /水|湖|河|船|游泳|钓鱼|海|water|lake|river|swim|canal|boat|fish/i,
  green: /树|花|草|自然|植物|公园|爬山|徒步|garden|plant|nature|tree|flower|hik|park/i,
  art: /画|艺术|摄影|拍照|博物|音乐|电影|art|photo|museum|paint|music|draw|film/i,
  landmark: /历史|建筑|钟|塔|读书|看书|history|architect|tower|book|read/i,
};
const THEME_NAME: Record<Theme, W2> = { water: ['水边', 'by the water'], green: ['有树有草的地方', 'somewhere green'], art: ['有艺术品的地方', 'somewhere with art'], landmark: ['有故事的老建筑', 'an old building with a story'] };

const M_PER_MIN = 70;
const isNight = () => { const h = new Date(now()).getHours(); return h >= 19 || h < 6; };
const nearestName = (p: P, max = 90): string | undefined => {
  let best: string | undefined, bd = max;
  for (const [n, q] of Object.entries(MAP.named)) { if (/Plaque|Shield|Crest|Exit/.test(n)) continue; const d = dist(p, q); if (d < bd) { bd = d; best = n; } }
  return best;
};

function makeStops(line: P[], len: number, d: Dest, o: { rest: boolean; noSteps: boolean }): Stop[] {
  const out: Stop[] = [];
  const free = (at: number) => at > 45 && at < len - 45 && out.every((s) => Math.abs(s.at - at) > 45);
  const samples: { at: number; p: P }[] = [];
  for (let at = 40; at < len - 40; at += 8) samples.push({ at, p: along(line, at).p });
  const by = (p: P): W2 => { const n = nearestName(p); return n ? [`（${n} 附近）`, ` (near ${n})`] : ['', '']; };

  // aether: where the way passes an artwork or a plaque
  let sp: { at: number; p: P; n: string; d: number } | undefined;
  for (const poi of MAP.pois) {
    if (!poi.n || (poi.k !== 'artwork' && poi.k !== 'memorial')) continue;
    for (const s of samples) { const dd = dist(s.p, [poi.x, poi.y]); if (dd < 30 && (!sp || dd < sp.d)) sp = { at: s.at, p: s.p, n: poi.n, d: dd }; }
  }
  if (sp && free(sp.at)) out.push({ id: 'spark', kind: 'spark', at: sp.at, p: sp.p, place: [`「${sp.n}」`, `"${sp.n}"`], hint: [`「${sp.n}」旁边有一团以太在发光。走近了伙伴会提醒你。`, `A wisp of aether glows beside "${sp.n}". Your companion will tell you when you are close.`] });

  // wood: where the way runs along trees
  const tree = samples.find((s) => free(s.at) && (MAP.wood.some((w) => nearPoly(s.p, w) < 14) || MAP.green.some((g) => nearPoly(s.p, g) < 5)));
  if (tree) { const b = by(tree.p); out.push({ id: 'tree', kind: 'tree', at: tree.at, p: tree.p, place: [`路边的树${b[0]}`, `The trees by the path${b[1]}`], hint: [`这段路旁边有树${b[0]}。看到合适的一棵，就让伙伴去采点木材。`, `Trees line this stretch${b[1]}. Spot a good one and send your companion for some wood.`] }); }

  // stone: steps, water or a wall
  const stepPts = MAP.steps.flat();
  const st = samples.find((s) => free(s.at) && !o.noSteps && stepPts.some((q) => dist(q, s.p) < 14));
  const wa = samples.find((s) => free(s.at) && (MAP.water.some((w) => nearPoly(s.p, w) < 25) || MAP.rivers.some((r) => nearPoly(s.p, r.p) < 18)));
  const bl = [...samples].reverse().find((s) => free(s.at) && MAP.buildings.some((b) => nearPoly(s.p, b) < 8));
  const stone = st ?? wa ?? bl;
  if (stone) {
    const b = by(stone.p);
    const place: W2 = stone === st ? [`台阶边的碎石${b[0]}`, `Loose stones by the steps${b[1]}`] : stone === wa ? [`水边的石头${b[0]}`, `Stones by the water${b[1]}`] : [`墙脚的石块${b[0]}`, `Stones at the foot of a wall${b[1]}`];
    out.push({ id: 'stone', kind: 'stone', at: stone.at, p: stone.p, place, hint: [`${place[0]}，可以捡两块带回去盖房子。`, `${place[1]}: pick up a couple to build with.`] });
  }

  // a bench to rest on
  if (o.rest) {
    let be: { at: number; p: P; d: number } | undefined;
    for (const q of MAP.benches) for (const s of samples) { const dd = dist(s.p, q); if (dd < 15 && s.at > len * 0.35 && free(s.at) && (!be || dd < be.d)) be = { at: s.at, p: s.p, d: dd }; }
    if (be) out.push({ id: 'rest', kind: 'rest', at: be.at, p: be.p, place: ['路边的长椅', 'A bench by the path'], hint: ['半路有一张长椅。想歇就歇，伙伴陪你坐一会儿。', 'There is a bench half way. Rest if you like. Your companion will sit with you.'] });
  }
  // a special find: somewhere past the middle, one the user does not have yet if possible
  const mid = [...samples].sort((x, y) => Math.abs(x.at - len * 0.62) - Math.abs(y.at - len * 0.62)).find((s) => free(s.at));
  if (mid) {
    const have = useApp.getState().curios ?? [], pool = CURIOS.filter((c) => !have.includes(c.id));
    const from = pool.length ? pool : CURIOS, item = from[Math.floor(Math.random() * from.length)];
    out.push({ id: 'curio', kind: 'curio', at: mid.at, p: mid.p, item: item.id, place: ['路边的草丛', 'The grass by the path'], hint: ['伙伴觉得这附近有不属于这里的东西。是什么，走到了才知道。', 'Your companion feels something here that does not belong. You only find out what when you get there.'] });
  }
  out.sort((a, b) => a.at - b.at);
  out.push({ id: 'goal', kind: 'goal', at: len, p: line[line.length - 1], place: d.name, hint: [`${d.spot[0]}。`, `${d.spot[1]}.`] });
  return out;
}

/** Works out today's adventure. `skip` = destinations already offered today (换一个). */
export function propose(skip: string[] = [], p: Profile = profile()): Adventure {
  const s = useApp.getState();
  const body = p.facts.find((m) => m.id.startsWith('body:'));
  const likes = p.facts.filter((m) => m.kind === 'like');
  const night = isNight(), rain = !s.demo && !!s.wx && s.wx.code >= 51; // demo scenes take the weather as fair, so a rainy day cannot flatten the comparison
  const themes = (Object.keys(THEME_WORDS) as Theme[]).map((t) => ({ t, like: likes.find((m) => THEME_WORDS[t].test(m.text[0]) || THEME_WORDS[t].test(m.text[1])) })).filter((x) => x.like);
  const usual = Math.max(5, Math.min(20, Math.round(p.medianMin || 8)));
  let target = usual * M_PER_MIN;
  if (body) target = Math.min(target, 520);
  if (rain) target = Math.min(target, 450);
  const opts = { avoidSteps: !!body, preferLit: night };

  const pool = DESTS.filter((d) => !skip.includes(d.key));
  const scored = (pool.length ? pool : DESTS).map((d) => {
    const r = route(START.p, MAP.named[d.find], opts);
    const fit = Math.abs(r.len - target) / target, liked = themes.some((x) => x.t === d.theme);
    return { d, r, score: fit - (liked ? 0.45 : 0) - (s.relics.includes(d.key) ? -0.3 : 0) };
  }).sort((a, b) => a.score - b.score);
  const { d, r } = scored[0];
  const minutes = Math.max(3, Math.round(r.len / M_PER_MIN));
  const pl = plan(p);
  const prize: Prize = pl && pl.state === 'open' ? { kind: 'trace', g: pl.g, ch: pl.ch } : { kind: 'relic', id: d.key };
  const liked = themes.find((x) => x.t === d.theme);
  const talker = p.chats >= 8;
  const puzzle: PuzzleKind = night || rain ? 'echo' : d.riddle && (liked || talker || prize.kind === 'relic') ? 'riddle' : prize.kind === 'trace' ? 'seal' : 'echo';

  const why: W2[] = [];
  const sl = p.bestSlot ?? slotOf(now());
  why.push(p.medianMin
    ? [`你平时一次走 ${p.medianMin} 分钟左右，所以这条路大约 ${minutes} 分钟（${Math.round(r.len)} 米）`, `You usually go for about ${nOf(p.medianMin, 'minute')}, so this way takes about ${minutes} (${Math.round(r.len)} m)`]
    : [`还不了解你的习惯，先选了一条 ${minutes} 分钟左右的短路（${Math.round(r.len)} 米）`, `I do not know your habits yet, so this is a short way of about ${nOf(minutes, 'minute')} (${Math.round(r.len)} m)`]);
  if (p.bestSlot) why.push([`你最常在${SLOT_NAME[sl][0]}动，${SLOT_NAME[sl][0]}出发最顺`, `You move most ${SLOT_NAME[sl][1]}, the easiest time to set off`]);
  if (liked?.like) why.push([`你说过「${liked.like.text[0]}」，所以去${THEME_NAME[d.theme][0]}`, `You said "${liked.like.text[1]}", so we are going ${THEME_NAME[d.theme][1]}`]);
  else if (!likes.length) why.push(['还不知道你喜欢什么。聊天时告诉伙伴，下次就按你的喜好选地方', 'I do not know what you like yet. Tell your companion in chat and the next place will follow your taste']);
  if (body) why.push([`记得${body.text[0]}：路线避开了台阶${r.steps > 1 ? `（仍有 ${Math.round(r.steps)} 米绕不开）` : ''}，半路安排了长椅`, `Minding ${body.text[1]}: the way avoids steps${r.steps > 1 ? ` (${Math.round(r.steps)} m could not be avoided)` : ''} and passes a bench`]);
  if (night) why.push([`现在天黑了：优先走有路灯的路（${Math.round((r.lit / Math.max(1, r.len)) * 100)}% 有灯），解谜也不用举着手机转圈`, `It is dark now: lit streets first (${Math.round((r.lit / Math.max(1, r.len)) * 100)}% lit), and the puzzle needs no turning about with the phone`]);
  if (rain) why.push(['外面在下雨：路线缩短了，解谜可以站在屋檐下做', 'It is raining: the way is shorter and the puzzle can be done under a roof']);
  why.push(puzzle === 'riddle' ? [talker && !liked ? '你爱和伙伴聊天，所以终点是一道要到了那里才答得出的题' : '终点是一道要到了那里才答得出的题', 'At the end is a question you can only answer once you are there']
    : puzzle === 'seal' ? ['终点的踪迹被封印着：要在镜头里按顺序点亮三个符号', 'The trace at the end is sealed: light three glyphs in order through the lens']
    : ['终点是一段要记住再重复的光点顺序，站着就能做', 'At the end is a pattern of lights to remember and repeat, done standing still']);

  const stops = makeStops(r.line, r.len, d, { rest: !!body || r.len > 650, noSteps: !!body });
  return { day: dayKey(now()), dest: d.key, theme: d.theme, line: r.line, len: r.len, minutes, stepsM: r.steps, litM: r.lit, stops, puzzle, prize, why, phase: 'brief', pos: 0, got: { wood: 0, stone: 0, sparks: 0 } };
}

// ---------------------------------------------------------------- playing it
const set = (a: Adventure | undefined) => useApp.getState().set({ adv: a });
const zhNow = () => useApp.getState().lang === 'zh';

/** Today's adventure: the one in progress, or a fresh proposal. */
export function today(): Adventure {
  const s = useApp.getState();
  if (s.adv && (s.adv.day === dayKey(now()) || s.adv.phase === 'walk')) return s.adv;
  const a = propose();
  s.set({ adv: a, advSkip: [] });
  return a;
}
export function another() {
  const s = useApp.getState();
  const skip = [...(s.advSkip ?? []), ...(s.adv ? [s.adv.dest] : [])];
  const next = skip.length >= DESTS.length ? [] : skip;
  s.set({ adv: propose(next), advSkip: next });
}
export function start() { const a = useApp.getState().adv; if (!a) return; set({ ...a, phase: 'walk', pos: 0 }); record('explore', 'adventure'); }
export function walkTo(pos: number) { const a = useApp.getState().adv; if (a && a.phase === 'walk') set({ ...a, pos: Math.min(a.len, pos) }); }
/** The discovery the user is standing at (within reach and not dealt with yet). */
export function here(a: Adventure | undefined = useApp.getState().adv): Stop | undefined {
  if (!a || a.phase !== 'walk') return undefined;
  return a.stops.find((st) => !st.done && a.pos >= st.at - 4);
}

export const GATHER_LINE: Record<CompanionId, Record<'tree' | 'stone' | 'spark' | 'curio', W2>> = {
  lumi: { tree: ['我用火星烫下一小段枯枝，不伤树。', 'I singe off a dry twig with a spark. The tree is fine.'], stone: ['这块暖暖的，带上它！', 'This one is warm. Take it!'], spark: ['是以太！和我一样亮。', 'Aether! As bright as I am.'], curio: ['咦，这是什么？亮亮的，不像这里的东西。', 'Oh, what is this? Shiny. It does not belong here.'] },
  kiri: { tree: ['看我的。唰唰两下，只取掉下来的枯枝。', 'Watch me. Two quick cuts, fallen branches only.'], stone: ['这种小事，我一只手就够了。', 'A small thing. One paw is enough.'], spark: ['哼，这点光还想躲过我？', 'Hmph. As if that little light could hide from me.'], curio: ['哼，掉在这种地方……本小姐替你收着。', 'Hmph. Dropped in a place like this… I will keep it for you.'] },
  van: { tree: ['我来搬。重的东西交给我。', 'I will carry it. Leave the heavy things to me.'], stone: ['结实的石头。适合打地基。', 'Solid stone. Good for a foundation.'], spark: ['像一盏很小的灯。我把它收好。', 'Like a very small lamp. I will keep it safe.'], curio: ['未登记物品。已收好，回去放进陈列架。', 'Unregistered item. Stored. It goes on the shelf at home.'] },
  dina: { tree: ['嘿！哈！……掉下来两根，够了吧？', 'Hey! Ha! …Two fell down. Is that enough?'], stone: ['好沉……我、我举得动！', 'So heavy… I, I can lift it!'], spark: ['亮晶晶的！我差点以为是梦。', 'So sparkly! I almost thought I was dreaming.'], curio: ['哇！我在梦里见过这个！……大概。', 'Wow! I saw this in a dream! …I think.'] },
};
/** Gathers at a discovery. Returns what was gained, in words. */
export function gather(id: string, via: 'lens' | 'pal' | 'watch'): string {
  const s = useApp.getState(), a = s.adv, zh = zhNow();
  const st = a?.stops.find((x) => x.id === id);
  if (!a || !st || st.done || st.kind === 'goal') return '';
  const got = { ...a.got };
  let what = '';
  if (st.kind === 'tree') { got.wood += 2; s.set({ mats: { ...s.mats, wood: s.mats.wood + 2 } }); what = zh ? '2 捆木材' : '2 bundles of wood'; }
  else if (st.kind === 'stone') { got.stone += 2; s.set({ mats: { ...s.mats, stone: s.mats.stone + 2 } }); what = zh ? '2 块石头' : '2 stones'; }
  else if (st.kind === 'spark') { got.sparks += 5; s.set({ sparks: s.sparks + 5 }); what = zh ? '一团以太（+5 Spark）' : 'a wisp of aether (+5 Spark)'; }
  else if (st.kind === 'curio') { const c = curioOf(st.item); got.curio = c.id; if (!s.curios.includes(c.id)) s.set({ curios: [...s.curios, c.id] }); what = `${c.icon} ${c.name[zh ? 0 : 1]}`; }
  else { what = zh ? '歇了一会儿' : 'a short rest'; }
  addBond(s.active, 1, zh, via === 'watch' ? 'watch' : 'phone');
  set({ ...useApp.getState().adv!, got, stops: a.stops.map((x) => (x.id === id ? { ...x, done: via } : x)) });
  record('ar', `adv:${st.kind}`, undefined, via === 'watch' ? 'watch' : 'phone');
  if (via === 'watch' && st.kind !== 'rest') say(`${GATHER_LINE[s.active][st.kind][zh ? 0 : 1]}`, 'watch');
  return what;
}
export function skipStop(id: string) { const a = useApp.getState().adv; if (a) set({ ...a, stops: a.stops.map((x) => (x.id === id ? { ...x, done: 'skip' } : x)) }); }

/** The puzzle at the end is solved: hand over the prize. Returns a story chapter to read, if the prize was a trace. */
export function solve(): { g: Guardian; ch: number; back: boolean } | undefined {
  const s = useApp.getState(), a = s.adv, zh = zhNow();
  if (!a || a.solved) return undefined;
  let story: ReturnType<typeof onActivity>;
  if (a.prize.kind === 'trace') story = s.traceDay === dayKey(now()) ? undefined : onActivity(0, zh, true);
  else if (!s.relics.includes(a.prize.id)) s.set({ relics: [...s.relics, a.prize.id] });
  set({ ...useApp.getState().adv!, solved: true, phase: 'done', stops: a.stops.map((x) => (x.kind === 'goal' ? { ...x, done: 'pal' } : x)) });
  addBond(s.active, 2, zh);
  return story;
}
/** Called when the lens (story seal) comes back: was the trace found there? */
export function sealDone() { const s = useApp.getState(), a = s.adv; if (a && !a.solved && a.prize.kind === 'trace' && s.traceDay === dayKey(now())) set({ ...a, solved: true, phase: 'done', stops: a.stops.map((x) => (x.kind === 'goal' ? { ...x, done: 'lens' } : x)) }); }
export function giveUp() { const a = useApp.getState().adv; if (a) set({ ...a, phase: 'done' }); }
export function reset() { useApp.getState().set({ adv: undefined, advSkip: [] }); }

/** For the watch: what the companion on the wrist shows during an adventure. */
export function forWatch() {
  const s = useApp.getState(), a = s.adv, L = s.lang === 'zh' ? 0 : 1;
  if (!a || a.phase !== 'walk') return null;
  const at = here(a), next = a.stops.find((x) => !x.done);
  return {
    // rounded to 10 m so the watch is not sent a new state for every step
    dest: destOf(a.dest).name[L], left: Math.max(0, Math.round((a.len - a.pos) / 10) * 10),
    next: next ? { kind: next.kind, dist: Math.max(0, Math.round((next.at - a.pos) / 10) * 10) } : null,
    stop: at ? { id: at.id, kind: at.kind, text: at.place[L] } : null,
  };
}
