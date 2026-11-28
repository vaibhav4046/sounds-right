import type { PipLook } from '../../core/avatar';
import type { RoyalePlayer } from '../../core/royale';

export const joinLink = (code: string) =>
  `${window.location.origin}${window.location.pathname}#royale/${code}`;
export const lookOf = (player?: RoyalePlayer) => (player?.look ?? undefined) as PipLook | undefined;

export const OUTCOME_LINE = {
  spread: 'posted it',
  fine: 'posted it',
  caught: 'held it back',
  overcautious: 'held it back',
  asked: 'asked someone',
} as const;
