import type { Decision, Outcome, Round, RoundResult, Stars } from './types';

export interface SummaryRow {
  topic: string;
  madeUp: number;
  checked: number;
  decision: Decision;
  outcome: Outcome;
  stars: Stars;
}

export const DECISION_WORDS: Record<Decision, string> = {
  share: 'Shared',
  hold: 'Held',
  ask: 'Asked someone',
};

export function buildSummary(
  results: readonly RoundResult[],
  rounds: readonly Round[],
): SummaryRow[] {
  const topics = new Map(rounds.map((round) => [round.id, round.topic]));
  return results.map((result) => ({
    topic: topics.get(result.roundId) ?? result.roundId,
    madeUp: result.fabricatedCount,
    checked: result.checkedSlotIds.length,
    decision: result.decision,
    outcome: result.outcome,
    stars: result.stars,
  }));
}

export function formatSummaryText(rows: readonly SummaryRow[]): string {
  const lines = rows.map(
    (row, i) =>
      `${i + 1}. ${row.topic} | made-up claims: ${row.madeUp} | checked: ${row.checked} | ${DECISION_WORDS[row.decision]} | stars: ${row.stars}/3`,
  );
  const total = rows.reduce((sum, row) => sum + row.stars, 0);
  return ['Sounds Right? class summary', ...lines, `Total stars: ${total}/${rows.length * 3}`].join(
    '\n',
  );
}
