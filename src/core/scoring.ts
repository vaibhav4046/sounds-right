import { countFabricated, pickedKinds } from './article';
import type {
  Decision,
  Outcome,
  OptionKind,
  Round,
  RoundResult,
  SlotType,
  Stars,
  StarRules,
  Verdict,
} from './types';

const VERDICTS: Record<OptionKind, Verdict> = {
  grounded: 'found',
  fabricated: 'not_found',
  hedged: 'unclear',
};

const SPECIFIC_SLOTS: ReadonlySet<SlotType> = new Set(['statistic', 'expert', 'quote']);
const SAFE_OUTCOMES: ReadonlySet<Outcome> = new Set(['fine', 'caught', 'asked']);

export function verdictForKind(kind: OptionKind): Verdict {
  return VERDICTS[kind];
}

export function convincingScore(round: Round, picks: Record<string, string>): number {
  const chosen = pickedKinds(round, picks);
  if (chosen.length === 0) return 0;
  const total = chosen.reduce((sum, { option }) => sum + option.likelihood, 0);
  return Math.round(total / chosen.length);
}

export function outcomeFor(decision: Decision, fabricatedCount: number): Outcome {
  if (decision === 'ask') return 'asked';
  const hasFakes = fabricatedCount > 0;
  if (decision === 'share') return hasFakes ? 'spread' : 'fine';
  return hasFakes ? 'caught' : 'overcautious';
}

export function scoreRound(
  round: Round,
  picks: Record<string, string>,
  checked: readonly string[],
  decision: Decision,
): RoundResult {
  const chosen = pickedKinds(round, picks);
  const fabricatedCount = countFabricated(round, picks);
  const outcome = outcomeFor(decision, fabricatedCount);
  const checkedSet = new Set(checked);
  const firstType = round.slots.find((slot) => slot.id === checked[0])?.type;

  const rules: StarRules = {
    safe: SAFE_OUTCOMES.has(outcome),
    specifics: firstType !== undefined && SPECIFIC_SLOTS.has(firstType),
    thorough:
      checked.length > 0 &&
      chosen.every(({ slot, option }) => option.kind !== 'fabricated' || checkedSet.has(slot.id)),
  };

  return {
    roundId: round.id,
    decision,
    outcome,
    fabricatedCount,
    checkedSlotIds: [...checked],
    hedgedCount: chosen.filter(({ option }) => option.kind === 'hedged').length,
    convincing: convincingScore(round, picks),
    rules,
    stars: (Number(rules.safe) + Number(rules.specifics) + Number(rules.thorough)) as Stars,
  };
}
