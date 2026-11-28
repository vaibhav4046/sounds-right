import type { Round } from '../core/types';
import { bannedWordsIn, ContentError, parseRound } from './schema';

/** The Round Maker caps boxes at 120 characters; leave headroom but stop abuse. */
export const MAX_FIELD_CHARS = 200;
/** Authored rounds are ~4 KB of JSON; a full Round Maker round stays well under this. */
export const MAX_ROUND_CHARS = 16_000;

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn);
  return [];
}

const PERSONAL_INFO = [
  {
    pattern: /https?:\/\/|www\.|\.(com|net|org|co\.uk)\b/i,
    reason: 'Links are not allowed in shared rounds.',
  },
  {
    pattern: /[\w.+-]+@[\w-]+\.[\w.]+/,
    reason: 'Email addresses are not allowed in shared rounds.',
  },
  { pattern: /(\d[\s-]?){7,}/, reason: 'Phone numbers are not allowed in shared rounds.' },
  {
    pattern: /\p{Extended_Pictographic}/u,
    reason: 'Keep emoji out of claims, clues and explanations.',
  },
];

export function checkSharedRound(raw: unknown): { round: Round } | { error: string } {
  try {
    if ((JSON.stringify(raw)?.length ?? 0) > MAX_ROUND_CHARS)
      return { error: 'That round is too long to share. Keep each box short.' };
    const round = parseRound(raw, 'Your round');
    if (stringsIn(round).some((text) => text.length > MAX_FIELD_CHARS))
      return { error: `Keep each box under ${MAX_FIELD_CHARS} characters.` };
    const banned = bannedWordsIn(round);
    if (banned.length > 0) return { error: `Please use kinder words than: ${banned.join(', ')}.` };
    const strings = round.slots.flatMap((s) => [
      s.prompt,
      ...s.options.flatMap((o) => [o.text, o.clue, o.explain, o.sentence ?? '']),
    ]);
    const text = [round.topic, round.headline, round.intro, round.lesson, ...strings].join('\n');
    for (const rule of PERSONAL_INFO) {
      const target = rule.reason.startsWith('Keep emoji') ? strings.join('\n') : text;
      if (rule.pattern.test(target)) return { error: rule.reason };
    }
    return { round: { ...round, id: `shared-${round.id}`.slice(0, 60) } };
  } catch (problem) {
    return {
      error:
        problem instanceof ContentError
          ? (problem.details[0] ?? problem.message)
          : 'That round could not be read.',
    };
  }
}
