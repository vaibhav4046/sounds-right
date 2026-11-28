import { makeRound } from './fixtures.test-helper';
import {
  assignHumans,
  assignRoles,
  createRoom,
  MAX_PLAYERS,
  POINTS,
  reduceRoyale,
  standings,
  waitingFor,
  viewFor,
  type RoyaleAction,
  type RoyalePlayer,
  type RoyaleState,
} from './royale';

const rounds = [makeRound('r1'), makeRound('r2'), makeRound('r3')];
const player = (id: string, joinedAt = Number(id.replace(/\D/g, '')) || 0): RoyalePlayer => ({
  id,
  name: `Player ${id}`,
  look: null,
  points: 0,
  joinedAt,
  seenAt: joinedAt,
});
const run = (state: RoyaleState, actions: RoyaleAction[]) =>
  actions.reduce((s, a) => reduceRoyale(s, a, rounds), state);

const ALL_FAKE = { s1: 's1f', s2: 's2f', s3: 's3f', s4: 's4f' };
const ALL_TRUE = { s1: 's1g', s2: 's2g', s3: 's3g', s4: 's4g' };

function room(size: number, roundCount = 3) {
  let state = createRoom('ABC12', player('p0'), roundCount, rounds.length);
  for (let i = 1; i < size; i++)
    state = reduceRoyale(state, { type: 'join', player: player(`p${i}`) }, rounds);
  return state;
}

function playRound(state: RoyaleState, decide: (humanId: string) => 'share' | 'hold' | 'ask') {
  const ais = Object.keys(state.roles).filter((id) => state.roles[id] === 'ai');
  let next = run(
    state,
    ais.map((id) => ({ type: 'article', id, picks: ALL_FAKE }) as RoyaleAction),
  );
  const humans = Object.keys(next.assignments);
  next = run(
    next,
    humans.map(
      (id) =>
        ({
          type: 'verdict',
          id,
          checked: ['s2', 's3', 's4'],
          decision: decide(id),
        }) as RoyaleAction,
    ),
  );
  return next;
}

describe('roles', () => {
  it('makes about a third of the room AIs, at least one', () => {
    const count = (n: number) =>
      Object.values(
        assignRoles(
          Array.from({ length: n }, (_, i) => `p${i}`),
          0,
        ),
      ).filter((r) => r === 'ai').length;
    expect(count(2)).toBe(1);
    expect(count(3)).toBe(1);
    expect(count(9)).toBe(3);
    expect(count(60)).toBe(20);
    expect(assignRoles([], 0)).toEqual({});
  });

  it('rotates so everyone in a 9-player room is the AI exactly once in 3 rounds', () => {
    const ids = Array.from({ length: 9 }, (_, i) => `p${i}`);
    const turns = new Map(ids.map((id) => [id, 0]));
    for (let r = 0; r < 3; r++) {
      for (const [id, role] of Object.entries(assignRoles(ids, r)))
        if (role === 'ai') turns.set(id, (turns.get(id) ?? 0) + 1);
    }
    expect([...turns.values()]).toEqual(Array(9).fill(1));
  });

  it('spreads humans evenly over the AI articles', () => {
    const map = assignHumans(['h1', 'h2', 'h3', 'h4', 'h5'], ['a1', 'a2']);
    expect(Object.values(map).filter((ai) => ai === 'a1')).toHaveLength(3);
    expect(assignHumans(['h1'], [])).toEqual({});
  });
});

describe('a full royale', () => {
  it('runs 9 players through 3 rounds to the podium', () => {
    let state = run(room(9), [{ type: 'start', id: 'p0' }]);
    expect(state.phase).toBe('write');
    for (let r = 0; r < 3; r++) {
      expect(waitingFor(state)).toHaveLength(3);
      state = playRound(state, () => 'hold');
      expect(state.phase).toBe('results');
      state = run(state, [{ type: 'next', id: 'p0' }]);
    }
    expect(state.phase).toBe('podium');
    const scores = standings(state).map((p) => p.points);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores.every((s) => s > 0)).toBe(true);
  });

  it('scores humans by stars and AIs for fooling people', () => {
    let state = run(room(3), [{ type: 'start', id: 'p0' }]);
    state = playRound(state, (id) => (id === 'p1' ? 'share' : 'hold'));
    const ai = Object.keys(state.roles).find((id) => state.roles[id] === 'ai') as string;
    expect(state.roundPoints[ai]).toBe(POINTS.fooled + POINTS.convincing);
    expect(state.verdicts.p1?.outcome).toBe('spread');
    expect(state.roundPoints.p2).toBe(3 * POINTS.star);
  });

  it('scales to a full room of 100 and refuses player 101', () => {
    let state = run(room(MAX_PLAYERS), [{ type: 'join', player: player('late', 999) }]);
    expect(Object.keys(state.players)).toHaveLength(MAX_PLAYERS);
    state = run(state, [{ type: 'start', id: 'p0' }]);
    state = playRound(state, () => 'ask');
    expect(state.phase).toBe('results');
    expect(Object.keys(state.verdicts)).toHaveLength(MAX_PLAYERS - Math.round(MAX_PLAYERS / 3));
  });
});

