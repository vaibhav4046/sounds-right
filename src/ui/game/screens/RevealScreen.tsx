import { articleFromPicks } from '../../../core/article';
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

const RULES = [
  { key: 'safe', label: 'Your call matched what you found' },
  { key: 'specifics', label: 'Checked a number, name or quote first' },
  { key: 'thorough', label: 'Nothing made-up left unchecked' },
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
  const copy =
    result.checkedSlotIds.length === 0
      ? {
          title: 'Decided without checking',
          body: 'Next time, check a number, a name or a quote before you choose.',
        }
      : OUTCOME_COPY[result.outcome];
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
        <ul className="rules">
          {RULES.map((rule) => (
            <li key={rule.key} className={result.rules[rule.key] ? 'rule rule--on' : 'rule'}>
              <span aria-hidden="true">{result.rules[rule.key] ? '★' : '☆'}</span>
              {rule.label}
              <span className="sr-only">
                {result.rules[rule.key] ? ': earned' : ': not this time'}
              </span>
            </li>
          ))}
        </ul>
        <p className="lesson">{round.lesson}</p>
      </div>

      <button className="btn btn--big" type="button" onClick={onNext}>
        {isLast ? 'See your results' : 'Next round'}
      </button>
    </div>
  );
}
