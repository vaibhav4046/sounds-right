import { createHash } from 'node:crypto';
import { vi } from 'vitest';

const VERSION = 7;
const TOKEN = 'a-valid-test-token-with-at-least-20-chars';
const PLAYER = { id: 'p1', name: 'Player One', look: null, points: 0, joinedAt: 1, seenAt: 1 };
const ROOM = {
  code: 'ABCDE',
  hostId: 'p1',
  phase: 'lobby',
  round: 0,
  roundCount: 1,
  order: [0],
  players: { p1: PLAYER },
  roles: {},
  articles: {},
  assignments: {},
  verdicts: {},
  roundPoints: {},
};
const STORED = {
  room: ROOM,
  tokens: { p1: createHash('sha256').update(TOKEN).digest('hex') },
};

// Stand-in for Neon: mirrors the state and credential projections used by room polling.
vi.mock('@neondatabase/serverless', () => ({
  Pool: vi.fn(),
  neon: () =>
    async (
      _strings: TemplateStringsArray,
      since: number | null,
      _tokensSince: number | null,
      _playersSince: number | null,
      code: string,
    ) =>
    code === 'ABCDE'
      ? [
          {
            version: VERSION,
            state: since === VERSION ? null : STORED,
            tokens: since === VERSION ? STORED.tokens : null,
            players: since === VERSION ? ROOM.players : null,
          },
        ]
      : [],
}));

const { handleRoyale } = await import('./royaleService');
const poll = (query: Record<string, string | string[]>) =>
  handleRoyale({
    method: 'GET',
    query,
    body: undefined,
    headers: { authorization: `Bearer ${TOKEN}` },
  });

beforeAll(() => {
  process.env.DATABASE_URL = 'postgres://mocked';
});

describe('GET /api/royale polling', () => {
  it('sends a player-scoped room to a client with no version yet', async () => {
    const result = await poll({ code: 'abcde' });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      room: {
        code: 'ABCDE',
        players: ROOM.players,
        articles: {},
        assignments: {},
        verdicts: {},
      },
      version: VERSION,
    });
  });

  it('answers "unchanged" without the room when the client is up to date', async () => {
    const result = await poll({ code: 'ABCDE', since: String(VERSION) });
    expect(result).toEqual({ status: 200, body: { unchanged: true, version: VERSION } });
  });

  it('sends the room again once the version has moved on', async () => {
    const result = await poll({ code: 'ABCDE', since: String(VERSION - 1) });
    expect(result.body).toHaveProperty('room');
  });

  it.each(['-1', 'abc', '1.5', ''])('ignores a bad since=%j and sends the room', async (since) => {
    const result = await poll({ code: 'ABCDE', since });
    expect(result.body).toHaveProperty('room');
  });

  it('never leaks player tokens', async () => {
    const result = await poll({ code: 'ABCDE' });
    expect(JSON.stringify(result.body)).not.toContain(STORED.tokens.p1);
  });

  it('requires credentials on both full and unchanged polls', async () => {
    const request = (since?: string) =>
      handleRoyale({
        method: 'GET',
        query: { code: 'ABCDE', ...(since === undefined ? {} : { since }) },
        body: undefined,
      });
    expect((await request()).status).toBe(403);
    expect((await request(String(VERSION))).status).toBe(403);
  });

  it('still 404s an unknown room', async () => {
    expect((await poll({ code: 'ZZZZZ', since: '3' })).status).toBe(404);
  });
});
