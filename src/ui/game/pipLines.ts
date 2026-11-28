import { countFabricated } from '../../core/article';
import type { GameState, Option, Round, RoundResult } from '../../core/types';
import type { PipMood } from '../pixel/Pip';
import { revealCopy } from './screens/RevealScreen';

export function pipFor(
  state: GameState,
  round: Round | undefined,
  hovered: Option | null,
): { mood: PipMood; voice: string } {
  switch (state.phase) {
    case 'title':
      return { mood: 'idle', voice: 'pip-title' };
    case 'intro':
      return { mood: 'wow', voice: 'pip-intro' };
    case 'writing':
      if (!hovered) return { mood: 'think', voice: 'pip-write' };
      if (hovered.kind === 'hedged') return { mood: 'think', voice: 'pip-hedge' };
      return hovered.likelihood >= 70
        ? { mood: 'smug', voice: 'pip-likely' }
        : { mood: 'think', voice: 'pip-maybe' };
    case 'article':
      return { mood: 'smug', voice: 'pip-article' };
    case 'chat':
      return { mood: 'idle', voice: 'pip-chat' };
    case 'reveal':
      return round && countFabricated(round, state.picks) > 0
        ? { mood: 'oops', voice: 'pip-oops' }
        : { mood: 'happy', voice: 'pip-real' };
    case 'end':
      return { mood: 'happy', voice: 'pip-end' };
  }
}

export const PHASE_VOICE: Partial<Record<GameState['phase'], (result?: RoundResult) => string>> = {
  intro: () => 'pip-intro',
  writing: () => 'pip-write',
  article: () => 'pip-article',
  chat: () => 'leo-check',
  reveal: (result) => (result ? revealCopy(result).voice : 'pip-oops'),
  end: () => 'guide-ten',
};
