import { hashString, shuffleSeeded } from './shuffle';

const pad = (value: number) => String(value).padStart(2, '0');

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function previousDay(key: string): string {
  const [year = NaN, month = NaN, day = NaN] = key.split('-').map(Number);
  const time = Date.UTC(year, month - 1, day - 1);
  return Number.isNaN(time) ? '' : new Date(time).toISOString().slice(0, 10);
}

export function dailyRoundIndex(key: string, roundCount: number): number {
  return roundCount === 0 ? 0 : hashString(`daily:${key}`) % roundCount;
}

export function storyOrder(roundCount: number, seed?: number): number[] {
  const order = Array.from({ length: roundCount }, (_, i) => i);
  return seed === undefined ? order : shuffleSeeded(order, seed);
}
