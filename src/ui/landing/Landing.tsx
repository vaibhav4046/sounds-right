import { useState } from 'react';
import type { Prefs } from '../a11y/prefs';
import { canSpeak, isSpeaking, speak, stopSpeaking } from '../a11y/speech';
import { SettingsPanel } from '../game/Panels';
import type { Mode, Round } from '../../core/types';
import { Tutorial } from './Tutorial';
import { Pip3D } from '../pixel/Pip3D';
import { rankFor, type Progress } from '../../core/rewards';
import { Pip } from '../pixel/Pip';
import { PixelSprite } from '../pixel/PixelSprite';
import { BATTERY_EMPTY, BATTERY_FULL, FLAME, MAGNIFIER, STAR } from '../pixel/sprites';
import { TownScene } from '../scene/TownScene';
import { isMotionReduced } from '../a11y/prefs';

interface LandingProps {
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  progress: Progress;
  rounds: Round[];
  onPlay: (mode?: Mode) => void;
  onLocker: () => void;
}

const CHAPTERS = [
  {
    number: 1,
    title: 'Every fake starts with a guess',
    body: 'You are Pip, the AI. Pick the words that sound most likely. Watch what happens to the truth.',
    art: 'guess',
  },
  {
    number: 2,
    title: 'Every share is a choice',
    body: 'Your article lands in Leo’s group chat. Three checks. Share, hold or ask.',
    art: 'chat',
  },
  {
    number: 3,
    title: 'Every check counts',
    body: 'Stamps show what was real. Learn the 10-second check you can use anywhere.',
    art: 'check',
  },
] as const;

function ChapterArt({ kind }: { kind: (typeof CHAPTERS)[number]['art'] }) {
  if (kind === 'guess') {
    return (
      <div className="chapter-art chapter-art--guess">
        <Pip mood="smug" scale={4} tracking={false} label="Pip looking pleased" />
        <div className="mini-bars" aria-hidden="true">
          <span style={{ width: '86%' }} />
          <span style={{ width: '44%' }} />
          <span style={{ width: '12%' }} />
        </div>
      </div>
    );
  }
  if (kind === 'chat') {
    return (
      <div className="chapter-art chapter-art--chat" aria-hidden="true">
        <span className="mini-bubble">you NEED to read this</span>
        <span className="mini-bubble mini-bubble--me">is it real tho?</span>
        <div className="mini-batteries">
          <PixelSprite art={BATTERY_FULL} scale={3} />
          <PixelSprite art={BATTERY_FULL} scale={3} />
          <PixelSprite art={BATTERY_EMPTY} scale={3} />
        </div>
      </div>
    );
  }
  return (
    <div className="chapter-art chapter-art--check" aria-hidden="true">
      <PixelSprite art={MAGNIFIER} scale={6} />
      <span className="mini-stamp mini-stamp--made">MADE UP</span>
      <span className="mini-stamp mini-stamp--true">TRUE</span>
    </div>
  );
}

function sectionInView(): HTMLElement | null {
  const sections = [...document.querySelectorAll<HTMLElement>('main section')];
  return sections.find((s) => s.getBoundingClientRect().bottom > 120) ?? sections[0] ?? null;
}

