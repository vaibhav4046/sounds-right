import { useState, type FormEvent } from 'react';
import { articleFromPicks } from '../../../core/article';
import { makeClassCode, normalizeCode } from '../../../core/classCode';
import { rankFor, type Progress } from '../../../core/rewards';
import type { GameState, Mode, Round } from '../../../core/types';
import { PixelSprite } from '../../pixel/PixelSprite';
import { FLAME, STAR } from '../../pixel/sprites';
import { isRoomCode } from '../../royale/client';
import { ConvincingMeter } from '../widgets';
import { convincingScore } from '../../../core/scoring';

interface ModeSelectProps {
  progress: Progress;
  dailyTopic: string;
  isDailyDone: boolean;
  storyLength: number;
  resumeLabel: string | null;
  onResume: () => void;
  onStart: (mode: Mode, classCode?: string) => void;
  onLocker: () => void;
}

function ClassCard({ onJoin }: { onJoin: (code: string) => void }) {
  const [typed, setTyped] = useState('');
  const [made, setMade] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const code = normalizeCode(typed);
  const join = async (event: FormEvent) => {
    event.preventDefault();
    if (!code || checking) return;
    // A friend's online room code typed here would start a solo game the host never sees.
    setChecking(true);
    const isRoom = await isRoomCode(code);
    setChecking(false);
    if (isRoom) window.location.hash = `royale/${code}`;
    else onJoin(code);
  };
  return (
    <form className="mode-card mode-card--class" onSubmit={(event) => void join(event)}>
      <span className="pixel mode-card__name">Class</span>
      <label htmlFor="class-code">Type your class code (everyone gets the same rounds)</label>
      <span className="class-row">
        <input
          id="class-code"
          className="class-input pixel"
          value={typed}
          maxLength={10}
          autoComplete="off"
          spellCheck={false}
          placeholder="ABC12"
          onChange={(event) => setTyped(event.target.value)}
        />
        <button className="btn btn--ghost" type="submit" disabled={!code || checking}>
          {checking ? 'Checking…' : 'Join'}
        </button>
      </span>
      <button
        className="link-button"
        type="button"
        onClick={() => setMade(makeClassCode(Math.random))}
      >
        Teacher? Make a code
      </button>
      {made && (
        <span className="class-made" role="status">
          Share this code: <strong className="pixel">{made}</strong>
        </span>
      )}
    </form>
  );
}

export function ModeSelect({
  progress,
  dailyTopic,
  isDailyDone,
  storyLength,
  resumeLabel,
  onResume,
  onStart,
  onLocker,
}: ModeSelectProps) {
  const { current, next } = rankFor(progress.totalStars);
  const toNext = next ? next.min - progress.totalStars : 0;
  return (
    <div className="screen screen--title">
      <h1 className="screen__title" tabIndex={-1}>
        Pick your game
      </h1>
      <div className="mode-grid">
        {resumeLabel && (
          <button
            className="mode-card mode-card--story mode-card--resume"
            type="button"
            onClick={onResume}
          >
            <span className="pixel mode-card__name">Carry on</span>
            <span>{resumeLabel}. Your stars so far are saved.</span>
          </button>
        )}
        <button
          className="mode-card mode-card--story"
          type="button"
          onClick={() => onStart('story')}
        >
          <span className="pixel mode-card__name">{resumeLabel ? 'New story' : 'Story'}</span>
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
        <a className="mode-card mode-card--online" href="#royale">
          <span className="pixel mode-card__name">Online</span>
          <span>AI vs Humans · QR code · any device</span>
        </a>
        <ClassCard onJoin={(code) => onStart('story', code)} />
        <a className="mode-card mode-card--maker" href="#make">
          <span className="pixel mode-card__name">Make</span>
          <span>Write your own round and share it</span>
        </a>
        <button className="mode-card mode-card--locker" type="button" onClick={onLocker}>
          <span className="pixel mode-card__name">Pip’s locker</span>
          <span>Colours, eyes, crowns and more</span>
        </button>
      </div>
      <div className="rank-card panel">
        <span className="pixel">{current.title}</span>
        <span className="rank-card__stars">
          <PixelSprite art={STAR} scale={2} /> {progress.totalStars}
        </span>
        {next && (
          <span className="rank-card__next">
            {toNext} more {toNext === 1 ? 'star' : 'stars'} to {next.title}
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
