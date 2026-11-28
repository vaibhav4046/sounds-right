import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { countFabricated } from '../../core/article';
import { dailyRoundIndex, dayKey, storyOrder } from '../../core/daily';
import { currentRound, initialState, reduce } from '../../core/machine';
import { recordSession, type BadgeId, type Progress } from '../../core/rewards';
import { newlyUnlocked, type AvatarItem } from '../../core/avatar';
import { outcomeFor, verdictForKind } from '../../core/scoring';
import { hashString, shuffleOptions } from '../../core/shuffle';
import { classSeed } from '../../core/classCode';
import type { Decision, GameState, Mode, Option, Round, RoundResult } from '../../core/types';
import type { Prefs } from '../a11y/prefs';
import { canSpeak, isSpeaking, speak, stopSpeaking } from '../a11y/speech';
import { Pip, type PipMood } from '../pixel/Pip';
import { PixelSprite } from '../pixel/PixelSprite';
import { STAR } from '../pixel/sprites';
import { readStore, saveProgress, writeStore } from '../storage';
import { SettingsPanel, TeacherPanel } from './Panels';
import { ChatScreen } from './screens/ChatScreen';
import { EndScreen } from './screens/EndScreen';
import { OUTCOME_COPY, RevealScreen } from './screens/RevealScreen';
import { ArticleScreen, IntroScreen, ModeSelect } from './screens/StoryScreens';
import { WriteScreen } from './screens/WriteScreen';
import { VERDICT_LABEL } from './widgets';
import { TownScene } from '../scene/TownScene';
import { playLine, stopLine } from '../a11y/voice';
import { lineText } from '../voice/lines';
import { playSfx } from '../a11y/sound';
import { LiveBoard, useLiveRoom } from './LiveRoom';

interface GameProps {
  rounds: Round[];
  progress: Progress;
  prefs: Prefs;
  startMode: Mode | null;
  startClass: string | null;
  onProgress: (progress: Progress) => void;
  onPrefs: (patch: Partial<Prefs>) => void;
  onExit: () => void;
  onLocker: () => void;
}

const DAILY_KEY = 'sr:daily';

function pipFor(
  state: GameState,
  round: Round | undefined,
  hovered: Option | null,
): { mood: PipMood; voice: string } {
  switch (state.phase) {
    case 'title':
      return { mood: 'idle', voice: 'pip-title' };
    case 'intro':
      return { mood: 'wow', voice: 'pip-intro' };
    case 'writing':
      if (!hovered) return { mood: 'think', voice: 'pip-write' };
      if (hovered.kind === 'hedged') return { mood: 'think', voice: 'pip-hedge' };
      return hovered.likelihood >= 70
        ? { mood: 'smug', voice: 'pip-likely' }
        : { mood: 'think', voice: 'pip-maybe' };
    case 'article':
      return { mood: 'smug', voice: 'pip-article' };
    case 'chat':
      return { mood: 'idle', voice: 'pip-chat' };
    case 'reveal':
      return round && countFabricated(round, state.picks) > 0
        ? { mood: 'oops', voice: 'pip-oops' }
        : { mood: 'happy', voice: 'pip-real' };
    case 'end':
      return { mood: 'happy', voice: 'pip-end' };
  }
}

const PHASE_VOICE: Partial<Record<GameState['phase'], (result?: RoundResult) => string>> = {
  intro: () => 'pip-intro',
  writing: () => 'pip-write',
  article: () => 'pip-article',
  chat: () => 'leo-check',
  reveal: (result) => (result ? `outcome-${result.outcome}` : 'pip-oops'),
  end: () => 'guide-ten',
};

function ignoreRepeatTaps(event: React.MouseEvent) {
  if (event.detail > 1) {
    event.stopPropagation();
    event.preventDefault();
  }
}

function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            animationDelay: `${(i % 7) * 90}ms`,
            background: ['#ffcf4a', '#5edb8b', '#ff6b7a', '#6ec6ff', '#9b7bff'][i % 5],
          }}
        />
      ))}
    </div>
  );
}

