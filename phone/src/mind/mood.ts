/**
 * How the companion reacts on the chat screen. For now the mood is read from the words (what the user said and what
 * the companion answered); later the AI can name the mood itself and richer reactions can hang off the same type.
 */
export type Mood = 'idle' | 'think' | 'nod' | 'happy' | 'cheer' | 'care' | 'curious' | 'shy' | 'point';

/** The little sign shown next to the companion's head. */
export const EMOTE: Record<Mood, string> = { idle: '', think: '…', nod: '', happy: '♪', cheer: '!', care: '♥', curious: '?', shy: '///', point: '' };

/** Moods that use the companion's "poked" art for a moment. */
export const BRIGHT: Mood[] = ['happy', 'cheer', 'shy'];

const has = (t: string, re: RegExp) => re.test(t);

export function moodOf(user: string, reply: string): Mood {
  const u = user.toLowerCase();
  if (has(u, /累|困|难过|伤心|压力|焦虑|烦|疼|痛|不舒服|生病|失眠|tired|sad|stress|anxious|hurt|pain|sick|exhausted|down/)) return 'care';
  if (has(u, /谢谢|喜欢你|爱你|可爱|真棒|厉害|想你|thank|love you|cute|miss you|you are great|good job/)) return 'shy';
  if (has(u, /走了|跑了|动了|运动|散步|拉伸|完成|做到了|打卡|出发|去走|walk|ran|run|workout|stretch|done|did it|let'?s go/)) return 'cheer';
  if (has(u, /哈哈|开心|高兴|太好了|好耶|耶|haha|lol|happy|great|awesome|yay/)) return 'happy';
  // A concrete suggestion or numbers in the answer: the companion points at it.
  if (has(reply, /\d+\s*(分钟|步|次|天|小时|公里|%|min|steps|times|days|km)|建议|试试|不如|安排|suggest|try |how about|plan/i)) return 'point';
  if (has(reply.trim(), /[？?]$/)) return 'curious';
  if (has(reply, /哈哈|太好了|真棒|好耶|great|awesome|nice/i)) return 'happy';
  return 'nod';
}

/** How long a mood is held before the companion settles again (ms). */
export const HOLD: Partial<Record<Mood, number>> = { point: 3000, care: 4000, happy: 2500, cheer: 2500, shy: 2500 };

/** Things said in chat that Kiri answers with one of her own moves (KiriRig.tsx). */
export function trickOf(user: string, reply: string): 'meditate' | 'throw' | 'run' | undefined {
  if (has(user + ' ' + reply, /冥想|打坐|静心|深呼吸|meditat|breathe (in|out|slowly)|deep breath/i)) return 'meditate';
  if (has(user, /苦无|飞镖|手里剑|忍术|kunai|shuriken|ninja (trick|skill)/i)) return 'throw';
  if (has(user, /忍者跑|跑一个|跑给我看|跑两步|ninja run|show me (your|a|how you) run/i)) return 'run';
  return undefined;
}
