import type { Round } from '../core/types';
import { parseRound } from './schema';

const files = import.meta.glob<{ default: unknown }>('./rounds/*.json', { eager: true });

export function loadRounds(modules: Record<string, { default: unknown }> = files): Round[] {
  return Object.entries(modules)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, module]) => parseRound(module.default, path));
}
