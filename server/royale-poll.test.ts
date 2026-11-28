import { vi } from 'vitest';

const VERSION = 7;
const STORED = { room: { code: 'ABCDE', phase: 'lobby' }, tokens: { p1: 'secret-hash' } };

// Stand-in for Neon: mirrors the SQL `CASE WHEN version = $since THEN NULL ELSE state END`.
vi.mock('@neondatabase/serverless', () => ({
  Pool: vi.fn(),
  neon: () => async (_strings: TemplateStringsArray, since: number | null, code: string) =>
    code === 'ABCDE' ? [{ version: VERSION, state: since === VERSION ? null : STORED }] : [],
}));

const { handleRoyale } = await import('./royaleService');
const poll = (query: Record<string, string | string[]>) =>
  handleRoyale({ method: 'GET', query, body: undefined });

beforeAll(() => {
  process.env.DATABASE_URL = 'postgres://mocked';
});

describe('GET /api/royale polling', () => {
  it('sends the whole room to a client with no version yet', async () => {
    const result = await poll({ code: 'abcde' });
    expect(result).toEqual({ status: 200, body: { room: STORED.room, version: VERSION } });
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
    expect(JSON.stringify(result.body)).not.toContain('secret-hash');
  });

  it('still 404s an unknown room', async () => {
    expect((await poll({ code: 'ZZZZZ', since: '3' })).status).toBe(404);
  });
});
