import { scoreRound } from './scoring';
import type { Action, GameState, Round } from './types';

export const initialState: GameState = {
  phase: 'title',
  mode: 'story',
  order: [],
  roundIndex: 0,
  slotIndex: 0,
  picks: {},
  checked: [],
  results: [],
};

const freshRound = { slotIndex: 0, picks: {}, checked: [], decision: undefined };

export function currentRound(state: GameState, rounds: readonly Round[]): Round | undefined {
  const index = state.order[state.roundIndex];
  return index === undefined ? undefined : rounds[index];
}

export function checksLeft(state: GameState, round: Round): number {
  return Math.max(0, round.checksAllowed - state.checked.length);
}

function pick(state: GameState, round: Round, optionId: string): GameState {
  const slot = round.slots[state.slotIndex];
  if (state.phase !== 'writing' || !slot) return state;
  if (!slot.options.some((option) => option.id === optionId)) return state;
  const slotIndex = state.slotIndex + 1;
  return {
    ...state,
    picks: { ...state.picks, [slot.id]: optionId },
    slotIndex,
    phase: slotIndex >= round.slots.length ? 'article' : 'writing',
  };
}

function check(state: GameState, round: Round, slotId: string): GameState {
  const allowed =
    state.phase === 'chat' &&
    checksLeft(state, round) > 0 &&
    !state.checked.includes(slotId) &&
    round.slots.some((slot) => slot.id === slotId);
  return allowed ? { ...state, checked: [...state.checked, slotId] } : state;
}

function start(
  state: GameState,
  action: Extract<Action, { type: 'START' }>,
  rounds: readonly Round[],
): GameState {
  if (state.phase !== 'title') return state;
  // A round may appear once per game: [0, 0, 0] would replay one round and inflate stars.
  const order = [
    ...new Set(action.order.filter((i) => Number.isInteger(i) && i >= 0 && i < rounds.length)),
  ];
  if (order.length === 0) return state;
  return { ...initialState, phase: 'intro', mode: action.mode, order };
}

export function reduce(state: GameState, action: Action, rounds: readonly Round[]): GameState {
  if (action.type === 'RESTART') return initialState;
  if (action.type === 'RESUME') return state.phase === 'title' ? action.state : state;
  if (action.type === 'START') return start(state, action, rounds);

  const round = currentRound(state, rounds);
  if (!round) return state;

  switch (action.type) {
    case 'CONTINUE':
      return state.phase === 'intro' ? { ...state, ...freshRound, phase: 'writing' } : state;
    case 'PICK':
      return pick(state, round, action.optionId);
    case 'SEND_TO_CHAT':
      return state.phase === 'article' ? { ...state, phase: 'chat' } : state;
    case 'CHECK':
      return check(state, round, action.slotId);
    case 'DECIDE':
      if (state.phase !== 'chat') return state;
      return {
        ...state,
        phase: 'reveal',
        decision: action.decision,
        results: [...state.results, scoreRound(round, state.picks, state.checked, action.decision)],
      };
    case 'NEXT_ROUND':
      if (state.phase !== 'reveal') return state;
      if (state.roundIndex >= state.order.length - 1) return { ...state, phase: 'end' };
      return { ...state, ...freshRound, phase: 'intro', roundIndex: state.roundIndex + 1 };
    default:
      return state;
  }
}
