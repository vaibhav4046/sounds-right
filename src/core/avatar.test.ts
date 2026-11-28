import {
  AVATAR_ITEMS,
  DEFAULT_LOOK,
  isUnlocked,
  newlyUnlocked,
  sanitizeLook,
  unlockHint,
} from './avatar';
import { emptyProgress, type Progress } from './rewards';

const withStars = (totalStars: number): Progress => ({ ...emptyProgress, totalStars });
const find = (part: string, id: string) =>
  AVATAR_ITEMS.find((i) => i.part === part && i.id === id)!;

describe('avatar unlocks', () => {
  it('gives every part at least two free choices, including the default', () => {
    for (const part of ['body', 'eyes', 'glow', 'topper'] as const) {
      const free = AVATAR_ITEMS.filter((i) => i.part === part && isUnlocked(i, emptyProgress));
      expect(free.length).toBeGreaterThanOrEqual(2);
      expect(free.map((i) => i.id)).toContain(DEFAULT_LOOK[part]);
    }
  });

  it('unlocks by stars, best streak and badges', () => {
    expect(isUnlocked(find('topper', 'crown'), withStars(29))).toBe(false);
    expect(isUnlocked(find('topper', 'crown'), withStars(30))).toBe(true);
    expect(isUnlocked(find('topper', 'headphones'), { ...emptyProgress, bestStreak: 3 })).toBe(
      true,
    );
    expect(isUnlocked(find('topper', 'halo'), { ...emptyProgress, badges: ['three-star'] })).toBe(
      true,
    );
    expect(isUnlocked(find('topper', 'halo'), emptyProgress)).toBe(false);
  });

  it('has unique ids per part', () => {
    const keys = AVATAR_ITEMS.map((i) => `${i.part}:${i.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('describes how to unlock', () => {
    const title = () => 'Three-star check';
    expect(unlockHint(null, title)).toBe('Free');
    expect(unlockHint({ stars: 6 }, title)).toBe('6 stars');
    expect(unlockHint({ streak: 3 }, title)).toBe('3-day streak');
    expect(unlockHint({ badge: 'three-star' }, title)).toBe('Badge: Three-star check');
  });
});

describe('sanitizeLook', () => {
  it('falls back to defaults for junk', () => {
    expect(sanitizeLook(null, emptyProgress)).toEqual(DEFAULT_LOOK);
    expect(sanitizeLook({ body: 'plaid', eyes: 4 }, emptyProgress)).toEqual(DEFAULT_LOOK);
  });

  it('refuses locked items and keeps unlocked ones', () => {
    const look = { body: 'coral', eyes: 'diamond', glow: 'pink', topper: 'crown' };
    expect(sanitizeLook(look, emptyProgress)).toEqual({
      body: 'coral',
      eyes: 'orb',
      glow: 'pink',
      topper: 'crest',
    });
    expect(sanitizeLook(look, withStars(30))).toEqual(look);
  });
});

describe('newlyUnlocked', () => {
  it('lists items crossed by this session', () => {
    const fresh = newlyUnlocked(withStars(2), withStars(6)).map((i) => i.id);
    expect(fresh).toEqual(expect.arrayContaining(['violet', 'rose', 'bar', 'lime', 'cap']));
    expect(fresh).not.toContain('crown');
    expect(newlyUnlocked(withStars(6), withStars(6))).toEqual([]);
  });
});
