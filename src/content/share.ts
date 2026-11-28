import type { Round } from '../core/types';
import { bannedWordsIn, ContentError, parseRound } from './schema';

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
    const round = parseRound(raw, 'Your round');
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
    const slots = round.slots.map((slot) => ({
      ...slot,
      options: slot.options.map((option) => ({ ...option, source: undefined })),
    }));
    return { round: { ...round, slots, id: `shared-${round.id}`.slice(0, 60) } };
  } catch (problem) {
    return {
      error:
        problem instanceof ContentError
          ? (problem.details[0] ?? problem.message)
          : 'That round could not be read.',
    };
  }
}
