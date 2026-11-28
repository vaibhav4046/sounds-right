import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_LOOK, type PipLook } from '../../core/avatar';
import { toRuns, type SpriteArt } from './PixelSprite';
import { PIP_BODY } from './sprites';

export type PipMood = 'idle' | 'happy' | 'think' | 'smug' | 'oops' | 'wow';

export const PipLookContext = createContext<PipLook>(DEFAULT_LOOK);

export const BODY_COLOURS: Record<string, [light: string, base: string, dark: string]> = {
  mint: ['#b6fff0', '#38d6c2', '#1f9c8e'],
  coral: ['#ffd0c4', '#ff7a6b', '#cf5244'],
  sky: ['#cfeeff', '#5bb8ff', '#3a7fd0'],
  gold: ['#fff0b0', '#ffc93c', '#d9961a'],
  violet: ['#e2d4ff', '#9b7bff', '#6a4fd0'],
  rose: ['#ffd6e6', '#ff8fb8', '#d45f8a'],
  lime: ['#e6ffb8', '#9be84a', '#5fae22'],
  midnight: ['#7d78b3', '#45417a', '#2a2752'],
};

export const GLOW_COLOURS: Record<string, string> = {
  cyan: '#7cf6ff',
  gold: '#ffd84d',
  pink: '#ff8fd8',
  lime: '#b8ff5c',
  white: '#ffffff',
  ember: '#ff7a3d',
};

const EYE_SHAPES: Record<string, readonly string[]> = {
  orb: ['.oo.', 'oWoo', 'oooo', '.oo.'],
  square: ['oooo', 'oWoo', 'oooo', 'oooo'],
  bar: ['....', 'oWoo', 'oooo', '....'],
  diamond: ['.o..', 'oWo.', 'ooo.', '.o..'],
  ring: ['oooo', 'o..o', 'o..o', 'oooo'],
};

const HAPPY = ['.oo.', 'o..o', '....', '....'];
const OOPS = ['o..o', '.oo.', '.oo.', 'o..o'];

function eyeRows(mood: PipMood, shape: string): readonly string[] {
  if (mood === 'happy') return HAPPY;
  if (mood === 'oops') return OOPS;
  const base = EYE_SHAPES[shape] ?? EYE_SHAPES.orb ?? HAPPY;
  return mood === 'smug' ? ['....', ...base.slice(1)] : base;
}

const INK = '#120c26';

interface Piece {
  art: SpriteArt;
  x: number;
  y: number;
  className?: string;
}

function topperPieces(topper: string, glow: string): Piece[] {
  switch (topper) {
    case 'antenna':
      return [
        { x: 11, y: -1, art: { palette: { k: INK, g: glow }, rows: ['.k.', 'kgk', '.k.', '.k.'] } },
      ];
    case 'cap':
      return [
        {
          x: 6,
          y: 0,
          art: {
            palette: { k: INK, c: '#4f7cff', C: '#8fb0ff' },
            rows: ['...kkkkk....', '..kCcccck...', '.kccccccck..', '.kkkkkkkkkkkk'],
          },
        },
      ];
    case 'headphones': {
      const palette = { k: INK, h: '#ff6b7a', H: '#ffb3a0' };
      const cup: SpriteArt = { palette, rows: ['kkkk', 'kHhk', 'khhk', 'khhk', 'kkkk'] };
      return [
        {
          x: 4,
          y: -1,
          art: {
            palette,
            rows: [
              '....kkkkkkkkk....',
              '..kkhhhhhhhhhkk..',
              '.khk.........khk.',
              'khk...........khk',
              'kh.............hk',
              'kh.............hk',
              'kh.............hk',
            ],
          },
        },
        { x: 2, y: 6, art: cup },
        { x: 19, y: 6, art: cup },
      ];
    }
    case 'crown':
      return [
        {
          x: 9,
          y: -1,
          art: {
            palette: { k: INK, y: '#ffcf4a', l: '#fff3b0', r: '#ff6b7a' },
            rows: ['k..k..k', 'kykylyk', 'kyyyyyk', 'kyryryk'],
          },
        },
      ];
    case 'halo':
      return [
        {
          x: 8,
          y: -3,
          className: 'pip__halo',
          art: {
            palette: { y: '#ffe27a', l: '#fff6c9' },
            rows: ['..yylyy..', '.y.....y.', '..yyyyy..'],
          },
        },
      ];
    default:
      return [];
  }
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

function Runs({ art, x = 0, y = 0 }: { art: SpriteArt; x?: number; y?: number }) {
  const runs = useMemo(() => toRuns(art), [art]);
  return (
    <>
      {runs.map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x + x}
          y={run.y + y}
          width={run.width}
          height={1}
          fill={run.color}
        />
      ))}
    </>
  );
}

