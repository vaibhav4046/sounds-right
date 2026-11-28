import {
  AVATAR_ITEMS,
  isUnlocked,
  unlockHint,
  type AvatarItem,
  type AvatarPart,
  type PipLook,
} from '../../core/avatar';
import { BADGES, type Progress } from '../../core/rewards';
import { BODY_COLOURS, GLOW_COLOURS, Pip } from '../pixel/Pip';
import { Pip3D } from '../pixel/Pip3D';
import { Dialog } from './Panels';

const PARTS: { part: AvatarPart; title: string }[] = [
  { part: 'body', title: 'Colour' },
  { part: 'eyes', title: 'Eyes' },
  { part: 'glow', title: 'Eye glow' },
  { part: 'topper', title: 'On top' },
];

const badgeTitle = (id: string) => BADGES.find((badge) => badge.id === id)?.title ?? id;

function Swatch({ entry, look }: { entry: AvatarItem; look: PipLook }) {
  if (entry.part === 'body') {
    return <span className="swatch" style={{ background: BODY_COLOURS[entry.id]?.[1] }} />;
  }
  if (entry.part === 'glow') {
    return <span className="swatch swatch--glow" style={{ background: GLOW_COLOURS[entry.id] }} />;
  }
  return <Pip scale={2} tracking={false} look={{ ...look, [entry.part]: entry.id }} label="" />;
}

interface PipLockerProps {
  look: PipLook;
  progress: Progress;
  onChange: (part: AvatarPart, id: string) => void;
  onClose: () => void;
}

export function PipLocker({ look, progress, onChange, onClose }: PipLockerProps) {
  const unlockedCount = AVATAR_ITEMS.filter((entry) => isUnlocked(entry, progress)).length;

  return (
    <Dialog title="Pip’s locker" onClose={onClose}>
      <div className="locker">
        <div className="locker__stage">
          <Pip3D look={look} />
          <p className="locker__count pixel">
            {unlockedCount}/{AVATAR_ITEMS.length} unlocked
          </p>
          <p className="locker__hint">
            Drag Pip to spin. Earn stars, badges and streaks to unlock more.
          </p>
        </div>
        <div className="locker__parts">
          {PARTS.map(({ part, title }) => (
            <fieldset key={part} className="locker__part">
              <legend className="pixel">{title}</legend>
              <div className="locker__grid">
                {AVATAR_ITEMS.filter((entry) => entry.part === part).map((entry) => {
                  const isOpen = isUnlocked(entry, progress);
                  const isOn = look[part] === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className={`locker__item ${isOn ? 'is-on' : ''} ${isOpen ? '' : 'is-locked'}`}
                      aria-pressed={isOn}
                      aria-disabled={!isOpen}
                      aria-label={
                        isOpen
                          ? entry.name
                          : `${entry.name}, locked. Unlock with ${unlockHint(entry.unlock, badgeTitle)}`
                      }
                      onClick={() => isOpen && onChange(part, entry.id)}
                    >
                      <Swatch entry={entry} look={look} />
                      <span className="locker__name">{entry.name}</span>
                      {!isOpen && (
                        <span className="locker__lock">
                          🔒 {unlockHint(entry.unlock, badgeTitle)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
