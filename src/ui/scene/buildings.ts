import { drawText } from './glyphs';
import { GROUND, type Window } from './geometry';

const FACADES = [
  ['#f2b84b', '#c98e2a'],
  ['#4f7cff', '#3557c9'],
  ['#ff7a6b', '#cf5244'],
  ['#5fcf9b', '#3a9c70'],
  ['#b58cff', '#8a62d6'],
  ['#ff9fbf', '#d9728f'],
  ['#3fc5d6', '#2b93a3'],
];

export function paintBuilding(
  ctx: CanvasRenderingContext2D,
  random: () => number,
  x: number,
  width: number,
  sign: string,
  windows: Window[],
) {
  const height = 62 + Math.floor(random() * 40);
  const top = GROUND - height;
  const [face = '#f2b84b', shade = '#c98e2a'] =
    FACADES[Math.floor(random() * FACADES.length)] ?? [];

  ctx.fillStyle = '#4a3f78';
  for (let step = 0; step < 8; step++)
    ctx.fillRect(x - 2 + step, top - 8 + step, width + 4 - step * 2, 1);
  ctx.fillStyle = '#5c5196';
  ctx.fillRect(x - 2, top - 1, width + 4, 2);

  ctx.fillStyle = face;
  ctx.fillRect(x, top, width, height);
  ctx.fillStyle = shade;
  ctx.fillRect(x + width - 3, top, 3, height);
  ctx.fillRect(x, top + 1, width, 1);

  const columns = Math.max(2, Math.floor((width - 8) / 14));
  const gap = (width - columns * 9) / (columns + 1);
  for (let wy = top + 8; wy < GROUND - 30; wy += 17) {
    for (let c = 0; c < columns; c++) {
      const wx = Math.round(x + gap + c * (9 + gap));
      const lit = random() < 0.55;
      ctx.fillStyle = '#f7ecd2';
      ctx.fillRect(wx - 1, wy - 1, 11, 13);
      ctx.fillStyle = lit ? '#ffcf4a' : '#2a3a6e';
      ctx.fillRect(wx, wy, 9, 11);
      ctx.fillStyle = lit ? '#ffe9a3' : '#3b4f8f';
      ctx.fillRect(wx + 1, wy + 1, 3, 4);
      ctx.fillStyle = '#f7ecd2';
      ctx.fillRect(wx + 4, wy, 1, 11);
      ctx.fillRect(wx, wy + 5, 9, 1);
      if (lit) windows.push({ x: wx + 4, y: wy });
    }
  }

  const shopTop = GROUND - 26;
  const signWidth = sign.length * 4 + 5;
  const signX = Math.round(x + (width - signWidth) / 2);
  ctx.fillStyle = '#120c26';
  ctx.fillRect(signX - 1, shopTop - 9, signWidth + 2, 9);
  ctx.fillStyle = '#fff4dc';
  ctx.fillRect(signX, shopTop - 8, signWidth, 7);
  drawText(ctx, sign, signX + 3, shopTop - 7, '#2c1d5c');

  for (let i = 0; i < width; i += 4) {
    ctx.fillStyle = (i / 4) % 2 === 0 ? '#fff4dc' : '#ff6b7a';
    ctx.fillRect(x + i, shopTop, Math.min(4, width - i), 4);
  }
  ctx.fillStyle = '#120c26';
  ctx.fillRect(x, shopTop + 4, width, 1);

  const doorX = x + Math.floor(width * 0.62);
  ctx.fillStyle = '#2c1d5c';
  ctx.fillRect(doorX, GROUND - 17, 9, 17);
  ctx.fillStyle = '#ffcf4a';
  ctx.fillRect(doorX + 7, GROUND - 9, 1, 1);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x + 4, GROUND - 18, doorX - x - 8, 11);
  ctx.fillStyle = '#e8a317';
  ctx.fillRect(x + 4, GROUND - 8, doorX - x - 8, 1);
}

export function paintLamp(ctx: CanvasRenderingContext2D, x: number) {
  ctx.fillStyle = 'rgba(255, 207, 74, 0.12)';
  ctx.fillRect(x - 7, GROUND - 35, 15, 13);
  ctx.fillStyle = 'rgba(255, 207, 74, 0.18)';
  ctx.fillRect(x - 4, GROUND - 33, 9, 9);
  ctx.fillStyle = '#1e1640';
  ctx.fillRect(x, GROUND - 28, 1, 28);
  ctx.fillRect(x - 1, GROUND - 2, 3, 2);
  ctx.fillRect(x - 2, GROUND - 32, 5, 1);
  ctx.fillStyle = '#ffe27a';
  ctx.fillRect(x - 1, GROUND - 31, 3, 3);
}
