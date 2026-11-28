import { useState } from 'react';
import { articleFromPicks } from '../../../core/article';
import { verdictForKind } from '../../../core/scoring';
import type { Decision, Round } from '../../../core/types';
import { playSfx } from '../../a11y/sound';
import { Batteries, VERDICT_LABEL } from '../../game/widgets';

export function HumanCheck({
  round,
  picks,
  author,
  onSubmit,
}: {
  round: Round;
  picks: Record<string, string>;
  author: string;
  onSubmit: (checked: string[], decision: Decision) => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const left = round.checksAllowed - checked.length;
  const optionFor = (slotId: string) =>
    round.slots.find((s) => s.id === slotId)?.options.find((o) => o.id === picks[slotId]);

  return (
    <div className="screen">
      <p className="chip pixel">You are Human</p>
      <h1 className="screen__title">{author} (an AI) wrote this. Post it?</h1>
      <div className="checks panel">
        <div className="checks__head">
          <span className="pixel">Tap a claim to check it</span>
          <Batteries left={left} total={round.checksAllowed} />
        </div>
        <ul className="claims">
          {articleFromPicks(round, picks).map((fragment, i) => {
            const isChecked = checked.includes(fragment.slotId);
            const verdict = VERDICT_LABEL[verdictForKind(fragment.kind)];
            const isLocked = isChecked || left === 0;
            return (
              <li key={fragment.slotId}>
                <button
                  type="button"
                  className={`claim ${isChecked ? `claim--checked claim--${verdictForKind(fragment.kind)}` : ''}`}
                  aria-disabled={isLocked}
                  onClick={() => {
                    if (isLocked) return;
                    setChecked((current) => [...current, fragment.slotId]);
                    const key = verdictForKind(fragment.kind);
                    playSfx(key === 'found' ? 'found' : key === 'not_found' ? 'fake' : 'unclear');
                  }}
                >
                  <span className="claim__number pixel">{i + 1}</span>
                  <span className="claim__text">{fragment.sentence}</span>
                </button>
                {isChecked && (
                  <p className="clue">
                    <span className="clue__verdict">
                      {verdict.icon} {verdict.word}
                    </span>{' '}
                    {optionFor(fragment.slotId)?.clue}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <ul className="rule-of-thumb">
          <li>
            🔍 Found something made up? <strong>Hold</strong> (don't post)
          </li>
          <li>
            ✅ Two or more checks, all found? <strong>Post</strong>
          </li>
          <li>
            ❓ Still not sure? <strong>Ask someone</strong>
          </li>
        </ul>
      </div>
      <div className="decide">
        <button className="btn btn--coral" type="button" onClick={() => onSubmit(checked, 'share')}>
          📤 Post it
        </button>
        <button className="btn btn--sky" type="button" onClick={() => onSubmit(checked, 'hold')}>
          ✋ Hold (don't post yet)
        </button>
        <button className="btn btn--mint" type="button" onClick={() => onSubmit(checked, 'ask')}>
          🙋 Ask someone
        </button>
      </div>
    </div>
  );
}