interface PipProps {
  mood?: PipMood;
  scale?: number;
  tracking?: boolean;
  label?: string;
  className?: string;
  look?: PipLook;
}

const LEFT_EYE = 8;
const RIGHT_EYE = 14;
const EYE_TOP = 8;
const TOP_SPACE = 3;

export function Pip({
  mood = 'idle',
  scale = 6,
  tracking = true,
  label,
  className,
  look,
}: PipProps) {
  const contextLook = useContext(PipLookContext);
  const { body, eyes, glow, topper } = look ?? contextLook;
  const ref = useRef<SVGSVGElement>(null);
  const gaze = useLookAt(ref, tracking && mood !== 'happy' && mood !== 'oops');
  const offset = mood === 'think' ? { x: 1, y: -1 } : { x: gaze.x, y: gaze.y * 0.5 };
  const glowColour = GLOW_COLOURS[glow] ?? '#7cf6ff';

  const bodyArt = useMemo<SpriteArt>(() => {
    const [l, b, d] = BODY_COLOURS[body] ?? BODY_COLOURS.mint ?? ['#b6fff0', '#38d6c2', '#1f9c8e'];
    const rows =
      topper === 'crest' ? PIP_BODY.rows : PIP_BODY.rows.map((row, y) => (y < 3 ? '' : row));
    return { rows, palette: { ...PIP_BODY.palette, l, b, d } };
  }, [body, topper]);

  const eyeArt = useMemo<SpriteArt>(
    () => ({
      rows: eyeRows(mood, eyes),
      palette: { o: glowColour, W: glow === 'white' ? '#9be8ff' : '#ffffff' },
    }),
    [mood, eyes, glowColour, glow],
  );

  const pieces = useMemo(() => topperPieces(topper, glowColour), [topper, glowColour]);

  return (
    <svg
      ref={ref}
      className={['crisp pip', `pip--${mood}`, className].filter(Boolean).join(' ')}
      viewBox={`0 ${-TOP_SPACE} 25 ${21 + TOP_SPACE}`}
      width={25 * scale}
      height={(21 + TOP_SPACE) * scale}
      role={label === '' ? undefined : 'img'}
      aria-label={label === '' ? undefined : (label ?? 'Pip, the AI')}
      aria-hidden={label === '' ? true : undefined}
    >
      <g className="pip__body">
        <Runs art={bodyArt} />
        {pieces.map((piece, i) => (
          <g key={i} className={piece.className}>
            <Runs art={piece.art} x={piece.x} y={piece.y} />
          </g>
        ))}
      </g>
      <g
        className="pip__eyes"
        transform={`translate(${offset.x} ${offset.y})`}
        style={{ filter: `drop-shadow(0 0 1px ${glowColour})` }}
      >
        <g className="pip__blink">
          <Runs art={eyeArt} x={LEFT_EYE} y={EYE_TOP} />
          <Runs art={eyeArt} x={RIGHT_EYE} y={EYE_TOP} />
        </g>
      </g>
      {mood === 'oops' && (
        <rect className="pip__sweat" x={20} y={5} width={1} height={2} fill="#9be8ff" />
      )}
    </svg>
  );
}
