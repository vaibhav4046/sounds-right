import type { Round } from '../core/types';
import type { ZodIssue } from 'zod';
import { bannedWordsIn, roundSchema } from './schema';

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

const FIELD_NAMES: Record<string, string> = {
  topic: 'the topic',
  headline: 'the headline',
  intro: 'the intro',
  friend: "your friend's name",
  friendMessage: "your friend's message",
  lesson: 'the lesson',
  prompt: 'the sentence with a ___ gap',
  text: 'the option',
  clue: '"What a search would show"',
  explain: '"Why"',
};

const CUSTOM_MESSAGES: [RegExp, string][] = [
  [/needs a made-up option/, 'needs at least one "Made up" option'],
  [/needs a true or hedged option/, 'needs a "True" or "Not sure" option'],
  [/one hedge max/, 'can have only one "Not sure" option, and its bar must be 30 or lower'],
  [/exactly one ___/, 'the sentence needs exactly one ___ gap'],
  [/8 words or fewer/, 'keep the option to 8 words or fewer'],
];

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Turn a schema issue into words a pupil can act on, naming the part they can see. */
export function friendlyIssue(issue: ZodIssue): string {
  const [first, slot, second, option] = issue.path;
  if (issue.path.length === 0) return 'That round could not be read.';
  const where = [
    first === 'slots' && typeof slot === 'number' ? `part ${slot + 1}` : null,
    second === 'options' && typeof option === 'number' ? `option ${option + 1}` : null,
  ].filter(Boolean);
  const prefix = where.length > 0 ? `${capitalise(where.join(', '))}: ` : '';
  const field = FIELD_NAMES[String(issue.path[issue.path.length - 1])];
  if (issue.code === 'custom') {
    const known = CUSTOM_MESSAGES.find(([pattern]) => pattern.test(issue.message));
    return capitalise(`${prefix}${known ? known[1] : issue.message}.`);
  }
  if (issue.code === 'too_small' && issue.type === 'string' && field)
    return capitalise(`${prefix}fill in ${field}.`);
  return capitalise(`${prefix}check ${field ?? 'this part'}.`);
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
    const parsed = roundSchema.safeParse(raw);
    if (!parsed.success) return { error: friendlyIssue(parsed.error.issues[0]!) };
    const round = parsed.data;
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
    const slots = round.slots.map((slot) => ({
      ...slot,
      options: slot.options.map((option) => ({ ...option, source: undefined })),
    }));
    return { round: { ...round, slots, id: `shared-${round.id}`.slice(0, 60) } };
  } catch {
    return { error: 'That round could not be read.' };
  }
}
