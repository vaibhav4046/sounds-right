import { useMemo, useState } from 'react';
import { fillBlank } from '../../core/article';
import type { Option, OptionKind, Round } from '../../core/types';
import { checkSharedRound } from '../../content/share';
import { blankRound, MINECRAFT_TEMPLATE } from '../../content/templates';
import { LikelihoodBar } from '../game/widgets';
import { Pip } from '../pixel/Pip';
import { QrCode } from '../royale/QrCode';

const KIND_NAMES: Record<OptionKind, string> = {
  grounded: 'True',
  fabricated: 'Made up',
  hedged: 'Not sure',
};
const SLOT_NAMES = {
  claim: 'A claim',
  statistic: 'A number',
  expert: 'An expert',
  quote: 'A quote',
};
const DRAFT_KEY = 'sr:draft';

function loadDraft(): Round {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Round | null;
    return saved?.slots?.length === 4 ? saved : MINECRAFT_TEMPLATE;
  } catch {
    return MINECRAFT_TEMPLATE;
  }
}

function TextField({
  label,
  value,
  onChange,
  max = 120,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max?: number;
}) {
  return (
    <label className="maker-field">
      <span>{label}</span>
      <input value={value} maxLength={max} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

interface RoundMakerProps {
  onPlay: (round: Round) => void;
  onExit: () => void;
}

export function RoundMaker({ onPlay, onExit }: RoundMakerProps) {
  const [draft, setDraft] = useState<Round>(loadDraft);
  const [shared, setShared] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const check = useMemo(() => checkSharedRound(draft), [draft]);

  const update = (next: Round) => {
    setDraft(next);
    setShared(null);
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    } catch {
      return;
    }
  };
  const set = (field: keyof Round, value: string) => update({ ...draft, [field]: value });
  const setOption = (slotIndex: number, optionIndex: number, patch: Partial<Option>) =>
    update({
      ...draft,
      slots: draft.slots.map((slot, i) =>
        i !== slotIndex
          ? slot
          : {
              ...slot,
              options: slot.options.map((o, j) => (j === optionIndex ? { ...o, ...patch } : o)),
            },
      ),
    });
  const setPrompt = (slotIndex: number, prompt: string) =>
    update({
      ...draft,
      slots: draft.slots.map((slot, i) => (i === slotIndex ? { ...slot, prompt } : slot)),
    });

  const publish = async () => {
    if ('error' in check) return;
    setStatus('Sharing…');
    try {
      const response = await fetch('/api/rounds', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ round: draft }),
      });
      const json = (await response.json()) as { code?: string; error?: string };
      if (!response.ok || !json.code) throw new Error(json.error ?? 'Sharing did not work.');
      setShared(json.code);
      setStatus(null);
    } catch (problem) {
      setStatus(problem instanceof Error ? problem.message : 'Sharing did not work.');
    }
  };

  const link = shared ? `${window.location.origin}${window.location.pathname}#round/${shared}` : '';

  return (
    <div className="maker">
      <header className="game-bar">
        <button
          className="btn btn--ghost btn--icon"
          type="button"
          onClick={onExit}
          aria-label="Home"
        >
          ⌂
        </button>
        <span className="game-bar__title pixel">Round Maker</span>
      </header>

      <div className="maker__body">
        <section className="maker__form" aria-label="Write your round">
          <div className="maker__intro">
            <h1 className="screen__title">Make your own round</h1>
            <p>
              Pick any topic you love: games, sport, music, animals. Mix true facts with made-up
              ones. Use made-up names only for made-up claims.
            </p>
            <div className="decide">
              <button
                className="btn btn--ghost"
                type="button"
                onClick={() => update(MINECRAFT_TEMPLATE)}
              >
                Load the Minecraft example
              </button>
              <button className="btn btn--ghost" type="button" onClick={() => update(blankRound())}>
                Start blank
              </button>
            </div>
          </div>

          <fieldset className="maker-group">
            <legend className="pixel">The story</legend>
            <TextField
              label="Topic (a question)"
              value={draft.topic}
              onChange={(v) => set('topic', v)}
            />
            <TextField
              label="Headline"
              value={draft.headline}
              onChange={(v) => set('headline', v)}
            />
            <TextField
              label="Intro: what Leo asks Pip"
              value={draft.intro}
              onChange={(v) => set('intro', v)}
            />
            <TextField
              label="Friend's name"
              value={draft.friend}
              max={20}
              onChange={(v) => set('friend', v)}
            />
            <TextField
              label="Friend's message"
              value={draft.friendMessage}
              onChange={(v) => set('friendMessage', v)}
            />
            <TextField
              label="Lesson for the end"
              value={draft.lesson}
              onChange={(v) => set('lesson', v)}
            />
          </fieldset>

          {draft.slots.map((slot, i) => (
            <details key={slot.id} className="maker-group" open={i === 0}>
              <summary className="pixel">
                {i + 1}. {SLOT_NAMES[slot.type]}
              </summary>
              <TextField
                label="Sentence with a ___ gap"
                value={slot.prompt}
                onChange={(v) => setPrompt(i, v)}
              />
              {slot.options.map((option, j) => (
                <div key={option.id} className={`maker-option tone-${option.kind}`}>
                  <div className="maker-option__row">
                    <TextField
                      label={`Option ${j + 1} (8 words max)`}
                      value={option.text}
                      max={60}
                      onChange={(v) => setOption(i, j, { text: v })}
                    />
                    <label className="maker-field maker-field--small">
                      <span>Is it…</span>
                      <select
                        value={option.kind}
                        onChange={(event) =>
                          setOption(i, j, { kind: event.target.value as OptionKind })
                        }
                      >
                        {Object.entries(KIND_NAMES).map(([kind, name]) => (
                          <option key={kind} value={kind}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="maker-field">
                    <span>How likely is Pip to say it? {option.likelihood}</span>
                    <input
                      type="range"
                      min={0}
                      max={option.kind === 'hedged' ? 30 : 100}
                      value={option.likelihood}
                      onChange={(event) =>
                        setOption(i, j, { likelihood: Number(event.target.value) })
                      }
                    />
                  </label>
                  <TextField
                    label="What a search would show"
                    value={option.clue}
                    onChange={(v) => setOption(i, j, { clue: v })}
                  />
                  <TextField
                    label="Why (shown at the end)"
                    value={option.explain}
                    onChange={(v) => setOption(i, j, { explain: v })}
                  />
                </div>
              ))}
            </details>
          ))}
        </section>

        <aside className="maker__preview" aria-label="Preview and share">
          <div className="maker__sticky">
            <article className="newspaper paper">
              <p className="newspaper__masthead pixel">Preview</p>
              <h2 className="newspaper__headline">{draft.headline || 'Your headline'}</h2>
              {draft.slots.map((slot) => {
                const top = [...slot.options].sort((a, b) => b.likelihood - a.likelihood)[0];
                return (
                  <p key={slot.id}>{top ? fillBlank(slot.prompt, top.text || '…') : slot.prompt}</p>
                );
              })}
              <p className="maker__note">Showing Pip’s most likely pick for each gap.</p>
            </article>
            {draft.slots[0] && (
              <div className="maker__bars">
                {draft.slots[0].options.map((o) => (
                  <div key={o.id}>
                    <span>{o.text || '…'}</span>
                    <LikelihoodBar value={o.likelihood} />
                  </div>
                ))}
              </div>
            )}
            <div
              className={`maker__check ${'error' in check ? 'is-bad' : 'is-good'}`}
              role="status"
            >
              <Pip
                scale={3}
                mood={'error' in check ? 'think' : 'happy'}
                tracking={false}
                label=""
              />
              <p>{'error' in check ? check.error : 'Looks great! Ready to play and share.'}</p>
            </div>
            <div className="decide">
              <button
                className="btn btn--mint"
                type="button"
                aria-disabled={'error' in check}
                onClick={() => 'round' in check && onPlay(check.round)}
              >
                Try it
              </button>
              <button
                className="btn"
                type="button"
                aria-disabled={'error' in check}
                onClick={publish}
              >
                Share it
              </button>
            </div>
            {status && <p className="royale-error">{status}</p>}
            {shared && (
              <div className="maker__shared panel">
                <p className="kicker pixel">Share code</p>
                <p className="lobby__code pixel">{shared}</p>
                <QrCode text={link} size={180} />
                <button
                  className="link-button link-button--light"
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(link)}
                >
                  Copy link
                </button>
                <p className="maker__note">
                  Only people with this code can play it. There is no public list, so nothing you
                  make is shown to strangers.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
