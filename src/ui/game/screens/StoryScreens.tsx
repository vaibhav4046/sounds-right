import { articleFromPicks } from '../../../core/article';
import { rankFor, type Progress } from '../../../core/rewards';
import type { GameState, Mode, Round } from '../../../core/types';
import { PixelSprite } from '../../pixel/PixelSprite';
import { FLAME, STAR } from '../../pixel/sprites';
import { ConvincingMeter } from '../widgets';
import { convincingScore } from '../../../core/scoring';

interface ModeSelectProps {
  progress: Progress;
  dailyTopic: string;
  isDailyDone: boolean;
  storyLength: number;
  onStart: (mode: Mode) => void;
}

export function ModeSelect({
  progress,
  dailyTopic,
  isDailyDone,
  storyLength,
  onStart,
}: ModeSelectProps) {
  const { current, next } = rankFor(progress.totalStars);
  const toNext = next ? next.min - progress.totalStars : 0;
  return (
    <div className="screen screen--title">
      <h1 className="screen__title" tabIndex={-1}>
        Pick your game
      </h1>
      <div className="mode-grid">
        <button
          className="mode-card mode-card--story"
          type="button"
          onClick={() => onStart('story')}
        >
          <span className="pixel mode-card__name">Story</span>
          <span>{storyLength} rounds with Leo</span>
        </button>
        <button
          className="mode-card mode-card--daily"
          type="button"
          onClick={() => onStart('daily')}
        >
          <span className="pixel mode-card__name">
            <PixelSprite art={FLAME} scale={2} /> Daily
          </span>
          <span>{isDailyDone ? 'Done today. Play again?' : dailyTopic}</span>
        </button>
      </div>
      <div className="rank-card panel">
        <span className="pixel">{current.title}</span>
        <span className="rank-card__stars">
          <PixelSprite art={STAR} scale={2} /> {progress.totalStars}
        </span>
        {next && (
          <span className="rank-card__next">
            {toNext} more stars to {next.title}
          </span>
        )}
        {progress.streak > 0 && (
          <span className="rank-card__streak">
            <PixelSprite art={FLAME} scale={2} /> {progress.streak}-day streak
          </span>
        )}
      </div>
    </div>
  );
}

export function IntroScreen({
  round,
  index,
  total,
  onContinue,
}: {
  round: Round;
  index: number;
  total: number;
  onContinue: () => void;
}) {
  return (
    <div className="screen screen--intro">
      <p className="chip pixel">
        Round {index + 1} of {total}
      </p>
      <h1 className="screen__title" tabIndex={-1}>
        {round.topic}
      </h1>
      <p className="intro__line">{round.intro}</p>
      <p className="intro__line intro__line--you">
        <strong>You are Pip.</strong> Write it.
      </p>
      <button className="btn btn--mint btn--big" type="button" onClick={onContinue}>
        Start writing
      </button>
    </div>
  );
}

export function ArticleScreen({
  round,
  state,
  onSend,
}: {
  round: Round;
  state: GameState;
  onSend: () => void;
}) {
  const article = articleFromPicks(round, state.picks);
  return (
    <div className="screen screen--article">
      <h1 className="sr-only" tabIndex={-1}>
        Your finished article
      </h1>
      <article className="newspaper paper">
        <p className="newspaper__masthead pixel">The Daily Scroll</p>
        <h2 className="newspaper__headline">{round.headline}</h2>
        <p className="newspaper__byline">Written by Pip, an AI · just now</p>
        <div className="newspaper__body">
          {article.map((fragment) => (
            <p key={fragment.slotId} className={`sentence sentence--${fragment.slotType}`}>
              {fragment.sentence}
            </p>
          ))}
        </div>
      </article>
      <ConvincingMeter value={convincingScore(round, state.picks)} />
      <button className="btn btn--big" type="button" onClick={onSend}>
        Send to Leo’s chat
      </button>
    </div>
  );
}
