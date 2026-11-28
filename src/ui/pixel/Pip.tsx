import { useEffect, useMemo, useRef, useState } from 'react';
import { toRuns } from './PixelSprite';
import { PIP_BODY } from './sprites';

export type PipMood = 'idle' | 'happy' | 'think' | 'smug' | 'oops' | 'wow';

const EYES: Record<PipMood, readonly string[]> = {
  idle: ['.oo.', 'oWoo', 'oooo', '.oo.'],
  wow: ['oooo', 'WWoo', 'oWoo', 'oooo'],
  happy: ['.oo.', 'o..o', '....', '....'],
  smug: ['....', 'oooo', 'oWoo', '.oo.'],
  think: ['.oo.', 'oWoo', 'oooo', '.oo.'],
  oops: ['o..o', '.oo.', '.oo.', 'o..o'],
};

const EYE_COLORS: Record<string, string> = { o: '#7cf6ff', W: '#ffffff' };
const LEFT_EYE = 8;
const RIGHT_EYE = 13;
const EYE_TOP = 8;

function eyeCells(mood: PipMood, originX: number, originY: number) {
  return EYES[mood].flatMap((row, y) =>
    [...row].flatMap((cell, x) =>
      EYE_COLORS[cell] ? [{ x: originX + x, y: originY + y, fill: EYE_COLORS[cell] }] : [],
    ),
  );
}

function useLookAt(target: React.RefObject<SVGSVGElement>, enabled: boolean) {
  const [look, setLook] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    let pointer = { x: 0, y: 0 };
    const update = () => {
      frame = 0;
      const box = target.current?.getBoundingClientRect();
      if (!box) return;
      const dx = pointer.x - (box.left + box.width / 2);
      const dy = pointer.y - (box.top + box.height / 2);
      const next = {
        x: Math.abs(dx) < box.width * 0.4 ? 0 : Math.sign(dx),
        y: Math.abs(dy) < box.height * 0.4 ? 0 : Math.sign(dy),
      };
      setLook((prev) => (prev.x === next.x && prev.y === next.y ? prev : next));
    };
    const onMove = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, [target, enabled]);
  return look;
}

interface PipProps {
  mood?: PipMood;
  scale?: number;
  tracking?: boolean;
  label?: string;
  className?: string;
}

const bodyRuns = toRuns(PIP_BODY);

export function Pip({ mood = 'idle', scale = 6, tracking = true, label, className }: PipProps) {
  const ref = useRef<SVGSVGElement>(null);
  const look = useLookAt(ref, tracking && mood !== 'happy' && mood !== 'oops');
  const offset = mood === 'think' ? { x: 1, y: -1 } : { x: look.x, y: look.y * 0.5 };
  const eyes = useMemo(
    () => [...eyeCells(mood, LEFT_EYE, EYE_TOP), ...eyeCells(mood, RIGHT_EYE + 1, EYE_TOP)],
    [mood],
  );

  return (
    <svg
      ref={ref}
      className={['crisp pip', `pip--${mood}`, className].filter(Boolean).join(' ')}
      viewBox="0 0 25 21"
      width={25 * scale}
      height={21 * scale}
      role="img"
      aria-label={label ?? 'Pip, the AI'}
    >
      <g className="pip__body">
        {bodyRuns.map((run) => (
          <rect
            key={`${run.x}-${run.y}`}
            x={run.x}
            y={run.y}
            width={run.width}
            height={1}
            fill={run.color}
          />
        ))}
      </g>
      <g className="pip__eyes" transform={`translate(${offset.x} ${offset.y})`}>
        <g className="pip__blink">
          {eyes.map((cell) => (
            <rect
              key={`${cell.x}-${cell.y}`}
              x={cell.x}
              y={cell.y}
              width={1}
              height={1}
              fill={cell.fill}
            />
          ))}
        </g>
      </g>
      {mood === 'oops' && (
        <rect className="pip__sweat" x={20} y={5} width={1} height={2} fill="#9be8ff" />
      )}
    </svg>
  );
}
