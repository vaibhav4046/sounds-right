import { planSession, STORY_ROUNDS } from './session';

const base = {
  classCode: null,
  roundCount: 14,
  today: '2026-11-28',
  dailyIndex: 5,
  plays: 0,
  now: 123,
};

describe('planSession', () => {
  it('starts with the same gentle first story for everyone', () => {
    expect(planSession({ ...base, mode: 'story' }).order).toEqual([0, 1, 2, 3]);
  });

  it('keeps every story to a short session, with fresh rounds on replay', () => {
    const replay = planSession({ ...base, mode: 'story', plays: 1, now: 999 });
    expect(replay.order).toHaveLength(STORY_ROUNDS);
    expect(new Set(replay.order).size).toBe(STORY_ROUNDS);
    expect(replay.order.every((i) => i >= 0 && i < 14)).toBe(true);
  });

  it('gives a class the same four rounds and the daily round to everyone', () => {
    const a = planSession({ ...base, mode: 'story', classCode: 'ABC12' });
    expect(planSession({ ...base, mode: 'story', classCode: 'ABC12', plays: 3, now: 5 })).toEqual(
      a,
    );
    expect(a.order).toHaveLength(STORY_ROUNDS);
    expect(planSession({ ...base, mode: 'daily' }).order).toEqual([5]);
  });

  it('never asks for more rounds than exist', () => {
    expect(planSession({ ...base, mode: 'story', roundCount: 2 }).order).toEqual([0, 1]);
  });
});
