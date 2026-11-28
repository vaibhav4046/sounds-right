import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadRounds } from '../content/loader';
import type { Progress } from '../core/rewards';
import type { Mode, Round } from '../core/types';
import { usePrefs } from './a11y/prefs';
import { Game } from './game/Game';
import { Landing } from './landing/Landing';
import { Pip } from './pixel/Pip';
import { loadProgress } from './storage';

type Loaded = { rounds: Round[]; error: null } | { rounds: null; error: string };

function tryLoad(): Loaded {
  try {
    return { rounds: loadRounds(), error: null };
  } catch (error) {
    return {
      rounds: null,
      error: error instanceof Error ? error.message : 'Unknown content error',
    };
  }
}

const isPlayHash = () => window.location.hash.startsWith('#play');

export function App() {
  const content = useMemo(tryLoad, []);
  const [prefs, updatePrefs] = usePrefs();
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [isPlaying, setPlaying] = useState(isPlayHash);
  const [startMode, setStartMode] = useState<Mode | null>(null);

  useEffect(() => {
    const onHash = () => setPlaying(isPlayHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const play = (mode?: Mode) => {
    setStartMode(mode ?? null);
    window.location.hash = 'play';
    setPlaying(true);
    window.scrollTo({ top: 0 });
  };

  const exit = useCallback(() => {
    setStartMode(null);
    history.pushState(null, '', window.location.pathname);
    setPlaying(false);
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

  return isPlaying ? (
    <Game
      key={startMode ?? 'menu'}
      rounds={content.rounds}
      progress={progress}
      prefs={prefs}
      startMode={startMode}
      onProgress={setProgress}
      onPrefs={updatePrefs}
      onExit={exit}
    />
  ) : (
    <Landing progress={progress} onPlay={play} />
  );
}
