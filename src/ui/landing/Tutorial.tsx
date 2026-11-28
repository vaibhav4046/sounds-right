import { useEffect, useRef, useState } from 'react';
import { fillBlank } from '../../core/article';
import { callMatchesEvidence, verdictForKind } from '../../core/scoring';
import type { Decision, Option, Round } from '../../core/types';
import { LikelihoodBar, VERDICT_LABEL } from '../game/widgets';
import type { PipMood } from '../pixel/Pip';
import { Pip3D } from '../pixel/Pip3D';

const STEPS = ['Be the AI', 'Check it', 'Decide', 'You’re ready'];

const PICK_LINES: Record<Option['kind'], string> = {
  fabricated: 'Pip picked words that sound real. They were made up, and Pip couldn’t tell.',
  grounded:
    'This one is real. But Pip picks words because they sound likely, not because they are true.',
  hedged: 'Honest! But AI rarely says “I’m not sure”, because it sounds less convincing.',
};

const DECISION_WORDS: Record<Decision, string> = { hold: 'Hold', share: 'Post', ask: 'Ask' };

function decisionFeedback(decision: Decision, option: Option): string {
  if (callMatchesEvidence(decision, [option.kind])) return '★ Your call matched what you found.';
  if (option.kind === 'fabricated')
    return 'You found something made up, so holding it back is the match.';
  if (decision === 'share')
    return 'One check isn’t enough to post. Check two things, or ask someone.';
  return 'Nothing made up turned up yet, so asking someone is the match here.';
}

export function Tutorial({ round, onPlay }: { round: Round; onPlay: () => void }) {
  const slot = round.slots.find((s) => s.type === 'statistic') ?? round.slots[0];
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<Option | null>(null);
  const [isChecked, setChecked] = useState(false);
  const [decision, setDecision] = useState<Decision | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const lastStep = useRef(step);

  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    bodyRef.current?.focus({ preventScroll: true });
  }, [step]);
  if (!slot) return null;
  const canAdvance =
    (step === 0 && !!picked) || (step === 1 && isChecked) || (step === 2 && !!decision);

  const sentence = picked ? (picked.sentence ?? fillBlank(slot.prompt, picked.text)) : '';
  const verdict = picked ? VERDICT_LABEL[verdictForKind(picked.kind)] : null;
  const mood: PipMood =
    step === 0
      ? picked
        ? picked.kind === 'fabricated'
          ? 'smug'
          : 'think'
        : 'idle'
      : step === 1
        ? isChecked && picked?.kind === 'fabricated'
          ? 'oops'
          : 'think'
        : step === 2
          ? decision && picked && callMatchesEvidence(decision, [picked.kind])
            ? 'happy'
            : 'idle'
          : 'happy';

  const restart = () => {
    setStep(0);
    setPicked(null);
    setChecked(false);
    setDecision(null);
  };

  return (
    <section className="tutorial" id="tutorial" aria-labelledby="tutorial-title">
      <div className="section-head">
        <p className="kicker pixel">Try it in 60 seconds</p>
        <h2 id="tutorial-title">How to play</h2>
      </div>

      <div className="tutorial__frame">
        <div className="tutorial__pip">
          <Pip3D mood={mood} scale={7} />
        </div>

        <div className="tutorial__card panel" aria-live="polite">
          <ol className="tutorial__steps" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
            {STEPS.map((name, i) => (
              <li key={name} className={i < step ? 'done' : i === step ? 'now' : ''}>
                <span className="pixel">{i + 1}</span> {name}
              </li>
            ))}
          </ol>

          <div className="tutorial__body" key={step} ref={bodyRef} tabIndex={-1}>
            {step === 0 && (
              <>
                <p className="tutorial__ask">
                  You are <strong>Pip, an AI</strong>. Pick the words to fill the gap. The bar shows
                  how likely an AI is to say them.
                </p>
                <p className="tutorial__prompt">{slot.prompt.replace('___', '_____')}</p>
                <div className="tutorial__options">
                  {slot.options.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={`option-card option-card--mini ${picked?.id === option.id ? 'is-picked' : ''}`}
                      aria-pressed={picked?.id === option.id}
                      onClick={() => setPicked(option)}
                    >
                      <span className="option-card__text">{option.text}</span>
                      <LikelihoodBar value={option.likelihood} />
                    </button>
                  ))}
                </div>
                {picked && <p className="tutorial__feedback">{PICK_LINES[picked.kind]}</p>}
              </>
            )}

            {step === 1 && picked && verdict && (
              <>
                <p className="tutorial__ask">
                  Now you are <strong>Leo</strong>. Your friends want you to post Pip’s facts. Check
                  this claim first.
                </p>
                <button
                  type="button"
                  className={`claim ${isChecked ? `claim--checked claim--${verdictForKind(picked.kind)}` : ''}`}
                  aria-disabled={isChecked}
                  onClick={() => setChecked(true)}
                >
                  <span className="claim__number pixel">🔍</span>
                  <span className="claim__text">{sentence}</span>
                </button>
                {isChecked ? (
                  <p className="clue">
                    <span className="clue__verdict">
                      {verdict.icon} {verdict.word}
                    </span>{' '}
                    {picked.clue}
                  </p>
                ) : (
                  <p className="tutorial__feedback">
                    Tap the claim to search it. In the game you get 3 checks.
                  </p>
                )}
              </>
            )}

            {step === 2 && picked && verdict && (
              <>
                <p className="tutorial__ask">
                  Your check said <strong>{verdict.word}</strong>. What should Leo do?
                </p>
                <div className="decide">
                  {(['hold', 'share', 'ask'] as const).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      className={`btn ${choice === 'hold' ? 'btn--sky' : choice === 'share' ? 'btn--coral' : 'btn--mint'}`}
                      aria-pressed={decision === choice}
                      onClick={() => setDecision(choice)}
                    >
                      {DECISION_WORDS[choice]}
                    </button>
                  ))}
                </div>
                {decision && (
                  <p className="tutorial__feedback">{decisionFeedback(decision, picked)}</p>
                )}
              </>
            )}

            {step === 3 && (
              <>
                <p className="tutorial__ask">That’s the whole game. Every round, remember:</p>
                <ol className="tutorial__habit">
                  <li>
                    <strong className="pixel">Spot it</strong> numbers, names, quotes
                  </li>
                  <li>
                    <strong className="pixel">Search it</strong> somewhere you trust
                  </li>
                  <li>
                    <strong className="pixel">Then share it</strong> or hold, or ask
                  </li>
                </ol>
              </>
            )}
          </div>

          <div className="tutorial__nav">
            {step > 0 && (
              <button className="btn btn--ghost" type="button" onClick={() => setStep(step - 1)}>
                Back
              </button>
            )}
            {step < 3 ? (
              <button
                className="btn"
                type="button"
                aria-disabled={!canAdvance}
                onClick={() => canAdvance && setStep(step + 1)}
              >
                Next
              </button>
            ) : (
              <>
                <button className="btn btn--mint" type="button" onClick={onPlay}>
                  Play the full game
                </button>
                <button className="btn btn--ghost" type="button" onClick={restart}>
                  Try again
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
