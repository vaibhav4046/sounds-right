import type { Decision, GameState, Phase, Round, RoundResult } from './types';

/** A story in progress, saved after every move so Back or a refresh can carry on. */
export interface SavedRun {
  roundIds: string[];
  state: Omit<GameState, 'order'>;
  seed: number;
  plays: number;
  classCode: string | null;
  recorded: number;
}

export interface RestoredRun {
  state: GameState;
  seed: number;
  plays: number;
  classCode: string | null;
  recorded: number;
}

const PLAYING: readonly Phase[] = ['intro', 'writing', 'article', 'chat', 'reveal'];
const DECISIONS: readonly Decision[] = ['share', 'hold', 'ask'];

const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export function packRun(
  state: GameState,
  rounds: readonly Round[],
  session: { seed: number; plays: number; classCode: string | null },
  recorded: number,
): SavedRun | null {
  if (state.mode !== 'story' || !PLAYING.includes(state.phase)) return null;
  const roundIds = state.order.map((index) => rounds[index]?.id);
  if (roundIds.some((id) => !id)) return null;
  const rest: Omit<GameState, 'order'> & { order?: number[] } = { ...state };
  delete rest.order;
  return { roundIds: roundIds as string[], state: rest, ...session, recorded };
}

function isResult(value: unknown): value is RoundResult {
  const r = value as RoundResult | null;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.roundId === 'string' &&
    isInt(r.stars, 0, 3) &&
    DECISIONS.includes(r.decision) &&
    isStrings(r.checkedSlotIds) &&
    typeof r.rules === 'object' &&
    r.rules !== null
  );
}

/** Rebuilds a saved run against today's rounds; anything stale or tampered with is dropped. */
export function unpackRun(raw: unknown, rounds: readonly Round[]): RestoredRun | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const run = raw as Partial<SavedRun>;
  if (!isStrings(run.roundIds) || run.roundIds.length === 0) return null;
  const order = run.roundIds.map((id) => rounds.findIndex((round) => round.id === id));
  if (order.some((index) => index < 0)) return null;
  const s = run.state as Partial<GameState> | undefined;
  if (!s || s.mode !== 'story' || !s.phase || !PLAYING.includes(s.phase)) return null;
  if (!isInt(s.roundIndex, 0, order.length - 1)) return null;
  const round = rounds[order[s.roundIndex] as number] as Round;
  if (!isInt(s.slotIndex, 0, round.slots.length)) return null;
  if (typeof s.picks !== 'object' || s.picks === null || !isStrings(Object.values(s.picks)))
    return null;
  if (!isStrings(s.checked) || !Array.isArray(s.results) || !s.results.every(isResult)) return null;
  const done = s.phase === 'reveal' ? s.roundIndex + 1 : s.roundIndex;
  if (s.results.length !== done) return null;
  if (s.decision !== undefined && !DECISIONS.includes(s.decision)) return null;
  if (!isInt(run.seed, 0, 2 ** 32) || !isInt(run.plays, 0, 1e9)) return null;
  if (run.classCode !== null && typeof run.classCode !== 'string') return null;
  if (!isInt(run.recorded, 0, s.results.length)) return null;
  return {
    state: {
      phase: s.phase,
      mode: 'story',
      order,
      roundIndex: s.roundIndex,
      slotIndex: s.slotIndex,
      picks: s.picks,
      checked: s.checked,
      decision: s.decision,
      results: s.results,
    },
    seed: run.seed,
    plays: run.plays,
    classCode: run.classCode ?? null,
    recorded: run.recorded,
  };
}
