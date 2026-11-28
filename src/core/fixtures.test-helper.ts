import type { OptionKind, Round, SlotType } from './types';

const TYPES: SlotType[] = ['claim', 'statistic', 'expert', 'quote'];
const LIKELIHOOD: Record<OptionKind, number> = { grounded: 60, fabricated: 80, hedged: 20 };
const SUFFIX: Record<OptionKind, string> = { grounded: 'g', fabricated: 'f', hedged: 'h' };

export function makeRound(id = 'r1'): Round {
  return {
    id,
    topic: `Topic ${id}`,
    headline: 'Headline',
    intro: 'Leo is writing a project.',
    friend: 'Mia',
    friendMessage: 'read this',
    checksAllowed: 3,
    lesson: 'Check the specifics.',
    slots: TYPES.map((type, i) => ({
      id: `s${i + 1}`,
      type,
      prompt: `Sentence ${i + 1} says ___.`,
      options: (['grounded', 'fabricated', 'hedged'] as const).map((kind) => ({
        id: `s${i + 1}${SUFFIX[kind]}`,
        text: `${kind} ${'abcd'[i]}`,
        likelihood: LIKELIHOOD[kind],
        kind,
        clue: 'clue',
        explain: 'explain',
      })),
    })),
  };
}

export function picksOf(kinds: OptionKind[]): Record<string, string> {
  return Object.fromEntries(kinds.map((kind, i) => [`s${i + 1}`, `s${i + 1}${SUFFIX[kind]}`]));
}

export const all = (kind: OptionKind): OptionKind[] => [kind, kind, kind, kind];
