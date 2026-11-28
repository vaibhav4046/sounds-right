import { reduce, initialState } from './machine';
import { packRun, unpackRun } from './run';
import { makeRound } from './fixtures.test-helper';

const round = makeRound('r1');
const rounds = [round, makeRound('r2')];
const session = { seed: 42, plays: 1, classCode: null };

function midStory() {
  let state = reduce(initialState, { type: 'START', mode: 'story', order: [0, 1] }, rounds);
  state = reduce(state, { type: 'CONTINUE' }, rounds);
  for (const slot of round.slots) {
    state = reduce(state, { type: 'PICK', optionId: slot.options[0]!.id }, rounds);
  }
  state = reduce(state, { type: 'SEND_TO_CHAT' }, rounds);
  state = reduce(state, { type: 'CHECK', slotId: round.slots[1]!.id }, rounds);
  return reduce(state, { type: 'DECIDE', decision: 'hold' }, rounds);
}

describe('saved story runs', () => {
  it('round-trips a story in progress so Back or a refresh can carry on', () => {
    const state = midStory();
    const saved = JSON.parse(JSON.stringify(packRun(state, rounds, session, 1)));
    const restored = unpackRun(saved, rounds);
    expect(restored?.state).toEqual(state);
    expect(restored).toMatchObject({ seed: 42, plays: 1, classCode: null, recorded: 1 });
    expect(reduce(initialState, { type: 'RESUME', state: restored!.state }, rounds)).toEqual(state);
  });

  it('does not save the menu, the end screen or a daily round', () => {
    expect(packRun(initialState, rounds, session, 0)).toBeNull();
    expect(packRun({ ...midStory(), phase: 'end' }, rounds, session, 1)).toBeNull();
    expect(packRun({ ...midStory(), mode: 'daily' }, rounds, session, 1)).toBeNull();
  });

  it('drops runs that no longer match the rounds or were tampered with', () => {
    const saved = packRun(midStory(), rounds, session, 1)!;
    expect(unpackRun(saved, [round])).toBeNull();
    expect(unpackRun({ ...saved, state: { ...saved.state, roundIndex: 9 } }, rounds)).toBeNull();
    expect(unpackRun({ ...saved, state: { ...saved.state, results: [] } }, rounds)).toBeNull();
    expect(unpackRun({ ...saved, recorded: 5 }, rounds)).toBeNull();
    expect(unpackRun('junk', rounds)).toBeNull();
  });

  it('only resumes from the menu', () => {
    const state = midStory();
    expect(reduce(state, { type: 'RESUME', state: initialState }, rounds)).toBe(state);
  });
});
