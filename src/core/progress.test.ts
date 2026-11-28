import { dailyRoundIndex, dayKey, previousDay, storyOrder } from './daily';
import { all, makeRound, picksOf } from './fixtures.test-helper';
import { emptyProgress, rankFor, recordSession } from './rewards';
import { scoreRound } from './scoring';
import { hashString, shuffleOptions, shuffleSeeded } from './shuffle';
import { buildSummary, formatSummaryText } from './summary';

const round = makeRound();
const perfect = scoreRound(
  round,
  picksOf(['hedged', 'fabricated', 'fabricated', 'fabricated']),
  ['s2', 's3', 's4'],
  'hold',
);
const blank = scoreRound(round, picksOf(all('fabricated')), [], 'share');

describe('shuffle', () => {
  it('is reproducible for a seed and keeps every item', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(shuffleSeeded(items, 42)).toEqual(shuffleSeeded(items, 42));
    expect([...shuffleSeeded(items, 42)].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('changes order across seeds', () => {
    const items = Array.from({ length: 10 }, (_, i) => i);
    expect(shuffleSeeded(items, 1)).not.toEqual(shuffleSeeded(items, 2));
  });

  it('never changes kind or likelihood when shuffling options', () => {
    const shuffled = shuffleOptions(round, 7);
    round.slots.forEach((slot, i) => {
      const byId = new Map(shuffled.slots[i]?.options.map((o) => [o.id, o]));
      slot.options.forEach((option) => expect(byId.get(option.id)).toEqual(option));
    });
  });

  it('hashes strings stably', () => {
    expect(hashString('leo')).toBe(hashString('leo'));
    expect(hashString('leo')).not.toBe(hashString('pip'));
  });
});

describe('daily', () => {
  it('formats local days and steps back across months and years', () => {
    expect(previousDay('not a day')).toBe('');
    expect(dayKey(new Date(2026, 10, 28))).toBe('2026-11-28');
    expect(previousDay('2026-12-01')).toBe('2026-11-30');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
  });

  it('picks the same daily round for everyone on a day', () => {
    const index = dailyRoundIndex('2026-11-28', 6);
    expect(index).toBe(dailyRoundIndex('2026-11-28', 6));
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).toBeLessThan(6);
    expect(dailyRoundIndex('2026-11-28', 0)).toBe(0);
  });

  it('builds story order, shuffled when seeded', () => {
    expect(storyOrder(3)).toEqual([0, 1, 2]);
    expect([...storyOrder(6, 9)].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('rewards', () => {
  it('starts a streak, keeps it the same day, grows it the next day, resets after a gap', () => {
    const day1 = recordSession(emptyProgress, [blank], '2026-11-26', false).progress;
    expect(day1.streak).toBe(1);
    expect(recordSession(day1, [blank], '2026-11-26', false).progress.streak).toBe(1);
    const day2 = recordSession(day1, [blank], '2026-11-27', false).progress;
    expect(day2.streak).toBe(2);
    const day3 = recordSession(day2, [blank], '2026-11-28', false);
    expect(day3.progress.streak).toBe(3);
    expect(day3.newBadges).toContain('on-a-roll');
    expect(recordSession(day3.progress, [blank], '2026-12-05', false).progress).toMatchObject({
      streak: 1,
      bestStreak: 3,
    });
  });

  it('awards badges once and adds stars', () => {
    const first = recordSession(emptyProgress, [perfect], '2026-11-28', false);
    expect(first.newBadges).toEqual(['first-draft', 'good-catch', 'specifics-first', 'three-star']);
    expect(first.progress.totalStars).toBe(3);
    const again = recordSession(first.progress, [perfect], '2026-11-28', false);
    expect(again.newBadges).toEqual([]);
    expect(again.progress.roundsPlayed).toBe(2);
  });

  it('does not let replays farm stars: only improvements on a round count', () => {
    const weak = { ...perfect, stars: 1 as const };
    const first = recordSession(emptyProgress, [weak], '2026-11-28', false).progress;
    expect(first.totalStars).toBe(1);
    const replay = recordSession(first, [weak, weak], '2026-11-28', false).progress;
    expect(replay.totalStars).toBe(1);
    const better = recordSession(replay, [perfect], '2026-11-28', false).progress;
    expect(better.totalStars).toBe(3);
    const daily = recordSession(better, [perfect], '2026-11-29', false, () => 'daily:2026-11-29');
    expect(daily.progress.totalStars).toBe(6);
  });

  it('gives a clean sweep only for a full three-star story', () => {
    expect(
      recordSession(emptyProgress, [perfect, perfect], '2026-11-28', true).newBadges,
    ).toContain('clean-sweep');
    expect(
      recordSession(emptyProgress, [perfect, blank], '2026-11-28', true).newBadges,
    ).not.toContain('clean-sweep');
    expect(
      recordSession(emptyProgress, [perfect, perfect], '2026-11-28', false).newBadges,
    ).not.toContain('clean-sweep');
  });

  it('rewards honest hedges and asking', () => {
    const honest = scoreRound(
      round,
      picksOf(['hedged', 'hedged', 'grounded', 'grounded']),
      ['s1'],
      'ask',
    );
    expect(recordSession(emptyProgress, [honest], '2026-11-28', false).newBadges).toEqual(
      expect.arrayContaining(['honest-pip', 'second-opinion']),
    );
  });

  it('ranks by total stars', () => {
    expect(rankFor(0).current.title).toBe('Rookie checker');
    expect(rankFor(0).next?.min).toBe(6);
    expect(rankFor(16).current.title).toBe('Source sleuth');
    expect(rankFor(99)).toEqual({ current: { min: 50, title: 'Truth keeper' }, next: null });
  });
});

describe('teacher summary', () => {
  it('builds rows and plain text with no personal data', () => {
    const rows = buildSummary([perfect, { ...blank, roundId: 'gone' }], [round]);
    expect(rows[0]).toEqual({
      topic: 'Topic r1',
      madeUp: 3,
      checked: 3,
      decision: 'hold',
      outcome: 'caught',
      stars: 3,
    });
    expect(rows[1]?.topic).toBe('gone');
    const text = formatSummaryText(rows);
    expect(text).toContain('1. Topic r1 | made-up claims: 3 | checked: 3 | Held | stars: 3/3');
    expect(text).toContain('Total stars: 3/6');
  });
});

describe('badges need real checking', () => {
  it('gives no "good catch" or "second opinion" without a single check', () => {
    const lucky = scoreRound(round, picksOf(all('fabricated')), [], 'hold');
    const blindAsk = scoreRound(round, picksOf(all('fabricated')), [], 'ask');
    const badges = recordSession(emptyProgress, [lucky, blindAsk], '2026-11-28', false).newBadges;
    expect(badges).not.toContain('good-catch');
    expect(badges).not.toContain('second-opinion');
  });
});
