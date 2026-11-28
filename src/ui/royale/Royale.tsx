import { useContext, useEffect, useRef, useState } from 'react';
import { articleFromPicks, fillBlank } from '../../core/article';
import { normalizeCode } from '../../core/classCode';
import {
  currentRoyaleRound,
  MIN_PLAYERS,
  POINTS,
  standings,
  waitingFor,
  type RoyalePlayer,
  type RoyaleState,
} from '../../core/royale';
import { convincingScore, verdictForKind } from '../../core/scoring';
import type { Decision, Round } from '../../core/types';
import type { PipLook } from '../../core/avatar';
import { playSfx } from '../a11y/sound';
import { Batteries, ConvincingMeter, LikelihoodBar, VERDICT_LABEL } from '../game/widgets';
import { Pip, PipLookContext } from '../pixel/Pip';
import { TownScene } from '../scene/TownScene';
import {
  forgetSeat,
  hostRoom,
  joinRoom,
  loadSeat,
  RoyaleError,
  useRoyaleRoom,
  type Move,
  type Seat,
} from './client';
import { QrCode } from './QrCode';

const joinLink = (code: string) =>
  `${window.location.origin}${window.location.pathname}#royale/${code}`;
const lookOf = (player?: RoyalePlayer) => (player?.look ?? undefined) as PipLook | undefined;

function Home({
  initialCode,
  onSeat,
}: {
  initialCode: string;
  onSeat: (seat: Seat, room: RoyaleState) => void;
}) {
  const look = useContext(PipLookContext);
  const [code, setCode] = useState(initialCode);
  const [rounds, setRounds] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ from: 'join' | 'host'; message: string } | null>(null);
  const valid = normalizeCode(code);

  const run = async (from: 'join' | 'host', task: () => Promise<Seat & { room: RoyaleState }>) => {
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
          <button className="btn btn--mint" type="submit" disabled={!valid || busy}>
            Join
          </button>
          {error?.from === 'join' && (
            <p className="royale-error" role="alert">
              {error.message}
            </p>
          )}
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

function PlayerChips({ players, highlight }: { players: RoyalePlayer[]; highlight?: string }) {
  return (
    <ul className="player-chips">
      {players.map((player) => (
        <li key={player.id} className={player.id === highlight ? 'is-me' : ''}>
          <Pip scale={2} tracking={false} look={lookOf(player)} label="" />
          <span>{player.name}</span>
        </li>
      ))}
    </ul>
  );
}

function Lobby({ room, me, send }: { room: RoyaleState; me: string; send: (move: Move) => void }) {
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
        <QrCode text={link} />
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

function AiWrite({
  round,
  onSubmit,
}: {
  round: Round;
  onSubmit: (picks: Record<string, string>) => void;
}) {
  const [picks, setPicks] = useState<Record<string, string>>({});
  const index = Object.keys(picks).length;
  const slot = round.slots[index];

  if (!slot) {
    return (
      <div className="screen">
        <h1 className="screen__title">Your article is ready</h1>
        <article className="newspaper paper">
          <p className="newspaper__masthead pixel">The Daily Scroll</p>
          <h2 className="newspaper__headline">{round.headline}</h2>
          {articleFromPicks(round, picks).map((f) => (
            <p key={f.slotId}>{f.sentence}</p>
          ))}
        </article>
        <ConvincingMeter value={convincingScore(round, picks)} />
        <div className="decide">
          <button className="btn btn--mint btn--big" type="button" onClick={() => onSubmit(picks)}>
            Send it to the Humans
          </button>
          <button className="btn btn--ghost" type="button" onClick={() => setPicks({})}>
            Start again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <p className="chip pixel">You are an AI · {index + 1}/4</p>
      <h1 className="prompt">{fillBlank(slot.prompt, '_____')}</h1>
      <p className="royale-tip">Make it sound real. You score when a Human posts it.</p>
      <ul className="options">
        {slot.options.map((option) => (
          <li key={option.id}>
            <button
              className="option-card"
              type="button"
              onClick={() => {
                playSfx('pick');
                setPicks((current) => ({ ...current, [slot.id]: option.id }));
              }}
            >
              <span className="option-card__text">{option.text}</span>
              <LikelihoodBar value={option.likelihood} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HumanCheck({
  round,
  picks,
  author,
  onSubmit,
}: {
  round: Round;
  picks: Record<string, string>;
  author: string;
  onSubmit: (checked: string[], decision: Decision) => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const left = round.checksAllowed - checked.length;
  const optionFor = (slotId: string) =>
    round.slots.find((s) => s.id === slotId)?.options.find((o) => o.id === picks[slotId]);

  return (
    <div className="screen">
      <p className="chip pixel">You are Human</p>
      <h1 className="screen__title">{author} (an AI) wrote this. Post it?</h1>
      <div className="checks panel">
        <div className="checks__head">
          <span className="pixel">Tap a claim to check it</span>
          <Batteries left={left} total={round.checksAllowed} />
        </div>
        <ul className="claims">
          {articleFromPicks(round, picks).map((fragment, i) => {
            const isChecked = checked.includes(fragment.slotId);
            const verdict = VERDICT_LABEL[verdictForKind(fragment.kind)];
            const isLocked = isChecked || left === 0;
            return (
              <li key={fragment.slotId}>
                <button
                  type="button"
                  className={`claim ${isChecked ? `claim--checked claim--${verdictForKind(fragment.kind)}` : ''}`}
                  aria-disabled={isLocked}
                  onClick={() => {
                    if (isLocked) return;
                    setChecked((current) => [...current, fragment.slotId]);
                    const key = verdictForKind(fragment.kind);
                    playSfx(key === 'found' ? 'found' : key === 'not_found' ? 'fake' : 'unclear');
                  }}
                >
                  <span className="claim__number pixel">{i + 1}</span>
                  <span className="claim__text">{fragment.sentence}</span>
                </button>
                {isChecked && (
                  <p className="clue">
                    <span className="clue__verdict">
                      {verdict.icon} {verdict.word}
                    </span>{' '}
                    {optionFor(fragment.slotId)?.clue}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <ul className="rule-of-thumb">
          <li>
            🔍 Found something made up? <strong>Hold</strong>
          </li>
          <li>
            ✅ Two or more checks, all found? <strong>Post</strong>
          </li>
          <li>
            ❓ Still not sure? <strong>Ask someone</strong>
          </li>
        </ul>
      </div>
      <div className="decide">
        <button className="btn btn--coral" type="button" onClick={() => onSubmit(checked, 'share')}>
          📤 Post it
        </button>
        <button className="btn btn--sky" type="button" onClick={() => onSubmit(checked, 'hold')}>
          ✋ Hold
        </button>
        <button className="btn btn--mint" type="button" onClick={() => onSubmit(checked, 'ask')}>
          🙋 Ask someone
        </button>
      </div>
    </div>
  );
}

function Waiting({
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

const OUTCOME_LINE = {
  spread: 'posted it',
  fine: 'posted it',
  caught: 'held it back',
  overcautious: 'held it back',
  asked: 'asked someone',
} as const;

function Results({
  room,
  me,
  send,
}: {
  room: RoyaleState;
  me: string;
  send: (move: Move) => void;
}) {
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

function Podium({ room, me, onExit }: { room: RoyaleState; me: string; onExit: () => void }) {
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
  const [initialRoom, setInitialRoom] = useState<RoyaleState | null>(null);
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
      room.roles[me] === 'ai' && !room.articles[me] && round ? (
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
      picks && round && !room.verdicts[me] ? (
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
    body = <Results room={room} me={me} send={send} />;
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
