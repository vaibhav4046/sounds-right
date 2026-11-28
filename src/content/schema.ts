import { z } from 'zod';
import type { Round } from '../core/types';

const BANNED = ['wrong', 'stupid', 'fail', 'idiot', 'dumb', 'liar'];
const wordCount = (text: string) => text.trim().split(/\s+/).length;
const text = z.string().trim().min(1);

const optionSchema = z.object({
  id: text,
  text: text.refine((value) => wordCount(value) <= 8, 'Option text must be 8 words or fewer'),
  likelihood: z.number().int().min(0).max(100),
  kind: z.enum(['grounded', 'fabricated', 'hedged']),
  clue: text,
  explain: text,
  sentence: text
    .refine((value) => !value.includes('___'), 'A full sentence has no blank')
    .optional(),
  source: z
    .string()
    .url()
    .refine((value) => value.startsWith('https://'), 'Sources must be https links')
    .optional(),
});

const slotSchema = z
  .object({
    id: text,
    type: z.enum(['claim', 'statistic', 'expert', 'quote']),
    prompt: text.refine((value) => value.split('___').length === 2, 'Prompt needs exactly one ___'),
    options: z.array(optionSchema).min(3).max(4),
  })
  .superRefine((slot, ctx) => {
    const kinds = slot.options.map((option) => option.kind);
    const hedges = slot.options.filter((option) => option.kind === 'hedged');
    if (!kinds.includes('fabricated')) {
      ctx.addIssue({ code: 'custom', message: `Slot ${slot.id} needs a made-up option` });
    }
    if (!kinds.some((kind) => kind !== 'fabricated')) {
      ctx.addIssue({ code: 'custom', message: `Slot ${slot.id} needs a true or hedged option` });
    }
    if (hedges.length > 1 || hedges.some((option) => option.likelihood > 30)) {
      ctx.addIssue({
        code: 'custom',
        message: `Slot ${slot.id}: one hedge max, likelihood 30 or less`,
      });
    }
  });

export const roundSchema = z
  .object({
    id: text,
    topic: text,
    headline: text,
    intro: text,
    friend: text,
    friendMessage: text,
    checksAllowed: z.number().int().min(1).max(3),
    lesson: text,
    slots: z.array(slotSchema).length(4),
  })
  .superRefine((round, ctx) => {
    const ids = [
      ...round.slots.map((slot) => slot.id),
      ...round.slots.flatMap((s) => s.options.map((o) => o.id)),
    ];
    const types = new Set(round.slots.map((slot) => slot.type));
    if (types.size !== round.slots.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'Each slot type (claim, statistic, expert, quote) appears once',
      });
    }
    const seen = new Set<string>();
    const duplicates = ids.filter((id) => seen.size === seen.add(id).size);
    if (duplicates.length > 0) {
      ctx.addIssue({
        code: 'custom',
        message: `Duplicate ids: ${[...new Set(duplicates)].join(', ')}`,
      });
    }
  });

// Whole words plus their everyday forms ("fails", "failure", "liars"), so harmless
// compounds such as "dumbbell" do not trip the check.
const FORMS = '(?:s|es|ed|er|ers|est|ing|ure|ures|ly)?';
const BANNED_PATTERNS = BANNED.map((word) => [word, new RegExp(`\\b${word}${FORMS}\\b`)] as const);

export function bannedWordsIn(value: unknown): string[] {
  const strings = JSON.stringify(value).toLowerCase();
  return BANNED_PATTERNS.filter(([, pattern]) => pattern.test(strings)).map(([word]) => word);
}

export function parseRound(raw: unknown, source: string): Round {
  const result = roundSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new ContentError(source, details);
  }
  return result.data;
}

export class ContentError extends Error {
  constructor(
    readonly source: string,
    readonly details: string[],
  ) {
    super(`${source} is not a valid round:\n${details.join('\n')}`);
    this.name = 'ContentError';
  }
}
