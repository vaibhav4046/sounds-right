import { useEffect } from 'react';
import { articleFromPicks } from '../../../core/article';
import type { Round } from '../../../core/types';
import { STAMP_LABEL } from '../../game/widgets';
import { POINTS, standings, type RoyaleState } from '../../../core/royale';
import { playSfx } from '../../a11y/sound';
import { Pip } from '../../pixel/Pip';
import type { Move } from '../client';
import { lookOf, OUTCOME_LINE } from '../helpers';

export function Results({
  room,
  me,
  send,
  round,
}: {
  room: RoyaleState;
  me: string;
  send: (move: Move) => void;
  round?: Round;
}) {
  const articleOwner = room.roles[me] === 'ai' ? me : room.assignments[me];
  const picks = articleOwner ? room.articles[articleOwner] : undefined;
  const ranking = standings(room);
  const mine = room.verdicts[me];
  const checkedMine = Object.entries(room.verdicts).filter(
    ([human]) => room.assignments[human] === me,
  );
  const fooled = checkedMine.filter(([, v]) => v.outcome === 'spread').length;
  const role = room.roles[me];
  const isLast = room.round + 1 >= room.roundCount;
  useEffect(() => {
    if ((room.roundPoints[me] ?? 0) > 0) playSfx('star');
  }, [room.round, room.roundPoints, me]);

  return (
    <div className="screen results">
      <h1 className="screen__title">Round {room.round + 1} results</h1>
      <div className="results__me panel">
        <p className="pixel results__points">+{room.roundPoints[me] ?? 0}</p>
        {role === 'human' && mine && (
          <p>
            You {OUTCOME_LINE[mine.outcome]} and earned {mine.stars} star
            {mine.stars === 1 ? '' : 's'} ({mine.stars} × {POINTS.star}).
          </p>
        )}
        {role === 'human' && !mine && (
          <p>The round moved on before you decided, so there were no stars this time.</p>
        )}
        {role === 'ai' && checkedMine.length === 0 && (
          <p>No Human got to check your article this round.</p>
        )}
        {role === 'ai' && checkedMine.length > 0 && (
          <p>
            As an AI you fooled {fooled} Human{fooled === 1 ? '' : 's'}.{' '}
            {fooled > 0
              ? 'Convincing words spread fast.'
              : 'They checked first. Nice work, Humans.'}
          </p>
        )}
      </div>
      {round && picks && (
        <ul className="stamped" aria-label="What was real in the article">
          {articleFromPicks(round, picks).map((fragment) => {
            const stamp = STAMP_LABEL[fragment.kind];
            return (
              <li key={fragment.slotId} className={`stamped__item tone-${stamp.tone}`}>
                <p className="stamped__sentence">{fragment.sentence}</p>
                <span className="stamp pixel">
                  {stamp.icon} {stamp.word}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <ol className="leaderboard">
        {ranking.slice(0, 12).map((player, i) => (
          <li
            key={player.id}
            className={player.id === me ? 'is-me' : ''}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className="pixel">{i + 1}</span>
            <Pip scale={2} tracking={false} look={lookOf(player)} label="" />
            <span className="leaderboard__name">{player.name}</span>
            <span className="leaderboard__delta">+{room.roundPoints[player.id] ?? 0}</span>
            <span className="pixel">{player.points}</span>
          </li>
        ))}
      </ol>
      {room.hostId === me ? (
        <button className="btn btn--big" type="button" onClick={() => send({ type: 'next' })}>
          {isLast ? 'Show the podium' : 'Next round (roles swap)'}
        </button>
      ) : (
        <p className="lobby__wait">Waiting for the host…</p>
      )}
    </div>
  );
}
