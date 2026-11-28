import { seededRandom } from '../../core/shuffle';
import { LEO_FRAMES } from '../pixel/sprites';
import type { SpriteArt } from '../pixel/PixelSprite';

export const SCENE_HEIGHT = 180;
const GROUND = 128;
const WATER = 150;
const STRIP = 768;
const FAR_STRIP = 512;

const SKY = ['#160d33', '#24154d', '#3b1f63', '#6a2c72', '#b8436e', '#f0715e', '#ffa45c'];
const FACADES = [
  ['#f2b84b', '#c98e2a'],
  ['#4f7cff', '#3557c9'],
  ['#ff7a6b', '#cf5244'],
  ['#5fcf9b', '#3a9c70'],
  ['#b58cff', '#8a62d6'],
  ['#ff9fbf', '#d9728f'],
  ['#3fc5d6', '#2b93a3'],
];
const SIGNS = ['NEWS', 'CAFE', 'BOOKS', 'PHONES', 'FACTS?', 'REPAIR', 'SNACKS', 'LIBRARY'];
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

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

interface Window {
  x: number;
  y: number;
}

export interface TownLayers {
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  street: HTMLCanvasElement;
  windows: Window[];
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const ctx = element.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.imageSmoothingEnabled = false;
  return { element, ctx };
}

