import { emptyProgress, type Progress } from '../core/rewards';

export function readStore(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeStore(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

const PROGRESS_KEY = 'sr:progress';

export function loadProgress(): Progress {
  const stored = readStore(PROGRESS_KEY);
  if (typeof stored !== 'object' || stored === null) return emptyProgress;
  const merged = { ...emptyProgress, ...stored } as Progress;
  return Array.isArray(merged.badges) ? merged : { ...merged, badges: [] };
}

export function saveProgress(progress: Progress) {
  writeStore(PROGRESS_KEY, progress);
}
