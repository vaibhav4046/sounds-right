import type { ArticleFragment, Option, Round, Slot } from './types';

export class MissingPickError extends Error {
  constructor(readonly slotId: string) {
    super(`No pick for slot "${slotId}"`);
    this.name = 'MissingPickError';
  }
}

export function pickedOption(slot: Slot, picks: Record<string, string>): Option | undefined {
  const optionId = picks[slot.id];
  return slot.options.find((option) => option.id === optionId);
}

export function fillBlank(prompt: string, text: string): string {
  return prompt.replace('___', text);
}

export function articleFromPicks(round: Round, picks: Record<string, string>): ArticleFragment[] {
  return round.slots.map((slot) => {
    const option = pickedOption(slot, picks);
    if (!option) throw new MissingPickError(slot.id);
    return {
      slotId: slot.id,
      slotType: slot.type,
      optionId: option.id,
      kind: option.kind,
      sentence: option.sentence ?? fillBlank(slot.prompt, option.text),
    };
  });
}

export function pickedKinds(round: Round, picks: Record<string, string>) {
  return round.slots.flatMap((slot) => {
    const option = pickedOption(slot, picks);
    return option ? [{ slot, option }] : [];
  });
}

export function countFabricated(round: Round, picks: Record<string, string>): number {
  return pickedKinds(round, picks).filter(({ option }) => option.kind === 'fabricated').length;
}
