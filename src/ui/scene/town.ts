import { seededRandom } from '../../core/shuffle';
import { LEO_FRAMES } from '../pixel/sprites';
import type { SpriteArt } from '../pixel/PixelSprite';
import { drawSprite, drawText } from './glyphs';
import { FAR_STRIP, SCENE_HEIGHT, STRIP, WATER } from './geometry';
import type { TownLayers } from './paint';

export { buildStreets, paintSky } from './paint';
export { SCENE_HEIGHT };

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