describe('fairness and safety', () => {
  it('ignores moves from the wrong player, phase or role', () => {
    const lobby = room(3);
    expect(reduceRoyale(lobby, { type: 'start', id: 'p1' }, rounds)).toBe(lobby);
    const solo = room(1);
    expect(reduceRoyale(solo, { type: 'start', id: 'p0' }, rounds)).toBe(solo);
    const writing = run(lobby, [{ type: 'start', id: 'p0' }]);
    const human = Object.keys(writing.roles).find((id) => writing.roles[id] === 'human') as string;
    const ai = Object.keys(writing.roles).find((id) => writing.roles[id] === 'ai') as string;
    expect(reduceRoyale(writing, { type: 'article', id: human, picks: ALL_FAKE }, rounds)).toBe(
      writing,
    );
    expect(reduceRoyale(writing, { type: 'article', id: ai, picks: { s1: 's2f' } }, rounds)).toBe(
      writing,
    );
    expect(
      reduceRoyale(writing, { type: 'verdict', id: human, checked: [], decision: 'share' }, rounds),
    ).toBe(writing);
  });

  it('rejects a second article and cheating checks', () => {
    let state = run(room(2), [{ type: 'start', id: 'p0' }]);
    const ai = Object.keys(state.roles).find((id) => state.roles[id] === 'ai') as string;
    const human = Object.keys(state.roles).find((id) => state.roles[id] === 'human') as string;
    state = run(state, [{ type: 'article', id: ai, picks: ALL_TRUE }]);
    expect(state.phase).toBe('check');
    expect(reduceRoyale(state, { type: 'article', id: ai, picks: ALL_FAKE }, rounds)).toBe(state);
    expect(
      reduceRoyale(
        state,
        { type: 'verdict', id: human, checked: ['s1', 's2', 's3', 's4'], decision: 'share' },
        rounds,
      ),
    ).toBe(state);
    expect(
      reduceRoyale(
        state,
        { type: 'verdict', id: human, checked: ['s1', 's1'], decision: 'share' },
        rounds,
      ),
    ).toBe(state);
  });

  it('lets the host move on without stragglers, and hands over host if they leave', () => {
    let state = run(room(6), [
      { type: 'start', id: 'p0' },
      { type: 'next', id: 'p0' },
    ]);
    expect(state.phase).toBe('results');
    state = run(state, [{ type: 'leave', id: 'p0' }]);
    expect(state.hostId).toBe('p1');
    expect(run(state, [{ type: 'next', id: 'p1' }]).phase).toBe('write');
  });

  it('does not stall when the last missing player leaves', () => {
    let state = run(room(3), [{ type: 'start', id: 'p0' }]);
    const ai = Object.keys(state.roles).find((id) => state.roles[id] === 'ai') as string;
    state = run(state, [{ type: 'leave', id: ai }]);
    expect(state.phase).not.toBe('write');
  });

  it('keeps a returning player and updates their heartbeat', () => {
    const state = run(room(2), [
      { type: 'join', player: { ...player('p1'), seenAt: 50 } },
      { type: 'heartbeat', id: 'p1', now: 99 },
    ]);
    expect(Object.keys(state.players)).toHaveLength(2);
    expect(state.players.p1?.seenAt).toBe(99);
    expect(reduceRoyale(state, { type: 'heartbeat', id: 'ghost', now: 1 }, rounds)).toBe(state);
    expect(reduceRoyale(state, { type: 'leave', id: 'ghost' }, rounds)).toBe(state);
  });
});

