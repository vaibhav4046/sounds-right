import { memo, useMemo } from 'react';

export type Palette = Record<string, string>;

export interface SpriteArt {
  rows: readonly string[];
  palette: Palette;
}

interface Run {
  x: number;
  y: number;
  width: number;
  color: string;
}

export function toRuns({ rows, palette }: SpriteArt): Run[] {
  const runs: Run[] = [];
  rows.forEach((row, y) => {
    let start = 0;
    for (let x = 1; x <= row.length; x++) {
      if (row[x] === row[start]) continue;
      const color = palette[row[start] ?? '.'];
      if (color) runs.push({ x: start, y, width: x - start, color });
      start = x;
    }
  });
  return runs;
}

export function spriteSize({ rows }: SpriteArt) {
  return { width: Math.max(...rows.map((row) => row.length)), height: rows.length };
}

interface PixelSpriteProps {
  art: SpriteArt;
  scale?: number;
  label?: string;
  className?: string;
}

export const PixelSprite = memo(function PixelSprite({
  art,
  scale = 4,
  label,
  className,
}: PixelSpriteProps) {
  const runs = useMemo(() => toRuns(art), [art]);
  const { width, height } = spriteSize(art);
  return (
    <svg
      className={['crisp', className].filter(Boolean).join(' ')}
      viewBox={`0 0 ${width} ${height}`}
      width={width * scale}
      height={height * scale}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {runs.map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          fill={run.color}
        />
      ))}
    </svg>
  );
});
