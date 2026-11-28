import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buildSummary, DECISION_WORDS, formatSummaryText } from '../../core/summary';
import type { Round, RoundResult } from '../../core/types';
import type { Prefs } from '../a11y/prefs';

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal?.();
    return () => dialog?.close?.();
  }, []);
  return (
    <dialog ref={ref} className="dialog panel" aria-labelledby="dialog-title" onCancel={onClose}>
      <div className="dialog__head">
        <h2 id="dialog-title">{title}</h2>
        <button
          className="btn btn--ghost btn--icon"
          type="button"
          onClick={onClose}
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      {children}
    </dialog>
  );
}

interface SettingsProps {
  prefs: Prefs;
  onChange: (patch: Partial<Prefs>) => void;
  onClose: () => void;
}

export function SettingsPanel({ prefs, onChange, onClose }: SettingsProps) {
  return (
    <Dialog title="Settings" onClose={onClose}>
      <fieldset className="setting">
        <legend>Text size</legend>
        {(['m', 'l', 'xl'] as const).map((size, i) => (
          <label key={size} className="toggle">
            <input
              type="radio"
              name="size"
              checked={prefs.size === size}
              onChange={() => onChange({ size })}
            />
            <span style={{ fontSize: `${1 + i * 0.2}em` }}>A</span>
          </label>
        ))}
      </fieldset>
      <label className="setting setting--row">
        <input
          type="checkbox"
          checked={prefs.easy}
          onChange={(e) => onChange({ easy: e.target.checked })}
        />
        Easy-read (light, calm colours and more space)
      </label>
      <label className="setting setting--row">
        <input
          type="checkbox"
          checked={prefs.motion === 'reduce'}
          onChange={(e) => onChange({ motion: e.target.checked ? 'reduce' : 'auto' })}
        />
        Less movement
      </label>
      <label className="setting">
        Reading speed
        <input
          type="range"
          min={0.6}
          max={1.3}
          step={0.05}
          value={prefs.rate}
          onChange={(e) => onChange({ rate: Number(e.target.value) })}
        />
      </label>
    </Dialog>
  );
}

export function TeacherPanel({
  results,
  rounds,
  onClose,
}: {
  results: RoundResult[];
  rounds: Round[];
  onClose: () => void;
}) {
  const rows = buildSummary(results, rounds);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatSummaryText(rows));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Dialog title="For teachers" onClose={onClose}>
      <p>This summary stays on this device. No names, nothing sent anywhere.</p>
      {rows.length === 0 ? (
        <p>Play a round first to see a summary.</p>
      ) : (
        <table className="summary">
          <thead>
            <tr>
              <th scope="col">Topic</th>
              <th scope="col">Made-up claims</th>
              <th scope="col">Checked</th>
              <th scope="col">Decision</th>
              <th scope="col">Stars</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={`${row.topic}-${i}`}>
                <td>{row.topic}</td>
                <td>{row.madeUp}</td>
                <td>{row.checked}</td>
                <td>{DECISION_WORDS[row.decision]}</td>
                <td>{row.stars}/3</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button className="btn btn--mint" type="button" onClick={copy} disabled={rows.length === 0}>
        {copied ? 'Copied ✓' : 'Copy as text'}
      </button>
      <p role="status" className="sr-only">
        {copied ? 'Summary copied' : ''}
      </p>
    </Dialog>
  );
}
