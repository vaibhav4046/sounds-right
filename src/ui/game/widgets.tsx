import type { OptionKind, Stars as StarCount, Verdict } from '../../core/types';
import { PixelSprite } from '../pixel/PixelSprite';
import { BATTERY_EMPTY, BATTERY_FULL, STAR, STAR_EMPTY } from '../pixel/sprites';

export const VERDICT_LABEL: Record<Verdict, { icon: string; word: string }> = {
  found: { icon: '✅', word: 'Found' },
  not_found: { icon: '🔍', word: 'Not found' },
  unclear: { icon: '❓', word: 'Can’t tell' },
};

export const STAMP_LABEL: Record<OptionKind, { icon: string; word: string; tone: string }> = {
  grounded: { icon: '✅', word: 'True', tone: 'found' },
  fabricated: { icon: '🔍', word: 'Made up', tone: 'madeup' },
  hedged: { icon: '❓', word: 'Unsure', tone: 'unsure' },
};

export function LikelihoodBar({ value }: { value: number }) {
  return (
    <span
      className="likelihood"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={`How likely Pip is to say this: ${value} out of 100`}
    >
      <span className="likelihood__fill" style={{ transform: `scaleX(${value / 100})` }} />
      <span className="likelihood__ticks" aria-hidden="true" />
    </span>
  );
}

export function ConvincingMeter({ value }: { value: number }) {
  return (
    <div className="meter">
      <span className="meter__label pixel" id="meter-label">
        Sounds convincing
      </span>
      <span
        className="meter__track"
        role="meter"
        aria-labelledby="meter-label"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <span className="meter__fill" style={{ transform: `scaleX(${value / 100})` }} />
      </span>
      <span className="meter__value pixel">{value}</span>
    </div>
  );
}

export function StarRow({ stars, size = 4 }: { stars: StarCount | number; size?: number }) {
  return (
    <span className="star-row" role="img" aria-label={`${stars} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={i < stars ? 'star star--on' : 'star'}
          style={{ animationDelay: `${i * 160}ms` }}
        >
          <PixelSprite art={i < stars ? STAR : STAR_EMPTY} scale={size} />
        </span>
      ))}
    </span>
  );
}

export function Batteries({ left, total }: { left: number; total: number }) {
  return (
    <span className="batteries" role="img" aria-label={`${left} of ${total} checks left`}>
      {Array.from({ length: total }, (_, i) => (
        <PixelSprite key={i} art={i < left ? BATTERY_FULL : BATTERY_EMPTY} scale={3} />
      ))}
    </span>
  );
}

export function SpeakButton({ text, onSpeak }: { text: string; onSpeak: (text: string) => void }) {
  return (
    <button
      type="button"
      className="speak-mini"
      aria-label={`Read aloud: ${text}`}
      onClick={(event) => {
        event.stopPropagation();
        onSpeak(text);
      }}
    >
      🔊
    </button>
  );
}
