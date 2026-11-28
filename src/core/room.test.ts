import {
  applyMessage,
  funName,
  leaderboard,
  parseMessage,
  prune,
  STALE_AFTER_MS,
  type RoomPlayer,
  type Roster,
} from './room';
import { seededRandom } from './shuffle';

const player = (id: string, stars = 0, seenAt = 1000, rounds = 1): RoomPlayer => ({
  id,
  name: `Player ${id}`,
  stars,
  rounds,
  seenAt,
});

describe('live room', () => {
  it('handles a big class joining, scoring and leaving', () => {
    let roster: Roster = {};
    for (let i = 0; i < 40; i++)
      roster = applyMessage(roster, { type: 'hello', player: player(`p${i}`, i % 7) });
    expect(Object.keys(roster)).toHaveLength(40);
    roster = applyMessage(roster, { type: 'score', player: player('p3', 12, 2000) });
    expect(leaderboard(roster)[0]?.id).toBe('p3');
    roster = applyMessage(roster, { type: 'bye', id: 'p3' });
    expect(roster.p3).toBeUndefined();
    expect(Object.keys(roster)).toHaveLength(39);
  });

  it('ignores older updates arriving late and unknown goodbyes', () => {
    const roster = applyMessage({}, { type: 'score', player: player('a', 5, 2000) });
    expect(applyMessage(roster, { type: 'score', player: player('a', 1, 1000) })).toBe(roster);
    expect(applyMessage(roster, { type: 'bye', id: 'zz' })).toBe(roster);
  });

  it('ranks by stars, then rounds, then name', () => {
    const roster = {
      a: { ...player('a', 3, 1, 2), name: 'Neon Fox' },
      b: { ...player('b', 3, 1, 3), name: 'Zany Otter' },
      c: { ...player('c', 6, 1, 1), name: 'Brave Lynx' },
      d: { ...player('d', 3, 1, 2), name: 'Lucky Koala' },
    };
    expect(leaderboard(roster).map((p) => p.id)).toEqual(['c', 'b', 'd', 'a']);
  });

  it('drops players who went quiet, but never yourself', () => {
    const roster = {
      me: player('me', 0, 0),
      old: player('old', 0, 0),
      live: player('live', 0, STALE_AFTER_MS),
    };
    expect(Object.keys(prune(roster, STALE_AFTER_MS + 1, 'me')).sort()).toEqual(['live', 'me']);
    const fresh = { live: player('live', 0, 10) };
    expect(prune(fresh, 20)).toBe(fresh);
  });

  it('rejects malformed or oversized messages', () => {
    expect(parseMessage(null)).toBeNull();
    expect(parseMessage({ type: 'score', player: { ...player('a'), stars: 'lots' } })).toBeNull();
    expect(
      parseMessage({ type: 'hello', player: { ...player('a'), name: 'x'.repeat(40) } }),
    ).toBeNull();
    expect(parseMessage({ type: 'bye', id: 7 })).toBeNull();
    expect(parseMessage({ type: 'bye', id: 'a' })).toEqual({ type: 'bye', id: 'a' });
    expect(parseMessage({ type: 'hello', player: player('a') })?.type).toBe('hello');
  });

  it('makes friendly, safe nicknames', () => {
    expect(funName(seededRandom(1))).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(funName(seededRandom(1))).toBe(funName(seededRandom(1)));
  });
});
