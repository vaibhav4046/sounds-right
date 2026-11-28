import { emptyProgress } from '../core/rewards';
import { parsePrefs } from './a11y/prefs';
import { parseProgress } from './storage';

describe('parseProgress keeps bad saves from breaking the game', () => {
  it.each([null, 7, 'x', [], {}])('falls back for %j', (stored) => {
    expect(parseProgress(stored)).toEqual(emptyProgress);
  });

  it('drops wrong types field by field', () => {
    expect(parseProgress({ totalStars: '5', streak: -2, badges: 'x', lastDay: 3 })).toEqual(
      emptyProgress,
    );
  });

  it('keeps valid fields and known, unique badges', () => {
    const progress = parseProgress({
      streak: 2,
      bestStreak: 4,
      lastDay: '2026-11-28',
      totalStars: 9.7,
      roundsPlayed: 3,
      badges: ['good-catch', 'good-catch', 'made-up-badge', 42],
    });
    expect(progress).toEqual({
      streak: 2,
      bestStreak: 4,
      lastDay: '2026-11-28',
      totalStars: 9,
      roundsPlayed: 3,
      badges: ['good-catch'],
      best: {},
    });
  });

  it('keeps only sane best-star records', () => {
    expect(parseProgress({ best: { r1: 3, r2: 7, r3: 'x', r4: 1.5 } }).best).toEqual({
      r1: 3,
      r4: 1,
    });
  });
});

describe('parsePrefs', () => {
  it('rejects unknown values and unsafe speech rates', () => {
    expect(parsePrefs({ size: 'huge', easy: 'yes', motion: 'wild', rate: 'abc' })).toEqual({
      size: 'm',
      easy: false,
      motion: 'auto',
      rate: 0.95,
      sound: false,
    });
  });

  it('keeps valid choices', () => {
    expect(
      parsePrefs({ size: 'xl', easy: true, motion: 'reduce', rate: 1.2, sound: false }),
    ).toEqual({
      size: 'xl',
      easy: true,
      motion: 'reduce',
      rate: 1.2,
      sound: false,
    });
  });
});
