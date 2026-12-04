import { useApp } from '../store';
import { remember } from './rules';

/**
 * Memories from everyday chat: lasting things about the user (likes, routine, body limits, how they want to be
 * nudged). The local Claude proxy extracts them as JSON; without it a few patterns catch the common ones.
 * Every memory says where it came from and can be forgotten on the memory page.
 */
import { SERVER as PROXY } from '../net';

type Found = { cat: 'like' | 'routine' | 'body' | 'pref'; zh: string; en: string };

const PROMPT = `You extract lasting personal facts from ONE chat message a user wrote to their fitness companion.
Only things that will still be true next week: hobbies and likes, regular schedule (classes, shifts, exams), body limits or injuries, how they want reminders.
Ignore moods, one-off plans, questions and small talk. Most messages contain nothing.
Answer with JSON only: {"facts":[{"cat":"like|routine|body|pref","zh":"short Chinese phrase, second person omitted, e.g. 喜欢猫 / 周三全天有课 / 膝盖不太好","en":"short English phrase"}]}`;

async function viaAI(text: string): Promise<Found[] | null> {
  try {
    const r = await fetch(`${PROXY}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ max_tokens: 400, system: PROMPT, messages: [{ role: 'user', content: text }], output_config: { effort: 'low' } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const raw = (j.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return [];
    const facts = JSON.parse(m[0]).facts;
    return Array.isArray(facts) ? facts.filter((f: any) => f?.zh && f?.en && ['like', 'routine', 'body', 'pref'].includes(f.cat)) : [];
  } catch {
    return null;
  }
}

function viaPatterns(t: string): Found[] {
  const out: Found[] = [];
  const like = t.match(/(?:我|超|很|特别|最)?喜欢([一-龥A-Za-z]{1,6})/);
  if (like && !/你/.test(like[1])) out.push({ cat: 'like', zh: `喜欢${like[1]}`, en: `likes ${like[1]}` });
  const body = t.match(/(膝盖|腰|脚踝|肩膀|背)(?:有点|不太|不)?(?:疼|痛|不好|受过伤)/);
  if (body) out.push({ cat: 'body', zh: `${body[1]}不太好`, en: `sore ${body[1]}` });
  const day = t.match(/(周[一二三四五六日天])(?:都|全天|一整天)?(?:有课|上班|值班|加班)/);
  if (day) out.push({ cat: 'routine', zh: `${day[0]}`, en: `busy on ${day[1]}` });
  if (/夜班|晚班/.test(t)) out.push({ cat: 'routine', zh: '上夜班', en: 'works night shifts' });
  return out;
}

const slug = (s: string) => s.replace(/\s+/g, '').slice(0, 24);

/** Run after each user chat message. Returns the new memories (for a "I'll remember that" line). */
export async function learnFrom(text: string): Promise<Found[]> {
  const found = (await viaAI(text)) ?? viaPatterns(text);
  const added: Found[] = [];
  for (const f of found.slice(0, 3)) {
    const id = `${f.cat === 'body' ? 'body' : f.cat === 'like' ? 'like' : 'fact'}:${slug(f.zh)}`;
    const quote = text.length > 30 ? text.slice(0, 30) + '…' : text;
    const ok = remember({
      id, kind: f.cat === 'like' ? 'like' : 'fact', text: [f.zh, f.en], source: 'chat',
      why: [`你在聊天里说：「${quote}」`, `You said in chat: "${quote}"`],
    });
    if (ok) added.push(f);
  }
  return added;
}

/** Memories in words for the AI system prompt. */
export function memoryForAI(): string {
  const kept = useApp.getState().memories.filter((m) => m.status === 'kept');
  return kept.length ? kept.map((m) => m.text[1]).join('; ') : 'nothing yet';
}
