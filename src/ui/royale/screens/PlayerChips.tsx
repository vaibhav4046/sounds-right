import type { RoyalePlayer } from '../../../core/royale';
import { Pip } from '../../pixel/Pip';
import { lookOf } from '../helpers';

export function PlayerChips({
  players,
  highlight,
}: {
  players: RoyalePlayer[];
  highlight?: string;
}) {
  return (
    <ul className="player-chips">
      {players.map((player) => (
        <li key={player.id} className={player.id === highlight ? 'is-me' : ''}>
          <Pip scale={2} tracking={false} look={lookOf(player)} label="" />
          <span>{player.name}</span>
          {player.bot && <span className="bot-tag">practice</span>}
        </li>
      ))}
    </ul>
  );
}