describe('practice bots', () => {
  const bots = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ ...player(`b${i}`, 100 + i), name: `Bot ${i}` }));

  it('lets one host play a full game with only their own moves', () => {
    let state = run(room(1), [
      { type: 'bots', id: 'p0', bots: bots(3) },
      { type: 'start', id: 'p0' },
    ]);
    for (let r = 0; r < 3; r++) {
      if (state.phase === 'write' && state.roles.p0 === 'ai') {
        state = run(state, [{ type: 'article', id: 'p0', picks: ALL_FAKE }]);
      }
      if (state.phase === 'check' && state.assignments.p0) {
        state = run(state, [
          { type: 'verdict', id: 'p0', checked: ['s2', 's3'], decision: 'hold' },
        ]);
      }
      expect(state.phase).toBe('results');
      expect(Object.keys(state.roundPoints).length).toBeGreaterThan(0);
      state = run(state, [{ type: 'next', id: 'p0' }]);
    }
    expect(state.phase).toBe('podium');
  });

  it('bots write the most likely article and decide from evidence', () => {
    let state = run(room(1), [
      { type: 'bots', id: 'p0', bots: bots(2) },
      { type: 'start', id: 'p0' },
    ]);
    const botAi = Object.keys(state.roles).find((id) => state.roles[id] === 'ai' && id !== 'p0');
    if (botAi) expect(state.articles[botAi]).toEqual(ALL_FAKE);
    state = run(
      state,
      state.roles.p0 === 'ai' ? [{ type: 'article', id: 'p0', picks: ALL_FAKE }] : [],
    );
    const botVerdicts = Object.entries(state.verdicts).filter(([id]) => id !== 'p0');
    expect(botVerdicts.every(([, v]) => v.decision === 'hold' && v.checked[0] === 's2')).toBe(true);
  });

  it('only the host can add bots, and only in the lobby', () => {
    const lobby = room(2);
    expect(reduceRoyale(lobby, { type: 'bots', id: 'p1', bots: bots(2) }, rounds)).toBe(lobby);
    const started = run(lobby, [{ type: 'start', id: 'p0' }]);
    expect(reduceRoyale(started, { type: 'bots', id: 'p0', bots: bots(2) }, rounds)).toBe(started);
    const full = run(room(MAX_PLAYERS), []);
    expect(reduceRoyale(full, { type: 'bots', id: 'p0', bots: bots(2) }, rounds)).toBe(full);
    const withBots = run(lobby, [{ type: 'bots', id: 'p0', bots: bots(2) }]);
    expect(Object.values(withBots.players).filter((p) => p.bot)).toHaveLength(2);
  });
});

describe('player views', () => {
  it('hides game data in the lobby and other players roles while writing', () => {
    const lobby = room(6);
    const lobbyView = viewFor(lobby, 'p0');
    expect(lobbyView.roles).toEqual({});
    expect(lobbyView.articles).toEqual({});
    expect(lobbyView.assignments).toEqual({});
    expect(lobbyView.verdicts).toEqual({});
    expect(lobbyView.order.every((round) => round === -1)).toBe(true);

    let writing = run(lobby, [{ type: 'start', id: 'p0' }]);
    const aiIds = Object.keys(writing.roles).filter((id) => writing.roles[id] === 'ai');
    writing = run(writing, [{ type: 'article', id: aiIds[0]!, picks: ALL_FAKE }]);
    const human = Object.keys(writing.roles).find((id) => writing.roles[id] === 'human')!;
    const view = viewFor(writing, human);
    expect(view.roles).toEqual({ [human]: 'human' });
    expect(view.articles).toEqual({});
    expect(view.assignments).toEqual({});
    expect(view.verdicts).toEqual({});
    expect(view.pendingCount).toBe(1);

    const submitted = viewFor(writing, aiIds[0]!);
    expect(submitted.articleSubmitted).toBe(true);
    expect(submitted.articles).toEqual({});
  });

  it('shows a checker only their assigned article and reveals only their verdict at results', () => {
    let state = run(room(2, 1), [{ type: 'start', id: 'p0' }]);
    const ai = Object.keys(state.roles).find((id) => state.roles[id] === 'ai')!;
    const human = Object.keys(state.roles).find((id) => state.roles[id] === 'human')!;
    state = run(state, [{ type: 'article', id: ai, picks: ALL_FAKE }]);

    const checking = viewFor(state, human);
    expect(checking.assignments).toEqual({ [human]: ai });
    expect(checking.articles).toEqual({ [ai]: ALL_FAKE });
    expect(checking.roles).toEqual({ [human]: 'human' });
    expect(checking.verdicts).toEqual({});
    expect(checking.pendingCount).toBe(1);

    state = run(state, [{ type: 'verdict', id: human, checked: ['s1', 's2'], decision: 'share' }]);
    const humanResults = viewFor(state, human);
    expect(humanResults.verdicts).toEqual({ [human]: state.verdicts[human] });
    expect(humanResults.articles).toEqual({ [ai]: ALL_FAKE });
    expect(humanResults.assignments).toEqual({ [human]: ai });
    expect(humanResults.roundPoints).toEqual({ [human]: state.roundPoints[human] });
    expect(humanResults.fooledCount).toBe(0);

    const aiResults = viewFor(state, ai);
    expect(aiResults.verdicts).toEqual({});
    expect(aiResults.articles).toEqual({ [ai]: ALL_FAKE });
    expect(aiResults.assignments).toEqual({});
    expect(aiResults.roundPoints).toEqual({ [ai]: state.roundPoints[ai] });
    expect(aiResults.fooledCount).toBe(1);
    expect(aiResults.checkedCount).toBe(1);

    const podium = run(state, [{ type: 'next', id: 'p0' }]);
    const podiumView = viewFor(podium, human);
    expect(podiumView.verdicts).toEqual({});
    expect(podiumView.articles).toEqual({});
    expect(podiumView.assignments).toEqual({});
    expect(podiumView.roles).toEqual({});
    expect(podiumView.roundPoints).toEqual({});
    expect(podiumView.checkedCount).toBe(0);
  });
});
