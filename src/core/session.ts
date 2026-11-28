import { classSeed } from './classCode';
import { storyOrder } from './daily';
import { hashString } from './shuffle';
import type { Mode } from './types';

export const STORY_ROUNDS = 4;

interface SessionPlanInput {
  mode: Mode;
  classCode: string | null;
  roundCount: number;
  today: string;
  dailyIndex: number;
  plays: number;
  now: number;
}

export function planSession({
  mode,
  classCode,
  roundCount,
  today,
  dailyIndex,
  plays,
  now,
}: SessionPlanInput) {
  if (classCode) {
    const seed = classSeed(classCode);
    return { seed, order: storyOrder(roundCount, seed).slice(0, STORY_ROUNDS) };
  }
  if (mode === 'daily') return { seed: hashString(today), order: [dailyIndex] };
  if (plays === 0) return { seed: 1, order: storyOrder(roundCount).slice(0, STORY_ROUNDS) };
  const seed = now >>> 0;
  return { seed, order: storyOrder(roundCount, seed).slice(0, STORY_ROUNDS) };
}
