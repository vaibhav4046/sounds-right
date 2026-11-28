import { useContext, useEffect, useRef, useState } from 'react';
import { normalizeCode } from '../../../core/classCode';
import type { RoyaleView } from '../../../core/royale';
import { playSfx } from '../../a11y/sound';
import { PipLookContext } from '../../pixel/Pip';
import { hostRoom, joinRoom, RoyaleError, warmUp, type Seat } from '../client';

export function Home({
  initialCode,
  onSeat,
}: {
  initialCode: string;
  onSeat: (seat: Seat, room: RoyaleView) => void;
}) {
  const look = useContext(PipLookContext);
  const [code, setCode] = useState(initialCode);
  const [rounds, setRounds] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ from: 'join' | 'host'; message: string } | null>(null);
  const valid = normalizeCode(code);

  const run = async (
    from: 'join' | 'host',
    task: () => Promise<Seat & { room: RoyaleView }>,
  ) => {
    setBusy(true);
    setError(null);
    try {
      const joined = await task();
      playSfx('unlock');
      onSeat(joined, joined.room);
    } catch (problem) {
      setError({
        from,
        message:
          problem instanceof RoyaleError ? problem.message : 'Could not reach the game server.',
      });
    } finally {
      setBusy(false);
    }
  };

  const autoJoined = useRef(false);
  useEffect(warmUp, []);
  useEffect(() => {
    if (autoJoined.current || !initialCode || !normalizeCode(initialCode)) return;
    autoJoined.current = true;
    void run('join', () => joinRoom(initialCode, look));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="royale-home">
      <div className="royale-home__hero">
        <p className="kicker pixel">Online · any phone or computer</p>
        <h1 className="royale-title">AI vs Humans</h1>
        <p className="royale-lede">
          Some players become AIs and write convincing articles. Everyone else is Human and checks
          them. Roles swap every round.
        </p>
      </div>
      <div className="royale-cards">
        <form
          className="royale-card royale-card--join"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) void run('join', () => joinRoom(valid, look));
          }}
        >
          <h2 className="pixel">Join a room</h2>
          <label htmlFor="royale-code">Room code</label>
          <input
            id="royale-code"
            className="class-input pixel"
            value={code}
            maxLength={10}
            autoComplete="off"
            placeholder="ABC12"
            onChange={(event) => setCode(event.target.value)}
          />
          {error?.from === 'join' && (
            <p className="royale-error" role="alert">
              {error.message}
            </p>
          )}
          <button className="btn btn--mint" type="submit" disabled={!valid || busy}>
            Join
          </button>
        </form>
        <div className="royale-card royale-card--host">
          <h2 className="pixel">Host a room</h2>
          <label htmlFor="royale-rounds">Rounds: {rounds}</label>
          <input
            id="royale-rounds"
            type="range"
            min={1}
            max={6}
            value={rounds}
            onChange={(event) => setRounds(Number(event.target.value))}
          />
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={() => run('host', () => hostRoom(look, rounds))}
          >
            Create room
          </button>
          {error?.from === 'host' && (
            <p className="royale-error" role="alert">
              {error.message}
            </p>
          )}
        </div>
      </div>
      <p className="royale-safe">
        Everyone gets a random nickname. No real names, no accounts. Rooms close after 6 hours.
      </p>
    </div>
  );
}