export function Landing({ prefs, onPrefs, progress, rounds, onPlay, onLocker }: LandingProps) {
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const readAloud = () => {
    if (isSpeaking()) return stopSpeaking();
    speak(sectionInView()?.innerText ?? '', prefs.rate);
  };
  const rank = rankFor(progress.totalStars).current.title;

  return (
    <div className="landing">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Sounds Right? home">
          <Pip scale={2} tracking={false} label="" />
          <span className="pixel">Sounds Right?</span>
        </a>
        <div className="header-tools">
          {canSpeak() && (
            <button
              className="btn btn--ghost btn--icon"
              type="button"
              onClick={readAloud}
              aria-label="Read this part aloud"
            >
              🔊
            </button>
          )}
          <button
            className="btn btn--ghost btn--icon"
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
          >
            ⚙
          </button>
          <button
            className="btn btn--ghost btn--icon menu-toggle"
            type="button"
            aria-expanded={isMenuOpen}
            aria-controls="main-nav"
            aria-label="Menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            ☰
          </button>
        </div>
        <nav
          aria-label="Main"
          id="main-nav"
          className={isMenuOpen ? 'is-open' : ''}
          onClick={() => setMenuOpen(false)}
        >
          <a href="#tutorial">How to play</a>
          <a href="#pip">Pip</a>
          <a href="#royale">Play online</a>
          <a href="#teachers">For teachers</a>
          <button className="btn btn--mint" type="button" onClick={() => onPlay()}>
            Play
          </button>
        </nav>
      </header>

      <main id="main">
        <section className="hero" id="top" aria-labelledby="hero-title">
          <TownScene className="hero__scene" />
          <div className="hero__shade" aria-hidden="true" />
          <div className="hero__copy">
            <p className="hero__kicker pixel">An AI literacy game · ages 11 to 16</p>
            <h1 id="hero-title" className="hero__title">
              <span>Sounds</span>
              <span>Right?</span>
            </h1>
            <p className="hero__lede">Be the AI for six minutes. Then catch it.</p>
            <div className="hero__actions">
              <button className="btn hero__play" type="button" onClick={() => onPlay()}>
                Play the game
              </button>
              <button className="btn btn--ghost" type="button" onClick={() => onPlay('daily')}>
                <PixelSprite art={FLAME} scale={2} />
                Today’s round
              </button>
            </div>
          </div>
          <div className="hero__pip">
            <p className="speech pixel">Psst. I make things up.</p>
            <Pip mood="smug" scale={7} label="Pip, the AI, floating and watching your pointer" />
          </div>
        </section>

        {rounds[0] && <Tutorial round={rounds[0]} onPlay={() => onPlay()} />}

        <section className="watch" aria-labelledby="watch-title">
          <div className="section-head">
            <p className="kicker pixel">Watch a round</p>
            <h2 id="watch-title">Six minutes. One habit for life.</h2>
          </div>
          <div className="monitor">
            <video
              className="monitor__screen"
              src="/media/gameplay.mp4"
              poster="/media/poster.png"
              autoPlay={!isMotionReduced()}
              muted
              loop
              controls
              playsInline
              preload="metadata"
              aria-label="Gameplay recording of one full round"
            />
            <div className="monitor__base" aria-hidden="true" />
          </div>
        </section>

        <section className="chapters" id="chapters" aria-labelledby="chapters-title">
          <div className="section-head">
            <p className="kicker pixel">How it works</p>
            <h2 id="chapters-title">Make the fake. Then catch it.</h2>
          </div>
          <ol className="chapter-list">
            {CHAPTERS.map((chapter) => (
              <li key={chapter.number} className={`chapter chapter--${chapter.art}`}>
                <ChapterArt kind={chapter.art} />
                <p className="chapter__number pixel">Chapter {chapter.number}</p>
                <h3>{chapter.title}</h3>
                <p>{chapter.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="online-strip" aria-labelledby="online-title">
          <div>
            <p className="kicker pixel">New · online</p>
            <h2 id="online-title">AI vs Humans</h2>
            <p>
              Host a room, everyone scans the QR code. Some players become AIs and write convincing
              articles. The rest are Humans who check before they post. Roles swap every round. Live
              leaderboard, podium, any phone or laptop.
            </p>
          </div>
          <a className="btn btn--big" href="#royale">
            Play online
          </a>
        </section>

        <section className="maker-strip" aria-labelledby="maker-title">
          <div>
            <p className="kicker pixel">Create</p>
            <h2 id="maker-title">Make your own round</h2>
            <p>
              Write a round about anything you love: games, sport, music, animals. Mix true facts
              with made-up ones, then share a code so friends can play it.
            </p>
          </div>
          <div className="maker-strip__actions">
            <a className="btn btn--mint btn--big" href="#make">
              Open Round Maker
            </a>
            <form
              className="class-row"
              onSubmit={(event) => {
                event.preventDefault();
                const code = new FormData(event.currentTarget).get('round');
                if (typeof code === 'string' && code.trim())
                  window.location.hash = `round/${code.trim().toUpperCase()}`;
              }}
            >
              <label className="sr-only" htmlFor="round-code">
                Shared round code
              </label>
              <input
                id="round-code"
                name="round"
                className="class-input pixel"
                placeholder="CODE"
                maxLength={10}
              />
              <button className="btn btn--ghost" type="submit">
                Play
              </button>
            </form>
          </div>
        </section>

        <section className="pip-lab" id="pip" aria-labelledby="pip-title">
          <Pip3D scale={10} mood="smug" />
          <div className="pip-lab__copy">
            <p className="kicker pixel">Meet Pip</p>
            <h2 id="pip-title">Make Pip yours</h2>
            <p>
              Pip is the AI you play. Unlock colours, eye shapes, glows, headphones, a halo and a
              crown by earning stars, badges and daily streaks. Drag Pip to spin.
            </p>
            <button className="btn btn--mint" type="button" onClick={onLocker}>
              Open Pip’s locker
            </button>
          </div>
        </section>

        <section className="daily-strip" aria-labelledby="daily-title">
          <PixelSprite art={FLAME} scale={6} />
          <div>
            <h2 id="daily-title">A new round every day</h2>
            <p>
              The whole class gets the same round. Keep your streak going.{' '}
              {progress.streak > 0 && (
                <strong>
                  Your streak: {progress.streak} day{progress.streak === 1 ? '' : 's'}.
                </strong>
              )}
            </p>
          </div>
          <div className="daily-strip__stats" aria-label="Your progress">
            <span>
              <PixelSprite art={STAR} scale={2} /> {progress.totalStars}
            </span>
            <span className="pixel">{rank}</span>
          </div>
          <button className="btn btn--coral" type="button" onClick={() => onPlay('daily')}>
            Play today’s round
          </button>
        </section>

        <section className="teachers" id="teachers" aria-labelledby="teachers-title">
          <div className="section-head">
            <p className="kicker pixel">For teachers</p>
            <h2 id="teachers-title">Built for a 30 to 60 minute lesson</h2>
          </div>
          <ol className="run-sheet">
            <li>
              <strong>5 min</strong> Everyone tries the 60-second tutorial on this page.
            </li>
            <li>
              <strong>15 min</strong> Pupils play Story (4 rounds) or a class code.
            </li>
            <li>
              <strong>15 min</strong> Play Online: host a room on the board, pupils scan the QR
              code.
            </li>
            <li>
              <strong>10 min</strong> Talk: which claims fooled you, and how did you check?
            </li>
          </ol>
          <ul className="facts">
            <li>
              <strong className="pixel">6 min</strong>
              <span>No login, no timers, no fail screen. Tap or keyboard only.</span>
            </li>
            <li>
              <strong className="pixel">0 tracking</strong>
              <span>
                No accounts, cookies or tracking. Solo play stays on the device. Online rooms
                (deleted after 6 hours) and shared rounds store only moves, the words pupils write
                and a random nickname.
              </span>
            </li>
            <li>
              <strong className="pixel">1 tap</strong>
              <span>Copy a class summary: what pupils checked and what they decided.</span>
            </li>
            <li>
              <strong className="pixel">Read aloud</strong>
              <span>Every screen can be read out. Easy-read mode and bigger text built in.</span>
            </li>
          </ul>
        </section>
      </main>

      <footer className="site-footer">
        <p>
          Made at the Beat Modules × CompSoc Hackathon, 28 November 2026. Pip’s bars are a
          simplified picture of how AI picks words.
        </p>
        <p>
          <a href="https://github.com/vaibhav4046/sounds-right">Source on GitHub</a> · MIT licence
        </p>
      </footer>
      {isSettingsOpen && (
        <SettingsPanel prefs={prefs} onChange={onPrefs} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}
