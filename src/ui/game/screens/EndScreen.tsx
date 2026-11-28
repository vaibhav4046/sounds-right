import { BADGES, rankFor, type BadgeId, type Progress } from '../../../core/rewards';
import type { RoundResult } from '../../../core/types';
import type { AvatarItem } from '../../../core/avatar';
import { Pip } from '../../pixel/Pip';
import { PixelSprite } from '../../pixel/PixelSprite';
import { BADGE_ICON, FLAME } from '../../pixel/sprites';
import { StarRow } from '../widgets';

interface EndScreenProps {
  results: RoundResult[];
  progress: Progress;
  newBadges: BadgeId[];
  unlocked: AvatarItem[];
  onLocker: () => void;
  onAgain: () => void;
  onHome: () => void;
  onTeacher: () => void;
}

const STEPS = [
  { title: 'Spot it', body: 'Find the numbers, names and quotes.' },
  { title: 'Search it', body: 'Look for them somewhere you trust.' },
  { title: 'Then share it', body: 'Or hold it, or ask someone.' },
];

export function EndScreen({
  results,
  progress,
  newBadges,
  unlocked,
  onLocker,
  onAgain,
  onHome,
  onTeacher,
}: EndScreenProps) {
  const earned = results.reduce((sum, r) => sum + r.stars, 0);
  const { current, next } = rankFor(progress.totalStars);
  const span = next ? next.min - current.min : 1;
  const into = next ? (progress.totalStars - current.min) / span : 1;
  const badges = BADGES.filter((badge) => newBadges.includes(badge.id));

  return (
    <div className="screen screen--end">
      <section className="ten-second paper" aria-labelledby="ten-title">
        <h1 id="ten-title" className="ten-second__title" tabIndex={-1}>
          The 10-second check
        </h1>
        <ol className="ten-second__steps">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span className="ten-second__n pixel">{i + 1}</span>
              <strong className="pixel">{step.title}</strong>
              <span>{step.body}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="tally">
        <div className="tally__stars panel">
          <span className="pixel tally__big">
            {earned}/{results.length * 3}
          </span>
          <span>stars this game</span>
          {results.length === 1 && <StarRow stars={earned} size={4} />}
        </div>
        <div className="tally__rank panel">
          <span className="pixel">{current.title}</span>
          <span
            className="rank-bar"
            role="img"
            aria-label={
              next ? `${Math.round(into * 100)}% of the way to ${next.title}` : 'Top rank reached'
            }
          >
            <span style={{ transform: `scaleX(${into})` }} />
          </span>
          <span className="tally__streak">
            <PixelSprite art={FLAME} scale={2} /> {progress.streak}-day streak
          </span>
        </div>
      </div>

      {badges.length > 0 && (
        <section className="badges" aria-labelledby="badges-title">
          <h2 id="badges-title" className="pixel">
            New badge{badges.length > 1 ? 's' : ''}!
          </h2>
          <ul>
            {badges.map((badge, i) => (
              <li key={badge.id} className="badge" style={{ animationDelay: `${i * 150}ms` }}>
                <PixelSprite art={BADGE_ICON} scale={4} />
                <strong>{badge.title}</strong>
                <span>{badge.blurb}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {unlocked.length > 0 && (
        <section className="unlocks panel" aria-labelledby="unlocks-title">
          <Pip mood="wow" scale={4} tracking={false} label="" />
          <div>
            <h2 id="unlocks-title" className="pixel">
              New for Pip!
            </h2>
            <p>{unlocked.map((entry) => entry.name).join(', ')}</p>
          </div>
          <button className="btn btn--mint" type="button" onClick={onLocker}>
            Open Pip’s locker
          </button>
        </section>
      )}

      <p className="honest">
        Pip’s bars are a simplified picture of how AI picks words. Real AI is more complex, and some
        can search the web. That’s why the habit is: check.
      </p>

      <div className="end-actions">
        <button className="btn btn--mint btn--big" type="button" onClick={onAgain}>
          Play again
        </button>
        <button className="btn btn--ghost" type="button" onClick={onHome}>
          Home
        </button>
        <button className="btn btn--ghost" type="button" onClick={onTeacher}>
          For teachers
        </button>
      </div>
    </div>
  );
}
