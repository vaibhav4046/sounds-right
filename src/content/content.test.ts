import { loadRounds } from './loader';
import { bannedWordsIn, ContentError, parseRound } from './schema';
import sleep from './rounds/01-sleep.json';

const files = import.meta.glob<{ default: unknown }>('./rounds/*.json', { eager: true });
const EMOJI = /\p{Extended_Pictographic}/u;
const clone = () => JSON.parse(JSON.stringify(sleep));

describe('every round file', () => {
  it.each(Object.keys(files))('%s passes the schema', (path) => {
    expect(() => parseRound(files[path]?.default, path)).not.toThrow();
  });

  it.each(Object.keys(files))('%s uses kind words only', (path) => {
    expect(bannedWordsIn(files[path]?.default)).toEqual([]);
  });

  it.each(Object.keys(files))('%s has no emoji in claims, clues or explanations', (path) => {
    const round = parseRound(files[path]?.default, path);
    const strings = round.slots.flatMap((s) => [
      s.prompt,
      ...s.options.flatMap((o) => [o.text, o.clue, o.explain, o.sentence ?? '']),
    ]);
    expect(strings.filter((s) => EMOJI.test(s))).toEqual([]);
  });

  it('has unique round ids and at least two rounds', () => {
    const ids = loadRounds().map((round) => round.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(2);
  });

  it('has a slot where the most likely option is true, in every round', () => {
    for (const round of loadRounds()) {
      const topIsTrue = round.slots.some((slot) => {
        const top = [...slot.options].sort((a, b) => b.likelihood - a.likelihood)[0];
        return top?.kind === 'grounded';
      });
      expect(topIsTrue, round.id).toBe(true);
    }
  });
});

describe('the schema rejects bad content', () => {
  const rejects = (mutate: (round: ReturnType<typeof clone>) => void) => {
    const round = clone();
    mutate(round);
    return () => parseRound(round, 'bad.json');
  };

  it('likelihood above 100', () => {
    expect(rejects((r) => (r.slots[0].options[0].likelihood = 150))).toThrow(ContentError);
  });

  it('a missing kind', () => {
    expect(rejects((r) => delete r.slots[0].options[0].kind)).toThrow(/kind/);
  });

  it('three slots instead of four', () => {
    expect(rejects((r) => r.slots.pop())).toThrow(ContentError);
  });

  it('one allowed check', () => {
    expect(rejects((r) => (r.checksAllowed = 1))).toThrow(ContentError);
  });

  it('a slot with nothing made up', () => {
    expect(rejects((r) => (r.slots[1].options = r.slots[1].options.slice(1)))).toThrow(/made-up/);
  });

  it('a slot with only made-up options', () => {
    expect(rejects((r) => r.slots[3].options.splice(2, 1))).toThrow(/true or hedged/);
  });

  it('a confident hedge', () => {
    expect(rejects((r) => (r.slots[0].options[2].likelihood = 60))).toThrow(/hedge/);
  });

  it('long option text and duplicate ids', () => {
    expect(
      rejects((r) => (r.slots[0].options[0].text = 'one two three four five six seven eight nine')),
    ).toThrow(/8 words/);
    expect(rejects((r) => (r.slots[1].id = 's1'))).toThrow(/Duplicate/);
  });

  it('a prompt without a blank', () => {
    expect(rejects((r) => (r.slots[0].prompt = 'No blank here.'))).toThrow(/___/);
  });

  it('names the file in the error', () => {
    expect(() => loadRounds({ './rounds/x.json': { default: {} } })).toThrow(/x\.json/);
  });

  it('spots unkind words', () => {
    expect(bannedWordsIn({ a: 'You were WRONG' })).toEqual(['wrong']);
    expect(bannedWordsIn({ a: 'a failure', b: 'two liars' })).toEqual(['fail', 'liar']);
    expect(bannedWordsIn({ a: 'Leo lifts a dumbbell', b: 'liaison' })).toEqual([]);
  });
});

describe('server catalog', () => {
  it('lists the same rounds, in the same order, as the app loader', async () => {
    const { CATALOG } = await import('./catalog');
    expect(CATALOG.map((r) => r.id)).toEqual(loadRounds().map((r) => r.id));
  });
});

describe('sources', () => {
  it('every true claim in a shipped round links to a source', () => {
    const missing = loadRounds().flatMap((round) =>
      round.slots.flatMap((slot) =>
        slot.options
          .filter((o) => o.kind === 'grounded' && !o.source)
          .map((o) => `${round.id}/${o.id}`),
      ),
    );
    expect(missing).toEqual([]);
  });
});
