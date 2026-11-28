import { useState } from 'react';
import { articleFromPicks, fillBlank } from '../../../core/article';
import { convincingScore } from '../../../core/scoring';
import type { Round } from '../../../core/types';
import { playSfx } from '../../a11y/sound';
import { ConvincingMeter, LikelihoodBar } from '../../game/widgets';

export function AiWrite({
  round,
  onSubmit,
}: {
  round: Round;
  onSubmit: (picks: Record<string, string>) => void;
}) {
  const [picks, setPicks] = useState<Record<string, string>>({});
  const index = Object.keys(picks).length;
  const slot = round.slots[index];

  if (!slot) {
    return (
      <div className="screen">
        <h1 className="screen__title">Your article is ready</h1>
        <article className="newspaper paper">
          <p className="newspaper__masthead pixel">The Daily Scroll</p>
          <h2 className="newspaper__headline">{round.headline}</h2>
          {articleFromPicks(round, picks).map((f) => (
            <p key={f.slotId}>{f.sentence}</p>
          ))}
        </article>
        <ConvincingMeter value={convincingScore(round, picks)} />
        <div className="decide">
          <button className="btn btn--mint btn--big" type="button" onClick={() => onSubmit(picks)}>
            Send it to the Humans
          </button>
          <button className="btn btn--ghost" type="button" onClick={() => setPicks({})}>
            Start again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <p className="chip pixel">You are an AI · {index + 1}/4</p>
      <h1 className="prompt">{fillBlank(slot.prompt, '_____')}</h1>
      <p className="royale-tip">Make it sound real. You score when a Human posts it.</p>
      <ul className="options">
        {slot.options.map((option) => (
          <li key={option.id}>
            <button
              className="option-card"
              type="button"
              onClick={() => {
                playSfx('pick');
                setPicks((current) => ({ ...current, [slot.id]: option.id }));
              }}
            >
              <span className="option-card__text">{option.text}</span>
              <LikelihoodBar value={option.likelihood} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
