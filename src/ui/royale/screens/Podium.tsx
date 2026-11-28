import { useEffect } from 'react';
import type { PipLook } from '../../../core/avatar';
import { standings, type RoyaleState } from '../../../core/royale';
import { playSfx } from '../../a11y/sound';
import { Pip } from '../../pixel/Pip';
import { lookOf } from '../helpers';

export function Podium({
  room,
  me,
  onExit,
}: {
  room: RoyaleState;
  me: string;
  onExit: () => void;
}) {
  const ranking = standings(room);
  const top = [ranking[1], ranking[0], ranking[2]];
  useEffect(() => playSfx('badge'), []);
  return (
    <div className="screen podium-screen">
      <h1 className="screen__title">Final podium</h1>
      <div className="podium">
        {top.map((player, i) =>
          player ? (
            <div key={player.id} className={`podium__spot podium__spot--${i}`}>
              <Pip
                scale={5}
                mood="happy"
                tracking={false}
                look={
                  {
                    ...(lookOf(player) ?? {}),
                    topper: i === 1 ? 'crown' : (lookOf(player)?.topper ?? 'crest'),
                  } as PipLook
                }
                label={player.name}
              />
              <span className="podium__name">{player.name}</span>
              <span className="pixel">{player.points}</span>
              <span className="podium__block pixel">{i === 1 ? 1 : i === 0 ? 2 : 3}</span>
            </div>
          ) : (
            <div key={i} />
          ),
        )}
      </div>
      <p>
        You finished #{ranking.findIndex((p) => p.id === me) + 1} of {ranking.length}. Spot it.
        Search it. Then share it.
      </p>
      <button className="btn btn--mint btn--big" type="button" onClick={onExit}>
        Back to the menu
      </button>
    </div>
  );
}
