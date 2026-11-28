import { storyOrder } from './daily';
import { convincingScore, evidenceDecision, scoreRound } from './scoring';
import { hashString } from './shuffle';
import type { Decision, Outcome, Round, SlotType } from './types';

export type RoyalePhase = 'lobby' | 'write' | 'check' | 'results' | 'podium';
export type Role = 'ai' | 'human';

export const MAX_PLAYERS = 100;
export const MIN_PLAYERS = 2;
export const POINTS = { star: 10, fooled: 20, asked: 5, convincing: 5 } as const;

export interface RoyalePlayer {
  id: string;
  name: string;
  look: Record<string, string> | null;
  points: number;
  joinedAt: number;
  seenAt: number;
  bot?: boolean;
}

export interface RoyaleVerdict {
  checked: string[];
  decision: Decision;
  stars: number;
  outcome: Outcome;
}

export interface RoyaleState {
  code: string;
  hostId: string;
  phase: RoyalePhase;
  round: number;
  roundCount: number;
  order: number[];
  players: Record<string, RoyalePlayer>;
  roles: Record<string, Role>;
  articles: Record<string, Record<string, string>>;
  assignments: Record<string, string>;
  verdicts: Record<string, RoyaleVerdict>;
  roundPoints: Record<string, number>;
}

export interface RoyaleView extends RoyaleState {
  pendingCount: number;
  articleSubmitted: boolean;
  verdictSubmitted: boolean;
  fooledCount: number;
  checkedCount: number;
}

export type RoyaleAction =
  | { type: 'join'; player: RoyalePlayer }
  | { type: 'start'; id: string }
  | { type: 'bots'; id: string; bots: RoyalePlayer[] }
  | { type: 'article'; id: string; picks: Record<string, string> }
  | { type: 'verdict'; id: string; checked: string[]; decision: Decision }
  | { type: 'next'; id: string }
  | { type: 'heartbeat'; id: string; now: number }
  | { type: 'leave'; id: string };

export function createRoom(
  code: string,
  host: RoyalePlayer,
  roundCount: number,
  catalogSize: number,
): RoyaleState {
  const count = Math.max(1, Math.min(roundCount, catalogSize));
  return {
    code,
    hostId: host.id,
    phase: 'lobby',
    round: 0,
    roundCount: count,
    order: storyOrder(catalogSize, hashString(`royale:${code}`)).slice(0, count),
    players: { [host.id]: host },
    roles: {},
    articles: {},
    assignments: {},
    verdicts: {},
    roundPoints: {},
  };
}

export const playerIds = (state: RoyaleState) =>
  Object.values(state.players)
    .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))
    .map((p) => p.id);

export function assignRoles(ids: readonly string[], round: number): Record<string, Role> {
  const n = ids.length;
  if (n === 0) return {};
  const aiCount = n <= 2 ? 1 : Math.max(1, Math.round(n / 3));
  const offset = (round * aiCount) % n;
  const ais = new Set(Array.from({ length: aiCount }, (_, i) => ids[(offset + i) % n]));
  return Object.fromEntries(ids.map((id) => [id, ais.has(id) ? 'ai' : 'human']));
}

export function assignHumans(
  humans: readonly string[],
  ais: readonly string[],
): Record<string, string> {
  if (ais.length === 0) return {};
  return Object.fromEntries(humans.map((id, i) => [id, ais[i % ais.length] as string]));
}

export const currentRoyaleRound = (state: RoyaleState, rounds: readonly Round[]) =>
  rounds[state.order[state.round] ?? -1];

const idsWithRole = (state: RoyaleState, role: Role) =>
  playerIds(state).filter((id) => state.roles[id] === role);

export function waitingFor(state: RoyaleState): string[] {
  if (state.phase === 'write') return idsWithRole(state, 'ai').filter((id) => !state.articles[id]);
  if (state.phase === 'check')
    return Object.keys(state.assignments).filter((id) => !state.verdicts[id]);
  return [];
}

