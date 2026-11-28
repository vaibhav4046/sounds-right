import { waitingFor, type RoyaleState } from '../../../core/royale';
import { Pip } from '../../pixel/Pip';
import type { Move } from '../client';

export function Waiting({
  room,
  me,
  send,
  message,
}: {
  room: RoyaleState;
  me: string;
  send: (move: Move) => void;
  message: string;
}) {
  const pending = waitingFor(room)
    .map((id) => room.players[id]?.name ?? '')
    .filter(Boolean);
  return (
    <div className="screen waiting">
      <Pip mood="think" scale={7} />
      <h1 className="screen__title">{message}</h1>
      <p>
        Waiting for {pending.length} player{pending.length === 1 ? '' : 's'}
        {pending.length > 0 && pending.length <= 6 ? `: ${pending.join(', ')}` : ''}
      </p>
      {room.hostId === me && pending.length > 0 && (
        <button className="btn btn--ghost" type="button" onClick={() => send({ type: 'next' })}>
          Host: move on without them
        </button>
      )}
    </div>
  );
}
