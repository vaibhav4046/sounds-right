import { makeRound, picksOf } from './fixtures.test-helper';
import { checksLeft, currentRound, initialState, reduce } from './machine';
import type { Action, GameState } from './types';

const rounds = [makeRound('r1'), makeRound('r2')];
const run = (actions: Action[], from: GameState = initialState) =>
  actions.reduce((state, action) => reduce(state, action, rounds), from);

const START: Action = { type: 'START', mode: 'story', order: [0, 1] };
const PICK_ALL: Action[] = ['s1f', 's2f', 's3g', 's4h'].map((optionId) => ({
  type: 'PICK',
  optionId,
}));
const toChat = [START, { type: 'CONTINUE' }, ...PICK_ALL, { type: 'SEND_TO_CHAT' }] as Action[];

describe('reduce: the happy path', () => {
  it('walks title → intro → writing → article → chat → reveal', () => {
    const phases = [
      START,
      { type: 'CONTINUE' },
      ...PICK_ALL,
      { type: 'SEND_TO_CHAT' },
      { type: 'DECIDE', decision: 'hold' },
    ]
      .reduce<GameState[]>(
        (trail, action) => [
          ...trail,
          reduce(trail.at(-1) ?? initialState, action as Action, rounds),
        ],
        [],
      )
      .map((state) => state.phase);
    expect(phases).toEqual([
      'intro',
      'writing',
      'writing',
      'writing',
      'writing',
      'article',
      'chat',
      'reveal',
    ]);
  });

  it('stores picks and moves one slot at a time', () => {
    const state = run([START, { type: 'CONTINUE' }, { type: 'PICK', optionId: 's1g' }]);
    expect(state.picks).toEqual({ s1: 's1g' });
    expect(state.slotIndex).toBe(1);
  });

  it('scores the round on decide', () => {
    const state = run([
      ...toChat,
      { type: 'CHECK', slotId: 's1' },
      { type: 'DECIDE', decision: 'hold' },
    ]);
    expect(state.decision).toBe('hold');
    expect(state.results).toHaveLength(1);
    expect(state.results[0]?.outcome).toBe('caught');
  });

  it('goes to the next round, then the end', () => {
    const roundOne = run([...toChat, { type: 'DECIDE', decision: 'ask' }, { type: 'NEXT_ROUND' }]);
    expect(roundOne.phase).toBe('intro');
    expect(roundOne.roundIndex).toBe(1);
    expect(roundOne.picks).toEqual({});
    expect(roundOne.checked).toEqual([]);
    expect(currentRound(roundOne, rounds)?.id).toBe('r2');

    const finished = run(
      [
        { type: 'CONTINUE' },
        ...PICK_ALL,
        { type: 'SEND_TO_CHAT' },
        { type: 'DECIDE', decision: 'share' },
        { type: 'NEXT_ROUND' },
      ],
      roundOne,
    );
    expect(finished.phase).toBe('end');
    expect(finished.results.map((r) => r.roundId)).toEqual(['r1', 'r2']);
  });

  it('round count comes from the order, not the code', () => {
    const single = run([
      { type: 'START', mode: 'daily', order: [1] },
      { type: 'CONTINUE' },
      ...PICK_ALL,
      { type: 'SEND_TO_CHAT' },
      { type: 'DECIDE', decision: 'hold' },
      { type: 'NEXT_ROUND' },
    ]);
    expect(single.phase).toBe('end');
    expect(single.mode).toBe('daily');
  });

  it('restart returns to the title from anywhere', () => {
    expect(run([...toChat, { type: 'RESTART' }])).toEqual(initialState);
  });
});

describe('reduce: illegal actions leave state unchanged', () => {
  const chat = run(toChat);

  it('ignores CHECK outside the chat', () => {
    const writing = run([START, { type: 'CONTINUE' }]);
    expect(reduce(writing, { type: 'CHECK', slotId: 's1' }, rounds)).toBe(writing);
  });

  it('ignores a second check on the same claim', () => {
    const once = reduce(chat, { type: 'CHECK', slotId: 's1' }, rounds);
    expect(reduce(once, { type: 'CHECK', slotId: 's1' }, rounds)).toBe(once);
  });

  it('ignores a fourth check with three batteries', () => {
    const three = run(
      [
        { type: 'CHECK', slotId: 's1' },
        { type: 'CHECK', slotId: 's2' },
        { type: 'CHECK', slotId: 's3' },
      ],
      chat,
    );
    expect(checksLeft(three, rounds[0]!)).toBe(0);
    expect(reduce(three, { type: 'CHECK', slotId: 's4' }, rounds)).toBe(three);
  });

  it('ignores checks on claims that do not exist', () => {
    expect(reduce(chat, { type: 'CHECK', slotId: 'nope' }, rounds)).toBe(chat);
  });

  it('ignores picks from another slot', () => {
    const writing = run([START, { type: 'CONTINUE' }]);
    expect(reduce(writing, { type: 'PICK', optionId: 's2f' }, rounds)).toBe(writing);
  });

  it('ignores decide before the chat and a second decide', () => {
    const writing = run([START, { type: 'CONTINUE' }]);
    expect(reduce(writing, { type: 'DECIDE', decision: 'share' }, rounds)).toBe(writing);
    const decided = reduce(chat, { type: 'DECIDE', decision: 'share' }, rounds);
    expect(reduce(decided, { type: 'DECIDE', decision: 'hold' }, rounds)).toBe(decided);
  });

  it('ignores out-of-phase continue, send and next', () => {
    expect(reduce(chat, { type: 'CONTINUE' }, rounds)).toBe(chat);
    expect(reduce(chat, { type: 'SEND_TO_CHAT' }, rounds)).toBe(chat);
    expect(reduce(chat, { type: 'NEXT_ROUND' }, rounds)).toBe(chat);
  });

  it('ignores start mid-game and an empty or invalid order', () => {
    expect(reduce(chat, START, rounds)).toBe(chat);
    expect(reduce(initialState, { type: 'START', mode: 'story', order: [] }, rounds)).toBe(
      initialState,
    );
    expect(
      reduce(initialState, { type: 'START', mode: 'story', order: [9, -1, 0.5] }, rounds),
    ).toBe(initialState);
  });

  it('drops repeated rounds from the order, keeping first-seen order', () => {
    expect(
      reduce(initialState, { type: 'START', mode: 'story', order: [0, 0, 0] }, rounds).order,
    ).toEqual([0]);
    expect(
      reduce(initialState, { type: 'START', mode: 'story', order: [1, 0, 1, 9, 0] }, rounds).order,
    ).toEqual([1, 0]);
  });

  it('ignores everything but start on the title screen', () => {
    expect(reduce(initialState, { type: 'CONTINUE' }, rounds)).toBe(initialState);
  });

  it('ignores unknown action types', () => {
    expect(reduce(chat, { type: 'DANCE' } as unknown as Action, rounds)).toBe(chat);
  });

  it('keeps picks intact through the chat', () => {
    expect(chat.picks).toEqual({ ...picksOf(['fabricated', 'fabricated', 'grounded', 'hedged']) });
  });
});