export function viewFor(state: RoyaleState, playerId: string): RoyaleView {
  const activeRound = ['write', 'check', 'results'].includes(state.phase);
  const role =
    ['write', 'check', 'results'].includes(state.phase) ? state.roles[playerId] : undefined;
  const assignment =
    state.phase === 'check' || state.phase === 'results'
      ? state.assignments[playerId]
      : undefined;
  const articleOwner =
    state.phase === 'results' && role === 'ai' ? playerId : assignment;
  const article = articleOwner ? state.articles[articleOwner] : undefined;
  const verdict = state.phase === 'results' ? state.verdicts[playerId] : undefined;
  const fooledCount =
    state.phase === 'results' && role === 'ai'
      ? Object.entries(state.verdicts).filter(
          ([humanId, result]) =>
            state.assignments[humanId] === playerId && result.outcome === 'spread',
        ).length
      : 0;
  const checkedCount =
    state.phase === 'results' && role === 'ai'
      ? Object.keys(state.verdicts).filter((humanId) => state.assignments[humanId] === playerId)
          .length
      : 0;
  const articles: Record<string, Record<string, string>> = {};
  if (articleOwner && article) articles[articleOwner] = article;
  const roundPoints: Record<string, number> = {};
  const points = state.phase === 'results' ? state.roundPoints[playerId] : undefined;
  if (points !== undefined) roundPoints[playerId] = points;

  return {
    ...state,
    order: state.order.map((round, index) =>
      activeRound && index === state.round ? round : -1,
    ),
    roles: role ? { [playerId]: role } : {},
    articles,
    assignments: assignment ? { [playerId]: assignment } : {},
    verdicts: verdict ? { [playerId]: verdict } : {},
    roundPoints,
    pendingCount: waitingFor(state).length,
    articleSubmitted: Boolean(state.articles[playerId]),
    verdictSubmitted: Boolean(state.verdicts[playerId]),
    fooledCount,
    checkedCount,
  };
}

const CHECK_ORDER: SlotType[] = ['statistic', 'expert', 'quote', 'claim'];

export function botArticle(round: Round): Record<string, string> {
  return Object.fromEntries(
    round.slots.map((slot) => {
      const best = slot.options.reduce((top, o) => (o.likelihood > top.likelihood ? o : top));
      return [slot.id, best.id];
    }),
  );
}

export function botVerdict(round: Round, picks: Record<string, string>) {
  const checked = [...round.slots]
    .sort((a, b) => CHECK_ORDER.indexOf(a.type) - CHECK_ORDER.indexOf(b.type))
    .slice(0, round.checksAllowed)
    .map((slot) => slot.id);
  const kinds = checked.flatMap((id) => {
    const slot = round.slots.find((s) => s.id === id);
    const option = slot?.options.find((o) => o.id === picks[id]);
    return option ? [option.kind] : [];
  });
  return { checked, decision: evidenceDecision(kinds) };
}

function autoPlay(state: RoyaleState, rounds: readonly Round[]): RoyaleState {
  const round = currentRoyaleRound(state, rounds);
  if (!round) return state;
  const isBot = (id: string) => state.players[id]?.bot === true;
  if (state.phase === 'write') {
    const articles = { ...state.articles };
    for (const id of idsWithRole(state, 'ai'))
      if (isBot(id) && !articles[id]) articles[id] = botArticle(round);
    return settle({ ...state, articles }, rounds);
  }
  if (state.phase === 'check') {
    const verdicts = { ...state.verdicts };
    for (const [humanId, aiId] of Object.entries(state.assignments)) {
      const picks = state.articles[aiId];
      if (!isBot(humanId) || verdicts[humanId] || !picks) continue;
      const { checked, decision } = botVerdict(round, picks);
      const result = scoreRound(round, picks, checked, decision);
      verdicts[humanId] = { checked, decision, stars: result.stars, outcome: result.outcome };
    }
    return settle({ ...state, verdicts }, rounds);
  }
  return state;
}

function beginRound(state: RoyaleState, round: number, rounds: readonly Round[]): RoyaleState {
  return autoPlay(
    {
      ...state,
      phase: 'write',
      round,
      roles: assignRoles(playerIds(state), round),
      articles: {},
      assignments: {},
      verdicts: {},
      roundPoints: {},
    },
    rounds,
  );
}

function toCheck(state: RoyaleState, rounds: readonly Round[]): RoyaleState {
  const writers = idsWithRole(state, 'ai').filter((id) => state.articles[id]);
  const assignments = assignHumans(idsWithRole(state, 'human'), writers);
  const next = { ...state, phase: 'check' as const, assignments };
  return Object.keys(assignments).length === 0 ? toResults(next, rounds) : autoPlay(next, rounds);
}

function toResults(state: RoyaleState, rounds: readonly Round[]): RoyaleState {
  const round = currentRoyaleRound(state, rounds);
  const roundPoints: Record<string, number> = {};
  const add = (id: string, points: number) => (roundPoints[id] = (roundPoints[id] ?? 0) + points);

  for (const [humanId, verdict] of Object.entries(state.verdicts)) {
    add(humanId, verdict.stars * POINTS.star);
    const aiId = state.assignments[humanId];
    if (!aiId) continue;
    if (verdict.outcome === 'spread') add(aiId, POINTS.fooled);
    if (verdict.outcome === 'asked') add(aiId, POINTS.asked);
  }
  for (const [aiId, picks] of Object.entries(state.articles)) {
    add(aiId, round && convincingScore(round, picks) >= 70 ? POINTS.convincing : 0);
  }

  const players = Object.fromEntries(
    Object.entries(state.players).map(([id, p]) => [
      id,
      { ...p, points: p.points + (roundPoints[id] ?? 0) },
    ]),
  );
  return { ...state, phase: 'results', players, roundPoints };
}

