import { handleRounds } from './roundsService';
import { firstParam, handleRoyale } from './royaleService';

// These run without DATABASE_URL: every case here must be answered before the
// handler opens a database connection.
beforeAll(() => {
  delete process.env.DATABASE_URL;
});

describe('firstParam', () => {
  it('takes the first value of a repeated query key', () => {
    expect(firstParam(['AAAA', 'BBBB'])).toBe('AAAA');
    expect(firstParam('CCCC')).toBe('CCCC');
    expect(firstParam(undefined)).toBe('');
    expect(firstParam([])).toBe('');
  });
});

describe('handleRounds without a database', () => {
  it('answers a repeated ?code= with 400, not 500', async () => {
    const result = await handleRounds({
      method: 'GET',
      query: { code: ['x', 'y'] },
      body: undefined,
    });
    expect(result.status).toBe(400);
  });

  it('rejects other methods with 405', async () => {
    const result = await handleRounds({ method: 'DELETE', query: {}, body: undefined });
    expect(result.status).toBe(405);
  });

  it('rejects an invalid round with 400', async () => {
    const result = await handleRounds({ method: 'POST', query: {}, body: { round: null } });
    expect(result.status).toBe(400);
  });
});

describe('handleRoyale without a database', () => {
  it('answers a repeated ?code= with 400, not 500', async () => {
    const result = await handleRoyale({
      method: 'GET',
      query: { code: ['!', '?'] },
      body: undefined,
    });
    expect(result.status).toBe(400);
  });

  it('rejects an unknown action with 400', async () => {
    const result = await handleRoyale({ method: 'POST', query: {}, body: { action: 'nuke' } });
    expect(result.status).toBe(400);
  });
});
