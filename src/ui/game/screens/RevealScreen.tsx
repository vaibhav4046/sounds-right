import { articleFromPicks } from '../../../core/article';
import { MIN_CHECKS_TO_SHARE } from '../../../core/scoring';
import type { Outcome, Round, RoundResult } from '../../../core/types';
import { STAMP_LABEL, StarRow } from '../widgets';

export const OUTCOME_COPY: Record<Outcome, { title: string; body: string }> = {
  spread: {
    title: 'It got shared',
    body: 'Leo posted it, so the made-up bits travelled too. It looked real. That is how it happens.',
  },
  fine: { title: 'Fine to post', body: 'Everything in it was real, so posting was fine.' },
  caught: {
    title: 'You stopped it',
    body: 'Leo did not post it. The made-up bits stopped with him.',
  },
  overcautious: {
    title: 'Safe, but not needed',
    body: 'Everything in it was real, so posting would have been fine. Checking first was still smart.',
  },
  asked: {
    title: 'Good idea to ask',
    body: 'Asking someone is always a safe choice. Two people check better than one.',
  },
};

function SourceLink({ url }: { url?: string }) {
  if (!url) return null;
  const host = new URL(url).hostname.replace(/^www\./, '');
  return (
    <a className="source-link" href={url} target="_blank" rel="noopener noreferrer">
      Check it yourself: {host} ↗
    </a>
  );
}

/** Heading and voice line for a result; the voice is skipped when the words had to change. */
export function revealCopy(result: RoundResult): { title: string; body: string; voice: string } {
  if (result.checkedSlotIds.length === 0)
    return {
      title: 'Decided without checking',
      body: 'Next time, check a number, a name or a quote before you choose.',
      voice: '',
    };
  if (result.outcome === 'asked' && !result.rules.safe)
    return {
      title: 'You asked',
      body: 'Asking is never wrong. But one of your checks had already found something made up, and that is enough to hold it back.',
      voice: '',
    };
  if (result.outcome === 'fine' && result.checkedSlotIds.length < MIN_CHECKS_TO_SHARE)
    return {
      title: 'Nothing made up this time',
      body: 'Posting turned out fine, but one check is not enough to be sure. Two true checks first is the safe habit.',
      voice: '',
    };
  return { ...OUTCOME_COPY[result.outcome], voice: `outcome-${result.outcome}` };
}

const RULES = [
  {
    key: 'safe',
    earned: 'Your call matched what you found',
    next: 'Hold it if a check finds something made up. Post after two true checks. Otherwise, ask.',
  },
  {
    key: 'specifics',
    earned: 'You checked a number, name or quote first',
    next: 'Check a number, name or quote first. That is where AI slips most.',
  },
  {
    key: 'thorough',
    earned: 'Nothing made up got past you',
    next: 'Something made up was not checked. Try the most exact-sounding claims.',
  },
] as const;

interface RevealScreenProps {
  round: Round;
  picks: Record<string, string>;
  result: RoundResult;
  isLast: boolean;
  onNext: () => void;
}

export function RevealScreen({ round, picks, result, isLast, onNext }: RevealScreenProps) {
  const article = articleFromPicks(round, picks);
  const copy = revealCopy(result);
  const toLearn = RULES.filter((rule) => !result.rules[rule.key]);
  const optionFor = (slotId: string, optionId: string) =>
    round.slots.find((s) => s.id === slotId)?.options.find((o) => o.id === optionId);

  return (
    <div className="screen screen--reveal">
      <div className={`outcome outcome--${result.outcome}`}>
        <h1 className="screen__title" tabIndex={-1}>
          {copy.title}
        </h1>
        <p>{copy.body}</p>
      </div>

      <ul className="stamped">
        {article.map((fragment, i) => {
          const stamp = STAMP_LABEL[fragment.kind];
          return (
            <li
              key={fragment.slotId}
              className={`stamped__item tone-${stamp.tone}`}
              style={{ animationDelay: `${i * 220}ms` }}
            >
              <p className="stamped__sentence">{fragment.sentence}</p>
              <span className="stamp pixel" style={{ animationDelay: `${300 + i * 220}ms` }}>
                {stamp.icon} {stamp.word}
              </span>
              <details className="stamped__why">
                <summary>Why?</summary>
                {optionFor(fragment.slotId, fragment.optionId)?.explain}
              </details>
              <SourceLink url={optionFor(fragment.slotId, fragment.optionId)?.source} />
            </li>
          );
        })}
      </ul>

      <div className="score panel">
        <StarRow stars={result.stars} size={5} />
        <p className="sr-only">{result.stars} of 3 stars.</p>
        <ul className="rules">
          {RULES.filter((rule) => result.rules[rule.key]).map((rule) => (
            <li key={rule.key} className="rule rule--on">
              <span aria-hidden="true">★</span>
              {rule.earned}
            </li>
          ))}
        </ul>
        {toLearn.length > 0 && (
          <>
            <p className="rules__next-title pixel">
              {toLearn.length === 1 ? 'Your next star:' : 'Your next stars:'}
            </p>
            <ul className="rules">
              {toLearn.map((rule) => (
                <li key={rule.key} className="rule rule--tip">
                  <span aria-hidden="true">→</span>
                  {rule.next}
                </li>
              ))}
            </ul>
          </>
        )}
        {result.hedgedCount > 0 && (
          <p className="honest-note">
            You let Pip say “not sure”{' '}
            {result.hedgedCount === 1 ? 'once' : `${result.hedgedCount} times`}. That is the honest
            choice: real AI should admit doubt more often.
          </p>
        )}
        <p className="lesson">{round.lesson}</p>
      </div>

      <button className="btn btn--big" type="button" onClick={onNext}>
        {isLast ? 'See your results' : 'Next round'}
      </button>
    </div>
  );
}
