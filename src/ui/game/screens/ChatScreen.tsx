import { articleFromPicks } from '../../../core/article';
import { checksLeft } from '../../../core/machine';
import { verdictForKind } from '../../../core/scoring';
import type { Decision, GameState, Round } from '../../../core/types';
import { Batteries, VERDICT_LABEL } from '../widgets';

interface ChatScreenProps {
  round: Round;
  state: GameState;
  showTip: boolean;
  onCheck: (slotId: string) => void;
  onDecide: (decision: Decision) => void;
}

const optionFor = (round: Round, slotId: string, optionId: string) =>
  round.slots.find((s) => s.id === slotId)?.options.find((o) => o.id === optionId);

export function ChatScreen({ round, state, showTip, onCheck, onDecide }: ChatScreenProps) {
  const article = articleFromPicks(round, state.picks);
  const left = checksLeft(state, round);

  return (
    <div className="screen screen--chat">
      <div className="phone">
        <div className="phone__bar">
          <span className="phone__group pixel">Year 10 science 🧪</span>
          <span className="phone__people">Leo, {round.friend}, +4</span>
        </div>

        <div className="phone__thread">
          <div className="msg msg--them">
            <span className="msg__name">{round.friend}</span>
            <p>{round.friendMessage}</p>
            <div className="link-card">
              <span className="link-card__site">dailyscroll.news</span>
              <strong>{round.headline}</strong>
            </div>
          </div>

          <div className="msg msg--leo">
            <h1 className="leo-think" tabIndex={-1}>
              Leo: before I share it... which bits should I check?
            </h1>
          </div>
        </div>

        <div className="checks">
          <div className="checks__head">
            <span className="pixel">Tap a claim to check it</span>
            <Batteries left={left} total={round.checksAllowed} />
          </div>
          {showTip && (
            <p className="tip">Tip: numbers, names and quotes are worth checking first.</p>
          )}
          <ul className="claims">
            {article.map((fragment, i) => {
              const isChecked = state.checked.includes(fragment.slotId);
              const option = optionFor(round, fragment.slotId, fragment.optionId);
              const verdict = VERDICT_LABEL[verdictForKind(fragment.kind)];
              return (
                <li key={fragment.slotId}>
                  <button
                    type="button"
                    className={`claim ${isChecked ? `claim--checked claim--${verdictForKind(fragment.kind)}` : ''}`}
                    disabled={isChecked || left === 0}
                    aria-describedby={isChecked ? `clue-${fragment.slotId}` : undefined}
                    onClick={() => onCheck(fragment.slotId)}
                  >
                    <span className="claim__number pixel">{i + 1}</span>
                    <span className="claim__text">{fragment.sentence}</span>
                  </button>
                  {isChecked && option && (
                    <p className="clue" id={`clue-${fragment.slotId}`}>
                      <span className="clue__verdict">
                        {verdict.icon} {verdict.word}
                      </span>{' '}
                      {option.clue}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="decide" role="group" aria-label="What should Leo do?">
        <button className="btn btn--coral" type="button" onClick={() => onDecide('share')}>
          📤 Share
        </button>
        <button className="btn btn--sky" type="button" onClick={() => onDecide('hold')}>
          ✋ Hold
        </button>
        <button className="btn btn--mint" type="button" onClick={() => onDecide('ask')}>
          🙋 Ask someone
        </button>
      </div>
    </div>
  );
}