function settle(state: RoyaleState, rounds: readonly Round[]): RoyaleState {
  if (waitingFor(state).length > 0) return state;
  if (state.phase === 'write') return toCheck(state, rounds);
  if (state.phase === 'check') return toResults(state, rounds);
  return state;
}

const validPicks = (round: Round, picks: Record<string, string>) =>
  round.slots.every((slot) => slot.options.some((o) => o.id === picks[slot.id])) &&
  Object.keys(picks).length === round.slots.length;

function validChecks(round: Round, checked: readonly string[]) {
  const ids = new Set(round.slots.map((s) => s.id));
  return (
    checked.length <= round.checksAllowed &&
    new Set(checked).size === checked.length &&
    checked.every((id) => ids.has(id))
  );
}

function join(state: RoyaleState, player: RoyalePlayer): RoyaleState {
  const known = state.players[player.id];
  if (!known && Object.keys(state.players).length >= MAX_PLAYERS) return state;
  const merged = known ? { ...known, look: player.look, seenAt: player.seenAt } : player;
  return { ...state, players: { ...state.players, [player.id]: merged } };
}

function leave(state: RoyaleState, id: string, rounds: readonly Round[]): RoyaleState {
  if (!state.players[id]) return state;
  const players = Object.fromEntries(Object.entries(state.players).filter(([key]) => key !== id));
  const remaining = Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt);
  const hostId = id === state.hostId ? (remaining[0]?.id ?? state.hostId) : state.hostId;
  const roles = Object.fromEntries(Object.entries(state.roles).filter(([key]) => key !== id));
  const assignments = Object.fromEntries(
    Object.entries(state.assignments).filter(([human, ai]) => human !== id && ai !== id),
  );
  return settle({ ...state, players, hostId, roles, assignments }, rounds);
}

export function reduceRoyale(
  state: RoyaleState,
  action: RoyaleAction,
  rounds: readonly Round[],
): RoyaleState {
  const round = currentRoyaleRound(state, rounds);
  switch (action.type) {
    case 'join':
      return join(state, action.player);
    case 'heartbeat': {
      const player = state.players[action.id];
      return player
        ? {
            ...state,
            players: { ...state.players, [action.id]: { ...player, seenAt: action.now } },
          }
        : state;
    }
    case 'leave':
      return leave(state, action.id, rounds);
    case 'start':
      if (action.id !== state.hostId || state.phase !== 'lobby') return state;
      return Object.keys(state.players).length < MIN_PLAYERS ? state : beginRound(state, 0, rounds);
    case 'bots': {
      if (action.id !== state.hostId || state.phase !== 'lobby') return state;
      const room = MAX_PLAYERS - Object.keys(state.players).length;
      const added = action.bots
        .slice(0, Math.max(0, room))
        .map((bot) => [bot.id, { ...bot, bot: true }]);
      return added.length === 0
        ? state
        : { ...state, players: { ...state.players, ...Object.fromEntries(added) } };
    }
    case 'article':
      if (state.phase !== 'write' || state.roles[action.id] !== 'ai' || state.articles[action.id])
        return state;
      if (!round || !validPicks(round, action.picks)) return state;
      return settle(
        { ...state, articles: { ...state.articles, [action.id]: { ...action.picks } } },
        rounds,
      );
    case 'verdict': {
      const aiId = state.assignments[action.id];
      const picks = aiId ? state.articles[aiId] : undefined;
      if (state.phase !== 'check' || !picks || !round || state.verdicts[action.id]) return state;
      if (!validChecks(round, action.checked)) return state;
      const result = scoreRound(round, picks, action.checked, action.decision);
      const verdict = {
        checked: [...action.checked],
        decision: action.decision,
        stars: result.stars,
        outcome: result.outcome,
      };
      return settle({ ...state, verdicts: { ...state.verdicts, [action.id]: verdict } }, rounds);
    }
    case 'next':
      if (action.id !== state.hostId) return state;
      if (state.phase === 'write') return toCheck(state, rounds);
      if (state.phase === 'check') return toResults(state, rounds);
      if (state.phase === 'results') {
        return state.round + 1 < state.roundCount
          ? beginRound(state, state.round + 1, rounds)
          : { ...state, phase: 'podium' };
      }
      return state;
    default:
      return state;
  }
}

export function standings(state: RoyaleState): RoyalePlayer[] {
  return Object.values(state.players).sort(
    (a, b) => b.points - a.points || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
}
