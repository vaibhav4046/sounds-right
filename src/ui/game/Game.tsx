import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { countFabricated } from '../../core/article';
import { dailyRoundIndex, dayKey, storyOrder } from '../../core/daily';
import { currentRound, initialState, reduce } from '../../core/machine';
import { recordSession, type BadgeId, type Progress } from '../../core/rewards';
import { newlyUnlocked, type AvatarItem } from '../../core/avatar';
import { outcomeFor, verdictForKind } from '../../core/scoring';
import { hashString, shuffleOptions } from '../../core/shuffle';
import { classSeed } from '../../core/classCode';
import type { Decision, GameState, Mode, Option, Round } from '../../core/types';
import type { Prefs } from '../a11y/prefs';
import { canSpeak, speak, stopSpeaking } from '../a11y/speech';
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

interface GameProps {
  rounds: Round[];
  progress: Progress;
  prefs: Prefs;
  startMode: Mode | null;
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
): { mood: PipMood; line: string } {
  switch (state.phase) {
    case 'title':
      return { mood: 'idle', line: 'Want to see how I write?' };
    case 'intro':
      return { mood: 'wow', line: 'I write fast. I sound sure. I am not always right.' };
    case 'writing':
      if (!hovered) return { mood: 'think', line: 'Which words sound most likely?' };
      if (hovered.kind === 'hedged')
        return { mood: 'think', line: 'Honest... but it sounds dull. I rarely say that.' };
      if (hovered.likelihood >= 70) return { mood: 'smug', line: 'Ooh. That sounds SO real.' };
      return { mood: 'think', line: 'Hmm. That could work.' };
    case 'article':
      return { mood: 'smug', line: 'Done! Sounds convincing, right?' };
    case 'chat':
      return { mood: 'idle', line: 'I can’t tell what is true. Can you?' };
    case 'reveal':
      return round && countFabricated(round, state.picks) > 0
        ? { mood: 'oops', line: 'I made some of that up. I couldn’t tell!' }
        : { mood: 'happy', line: 'All real this time. Nice.' };
    case 'end':
      return { mood: 'happy', line: 'Spot it. Search it. Then share it.' };
  }
}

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
    if (startMode && !startedRef.current) {
      startedRef.current = true;
      start(startMode);
    }
  });

  useEffect(() => {
    const heading = stageRef.current?.querySelector<HTMLElement>('[tabindex="-1"]');
    heading?.focus({ preventScroll: false });
    setHovered(null);
    stopSpeaking();
  }, [state.phase, state.slotIndex, state.roundIndex]);

  useEffect(() => {
    if (state.phase !== 'end' || recordedRef.current) return;
    recordedRef.current = true;
    const isFullStory = state.mode === 'story' && state.results.length === rounds.length;
    const recorded = recordSession(progress, state.results, today, isFullStory);
    if (state.mode === 'daily') writeStore(DAILY_KEY, today);
    saveProgress(recorded.progress);
    onProgress(recorded.progress);
    setNewBadges(recorded.newBadges);
    setUnlocked(newlyUnlocked(progress, recorded.progress));
  }, [state.phase, state.mode, state.results, rounds.length, progress, today, onProgress]);

  const check = (slotId: string) => {
    const before = state.checked.length;
    dispatch({ type: 'CHECK', slotId });
    const slot = round?.slots.find((s) => s.id === slotId);
    const option = slot?.options.find((o) => o.id === state.picks[slotId]);
    if (option && before < (round?.checksAllowed ?? 0)) {
      const verdict = VERDICT_LABEL[verdictForKind(option.kind)];
      setAnnouncement(`${verdict.word}. ${option.clue}`);
    }
  };

  const decide = (decision: Decision) => {
    dispatch({ type: 'DECIDE', decision });
    const fakes = round ? countFabricated(round, state.picks) : 0;
    setAnnouncement(OUTCOME_COPY[outcomeFor(decision, fakes)].title);
  };

  const readScreen = () => speak(stageRef.current?.innerText ?? '', prefs.rate);
  const exit = () => {
    stopSpeaking();
    dispatch({ type: 'RESTART' });
    onExit();
  };

  const isLastRound = state.roundIndex >= state.order.length - 1;
  const starsSoFar = state.results.reduce((sum, r) => sum + r.stars, 0);

  return (
    <div className={`game phase-${state.phase}`}>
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
          <>
            <button
              className="btn btn--ghost btn--icon"
              type="button"
              onClick={readScreen}
              aria-label="Read this screen aloud"
            >
              🔊
            </button>
            <button
              className="btn btn--ghost btn--icon"
              type="button"
              onClick={stopSpeaking}
              aria-label="Stop reading"
            >
              ⏹
            </button>
          </>
        )}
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
          <p className="speech pixel" key={pip.line}>
            {pip.line}
          </p>
          <Pip mood={pip.mood} scale={6} />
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
              onPick={(option: Option) => dispatch({ type: 'PICK', optionId: option.id })}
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
