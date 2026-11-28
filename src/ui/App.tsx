import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadRounds } from '../content/loader';
import { normalizeCode } from '../core/classCode';
import type { Progress } from '../core/rewards';
import type { Mode, Round } from '../core/types';
import { usePrefs } from './a11y/prefs';
import { Game } from './game/Game';
import { Landing } from './landing/Landing';
import { Royale } from './royale/Royale';
import { Pip } from './pixel/Pip';
import { loadProgress, readStore, writeStore } from './storage';
import { PipLocker } from './game/PipLocker';
import { PipLookContext } from './pixel/Pip';
import { sanitizeLook, type AvatarPart, type PipLook } from '../core/avatar';

type Loaded = { rounds: Round[]; error: null } | { rounds: null; error: string };

function tryLoad(): Loaded {
  try {
    const rounds = loadRounds();
    if (rounds.length === 0)
      return { rounds: null, error: 'No round files were found in src/content/rounds.' };
    return { rounds, error: null };
  } catch (error) {
    return {
      rounds: null,
      error: error instanceof Error ? error.message : 'Unknown content error',
    };
  }
}

const LOOK_KEY = 'sr:pip';

type View = 'landing' | 'play' | 'royale';
const viewFromHash = (): View =>
  window.location.hash.startsWith('#royale')
    ? 'royale'
    : window.location.hash.startsWith('#play')
      ? 'play'
      : 'landing';
const royaleCodeFromHash = () => window.location.hash.match(/^#royale\/([A-Za-z0-9]+)/)?.[1] ?? '';
const classFromHash = () =>
  normalizeCode(window.location.hash.match(/^#play\/class\/([A-Za-z0-9]+)/)?.[1] ?? '');

export function App() {
  const content = useMemo(tryLoad, []);
  const [prefs, updatePrefs] = usePrefs();
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [view, setView] = useState<View>(viewFromHash);
  const isPlaying = view === 'play';
  const [startMode, setStartMode] = useState<Mode | null>(null);
  const [startClass] = useState(classFromHash);
  const [look, setLook] = useState<PipLook>(() =>
    sanitizeLook(readStore(LOOK_KEY), loadProgress()),
  );
  const [isLockerOpen, setLockerOpen] = useState(false);

  const changeLook = (part: AvatarPart, id: string) =>
    setLook((current) => {
      const next = { ...current, [part]: id };
      writeStore(LOOK_KEY, next);
      return next;
    });
  const openLocker = useCallback(() => setLockerOpen(true), []);

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const play = (mode?: Mode) => {
    setStartMode(mode ?? null);
    window.location.hash = 'play';
    setView('play');
    window.scrollTo({ top: 0 });
  };

  const exit = useCallback(() => {
    setStartMode(null);
    history.pushState(null, '', window.location.pathname);
    setView('landing');
  }, []);

  if (content.error !== null) {
    return (
      <main className="broken">
        <Pip mood="oops" scale={8} tracking={false} />
        <h1>Pip dropped the rounds</h1>
        <p>A content file did not pass its checks, so the game cannot start.</p>
        <pre>{content.error}</pre>
      </main>
    );
  }

  return (
    <PipLookContext.Provider value={look}>
      {view === 'royale' ? (
        <Royale rounds={content.rounds} initialCode={royaleCodeFromHash()} onExit={exit} />
      ) : isPlaying ? (
        <Game
          key={startMode ?? 'menu'}
          rounds={content.rounds}
          progress={progress}
          prefs={prefs}
          startMode={startMode}
          startClass={startClass}
          onProgress={setProgress}
          onPrefs={updatePrefs}
          onExit={exit}
          onLocker={openLocker}
        />
      ) : (
        <Landing progress={progress} rounds={content.rounds} onPlay={play} onLocker={openLocker} />
      )}
      {isLockerOpen && (
        <PipLocker
          look={look}
          progress={progress}
          onChange={changeLook}
          onClose={() => setLockerOpen(false)}
        />
      )}
    </PipLookContext.Provider>
  );
}
