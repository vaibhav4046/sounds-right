import { useEffect, useState } from 'react';
import { readStore, writeStore } from '../storage';
import { setSoundEnabled } from './sound';

export type TextSize = 'm' | 'l' | 'xl';
export type MotionPref = 'auto' | 'reduce' | 'full';

export interface Prefs {
  size: TextSize;
  easy: boolean;
  motion: MotionPref;
  rate: number;
  sound: boolean;
}

const DEFAULTS: Prefs = { size: 'm', easy: false, motion: 'auto', rate: 0.95, sound: false };
const KEY = 'sr:prefs';

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

export function parsePrefs(stored: unknown): Prefs {
  if (typeof stored !== 'object' || stored === null) return DEFAULTS;
  const raw = stored as Record<string, unknown>;
  const rate =
    typeof raw.rate === 'number' && raw.rate >= 0.5 && raw.rate <= 1.5 ? raw.rate : DEFAULTS.rate;
  return {
    size: oneOf(raw.size, ['m', 'l', 'xl'] as const, DEFAULTS.size),
    easy: raw.easy === true,
    motion: oneOf(raw.motion, ['auto', 'reduce', 'full'] as const, DEFAULTS.motion),
    rate,
    sound: typeof raw.sound === 'boolean' ? raw.sound : DEFAULTS.sound,
  };
}

export function loadPrefs(): Prefs {
  return parsePrefs(readStore(KEY));
}

export function applyPrefs(prefs: Prefs) {
  const root = document.documentElement;
  root.dataset.size = prefs.size;
  root.dataset.easy = String(prefs.easy);
  root.dataset.motion = prefs.motion;
  setSoundEnabled(prefs.sound);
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
