import sleep from './rounds/01-sleep.json';
import { checkSharedRound, MAX_FIELD_CHARS, MAX_ROUND_CHARS } from './share';
import { MINECRAFT_TEMPLATE } from './templates';

type Draft = ReturnType<typeof clone>;
const clone = () =>
  JSON.parse(JSON.stringify(sleep)) as typeof sleep & {
    slots: { options: { clue: string; explain: string }[] }[];
  };

describe('checkSharedRound', () => {
  it('accepts a valid round and namespaces its id', () => {
    const result = checkSharedRound(clone());
    expect('round' in result && result.round.id).toBe('shared-sleep');
  });

  it('accepts the pop-culture starter template', () => {
    expect(checkSharedRound(MINECRAFT_TEMPLATE)).toHaveProperty('round');
  });

  it.each([
    ['a link', (r: Draft) => (r.intro = 'see www.example.com')],
    ['an email', (r: Draft) => (r.lesson = 'mail me at kid@example.com')],
    ['a phone number', (r: Draft) => (r.headline = 'call 07700 900123 now')],
    ['an unkind word', (r: Draft) => (r.slots[0]!.options[0]!.explain = 'that was stupid')],
    ['emoji in a clue', (r: Draft) => (r.slots[0]!.options[0]!.clue = 'found it 🎉')],
    ['a broken schema', (r: Draft) => r.slots.pop()],
  ])('rejects %s with a friendly reason', (_, mutate) => {
    const round = clone();
    mutate(round);
    const result = checkSharedRound(round);
    expect(result).toHaveProperty('error');
    expect(('error' in result && result.error.length) || 0).toBeGreaterThan(5);
  });

  it('rejects a giant field the Round Maker could never produce', () => {
    const round = clone();
    round.intro = 'A'.repeat(MAX_FIELD_CHARS + 1);
    expect(checkSharedRound(round)).toEqual({
      error: `Keep each box under ${MAX_FIELD_CHARS} characters.`,
    });
  });

  it('rejects an oversized payload before parsing it', () => {
    const round = clone();
    round.intro = 'A'.repeat(MAX_ROUND_CHARS);
    expect(checkSharedRound(round)).toHaveProperty('error');
  });

  it.each([
    ['a blank topic', (r: Draft) => (r.topic = ''), 'Fill in the topic.'],
    [
      'a blank clue',
      (r: Draft) => (r.slots[1]!.options[0]!.clue = ' '),
      'Part 2, option 1: fill in "What a search would show".',
    ],
    [
      'a long option',
      (r: Draft) => (r.slots[0]!.options[1]!.text = 'one two three four five six seven eight nine'),
      'Part 1, option 2: keep the option to 8 words or fewer.',
    ],
  ])('explains %s in plain words', (_, mutate, message) => {
    const round = clone();
    mutate(round);
    expect(checkSharedRound(round)).toEqual({ error: message });
  });

  it('never shows schema jargon for a missing round', () => {
    expect(checkSharedRound(undefined)).toEqual({ error: 'That round could not be read.' });
  });

  it('rejects junk', () => {
    expect(checkSharedRound(null)).toHaveProperty('error');
  });
});
