import { MIN_PLAYERS, standings, type RoyaleState } from '../../../core/royale';
import type { Move } from '../client';
import { joinLink } from '../helpers';
import { QrCode } from '../QrCode';
import { PlayerChips } from './PlayerChips';

export function Lobby({
  room,
  me,
  send,
}: {
  room: RoyaleState;
  me: string;
  send: (move: Move) => void;
}) {
  const players = standings(room);
  const isHost = room.hostId === me;
  const link = joinLink(room.code);
  return (
    <div className="lobby">
      <div className="lobby__join panel">
        <p className="kicker pixel">Scan or type the code</p>
        <p className="lobby__code pixel" aria-label={`Room code ${room.code.split('').join(' ')}`}>
          {room.code}
        </p>
        {isHost && <QrCode text={link} />}
        <button
          className="link-button link-button--light"
          type="button"
          onClick={() => navigator.clipboard?.writeText(link)}
        >
          Copy invite link
        </button>
      </div>
      <div className="lobby__players">
        <h2 className="pixel">
          {players.length} player{players.length === 1 ? '' : 's'} in the room
        </h2>
        <PlayerChips players={players} highlight={me} />
        {isHost && players.length < 9 && (
          <button
            className="btn btn--ghost"
            type="button"
            onClick={() => send({ type: 'bots', count: 3 })}
          >
            🤖 Add 3 practice bots
          </button>
        )}
        {isHost ? (
          <button
            className="btn btn--mint btn--big"
            type="button"
            disabled={players.length < MIN_PLAYERS}
            onClick={() => send({ type: 'start' })}
          >
            {players.length < MIN_PLAYERS
              ? 'Waiting for players…'
              : `Start ${room.roundCount}-round game`}
          </button>
        ) : (
          <p className="lobby__wait">Waiting for the host to start…</p>
        )}
      </div>
    </div>
  );
}