function hex(color: string): [number, number, number] {
  const value = parseInt(color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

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

function paintSky(width: number) {
  const { element, ctx } = canvas(width, SCENE_HEIGHT);
  const image = ctx.createImageData(width, SCENE_HEIGHT);
  const stops = SKY.map(hex);
  for (let y = 0; y < SCENE_HEIGHT; y++) {
    const t = Math.min(1, y / GROUND) * (stops.length - 1);
    const band = Math.min(stops.length - 2, Math.floor(t));
    const blend = (t - band) * 16;
    for (let x = 0; x < width; x++) {
      const [r, g, b] = stops[blend > (BAYER[y % 4]?.[x % 4] ?? 0) ? band + 1 : band] ?? [0, 0, 0];
      const i = (y * width + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const sunX = Math.round(width * 0.68);
  const sunY = 104;
  for (let dy = -34; dy <= 0; dy++) {
    if (dy > -14 && (dy + 34) % 5 === 0) continue;
    const half = Math.round(Math.sqrt(34 * 34 - dy * dy));
    ctx.fillStyle = dy < -20 ? '#ffe27a' : dy < -8 ? '#ffc35c' : '#ff9a52';
    ctx.fillRect(sunX - half, sunY + dy, half * 2, 1);
  }
  return element;
}

function paintFar(random: () => number) {
  const { element, ctx } = canvas(FAR_STRIP, SCENE_HEIGHT);
  let x = 0;
  while (x < FAR_STRIP) {
    const width = 18 + Math.floor(random() * 30);
    const height = 26 + Math.floor(random() * 52);
    const top = GROUND - 6 - height;
    ctx.fillStyle = '#2e1f5e';
    ctx.fillRect(x, top, width, height + 6);
    ctx.fillStyle = '#3d2a74';
    ctx.fillRect(x, top, width, 2);
    for (let wy = top + 5; wy < GROUND - 10; wy += 6) {
      for (let wx = x + 3; wx < x + width - 3; wx += 5) {
        if (random() < 0.22) {
          ctx.fillStyle = random() < 0.5 ? '#ffcf4a' : '#ff9e6b';
          ctx.fillRect(wx, wy, 2, 2);
        }
      }
    }
    if (random() < 0.18) {
      ctx.fillStyle = '#2e1f5e';
      ctx.fillRect(x + Math.floor(width / 2), top - 18, 1, 18);
    }
    x += width + Math.floor(random() * 6);
  }
  return element;
}

function paintBuilding(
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

function paintLamp(ctx: CanvasRenderingContext2D, x: number) {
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

function paintPromenade(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#6d6196';
  ctx.fillRect(0, GROUND, STRIP, WATER - GROUND);
  ctx.fillStyle = '#857ab0';
  ctx.fillRect(0, GROUND, STRIP, 1);
  for (let row = 0; row < 4; row++) {
    const y = GROUND + 2 + row * 5;
    ctx.fillStyle = '#54487d';
    ctx.fillRect(0, y + 4, STRIP, 1);
    for (let x = (row % 2) * 8; x < STRIP; x += 16) ctx.fillRect(x, y, 1, 4);
  }
  ctx.fillStyle = '#3a2f63';
  ctx.fillRect(0, WATER - 3, STRIP, 3);
  for (let x = 12; x < STRIP; x += 48) {
    ctx.fillStyle = '#2a1f45';
    ctx.fillRect(x, WATER - 11, 5, 8);
    ctx.fillStyle = '#463a75';
    ctx.fillRect(x - 1, WATER - 12, 7, 2);
  }
}

function paintStreet(random: () => number, windows: Window[]) {
  const { element, ctx } = canvas(STRIP, SCENE_HEIGHT);
  paintPromenade(ctx);
  let x = 4;
  let signIndex = 0;
  while (x < STRIP - 40) {
    const width = Math.min(STRIP - 4 - x, 48 + Math.floor(random() * 34));
    paintBuilding(ctx, random, x, width, SIGNS[signIndex++ % SIGNS.length] ?? 'NEWS', windows);
    x += width + 2;
    if (signIndex % 2 === 0) {
      paintLamp(ctx, x + 6);
      x += 12;
    }
  }
  return element;
}

export function buildTown(width: number, seed = 2811): TownLayers {
  const random = seededRandom(seed);
  const windows: Window[] = [];
  return {
    sky: paintSky(width),
    far: paintFar(random),
    street: paintStreet(random, windows),
    windows,
  };
}

interface Bubble {
  worldX: number;
  y: number;
  born: number;
  icon: string;
}

const BUBBLE_ICONS = ['?', '!', '...', 'NEWS'];

export class TownRenderer {
  private bubbles: Bubble[] = [];
  private lastSpawn = 0;
  private stars: { x: number; y: number; phase: number }[];

  constructor(
    private layers: TownLayers,
    private width: number,
  ) {
    const random = seededRandom(7);
    this.stars = Array.from({ length: 46 }, () => ({
      x: Math.floor(random() * width),
      y: Math.floor(random() * 70),
      phase: random() * Math.PI * 2,
    }));
  }

  draw(ctx: CanvasRenderingContext2D, seconds: number, isMoving: boolean) {
    const scroll = isMoving ? seconds * 14 : 0;
    ctx.drawImage(this.layers.sky, 0, 0);
    this.drawStars(ctx, seconds);
    this.tile(ctx, this.layers.far, scroll * 0.35, FAR_STRIP);
    this.tile(ctx, this.layers.street, scroll, STRIP);
    this.drawWater(ctx, seconds);
    this.drawBubbles(ctx, seconds, scroll, isMoving);
    const frame = isMoving ? Math.floor(seconds * 5) % 2 : 1;
    drawSprite(ctx, LEO_FRAMES[frame] as SpriteArt, Math.round(this.width * 0.16), WATER - 20);
  }

  private tile(
    ctx: CanvasRenderingContext2D,
    layer: HTMLCanvasElement,
    scroll: number,
    stripWidth: number,
  ) {
    const start = -Math.floor(scroll % stripWidth);
    for (let x = start; x < this.width; x += stripWidth) ctx.drawImage(layer, x, 0);
  }

  private drawStars(ctx: CanvasRenderingContext2D, seconds: number) {
    for (const star of this.stars) {
      const glow = Math.sin(seconds * 1.6 + star.phase);
      if (glow < -0.3) continue;
      ctx.fillStyle = glow > 0.7 ? '#ffffff' : '#c9b8ff';
      ctx.fillRect(star.x, star.y, 1, 1);
    }
  }

  private drawWater(ctx: CanvasRenderingContext2D, seconds: number) {
    const bands = ['#2b3f8f', '#2f4aa3', '#3556b8', '#3a63c9'];
    bands.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, WATER + i * 8, this.width, 8);
    });
    for (let row = 0; row < 7; row++) {
      const y = WATER + 2 + row * 4;
      const drift = (seconds * (6 + row * 2)) % 24;
      ctx.fillStyle = row % 2 ? '#8fb4ff' : '#c6dcff';
      for (let x = -24 + drift + (row % 3) * 7; x < this.width; x += 24)
        ctx.fillRect(Math.round(x), y, 5, 1);
    }
    const sunX = Math.round(this.width * 0.68);
    ctx.fillStyle = '#ffcf4a';
    for (let row = 0; row < 7; row++) {
      const wobble = Math.round(Math.sin(seconds * 3 + row) * 3);
      ctx.fillRect(sunX - 10 + wobble + (row % 2) * 6, WATER + 3 + row * 4, 8 - (row % 3) * 2, 1);
    }
  }

  private drawBubbles(
    ctx: CanvasRenderingContext2D,
    seconds: number,
    scroll: number,
    isMoving: boolean,
  ) {
    if (isMoving && seconds - this.lastSpawn > 1.1 && this.layers.windows.length > 0) {
      this.lastSpawn = seconds;
      const visible = this.layers.windows.filter((w) => {
        const screenX = (w.x - (scroll % STRIP) + STRIP) % STRIP;
        return screenX > 10 && screenX < this.width - 10;
      });
      const window = visible[Math.floor((seconds * 997) % Math.max(1, visible.length))];
      if (window) {
        this.bubbles.push({
          worldX: window.x + Math.floor(scroll / STRIP) * STRIP,
          y: window.y,
          born: seconds,
          icon: BUBBLE_ICONS[this.bubbles.length % BUBBLE_ICONS.length] ?? '?',
        });
      }
    }
    this.bubbles = this.bubbles.filter((bubble) => seconds - bubble.born < 2.6);
    for (const bubble of this.bubbles) {
      const age = seconds - bubble.born;
      const x = Math.round(bubble.worldX - scroll);
      const y = Math.round(bubble.y - 6 - age * 9);
      const width = bubble.icon === 'NEWS' ? 19 : 9;
      ctx.globalAlpha = Math.min(1, (2.6 - age) * 1.5);
      ctx.fillStyle = '#120c26';
      ctx.fillRect(x - 1, y - 1, width + 2, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, width, 7);
      ctx.fillRect(x + 2, y + 7, 2, 2);
      if (bubble.icon === '...') {
        ctx.fillStyle = '#2c1d5c';
        for (let d = 0; d < 3; d++) ctx.fillRect(x + 2 + d * 2, y + 3, 1, 1);
      } else if (bubble.icon === '!') {
        ctx.fillStyle = '#ff6b7a';
        ctx.fillRect(x + 4, y + 1, 1, 3);
        ctx.fillRect(x + 4, y + 5, 1, 1);
      } else {
        drawText(ctx, bubble.icon, x + 3, y + 1, '#2c1d5c');
      }
      ctx.globalAlpha = 1;
    }
  }
}
