import type { BadgeId, Progress } from './rewards';

export type AvatarPart = 'body' | 'eyes' | 'glow' | 'topper';

export type Unlock = { stars: number } | { badge: BadgeId } | { streak: number } | null;

export interface AvatarItem {
  id: string;
  part: AvatarPart;
  name: string;
  unlock: Unlock;
}

const item = (part: AvatarPart, id: string, name: string, unlock: Unlock = null): AvatarItem => ({
  id,
  part,
  name,
  unlock,
});

export const AVATAR_ITEMS: readonly AvatarItem[] = [
  item('body', 'mint', 'Mint'),
  item('body', 'coral', 'Coral'),
  item('body', 'sky', 'Sky'),
  item('body', 'gold', 'Sun'),
  item('body', 'violet', 'Grape', { stars: 3 }),
  item('body', 'rose', 'Rose', { stars: 6 }),
  item('body', 'lime', 'Lime', { stars: 10 }),
  item('body', 'midnight', 'Midnight', { stars: 20 }),
  item('eyes', 'orb', 'Orb'),
  item('eyes', 'square', 'Pixel'),
  item('eyes', 'bar', 'Visor', { stars: 3 }),
  item('eyes', 'diamond', 'Gem', { stars: 8 }),
  item('eyes', 'ring', 'Ring', { badge: 'specifics-first' }),
  item('glow', 'cyan', 'Cyan'),
  item('glow', 'gold', 'Gold'),
  item('glow', 'pink', 'Pink'),
  item('glow', 'lime', 'Lime', { stars: 6 }),
  item('glow', 'white', 'Snow', { badge: 'good-catch' }),
  item('glow', 'ember', 'Ember', { stars: 15 }),
  item('topper', 'crest', 'Crest'),
  item('topper', 'antenna', 'Antenna'),
  item('topper', 'none', 'Nothing'),
  item('topper', 'cap', 'Cap', { stars: 6 }),
  item('topper', 'headphones', 'Headphones', { streak: 3 }),
  item('topper', 'halo', 'Halo', { badge: 'three-star' }),
  item('topper', 'crown', 'Crown', { stars: 30 }),
];

export type PipLook = Record<AvatarPart, string>;

export const DEFAULT_LOOK: PipLook = { body: 'mint', eyes: 'orb', glow: 'cyan', topper: 'crest' };

const ITEMS_BY_KEY = new Map(AVATAR_ITEMS.map((entry) => [`${entry.part}:${entry.id}`, entry]));

export function isUnlocked(entry: AvatarItem, progress: Progress): boolean {
  const { unlock } = entry;
  if (unlock === null) return true;
  if ('stars' in unlock) return progress.totalStars >= unlock.stars;
  if ('streak' in unlock) return progress.bestStreak >= unlock.streak;
  return progress.badges.includes(unlock.badge);
}

export function unlockHint(unlock: Unlock, badgeTitle: (id: BadgeId) => string): string {
  if (unlock === null) return 'Free';
  if ('stars' in unlock) return `${unlock.stars} stars`;
  if ('streak' in unlock) return `${unlock.streak}-day streak`;
  return `Badge: ${badgeTitle(unlock.badge)}`;
}

export function sanitizeLook(stored: unknown, progress: Progress): PipLook {
  const raw =
    typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {};
  const parts = Object.keys(DEFAULT_LOOK) as AvatarPart[];
  return Object.fromEntries(
    parts.map((part) => {
      const entry = ITEMS_BY_KEY.get(`${part}:${String(raw[part])}`);
      return [part, entry && isUnlocked(entry, progress) ? entry.id : DEFAULT_LOOK[part]];
    }),
  ) as PipLook;
}

export function newlyUnlocked(before: Progress, after: Progress): AvatarItem[] {
  return AVATAR_ITEMS.filter((entry) => !isUnlocked(entry, before) && isUnlocked(entry, after));
}
