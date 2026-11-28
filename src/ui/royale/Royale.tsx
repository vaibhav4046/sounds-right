import { useState } from 'react';
import { normalizeCode } from '../../core/classCode';
import { currentRoyaleRound, type RoyaleView } from '../../core/royale';
import type { Round } from '../../core/types';
import { playSfx } from '../a11y/sound';
import { Pip } from '../pixel/Pip';
import { TownScene } from '../scene/TownScene';
import { forgetSeat, loadSeat, useRoyaleRoom, type Seat } from './client';
import { lookOf } from './helpers';
import { AiWrite } from './screens/AiWrite';
import { Home } from './screens/Home';
import { HumanCheck } from './screens/HumanCheck';
import { Lobby } from './screens/Lobby';
import { Podium } from './screens/Podium';
import { Results } from './screens/Results';
import { Waiting } from './screens/Waiting';

interface RoyaleProps {
  rounds: Round[];
  initialCode: string;
  onExit: () => void;
}

export function Royale({ rounds, initialCode, onExit }: RoyaleProps) {
  const [seat, setSeat] = useState<Seat | null>(() => {
    const saved = loadSeat();
    return saved && (!initialCode || saved.code === normalizeCode(initialCode)) ? saved : null;
  });
  const [initialRoom, setInitialRoom] = useState<RoyaleView | null>(null);
  const { room, error, send } = useRoyaleRoom(seat, initialRoom);
  const me = seat?.playerId ?? '';
  const round = room ? currentRoyaleRound(room, rounds) : undefined;

  const leave = () => {
    if (seat) void send({ type: 'leave' });
    forgetSeat();
    onExit();
  };

  let body: React.ReactNode = null;
  if (!seat || !room) {
    body = seat ? (
      <p className="lobby__wait">{error ?? 'Connecting…'}</p>
    ) : (
      <Home
        initialCode={initialCode}
        onSeat={(next, nextRoom) => {
          setInitialRoom(nextRoom);
          setSeat(next);
        }}
      />
    );
  } else if (!room.players[me]) {
    body = <p className="lobby__wait">You have left this room.</p>;
  } else if (room.phase === 'lobby') {
    body = <Lobby room={room} me={me} send={send} />;
  } else if (room.phase === 'write') {
    body =
      room.roles[me] === 'ai' && !room.articleSubmitted && round ? (
        <AiWrite round={round} onSubmit={(picks) => send({ type: 'article', picks })} />
      ) : (
        <Waiting
          room={room}
          me={me}
          send={send}
          message={
            room.roles[me] === 'ai' ? 'Article sent!' : 'The AIs are writing… get ready to check.'
          }
        />
      );
  } else if (room.phase === 'check') {
    const author = room.assignments[me];
    const picks = author ? room.articles[author] : undefined;
    body =
      picks && round && !room.verdictSubmitted ? (
        <HumanCheck
          round={round}
          picks={picks}
          author={room.players[author ?? '']?.name ?? 'An AI'}
          onSubmit={(checked, decision) => {
            playSfx(decision === 'share' ? 'post' : decision);
            void send({ type: 'verdict', checked, decision });
          }}
        />
      ) : (
        <Waiting room={room} me={me} send={send} message="The Humans are checking…" />
      );
  } else if (room.phase === 'results') {
    body = <Results room={room} me={me} send={send} round={round} />;
  } else {
    body = <Podium room={room} me={me} onExit={leave} />;
  }

  const myself = room?.players[me];

  return (
    <div className="royale">
      <TownScene className="royale__bg" />
      <div className="royale__veil" aria-hidden="true" />
      <header className="game-bar">
        <button
          className="btn btn--ghost btn--icon"
          type="button"
          onClick={leave}
          aria-label="Leave and go home"
        >
          ⌂
        </button>
        <span className="game-bar__title pixel">{room ? `Room ${room.code}` : 'AI vs Humans'}</span>
        {myself && (
          <span className="royale-me">
            <Pip scale={2} tracking={false} look={lookOf(myself)} label="" />
            {myself.name} · {myself.points}
          </span>
        )}
      </header>
      {error && room && (
        <p className="royale-error" role="alert">
          {error}
        </p>
      )}
      <main className="royale__stage" key={room ? `${room.phase}-${room.round}` : 'home'}>
        {body}
      </main>
    </div>
  );
}
