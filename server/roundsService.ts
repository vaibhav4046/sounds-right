import { randomInt } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { makeClassCode, normalizeCode } from '../src/core/classCode';
import { checkSharedRound } from '../src/content/share';
import type { Round } from '../src/core/types';
import { firstParam, type ApiRequest, type ApiResponse } from './royaleService';

function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return neon(url);
}

export async function handleRounds(request: ApiRequest): Promise<ApiResponse> {
  try {
    if (request.method === 'GET') {
      const code = normalizeCode(firstParam(request.query.code));
      if (!code) return { status: 400, body: { error: 'Missing round code' } };
      const sql = db();
      const rows =
        (await sql`UPDATE shared_rounds SET plays = plays + 1 WHERE code = ${code} RETURNING round, plays`) as {
          round: Round;
          plays: number;
        }[];
      const row = rows[0];
      return row
        ? { status: 200, body: { round: row.round, plays: row.plays } }
        : { status: 404, body: { error: 'No round with that code.' } };
    }
    if (request.method !== 'POST') return { status: 405, body: { error: 'Use GET or POST' } };
    const checked = checkSharedRound((request.body as { round?: unknown } | undefined)?.round);
    if ('error' in checked) return { status: 400, body: { error: checked.error } };
    const sql = db();
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeClassCode(() => randomInt(0, 2 ** 31) / 2 ** 31, 6);
      const inserted =
        (await sql`INSERT INTO shared_rounds (code, round) VALUES (${code}, ${JSON.stringify(checked.round)}) ON CONFLICT (code) DO NOTHING RETURNING code`) as unknown[];
      if (inserted.length > 0) return { status: 201, body: { code } };
    }
    return { status: 503, body: { error: 'Could not make a share code. Try again.' } };
  } catch {
    return {
      status: 500,
      body: { error: 'The round library had a problem. Try again in a moment.' },
    };
  }
}
