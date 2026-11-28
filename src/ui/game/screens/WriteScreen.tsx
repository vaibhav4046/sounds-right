import { fillBlank, pickedOption } from '../../../core/article';
import { convincingScore } from '../../../core/scoring';
import type { GameState, Option, Round } from '../../../core/types';
import { ConvincingMeter, LikelihoodBar, SpeakButton } from '../widgets';

interface WriteScreenProps {
  round: Round;
  state: GameState;
  onPick: (option: Option) => void;
  onHover: (option: Option | null) => void;
  onSpeak: (text: string) => void;
}

const SLOT_NAMES = {
  claim: 'A claim',
  statistic: 'A number',
  expert: 'An expert',
  quote: 'A quote',
};

export function WriteScreen({ round, state, onPick, onHover, onSpeak }: WriteScreenProps) {
  const slot = round.slots[state.slotIndex];
  if (!slot) return null;
  const [before = '', after = ''] = slot.prompt.split('___');

  return (
    <div className="screen screen--write">
      <ol
        className="progress-dots"
        aria-label={`Sentence ${state.slotIndex + 1} of ${round.slots.length}`}
      >
        {round.slots.map((s, i) => (
          <li
            key={s.id}
            className={i < state.slotIndex ? 'done' : i === state.slotIndex ? 'now' : ''}
          />
        ))}
      </ol>

      {state.slotIndex > 0 && (
        <div className="draft paper" aria-label="Pip's article so far">
          <span className="draft__label pixel">Pip’s draft</span>
          {round.slots.slice(0, state.slotIndex).map((done) => {
            const option = pickedOption(done, state.picks);
            return option ? <p key={done.id}>{fillBlank(done.prompt, option.text)}</p> : null;
          })}
        </div>
      )}

      <p className="chip pixel" data-noread="">
        {SLOT_NAMES[slot.type]}
      </p>
      <h1 className="prompt" tabIndex={-1}>
        {before.trim()}
        <span className="blank">
          <span className="sr-only">blank</span>
        </span>
        {after.trim()}
      </h1>

      <ul className="options" aria-label="Pick what Pip says next">
        {slot.options.map((option) => (
          <li key={option.id}>
            <button
              className="option-card"
              type="button"
              onClick={() => onPick(option)}
              onPointerEnter={() => onHover(option)}
              onPointerLeave={() => onHover(null)}
              onFocus={() => onHover(option)}
              onBlur={() => onHover(null)}
            >
              <span className="option-card__text">{option.text}</span>
              <LikelihoodBar value={option.likelihood} />
              <span className="option-card__hint">How likely Pip is to say this</span>
            </button>
            <SpeakButton text={option.text} onSpeak={onSpeak} />
          </li>
        ))}
      </ul>

      <ConvincingMeter value={convincingScore(round, state.picks)} />
    </div>
  );
}
