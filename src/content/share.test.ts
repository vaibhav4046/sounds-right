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

describe('checkSharedRound: safety in every field a pupil sees', () => {
  const rejects = (mutate: (r: Draft) => void) => {
    const round = clone();
    mutate(round);
    return checkSharedRound(round);
  };

  it.each([
    [
      'an insult naming a classmate',
      (r: Draft) => (r.friendMessage = 'Tom Briggs in 9B is a loser'),
    ],
    ['an insult in the friend name', (r: Draft) => (r.friend = 'Ugly Amy')],
    ['bullying', (r: Draft) => (r.friendMessage = 'nobody likes you, kys')],
    ['swearing', (r: Draft) => (r.intro = 'this is total shit')],
    ['a swear inside a word', (r: Draft) => (r.headline = 'Absolutely fucking true')],
    ['a starred word', (r: Draft) => (r.friendMessage = 'you are so st*pid')],
    ['a starred swear', (r: Draft) => (r.lesson = 'what the f*** is this')],
    ['leetspeak', (r: Draft) => (r.friendMessage = 'what a l1ar')],
    ['symbols for letters', (r: Draft) => (r.topic = 'Is Sam a $tupid id!0t?')],
    ['stretched letters', (r: Draft) => (r.friendMessage = 'stuuuupid')],
    ['spaced letters', (r: Draft) => (r.friendMessage = 's t u p i d')],
    ['dotted letters', (r: Draft) => (r.friendMessage = 'i.d.i.o.t')],
    ['accented letters', (r: Draft) => (r.friendMessage = 'ìdíót')],
    ['capitals', (r: Draft) => (r.friendMessage = 'IDIOT')],
    ['an old tone word', (r: Draft) => (r.slots[0]!.options[0]!.explain = 'that was stupid')],
  ])('rejects %s', (_, mutate) => {
    expect(rejects(mutate)).toHaveProperty('error');
  });

  it.each([
    ['a phone number in friendMessage', (r: Draft) => (r.friendMessage = 'text 07700 900123')],
    ['a phone number in friend', (r: Draft) => (r.friend = '07700900123')],
    ['an international number', (r: Draft) => (r.friendMessage = 'call +44 (7700) 900123')],
    ['a Snapchat handle', (r: Draft) => (r.friendMessage = 'add me on snapchat jake_b07')],
    ['a short snap tag', (r: Draft) => (r.friend = 'sc: jakeyb')],
    ['an @handle', (r: Draft) => (r.friend = '@jake.b_07')],
    ['an add-me request', (r: Draft) => (r.friendMessage = 'add me on insta')],
    ['a www. link in friendMessage', (r: Draft) => (r.friendMessage = 'see www.example.com')],
    ['a www. link in friend', (r: Draft) => (r.friend = 'www.example.com')],
    ['discord dot gg', (r: Draft) => (r.friendMessage = 'join discord dot gg slash abc')],
    ['a bracketed dot', (r: Draft) => (r.friendMessage = 'example[.]com')],
    ['a link domain', (r: Draft) => (r.friendMessage = 'go to discord.gg/abc')],
    ['an email in friend', (r: Draft) => (r.friend = 'kid@example.com')],
    ['an email written out', (r: Draft) => (r.friendMessage = 'kid at gmail dot com')],
  ])('rejects %s', (_, mutate) => {
    expect(rejects(mutate)).toHaveProperty('error');
  });

  it('does not repeat a swear word back in the error', () => {
    const result = rejects((r) => (r.intro = 'this is total shit'));
    expect('error' in result && result.error).not.toMatch(/shit/i);
  });

  it.each([
    'Dumbbells help you train',
    'A classic class of assassins passed the test',
    'Charles Dickens wrote at Scunthorpe',
    'Flame retardant foam stops sparks',
    'Sussex has 1,600,000 people and 8 hours of sun',
    'TikTok is popular with teens',
    'A red dot on the map',
    'Octopuses can taste with their arms',
    'In 1969 people walked on the Moon',
    'C# and F# are #1 for some coders',
    'Arsenal fans drink cocktails in Essex',
    'The wind was looser and the fog thick',
  ])('still accepts ordinary text: %s', (sentence) => {
    const round = clone();
    round.intro = sentence;
    round.friendMessage = sentence;
    expect(checkSharedRound(round)).toHaveProperty('round');
  });

  const files = import.meta.glob<{ default: unknown }>('./rounds/*.json', { eager: true });
  it.each(Object.keys(files))('accepts the authored round %s', (path) => {
    expect(checkSharedRound(files[path]?.default)).toHaveProperty('round');
  });
});
