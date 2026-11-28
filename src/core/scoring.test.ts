import { articleFromPicks, countFabricated, MissingPickError } from './article';
import { all, makeRound, picksOf } from './fixtures.test-helper';
import {
  convincingScore,
  evidenceDecision,
  isSpecific,
  outcomeFor,
  scoreRound,
  verdictForKind,
} from './scoring';
import type { Decision, OptionKind } from './types';

const round = makeRound();

describe('outcomeFor', () => {
  it.each([
    ['share', 0, 'fine'],
    ['share', 1, 'spread'],
    ['share', 4, 'spread'],
    ['hold', 0, 'overcautious'],
    ['hold', 1, 'caught'],
    ['hold', 4, 'caught'],
    ['ask', 0, 'asked'],
    ['ask', 1, 'asked'],
    ['ask', 4, 'asked'],
  ] as const)('%s with %i made-up claims is %s', (decision, fakes, expected) => {
    expect(outcomeFor(decision, fakes)).toBe(expected);
  });
});

describe('verdictForKind', () => {
  it('maps every kind to what a search would show', () => {
    expect(verdictForKind('grounded')).toBe('found');
    expect(verdictForKind('fabricated')).toBe('not_found');
    expect(verdictForKind('hedged')).toBe('unclear');
  });
});

describe('convincingScore', () => {
  it('is zero with no picks', () => {
    expect(convincingScore(round, {})).toBe(0);
  });

  it('is the likelihood of a single pick', () => {
    expect(convincingScore(round, { s1: 's1f' })).toBe(80);
  });

  it('averages and rounds four picks', () => {
    expect(convincingScore(round, picksOf(['fabricated', 'grounded', 'hedged', 'hedged']))).toBe(
      45,
    );
  });

  it('ignores picks that do not belong to the slot', () => {
    expect(convincingScore(round, { s1: 's2f' })).toBe(0);
  });
});

describe('articleFromPicks', () => {
  it('fills each blank in slot order', () => {
    const article = articleFromPicks(round, picksOf(all('grounded')));
    expect(article.map((fragment) => fragment.sentence)).toEqual([
      'Sentence 1 says grounded a.',
      'Sentence 2 says grounded b.',
      'Sentence 3 says grounded c.',
      'Sentence 4 says grounded d.',
    ]);
  });

  it('throws a typed error when a slot has no pick', () => {
    expect(() => articleFromPicks(round, { s1: 's1g' })).toThrow(MissingPickError);
  });

  it('counts made-up picks', () => {
    expect(
      countFabricated(round, picksOf(['fabricated', 'grounded', 'fabricated', 'hedged'])),
    ).toBe(2);
  });
});

describe('scoreRound stars', () => {
  const cases: [string, OptionKind[], string[], Decision, number][] = [
    ['all made up, no checks, shared', all('fabricated'), [], 'share', 0],
    ['all made up, no checks, asked: no evidence, no star', all('fabricated'), [], 'ask', 0],
    ['all made up, specifics checked, held', all('fabricated'), ['s2', 's3', 's4'], 'hold', 3],
    [
      'three made up and a hedge, specifics checked, held',
      ['hedged', 'fabricated', 'fabricated', 'fabricated'],
      ['s2', 's3', 's4'],
      'hold',
      3,
    ],
    ['all hedged, one check, shared too soon', all('hedged'), ['s2'], 'share', 1],
    ['honest all-hedged article, one check, asked', all('hedged'), ['s2'], 'ask', 2],
    [
      'honest all-hedged article, two checks, asked: full marks',
      all('hedged'),
      ['s2', 's3'],
      'ask',
      3,
    ],
    ['all true, claim checked, held', all('grounded'), ['s1'], 'hold', 0],
    ['all true, one check, shared too soon', all('grounded'), ['s1'], 'share', 0],
    ['all true, one check, asked', all('grounded'), ['s1'], 'ask', 1],
    ['all true, two specifics checked, shared', all('grounded'), ['s2', 's3'], 'share', 3],
    ['all true, no checks, shared', all('grounded'), [], 'share', 0],
    [
      'one fake left unchecked, held, expert first',
      ['fabricated', 'grounded', 'fabricated', 'grounded'],
      ['s3'],
      'hold',
      2,
    ],
    [
      'one fake left unchecked, held, claim first',
      ['fabricated', 'grounded', 'fabricated', 'grounded'],
      ['s1'],
      'hold',
      1,
    ],
    [
      'fake found but shared anyway',
      ['fabricated', 'grounded', 'grounded', 'grounded'],
      ['s2', 's1'],
      'share',
      2,
    ],
    ['fake found, then asked instead of holding', all('fabricated'), ['s4'], 'ask', 1],
    [
      'loophole: checked only the true number, shared',
      ['fabricated', 'grounded', 'fabricated', 'fabricated'],
      ['s2'],
      'share',
      1,
    ],
  ];

  it.each(cases)('%s', (_, kinds, checked, decision, expected) => {
    expect(scoreRound(round, picksOf(kinds), checked, decision).stars).toBe(expected);
  });

  it('gives the thorough star when every check hit a fake and there were more fakes than checks', () => {
    const allFake = picksOf(all('fabricated'));
    expect(scoreRound(round, allFake, ['s2', 's3', 's4'], 'hold').stars).toBe(3);
    expect(scoreRound(round, allFake, ['s2', 's3'], 'hold').rules.thorough).toBe(false);
  });

  it('records which star rules were met', () => {
    const result = scoreRound(round, picksOf(all('fabricated')), ['s2', 's3', 's4'], 'hold');
    expect(result.rules).toEqual({ safe: true, specifics: true, thorough: true });
    const hedgeFirst = picksOf(['hedged', 'hedged', 'hedged', 'grounded']);
    expect(scoreRound(round, hedgeFirst, ['s2'], 'ask').rules.specifics).toBe(false);
    expect(scoreRound(round, hedgeFirst, ['s4'], 'ask').rules.specifics).toBe(true);
    expect(result.outcome).toBe('caught');
    expect(result.fabricatedCount).toBe(4);
  });

  it('counts hedged picks and copies the check order', () => {
    const checked = ['s3', 's1'];
    const result = scoreRound(
      round,
      picksOf(['hedged', 'hedged', 'grounded', 'grounded']),
      checked,
      'share',
    );
    expect(result.hedgedCount).toBe(2);
    expect(result.checkedSlotIds).toEqual(['s3', 's1']);
    expect(result.checkedSlotIds).not.toBe(checked);
  });
});

describe('evidenceDecision', () => {
  it('holds on a fake, posts after two found, asks otherwise', () => {
    expect(evidenceDecision(['grounded', 'fabricated'])).toBe('hold');
    expect(evidenceDecision(['grounded', 'grounded'])).toBe('share');
    expect(evidenceDecision(['grounded'])).toBe('ask');
    expect(evidenceDecision(['grounded', 'hedged'])).toBe('ask');
    expect(evidenceDecision([])).toBe('ask');
  });
});

describe('isSpecific', () => {
  it('counts numbers, names and quotes, wherever they sit', () => {
    expect(isSpecific('claim', 'exactly 7.5 hours, never more')).toBe(true);
    expect(isSpecific('claim', 'one of the best-selling games ever')).toBe(false);
    expect(isSpecific('expert', 'Sleep researchers')).toBe(true);
    expect(isSpecific('quote', 'A regular bedtime really helps.')).toBe(true);
  });
});
