import { hashString } from './shuffle';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MIN_LENGTH = 4;
const MAX_LENGTH = 8;

export function normalizeCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length >= MIN_LENGTH && code.length <= MAX_LENGTH ? code : null;
}

export function makeClassCode(random: () => number, length = 5): string {
  return Array.from({ length }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('');
}

export function classSeed(code: string): number {
  return hashString(`class:${code}`);
}
