import type { RoyaleView } from '../../../core/royale';
import { Pip } from '../../pixel/Pip';
import type { Move } from '../client';

export function Waiting({
  room,
  me,
  send,
  message,
}: {
  room: RoyaleView;
  me: string;
  send: (move: Move) => void;
  message: string;
}) {
  return (
    <div className="screen waiting">
      <Pip mood="think" scale={7} />
      <h1 className="screen__title">{message}</h1>
      <p>
        Waiting for {room.pendingCount} player{room.pendingCount === 1 ? '' : 's'}
      </p>
      {room.hostId === me && room.pendingCount > 0 && (
        <button className="btn btn--ghost" type="button" onClick={() => send({ type: 'next' })}>
          Host: move on without them
        </button>
      )}
    </div>
  );
}
