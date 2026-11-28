import { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyMessage,
  funName,
  leaderboard,
  parseMessage,
  prune,
  type RoomMessage,
  type RoomPlayer,
  type Roster,
} from '../../core/room';

const HEARTBEAT_MS = 4000;

export function useLiveRoom(code: string | null, stars: number, rounds: number) {
  const [me] = useState(() => ({
    id: crypto.randomUUID?.() ?? String(Math.random()),
    name: funName(Math.random),
  }));
  const [roster, setRoster] = useState<Roster>({});
  const channelRef = useRef<BroadcastChannel | null>(null);
  const scoreRef = useRef({ stars, rounds });

  useEffect(() => {
    if (!code || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(`sounds-right:${code}`);
    channelRef.current = channel;
    const self = (): RoomPlayer => ({ ...me, ...scoreRef.current, seenAt: Date.now() });
    const send = (message: RoomMessage) => {
      channel.postMessage(message);
      setRoster((current) => applyMessage(current, message));
    };

    channel.onmessage = (event: MessageEvent) => {
      const message = parseMessage(event.data);
      if (!message) return;
      setRoster((current) => applyMessage(current, message));
      if (message.type === 'hello') channel.postMessage({ type: 'score', player: self() });
    };

    send({ type: 'hello', player: self() });
    const beat = window.setInterval(() => {
      send({ type: 'score', player: self() });
      setRoster((current) => prune(current, Date.now(), me.id));
    }, HEARTBEAT_MS);
    const leave = () => channel.postMessage({ type: 'bye', id: me.id });
    window.addEventListener('pagehide', leave);

    return () => {
      leave();
      window.removeEventListener('pagehide', leave);
      window.clearInterval(beat);
      channel.close();
      channelRef.current = null;
      setRoster({});
    };
  }, [code, me]);

  useEffect(() => {
    scoreRef.current = { stars, rounds };
    const channel = channelRef.current;
    if (!channel) return;
    const message: RoomMessage = {
      type: 'score',
      player: { ...me, stars, rounds, seenAt: Date.now() },
    };
    channel.postMessage(message);
    setRoster((current) => applyMessage(current, message));
  }, [stars, rounds, me]);

  const board = useMemo(() => leaderboard(roster), [roster]);
  return code ? { me, board } : null;
}

interface LiveBoardProps {
  code: string;
  me: { id: string; name: string };
  board: RoomPlayer[];
}

export function LiveBoard({ code, me, board }: LiveBoardProps) {
  const openPlayer = () =>
    window.open(
      `${window.location.origin}${window.location.pathname}#play/class/${code}`,
      '_blank',
    );

  return (
    <section className="live-board panel" aria-labelledby="live-title">
      <div className="live-board__head">
        <h2 id="live-title" className="pixel">
          Same-device room {code}
        </h2>
        <span className="live-dot" aria-hidden="true" />
      </div>
      <p className="live-board__you">
        You are <strong>{me.name}</strong>
      </p>
      <ol className="live-board__list" aria-label={`${board.length} players, ranked by stars`}>
        {board.slice(0, 10).map((player, i) => (
          <li key={player.id} className={player.id === me.id ? 'is-me' : ''}>
            <span className="pixel live-board__rank">{i + 1}</span>
            <span className="live-board__name">{player.name}</span>
            <span className="pixel live-board__stars">★ {player.stars}</span>
          </li>
        ))}
      </ol>
      {board.length > 10 && <p className="live-board__more">+{board.length - 10} more players</p>}
      <button className="link-button link-button--light" type="button" onClick={openPlayer}>
        Sandbox: open another player
      </button>
      <p className="live-board__note">
        Shows players on this device only. For a whole class on different devices, use Online (AI vs
        Humans). Names are random.
      </p>
    </section>
  );
}
