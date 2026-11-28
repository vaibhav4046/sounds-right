import { previousDay } from './daily';
import type { RoundResult } from './types';

export type BadgeId =
  | 'first-draft'
  | 'good-catch'
  | 'specifics-first'
  | 'three-star'
  | 'honest-pip'
  | 'second-opinion'
  | 'on-a-roll'
  | 'week-of-checks'
  | 'clean-sweep';

export interface Badge {
  id: BadgeId;
  title: string;
  blurb: string;
}

export const BADGES: readonly Badge[] = [
  { id: 'first-draft', title: 'First draft', blurb: 'Finished your first round.' },
  { id: 'good-catch', title: 'Good catch', blurb: 'Held back an article with made-up bits.' },
  {
    id: 'specifics-first',
    title: 'Specifics first',
    blurb: 'Checked a number, name or quote first.',
  },
  { id: 'three-star', title: 'Three-star check', blurb: 'Earned all three stars in one round.' },
  { id: 'honest-pip', title: 'Honest Pip', blurb: 'Let Pip say "not sure" twice in one round.' },
  { id: 'second-opinion', title: 'Second opinion', blurb: 'Asked someone before deciding.' },
  { id: 'on-a-roll', title: 'On a roll', blurb: 'Played 3 days in a row.' },
  { id: 'week-of-checks', title: 'Week of checks', blurb: 'Played 7 days in a row.' },
  { id: 'clean-sweep', title: 'Clean sweep', blurb: 'Three stars on every round of the story.' },
];

export interface Progress {
  streak: number;
  bestStreak: number;
  lastDay: string | null;
  totalStars: number;
  roundsPlayed: number;
  badges: BadgeId[];
  /** Best stars per round key, so replays only add stars you have not earned before. */
  best?: Record<string, number>;
}

export const emptyProgress: Progress = {
  streak: 0,
  bestStreak: 0,
  lastDay: null,
  totalStars: 0,
  roundsPlayed: 0,
  badges: [],
  best: {},
};

export interface Rank {
  min: number;
  title: string;
}

export const RANKS: readonly Rank[] = [
  { min: 0, title: 'Rookie checker' },
  { min: 6, title: 'Claim spotter' },
  { min: 15, title: 'Source sleuth' },
  { min: 30, title: 'Fact finder' },
  { min: 50, title: 'Truth keeper' },
];

export function rankFor(totalStars: number): { current: Rank; next: Rank | null } {
  const reached = RANKS.filter((rank) => totalStars >= rank.min);
  const current = reached[reached.length - 1] ?? (RANKS[0] as Rank);
  return { current, next: RANKS[reached.length] ?? null };
}

export function nextStreak(progress: Progress, today: string): number {
  if (progress.lastDay === today) return Math.max(1, progress.streak);
  return progress.lastDay === previousDay(today) ? progress.streak + 1 : 1;
}

function earnedBadges(
  results: readonly RoundResult[],
  streak: number,
  isFullStory: boolean,
): BadgeId[] {
  const any = (test: (result: RoundResult) => boolean) => results.some(test);
  const checks: [BadgeId, boolean][] = [
    ['first-draft', results.length > 0],
    ['good-catch', any((r) => r.outcome === 'caught' && r.checkedSlotIds.length > 0)],
    ['specifics-first', any((r) => r.rules.specifics)],
    ['three-star', any((r) => r.stars === 3)],
    ['honest-pip', any((r) => r.hedgedCount >= 2)],
    ['second-opinion', any((r) => r.decision === 'ask' && r.checkedSlotIds.length > 0)],
    ['on-a-roll', streak >= 3],
    ['week-of-checks', streak >= 7],
    ['clean-sweep', isFullStory && results.length > 1 && results.every((r) => r.stars === 3)],
  ];
  return checks.filter(([, earned]) => earned).map(([id]) => id);
}

type Recorded = { progress: Progress; newBadges: BadgeId[] };

/** Saves one finished round straight away, so leaving mid-story never loses it. */
export function recordRound(
  progress: Progress,
  result: RoundResult,
  key: string,
  today: string,
): Recorded {
  const streak = nextStreak(progress, today);
  const owned = new Set(progress.badges);
  const newBadges = earnedBadges([result], streak, false).filter((id) => !owned.has(id));
  const before = progress.best?.[key] ?? 0;
  return {
    newBadges,
    progress: {
      ...progress,
      streak,
      bestStreak: Math.max(progress.bestStreak, streak),
      lastDay: today,
      totalStars: progress.totalStars + Math.max(0, result.stars - before),
      roundsPlayed: progress.roundsPlayed + 1,
      badges: [...progress.badges, ...newBadges],
      best: { ...progress.best, [key]: Math.max(before, result.stars) },
    },
  };
}

/** Badges that need the whole story, such as a clean sweep. Adds no stars. */
export function finishStory(
  progress: Progress,
  results: readonly RoundResult[],
  isFullStory: boolean,
): Recorded {
  const owned = new Set(progress.badges);
  const newBadges = earnedBadges(results, progress.streak, isFullStory).filter(
    (id) => !owned.has(id),
  );
  return { newBadges, progress: { ...progress, badges: [...progress.badges, ...newBadges] } };
}

export function recordSession(
  progress: Progress,
  results: readonly RoundResult[],
  today: string,
  isFullStory: boolean,
  keyFor: (result: RoundResult) => string = (result) => result.roundId,
): Recorded {
  let current = progress;
  const newBadges: BadgeId[] = [];
  for (const result of results) {
    const step = recordRound(current, result, keyFor(result), today);
    current = step.progress;
    newBadges.push(...step.newBadges);
  }
  const end = finishStory(current, results, isFullStory);
  return { progress: end.progress, newBadges: [...newBadges, ...end.newBadges] };
}
