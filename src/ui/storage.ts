import { BADGES, emptyProgress, type BadgeId, type Progress } from '../core/rewards';

export function readStore(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeStore(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

const PROGRESS_KEY = 'sr:progress';
const BADGE_IDS = new Set<string>(BADGES.map((badge) => badge.id));

export const count = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;

export function parseProgress(stored: unknown): Progress {
  if (typeof stored !== 'object' || stored === null) return emptyProgress;
  const raw = stored as Record<string, unknown>;
  const badges = Array.isArray(raw.badges)
    ? raw.badges.filter((id): id is BadgeId => typeof id === 'string' && BADGE_IDS.has(id))
    : [];
  return {
    streak: count(raw.streak),
    bestStreak: count(raw.bestStreak),
    lastDay: typeof raw.lastDay === 'string' ? raw.lastDay : null,
    totalStars: count(raw.totalStars),
    roundsPlayed: count(raw.roundsPlayed),
    badges: [...new Set(badges)],
    best:
      typeof raw.best === 'object' && raw.best !== null
        ? Object.fromEntries(
            Object.entries(raw.best as Record<string, unknown>)
              .filter(([, stars]) => typeof stars === 'number' && stars >= 0 && stars <= 3)
              .map(([key, stars]) => [key, Math.floor(stars as number)]),
          )
        : {},
  };
}

export function loadProgress(): Progress {
  return parseProgress(readStore(PROGRESS_KEY));
}

export function saveProgress(progress: Progress) {
  writeStore(PROGRESS_KEY, progress);
}
