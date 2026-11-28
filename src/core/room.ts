export interface RoomPlayer {
  id: string;
  name: string;
  stars: number;
  rounds: number;
  seenAt: number;
}

export type RoomMessage =
  | { type: 'hello'; player: RoomPlayer }
  | { type: 'score'; player: RoomPlayer }
  | { type: 'bye'; id: string };

export type Roster = Readonly<Record<string, RoomPlayer>>;

export const STALE_AFTER_MS = 15_000;

const ADJECTIVES = [
  'Pixel',
  'Cosmic',
  'Turbo',
  'Sunny',
  'Mighty',
  'Neon',
  'Lucky',
  'Brave',
  'Swift',
  'Jolly',
];
const ANIMALS = [
  'Fox',
  'Otter',
  'Panda',
  'Gecko',
  'Falcon',
  'Koala',
  'Lynx',
  'Puffin',
  'Badger',
  'Narwhal',
];

export function funName(random: () => number): string {
  const pick = (list: string[]) => list[Math.floor(random() * list.length)] ?? list[0];
  return `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
}

function isPlayer(value: unknown): value is RoomPlayer {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    p.name.length <= 24 &&
    Number.isInteger(p.stars) &&
    Number.isInteger(p.rounds) &&
    typeof p.seenAt === 'number'
  );
}

export function parseMessage(value: unknown): RoomMessage | null {
  if (typeof value !== 'object' || value === null) return null;
  const message = value as Record<string, unknown>;
  if ((message.type === 'hello' || message.type === 'score') && isPlayer(message.player)) {
    return { type: message.type, player: message.player };
  }
  if (message.type === 'bye' && typeof message.id === 'string')
    return { type: 'bye', id: message.id };
  return null;
}

export function applyMessage(roster: Roster, message: RoomMessage): Roster {
  if (message.type === 'bye') {
    if (!(message.id in roster)) return roster;
    return Object.fromEntries(Object.entries(roster).filter(([id]) => id !== message.id));
  }
  const known = roster[message.player.id];
  if (known && known.seenAt > message.player.seenAt) return roster;
  return { ...roster, [message.player.id]: message.player };
}

export function prune(roster: Roster, now: number, keepId?: string): Roster {
  const fresh = Object.values(roster).filter(
    (p) => p.id === keepId || now - p.seenAt < STALE_AFTER_MS,
  );
  return fresh.length === Object.keys(roster).length
    ? roster
    : Object.fromEntries(fresh.map((p) => [p.id, p]));
}

export function leaderboard(roster: Roster): RoomPlayer[] {
  return Object.values(roster).sort(
    (a, b) =>
      b.stars - a.stars ||
      b.rounds - a.rounds ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id),
  );
}