export function Game({
  onLocker,
  rounds,
  progress,
  prefs,
  startMode,
  startClass,
  onProgress,
  onPrefs,
  onExit,
}: GameProps) {
  const today = dayKey(new Date());
  const [session, setSession] = useState<{ seed: number; plays: number; classCode: string | null }>(
    { seed: 1, plays: 0, classCode: null },
  );
  const playRounds = useMemo(
    () => rounds.map((round) => shuffleOptions(round, session.seed)),
    [rounds, session.seed],
  );
  const [state, dispatch] = useReducer(
    (s: GameState, a: Parameters<typeof reduce>[1]) => reduce(s, a, playRounds),
    initialState,
  );
  const [hovered, setHovered] = useState<Option | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [isReading, setReading] = useState(false);
  const [panel, setPanel] = useState<'settings' | 'teacher' | null>(null);
  const [newBadges, setNewBadges] = useState<BadgeId[]>([]);
  const [unlocked, setUnlocked] = useState<AvatarItem[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const recordedRef = useRef(false);
  const startedRef = useRef(false);

  const round = currentRound(state, playRounds);
  const dailyIndex = dailyRoundIndex(today, rounds.length);
  const result = state.results[state.results.length - 1];
  const pip = pipFor(state, round, hovered);

  const sessionPlan = (mode: Mode, classCode: string | null) => {
    if (classCode) {
      const seed = classSeed(classCode);
      return { seed, order: storyOrder(rounds.length, seed) };
    }
    if (mode === 'daily') return { seed: hashString(today), order: [dailyIndex] };
    if (session.plays === 0) return { seed: 1, order: storyOrder(rounds.length) };
    const seed = Date.now() >>> 0;
    return { seed, order: storyOrder(rounds.length, seed) };
  };

  const start = (mode: Mode, classCode: string | null = null) => {
    const { seed, order } = sessionPlan(mode, classCode);
    recordedRef.current = false;
    setNewBadges([]);
    setUnlocked([]);
    setSession((current) => ({ seed, plays: current.plays + 1, classCode }));
    dispatch({ type: 'RESTART' });
    dispatch({ type: 'START', mode, order });
  };

  useEffect(() => {
    if ((startMode || startClass) && !startedRef.current) {
      startedRef.current = true;
      start(startMode ?? 'story', startClass);
    }
  });

  useEffect(() => {
    const heading = stageRef.current?.querySelector<HTMLElement>('[tabindex="-1"]');
    heading?.focus({ preventScroll: false });
    setHovered(null);
    stopSpeaking();
  }, [state.phase, state.slotIndex, state.roundIndex]);

  const latest = state.results[state.results.length - 1];
  useEffect(() => {
    const voiceFor = PHASE_VOICE[state.phase];
    if (voiceFor && !(state.phase === 'writing' && state.slotIndex > 0)) playLine(voiceFor(latest));
  }, [state.phase, state.slotIndex, state.roundIndex, latest]);

  useEffect(() => stopLine, []);

  useEffect(() => {
    if (state.phase !== 'end' || recordedRef.current) return;
    recordedRef.current = true;
    const isFullStory = state.mode === 'story' && state.results.length === rounds.length;
    const recorded = recordSession(progress, state.results, today, isFullStory);
    if (state.mode === 'daily') writeStore(DAILY_KEY, today);
    saveProgress(recorded.progress);
    onProgress(recorded.progress);
    const freshUnlocks = newlyUnlocked(progress, recorded.progress);
    setNewBadges(recorded.newBadges);
    setUnlocked(freshUnlocks);
    if (recorded.newBadges.length > 0) playSfx('badge');
    else if (freshUnlocks.length > 0) playSfx('unlock');
  }, [state.phase, state.mode, state.results, rounds.length, progress, today, onProgress]);

  const check = (slotId: string) => {
    const before = state.checked.length;
    dispatch({ type: 'CHECK', slotId });
    const slot = round?.slots.find((s) => s.id === slotId);
    const option = slot?.options.find((o) => o.id === state.picks[slotId]);
    if (option && before < (round?.checksAllowed ?? 0)) {
      const verdictKey = verdictForKind(option.kind);
      const verdict = VERDICT_LABEL[verdictKey];
      setAnnouncement(`${verdict.word}. ${option.clue}`);
      playSfx(verdictKey === 'found' ? 'found' : verdictKey === 'not_found' ? 'fake' : 'unclear');
    }
  };

  const decide = (decision: Decision) => {
    dispatch({ type: 'DECIDE', decision });
    playSfx(decision === 'share' ? 'post' : decision);
    const fakes = round ? countFabricated(round, state.picks) : 0;
    setAnnouncement(OUTCOME_COPY[outcomeFor(decision, fakes)].title);
  };

  const readScreen = () => {
    if (isSpeaking()) {
      stopSpeaking();
      setReading(false);
      return;
    }
    speak(stageRef.current?.innerText ?? '', prefs.rate, () => setReading(false));
    setReading(true);
  };
  const exit = () => {
    stopSpeaking();
    dispatch({ type: 'RESTART' });
    onExit();
  };

  const isLastRound = state.roundIndex >= state.order.length - 1;
  const starsSoFar = state.results.reduce((sum, r) => sum + r.stars, 0);
  const liveRoom = useLiveRoom(session.classCode, starsSoFar, state.results.length);

  return (
    <div className={`game phase-${state.phase}`}>
      <TownScene className="game__bg" />
      <div className="game__veil" aria-hidden="true" />
      <header className="game-bar">
        <button className="btn btn--ghost btn--icon" type="button" onClick={exit} aria-label="Home">
          ⌂
        </button>
        <span className="game-bar__title pixel">
          {state.phase === 'title' || !round
            ? 'Sounds Right?'
            : state.mode === 'daily'
              ? 'Daily round'
              : `${session.classCode ? `Class ${session.classCode} · ` : ''}Round ${state.roundIndex + 1}/${state.order.length}`}
        </span>
        <span className="game-bar__stars" role="img" aria-label={`${starsSoFar} stars this game`}>
          <PixelSprite art={STAR} scale={2} /> {starsSoFar}
        </span>
        {canSpeak() && (
          <button
            className="btn btn--ghost btn--icon"
            type="button"
            onClick={readScreen}
            aria-pressed={isReading}
            aria-label={isReading ? 'Stop reading' : 'Read this screen aloud'}
          >
            {isReading ? '⏹' : '🔊'}
          </button>
        )}
        <button
          className="btn btn--ghost btn--icon"
          type="button"
          onClick={() => onPrefs({ sound: !prefs.sound })}
          aria-pressed={prefs.sound}
          aria-label="Sound effects"
        >
          {prefs.sound ? '🔈' : '🔇'}
        </button>
        <button
          className="btn btn--ghost btn--icon"
          type="button"
          onClick={() => setPanel('settings')}
          aria-label="Settings"
        >
          ⚙
        </button>
      </header>

      <div className="game-body">
        <aside className="pip-dock">
          <p className="speech pixel" key={pip.voice}>
            {lineText(pip.voice)}
          </p>
          <Pip mood={pip.mood} scale={6} />
          {liveRoom && session.classCode && (
            <LiveBoard code={session.classCode} me={liveRoom.me} board={liveRoom.board} />
          )}
        </aside>

        <main
          className="stage"
          ref={stageRef}
          onClickCapture={ignoreRepeatTaps}
          key={`${state.phase}-${state.roundIndex}`}
        >
          {state.phase === 'title' && (
            <ModeSelect
              progress={progress}
              storyLength={rounds.length}
              dailyTopic={rounds[dailyIndex]?.topic ?? ''}
              isDailyDone={readStore(DAILY_KEY) === today}
              onStart={(mode, code) => start(mode, code ?? null)}
              onLocker={onLocker}
            />
          )}
          {state.phase === 'intro' && round && (
            <IntroScreen
              round={round}
              index={state.roundIndex}
              total={state.order.length}
              onContinue={() => dispatch({ type: 'CONTINUE' })}
            />
          )}
          {state.phase === 'writing' && round && (
            <WriteScreen
              round={round}
              state={state}
              onHover={setHovered}
              onSpeak={(text) => speak(text, prefs.rate)}
              onPick={(option: Option) => {
                playSfx('pick');
                dispatch({ type: 'PICK', optionId: option.id });
              }}
            />
          )}
          {state.phase === 'article' && round && (
            <ArticleScreen
              round={round}
              state={state}
              onSend={() => dispatch({ type: 'SEND_TO_CHAT' })}
            />
          )}
          {state.phase === 'chat' && round && (
            <ChatScreen
              round={round}
              state={state}
              showTip={state.mode === 'story' && state.roundIndex === 0}
              onCheck={check}
              onDecide={decide}
            />
          )}
          {state.phase === 'reveal' && round && result && (
            <>
              {result.stars === 3 && <Confetti />}
              <RevealScreen
                round={round}
                picks={state.picks}
                result={result}
                isLast={isLastRound}
                onNext={() => dispatch({ type: 'NEXT_ROUND' })}
              />
            </>
          )}
          {state.phase === 'end' && (
            <EndScreen
              results={state.results}
              progress={progress}
              newBadges={newBadges}
              unlocked={unlocked}
              onLocker={onLocker}
              onAgain={() => start(state.mode, session.classCode)}
              onHome={exit}
              onTeacher={() => setPanel('teacher')}
            />
          )}
        </main>
      </div>

      <p className="sr-only" aria-live="assertive" role="status">
        {announcement}
      </p>

      {panel === 'settings' && (
        <SettingsPanel prefs={prefs} onChange={onPrefs} onClose={() => setPanel(null)} />
      )}
      {panel === 'teacher' && (
        <TeacherPanel results={state.results} rounds={rounds} onClose={() => setPanel(null)} />
      )}
    </div>
  );
}
