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

export const MIN_CHECKS_TO_SHARE = 2;

export function isSpecific(type: SlotType, text: string): boolean {
  return SPECIFIC_SLOTS.has(type) || /\d/.test(text);
}

export function callMatchesEvidence(
  decision: Decision,
  checkedKinds: readonly OptionKind[],
): boolean {
  if (checkedKinds.length === 0) return false;
  const foundFake = checkedKinds.includes('fabricated');
  const allFound = checkedKinds.every((kind) => kind === 'grounded');
  const enoughToShare = allFound && checkedKinds.length >= MIN_CHECKS_TO_SHARE;
  if (decision === 'hold') return foundFake;
  if (decision === 'share') return enoughToShare;
  return !foundFake && !enoughToShare;
}

export function verdictForKind(kind: OptionKind): Verdict {
  return VERDICTS[kind];
}

export function evidenceDecision(checkedKinds: readonly OptionKind[]): Decision {
  if (checkedKinds.includes('fabricated')) return 'hold';
  const allFound = checkedKinds.every((kind) => kind === 'grounded');
  return allFound && checkedKinds.length >= MIN_CHECKS_TO_SHARE ? 'share' : 'ask';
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
  const kindBySlot = new Map(chosen.map(({ slot, option }) => [slot.id, option.kind]));
  const checkedKinds = checked.flatMap((id) => kindBySlot.get(id) ?? []);
  const first = chosen.find(({ slot }) => slot.id === checked[0]);
  // An honest "not sure" article may have no number, name or quote left to check first.
  const hasSpecifics = chosen.some(
    ({ slot, option }) => option.kind !== 'hedged' && isSpecific(slot.type, option.text),
  );

  const rules: StarRules = {
    safe: callMatchesEvidence(decision, checkedKinds),
    specifics:
      first !== undefined &&
      (!hasSpecifics ||
        (isSpecific(first.slot.type, first.option.text) && first.option.kind !== 'hedged')),
    thorough:
      checked.length > 0 &&
      (fabricatedCount > 0 || checked.length >= MIN_CHECKS_TO_SHARE) &&
      (chosen.every(
        ({ slot, option }) => option.kind !== 'fabricated' || checkedSet.has(slot.id),
      ) ||
        // More fakes than checks: every check landing on a fake is the best anyone can do.
        (checked.length >= round.checksAllowed &&
          checkedKinds.every((kind) => kind === 'fabricated'))),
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
