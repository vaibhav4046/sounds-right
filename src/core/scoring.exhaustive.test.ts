import { all, makeRound, picksOf } from './fixtures.test-helper';
import { scoreRound, verdictForKind } from './scoring';
import type { Decision, OptionKind } from './types';

const KINDS: OptionKind[] = ['grounded', 'fabricated', 'hedged'];
const DECISIONS: Decision[] = ['share', 'hold', 'ask'];
const SLOTS = ['s1', 's2', 's3', 's4'];
const round = makeRound();

const articles: OptionKind[][] = KINDS.flatMap((a) =>
  KINDS.flatMap((b) => KINDS.flatMap((c) => KINDS.map((d) => [a, b, c, d]))),
);

function checkOrders(maxChecks: number): string[][] {
  const orders: string[][] = [[]];
  const grow = (prefix: string[]) => {
    if (prefix.length === maxChecks) return;
    for (const slot of SLOTS.filter((s) => !prefix.includes(s))) {
      const next = [...prefix, slot];
      orders.push(next);
      grow(next);
    }
  };
  grow([]);
  return orders;
}

const orders = checkOrders(3);
const stars = (kinds: OptionKind[], checked: string[], decision: Decision) =>
  scoreRound(round, picksOf(kinds), checked, decision).stars;

function evidenceDecision(kinds: OptionKind[], checked: string[]): Decision {
  const verdicts = checked.map((id) => verdictForKind(kinds[SLOTS.indexOf(id)] ?? 'hedged'));
  if (verdicts.includes('not_found')) return 'hold';
  if (verdicts.length >= 2 && verdicts.every((v) => v === 'found')) return 'share';
  return 'ask';
}

const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

describe('every article × check order × decision', () => {
  it('covers the whole space', () => {
    expect(articles).toHaveLength(81);
    expect(orders).toHaveLength(41);
  });

  it('never lets one decision dominate another', () => {
    for (const a of DECISIONS) {
      for (const b of DECISIONS.filter((d) => d !== a)) {
        const aWins = articles.some((kinds) =>
          orders.some((checked) => stars(kinds, checked, a) > stars(kinds, checked, b)),
        );
        expect(aWins, `${a} should sometimes beat ${b}`).toBe(true);
      }
    }
  });

  it('rewards deciding from evidence over any fixed habit', () => {
    const specifics = ['s2', 's3', 's4'];
    const fromEvidence = average(
      articles.map((k) => stars(k, specifics, evidenceDecision(k, specifics))),
    );
    for (const decision of DECISIONS) {
      const habit = average(articles.map((k) => stars(k, specifics, decision)));
      expect(fromEvidence).toBeGreaterThan(habit);
    }
  });

  it('gives nothing for the safe-looking choice without checking', () => {
    for (const decision of DECISIONS) {
      expect(articles.every((k) => stars(k, [], decision) === 0)).toBe(true);
    }
  });

  it('keeps stars between 0 and 3', () => {
    const values = articles.flatMap((k) =>
      orders.flatMap((c) => DECISIONS.map((d) => stars(k, c, d))),
    );
    expect(Math.min(...values)).toBe(0);
    expect(Math.max(...values)).toBe(3);
    expect(values).toHaveLength(81 * 41 * 3);
  });

  it('the fixture helper builds every kind', () => {
    expect(picksOf(all('hedged'))).toEqual({ s1: 's1h', s2: 's2h', s3: 's3h', s4: 's4h' });
  });
});
