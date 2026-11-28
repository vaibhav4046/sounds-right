import type { SpriteArt } from '../pixel/PixelSprite';

const GLYPH_ROWS: Record<string, string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  N: ['#.#', '###', '###', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  W: ['#.#', '#.#', '#.#', '###', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  '?': ['##.', '..#', '.#.', '...', '.#.'],
};

const GLYPHS: Record<string, string> = Object.fromEntries(
  Object.entries(GLYPH_ROWS).map(([char, rows]) => [char, rows.join('')]),
);

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
) {
  ctx.fillStyle = color;
  [...text].forEach((char, index) => {
    const glyph = GLYPHS[char];
    if (!glyph) return;
    for (let cell = 0; cell < 15; cell++) {
      if (glyph[cell] === '#')
        ctx.fillRect(x + index * 4 + (cell % 3), y + Math.floor(cell / 3), 1, 1);
    }
  });
}

export function drawSprite(ctx: CanvasRenderingContext2D, art: SpriteArt, x: number, y: number) {
  art.rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = art.palette[row[dx] ?? '.'];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  });
}
