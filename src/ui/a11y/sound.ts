export type Sfx =
  | 'tap'
  | 'pick'
  | 'found'
  | 'fake'
  | 'unclear'
  | 'post'
  | 'hold'
  | 'ask'
  | 'star'
  | 'badge'
  | 'unlock';

type Note = [frequency: number, start: number, length: number, wave?: OscillatorType];

const SONGS: Record<Sfx, Note[]> = {
  tap: [[660, 0, 0.05, 'square']],
  pick: [
    [523, 0, 0.06, 'square'],
    [784, 0.05, 0.08, 'square'],
  ],
  found: [
    [659, 0, 0.08, 'triangle'],
    [988, 0.08, 0.14, 'triangle'],
  ],
  fake: [
    [330, 0, 0.1, 'square'],
    [247, 0.1, 0.18, 'square'],
  ],
  unclear: [
    [440, 0, 0.08, 'triangle'],
    [466, 0.08, 0.08, 'triangle'],
    [440, 0.16, 0.1, 'triangle'],
  ],
  post: [
    [392, 0, 0.07, 'square'],
    [523, 0.07, 0.07, 'square'],
    [659, 0.14, 0.12, 'square'],
  ],
  hold: [
    [523, 0, 0.1, 'triangle'],
    [392, 0.1, 0.16, 'triangle'],
  ],
  ask: [
    [440, 0, 0.08, 'triangle'],
    [587, 0.09, 0.14, 'triangle'],
  ],
  star: [
    [784, 0, 0.07, 'square'],
    [1047, 0.07, 0.07, 'square'],
    [1319, 0.14, 0.16, 'square'],
  ],
  badge: [
    [523, 0, 0.1, 'square'],
    [659, 0.1, 0.1, 'square'],
    [784, 0.2, 0.1, 'square'],
    [1047, 0.3, 0.28, 'triangle'],
  ],
  unlock: [
    [880, 0, 0.06, 'triangle'],
    [1175, 0.06, 0.06, 'triangle'],
    [1568, 0.12, 0.2, 'triangle'],
  ],
};

let context: AudioContext | null = null;
let isEnabled = true;
const VOLUME = 0.07;

export function setSoundEnabled(enabled: boolean) {
  isEnabled = enabled;
}

export const isSoundEnabled = () => isEnabled;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  return context;
}

export function playSfx(name: Sfx) {
  if (!isEnabled) return;
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const [frequency, start, length, wave = 'square'] of SONGS[name]) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(VOLUME, now + start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(now + start);
    oscillator.stop(now + start + length + 0.02);
  }
}
