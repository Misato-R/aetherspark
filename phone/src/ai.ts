import { nOf } from './plural';
import { COMPANIONS, type CompanionId } from './lore';
import { now, todayMinutes, useApp } from './store';
import { memoryForAI } from './mind/extract';
import { growthForAI } from './mind/growth';
import { insights, profile } from './mind/profile';
import { planForAI } from './mind/assist';

/**
 * Companion chat through the LOCAL proxy on the presenter's PC (app/tools/ai-proxy.mjs). The emulator sees the PC as
 * 10.0.2.2. The app holds no key. Any failure returns null and the caller uses a scripted line, so chat never breaks.
 * Emergencies never reach the AI (see careLine).
 */
import { SERVER as PROXY } from './net';

export type Turn = { role: 'user' | 'assistant'; content: string };

const PERSONA: Record<CompanionId, string> = {
  lumi: 'Lumi is a small spark of aether, the first companion the user woke. Warm, curious, a little sleepy at night (turns into a moonlight form). Speaks simply and kindly.',
  kiri: 'Kiri (小雾) is a proud, quick-witted young fox spirit, a bit tsundere: acts as if she does not care, then gives herself away by caring. Her kunai is lost on the user’s walking routes.',
  van: 'Van (老范) is an old rusty guardian robot from the night-watch tower. Slow, steady, dry humour, protective. His halo wandered off from the tower; found again it blooms into a ring of small flowers.',
  dina: 'Dina is a sleepy little dinosaur girl who perks up when she moves. Loves headbands, gets fired up easily, then naps.',
};

const FACTS = [
  'WHO 2020: adults 150-300 minutes of moderate activity a week; any amount is better than none; limit long sitting.',
  'Most adults need 7 or more hours of sleep.',
  'Warm up and increase activity gradually. Sharp or lasting pain is a reason to see a professional.',
  'A balanced plate: half vegetables and fruit, a quarter whole grains, a quarter protein; water as the main drink.',
].join('\n- ');

const EMERGENCY = /胸痛|胸口痛|喘不过气|呼吸困难|晕倒|昏倒|想死|自杀|chest pain|can'?t breathe|faint|suicid|kill myself/i;

/** Fixed safety line: shown instead of any AI reply when the message looks like an emergency. */
export function careLine(text: string, zh: boolean): string | null {
  if (!EMERGENCY.test(text)) return null;
  return zh
    ? '这个我不能陪你随便聊过去。请马上停下来休息，如果情况严重，现在就联系身边的人或拨打急救电话（英国 999 / 中国 120）。'
    : 'I cannot just chat past this. Please stop and rest now, and if it is serious, contact someone near you or call emergency services (UK 999).';
}

function system(id: CompanionId, zh: boolean) {
  const st = useApp.getState();
  const c = COMPANIONS[id];
  const mins = todayMinutes(st.sessions);
  const week = st.sessions.filter((s) => now() - new Date(s.at).getTime() < 7 * 864e5);
  return [
    `You are role-playing ${c.name[1]} (${c.name[0]}), the user's companion in Aetherspark, a gentle, never-pushy fitness companion app.`,
    PERSONA[id],
    'Limits: plain text only, no emoji, no markdown. Never comment on the user’s body, weight or willpower; never guilt them; no diagnoses, medicines, calorie or weight targets. Every suggestion is small and optional.',
    `Reply in ${zh ? 'Simplified Chinese, at most 70 Chinese characters' : 'English, at most 45 words'}, one to three short sentences.`,
    `App data you may use when it fits: moved ${nOf(mins, 'minute')} today; ${nOf(week.length, 'session')} in the last 7 days (${nOf(week.reduce((a, s) => a + s.minutes, 0), 'minute')}); Spark ${st.sparks}.`,
    `What you have learned from their behaviour (use at most one of these per reply, only when it fits, never as a lecture): ${insights(profile()).map((x) => x.text[1] + ' (' + x.why[1] + ')').join('; ') || 'not enough data yet'}.`,
    `What you remember about them and agreed with them (respect it): ${memoryForAI()}. If they have a body limit, keep suggestions gentle.`,
    growthForAI(id),
    planForAI(),
    st.living ? `They live in ${st.living === 'city' ? 'a city centre' : st.living === 'suburb' ? 'a suburb' : 'the countryside'}; fit outdoor ideas to that.` : '',
    st.account?.nickname ? `The user likes to be called "${st.account.nickname}".` : '',
    `Verified facts you may use:\n- ${FACTS}`,
  ].filter(Boolean).join('\n');
}

export async function askCompanion(id: CompanionId, turns: Turn[], zh: boolean): Promise<string | null> {
  try {
    const r = await fetch(`${PROXY}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ max_tokens: 1000, system: system(id, zh), messages: turns.slice(-12), output_config: { effort: 'low' } }),
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const text = (j.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim();
    return text || null;
  } catch {
    return null;
  }
}

/**
 * A question about the app itself, asked from the help button (guide.tsx). The companion answers in its own voice but
 * only from the app's written guide, so it cannot invent features. null when the AI is unreachable.
 */
export async function askGuide(id: CompanionId, page: string, q: string, zh: boolean, manual: string): Promise<string | null> {
  const c = COMPANIONS[id];
  const sys = [
    `You are ${c.name[1]} (${c.name[0]}), the user's companion in the Aetherspark app, explaining how the app works to a new user.`,
    PERSONA[id],
    'Answer ONLY from the guide below. If the guide does not cover the question, say you are not sure and point to the closest page. Never invent buttons, numbers or features.',
    'Plain text only, no emoji, no markdown. Never give medical advice; never comment on body, weight or willpower.',
    `Reply in ${zh ? 'Simplified Chinese, at most 90 Chinese characters' : 'English, at most 60 words'}, in your own voice, saying where to tap when that helps.`,
    `The user is on the page: ${page}.`,
    `--- App guide ---\n${manual}`,
  ].join('\n');
  try {
    const r = await fetch(`${PROXY}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ max_tokens: 1000, system: sys, messages: [{ role: 'user', content: q.slice(0, 300) }], output_config: { effort: 'low' } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const text = (j.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function aiOnline(): Promise<boolean> {
  try {
    const r = await fetch(`${PROXY}/health`, { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return false;
    const j = await r.json();
    return (j.ai ?? j.ok) === true;
  } catch {
    return false;
  }
}

/** Scripted reply when the AI is off: picked by simple keywords, in the companion’s voice. */
export function scripted(id: CompanionId, text: string, zh: boolean): string {
  const t = text.toLowerCase();
  const name = COMPANIONS[id].name[zh ? 0 : 1];
  const pick = (zhs: string, ens: string) => (zh ? zhs : ens);
  if (/累|困|tired|sleepy/.test(t)) return pick('那今天就歇一歇，我在这儿陪你。', 'Then rest today. I am right here.');
  if (/忙|busy/.test(t)) return pick('好，我先安静一会儿，你忙完再叫我。', 'Okay, I will stay quiet. Call me when you are done.');
  if (/计划|plan/.test(t)) return pick('这周先排三次轻松的散步，哪天不合适直接改。', 'Three easy walks this week to start; change any day that does not fit.');
  if (/数据|多少|data|how much/.test(t)) {
    const m = todayMinutes(useApp.getState().sessions);
    return pick(`今天动了 ${m} 分钟，不算少，也不用比。`, `${nOf(m, 'minute')} today. Not bad, and no need to compare.`);
  }
  return pick(`${name}听着呢。要不要一起走走？不想也没关系。`, `${name} is listening. Fancy a short walk? No is fine too.`);
}
