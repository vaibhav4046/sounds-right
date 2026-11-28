import { useEffect, useState } from 'react';
import { readStore, writeStore } from '../storage';

export type TextSize = 'm' | 'l' | 'xl';
export type MotionPref = 'auto' | 'reduce' | 'full';

export interface Prefs {
  size: TextSize;
  easy: boolean;
  motion: MotionPref;
  rate: number;
}

const DEFAULTS: Prefs = { size: 'm', easy: false, motion: 'auto', rate: 0.95 };
const KEY = 'sr:prefs';

function isPrefs(value: unknown): value is Partial<Prefs> {
  return typeof value === 'object' && value !== null;
}

export function loadPrefs(): Prefs {
  const stored = readStore(KEY);
  return isPrefs(stored) ? { ...DEFAULTS, ...stored } : DEFAULTS;
}

export function applyPrefs(prefs: Prefs) {
  const root = document.documentElement;
  root.dataset.size = prefs.size;
  root.dataset.easy = String(prefs.easy);
  root.dataset.motion = prefs.motion;
}

export function isMotionReduced(): boolean {
  const motion = document.documentElement.dataset.motion;
  if (motion === 'reduce') return true;
  if (motion === 'full') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function usePrefs() {
  const [prefs, setPrefs] = useState(loadPrefs);
  useEffect(() => {
    applyPrefs(prefs);
    writeStore(KEY, prefs);
  }, [prefs]);
  const update = (patch: Partial<Prefs>) => setPrefs((current) => ({ ...current, ...patch }));
  return [prefs, update] as const;
}
