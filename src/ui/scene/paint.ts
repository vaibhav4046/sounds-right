import { seededRandom } from '../../core/shuffle';
import { paintBuilding, paintLamp } from './buildings';
import { FAR_STRIP, GROUND, SCENE_HEIGHT, STRIP, WATER, type Window } from './geometry';

const SKY = ['#160d33', '#24154d', '#3b1f63', '#6a2c72', '#b8436e', '#f0715e', '#ffa45c'];
const SIGNS = ['NEWS', 'CAFE', 'BOOKS', 'PHONES', 'FACTS?', 'REPAIR', 'SNACKS', 'LIBRARY'];
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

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

export function paintSky(width: number) {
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

export function buildStreets(seed = 2811): Omit<TownLayers, 'sky'> {
  const random = seededRandom(seed);
  const windows: Window[] = [];
  return {
    far: paintFar(random),
    street: paintStreet(random, windows),
    windows,
  };
}
