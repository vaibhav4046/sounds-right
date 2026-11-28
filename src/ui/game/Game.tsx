import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { dailyRoundIndex, dayKey } from '../../core/daily';
import { currentRound, initialState, reduce } from '../../core/machine';
import { finishStory, recordRound, type BadgeId, type Progress } from '../../core/rewards';
import { packRun, unpackRun } from '../../core/run';
import { newlyUnlocked, type AvatarItem } from '../../core/avatar';
import { scoreRound, verdictForKind } from '../../core/scoring';
import { shuffleOptions } from '../../core/shuffle';
import type { Decision, GameState, Mode, Option, Round } from '../../core/types';
import type { Prefs } from '../a11y/prefs';
import { canSpeak, isSpeaking, readableText, speak, stopSpeaking } from '../a11y/speech';
import { Pip } from '../pixel/Pip';
import { PixelSprite } from '../pixel/PixelSprite';
import { STAR } from '../pixel/sprites';
import { readStore, saveProgress, writeStore } from '../storage';
import { SettingsPanel, TeacherPanel } from './Panels';
import { ChatScreen } from './screens/ChatScreen';
import { EndScreen } from './screens/EndScreen';
import { RevealScreen, revealCopy } from './screens/RevealScreen';
import { ArticleScreen, IntroScreen, ModeSelect } from './screens/StoryScreens';
import { WriteScreen } from './screens/WriteScreen';
import { VERDICT_LABEL } from './widgets';
import { TownScene } from '../scene/TownScene';
import { playLine, stopLine } from '../a11y/voice';
import { lineText } from '../voice/lines';
import { playSfx } from '../a11y/sound';
import { LiveBoard, useLiveRoom } from './LiveRoom';
import { Confetti, ignoreRepeatTaps } from './effects';
import { pipFor, PHASE_VOICE } from './pipLines';
import { planSession, STORY_ROUNDS } from '../../core/session';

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
const RUN_KEY = 'sr:run';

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
  const recordedRef = useRef(0);
  const endedRef = useRef(false);
  const startedRef = useRef(false);
  const [saved, setSaved] = useState(() => unpackRun(readStore(RUN_KEY), rounds));

  const round = currentRound(state, playRounds);
  const dailyIndex = dailyRoundIndex(today, rounds.length);
  const result = state.results[state.results.length - 1];
  const pip = pipFor(state, round, hovered);

  const start = (mode: Mode, classCode: string | null = null) => {
    const { seed, order } = planSession({
      mode,
      classCode,
      roundCount: rounds.length,
      today,
      dailyIndex,
      plays: session.plays,
      now: Date.now(),
    });
    recordedRef.current = 0;
    endedRef.current = false;
    if (mode === 'story') {
      writeStore(RUN_KEY, null);
      setSaved(null);
    }
    setNewBadges([]);
    setUnlocked([]);
    setSession((current) => ({ seed, plays: current.plays + 1, classCode }));
    dispatch({ type: 'RESTART' });
    dispatch({ type: 'START', mode, order });
  };

  const resume = () => {
    if (!saved) return;
    recordedRef.current = saved.recorded;
    endedRef.current = false;
    setNewBadges([]);
    setUnlocked([]);
    setSession({ seed: saved.seed, plays: saved.plays, classCode: saved.classCode });
    dispatch({ type: 'RESUME', state: saved.state });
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

  // Save each round the moment it is scored, so Back or a refresh never loses it.
  useEffect(() => {
    if (state.results.length <= recordedRef.current) return;
    let next = progress;
    const badges: BadgeId[] = [];
    for (const r of state.results.slice(recordedRef.current)) {
      const key = state.mode === 'daily' ? `daily:${today}` : r.roundId;
      const step = recordRound(next, r, key, today);
      next = step.progress;
      badges.push(...step.newBadges);
    }
    recordedRef.current = state.results.length;
    if (state.mode === 'daily') writeStore(DAILY_KEY, today);
    saveProgress(next);
    onProgress(next);
    const freshUnlocks = newlyUnlocked(progress, next);
    setNewBadges((current) => [...current, ...badges]);
    setUnlocked((current) => [...current, ...freshUnlocks]);
  }, [state.results, state.mode, progress, today, onProgress]);

  // Keep a story in progress so the menu can offer to carry on.
  useEffect(() => {
    if (rounds.some((r) => r.id.startsWith('shared-'))) return;
    const run = packRun(state, rounds, session, recordedRef.current);
    if (run) writeStore(RUN_KEY, run);
  }, [state, rounds, session]);

  useEffect(() => {
    if (state.phase !== 'end' || endedRef.current) return;
    endedRef.current = true;
    if (state.mode === 'story') {
      writeStore(RUN_KEY, null);
      setSaved(null);
    }
    const isFullStory = state.mode === 'story' && state.results.length === state.order.length;
    const done = finishStory(progress, state.results, isFullStory);
    if (done.newBadges.length > 0) {
      saveProgress(done.progress);
      onProgress(done.progress);
    }
    const allBadges = [...newBadges, ...done.newBadges];
    setNewBadges(allBadges);
    if (allBadges.length > 0) playSfx('badge');
    else if (unlocked.length > 0) playSfx('unlock');
  }, [
    state.phase,
    state.mode,
    state.results,
    state.order.length,
    progress,
    onProgress,
    newBadges,
    unlocked,
  ]);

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
    // Announce the same heading the results screen shows, so screen readers hear what is on screen.
    if (round)
      setAnnouncement(revealCopy(scoreRound(round, state.picks, state.checked, decision)).title);
  };

  const readScreen = () => {
    if (isSpeaking()) {
      stopSpeaking();
      setReading(false);
      return;
    }
    speak(readableText(stageRef.current), prefs.rate, () => setReading(false));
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
              storyLength={Math.min(STORY_ROUNDS, rounds.length)}
              dailyTopic={rounds[dailyIndex]?.topic ?? ''}
              isDailyDone={readStore(DAILY_KEY) === today}
              resumeLabel={
                saved
                  ? `${saved.classCode ? `Class ${saved.classCode} · ` : ''}Round ${saved.state.roundIndex + 1} of ${saved.state.order.length}`
                  : null
              }
              onResume={resume}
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
