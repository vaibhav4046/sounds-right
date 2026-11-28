import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { neon, Pool } from '@neondatabase/serverless';
import { z } from 'zod';
import { AVATAR_ITEMS } from '../src/core/avatar';
import { makeClassCode, normalizeCode } from '../src/core/classCode';
import { funName } from '../src/core/room';
import {
  createRoom,
  reduceRoyale,
  viewFor,
  type RoyaleAction,
  type RoyaleState,
} from '../src/core/royale';
import { hashString, seededRandom } from '../src/core/shuffle';
import { CATALOG } from '../src/content/catalog';

export interface ApiRequest {
  method: string;
  query: Record<string, string | string[] | undefined>;
  body: unknown;
  headers?: Record<string, string | undefined>;
}

/** Vercel hands repeated query keys (?code=A&code=B) over as arrays; use the first. */
export const firstParam = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? '';

export interface ApiResponse {
  status: number;
  body: unknown;
}

export interface Stored {
  room: RoyaleState;
  tokens: Record<string, string>;
}

const ITEM_KEYS = new Set(AVATAR_ITEMS.map((item) => `${item.part}:${item.id}`));
const lookSchema = z
  .record(z.string(), z.string())
  .nullable()
  .optional()
  .transform((look) =>
    look
      ? Object.fromEntries(
          Object.entries(look).filter(([part, id]) => ITEM_KEYS.has(`${part}:${id}`)),
        )
      : null,
  );

const codeSchema = z.string().transform((value, ctx) => {
  const code = normalizeCode(value);
  if (!code) ctx.addIssue({ code: 'custom', message: 'Room codes are 4 to 8 letters or numbers' });
  return code ?? '';
});

const moveSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('next') }),
  z.object({ type: z.literal('leave') }),
  z.object({ type: z.literal('heartbeat') }),
  z.object({ type: z.literal('bots'), count: z.number().int().min(1).max(8) }),
  z.object({ type: z.literal('article'), picks: z.record(z.string().max(20), z.string().max(20)) }),
  z.object({
    type: z.literal('verdict'),
    checked: z.array(z.string().max(20)).max(4),
    decision: z.enum(['share', 'hold', 'ask']),
  }),
]);

const bodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    look: lookSchema,
    roundCount: z.number().int().min(1).max(6).default(3),
  }),
  z.object({ action: z.literal('join'), code: codeSchema, look: lookSchema }),
  z.object({
    action: z.literal('act'),
    code: codeSchema,
    playerId: z.string().uuid(),
    move: moveSchema,
  }),
]);

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const bearerToken = (authorization: string | undefined) => {
  const match = authorization?.match(/^Bearer ([A-Za-z0-9_-]{20,80})$/i);
  return match?.[1];
};
const matchesHash = (storedHash: string, tokenHash: string) => {
  if (!/^[\da-f]{64}$/i.test(storedHash)) return false;
  return timingSafeEqual(Buffer.from(storedHash, 'hex'), Buffer.from(tokenHash, 'hex'));
};
const secureRandom = () => randomInt(0, 2 ** 31) / 2 ** 31;

export function authenticatePlayer(
  stored: Stored,
  authorization: string | undefined,
  expectedPlayerId?: string,
): string | null {
  return authenticateToken(
    stored.tokens,
    Object.keys(stored.room.players),
    authorization,
    expectedPlayerId,
  );
}

function authenticateToken(
  tokens: Record<string, string>,
  playerIds: readonly string[],
  authorization: string | undefined,
  expectedPlayerId?: string,
): string | null {
  const token = bearerToken(authorization);
  if (!token) return null;
  const tokenHash = hash(token);
  let authenticated: string | null = null;
  for (const [playerId, storedHash] of Object.entries(tokens)) {
    const matches = matchesHash(storedHash, tokenHash);
    if (matches && playerIds.includes(playerId) && (!expectedPlayerId || playerId === expectedPlayerId)) {
      authenticated = playerId;
    }
  }
  return authenticated;
}

export function playerViewResponse(
  stored: Stored,
  authorization: string | undefined,
  version?: number,
): ApiResponse {
  const playerId = authenticatePlayer(stored, authorization);
  if (!playerId) return { status: 403, body: { error: 'You are not in this room.' } };
  return {
    status: 200,
    body: {
      room: viewFor(stored.room, playerId),
      ...(version === undefined ? {} : { version }),
    },
  };
}

export function unchangedPlayerResponse(
  tokens: Record<string, string>,
  players: Record<string, unknown>,
  authorization: string | undefined,
  version: number,
): ApiResponse {
  const playerId = authenticateToken(tokens, Object.keys(players), authorization);
  if (!playerId) return { status: 403, body: { error: 'You are not in this room.' } };
  return { status: 200, body: { unchanged: true, version } };
}

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return url;
}

function newPlayer(room: RoyaleState | null, look: Record<string, string> | null) {
  const id = randomUUID();
  const taken = new Set(Object.values(room?.players ?? {}).map((p) => p.name));
  const base = funName(seededRandom(hashString(id)));
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
  const now = Date.now();
  return {
    id,
    token: randomBytes(24).toString('base64url'),
    player: { id, name, look, points: 0, joinedAt: now, seenAt: now },
  };
}

async function withRoom(
  code: string,
  change: (stored: Stored) => Stored | null,
): Promise<Stored | null> {
  const pool = new Pool({ connectionString: databaseUrl() });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{ state: Stored }>(
      'SELECT state FROM royale_rooms WHERE code = $1 FOR UPDATE',
      [code],
    );
    const current = rows[0]?.state;
    if (!current) {
      await client.query('ROLLBACK');
      return null;
    }
    const next = change(current);
    if (next && next !== current) {
      await client.query(
        'UPDATE royale_rooms SET state = $2, version = version + 1, updated_at = now() WHERE code = $1',
        [code, JSON.stringify(next)],
      );
    }
    await client.query('COMMIT');
    return next ?? current;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

/** Reads a room; when the caller already holds `since`, skips sending the state back. */
async function readRoom(code: string, since: number | null) {
  const sql = neon(databaseUrl());
  const rows =
    (await sql`SELECT version, CASE WHEN version = ${since} THEN NULL ELSE state END AS state,
      CASE WHEN version = ${since} THEN state->'tokens' ELSE NULL END AS tokens,
      CASE WHEN version = ${since} THEN state->'room'->'players' ELSE NULL END AS players
      FROM royale_rooms WHERE code = ${code}`) as {
      state: Stored | null;
      version: number;
      tokens: Record<string, string> | null;
      players: Record<string, unknown> | null;
    }[];
  return rows[0] ?? null;
}

function sinceParam(value: string | string[] | undefined): number | null {
  const since = Number(firstParam(value));
  return firstParam(value) !== '' && Number.isSafeInteger(since) && since >= 0 ? since : null;
}

async function createRoyale(
  look: Record<string, string> | null,
  roundCount: number,
): Promise<ApiResponse> {
  const sql = neon(databaseUrl());
  await sql`DELETE FROM royale_rooms WHERE updated_at < now() - interval '6 hours'`;
  const host = newPlayer(null, look);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeClassCode(secureRandom, 5);
    const stored: Stored = {
      room: createRoom(code, host.player, roundCount, CATALOG.length),
      tokens: { [host.id]: hash(host.token) },
    };
    const inserted =
      (await sql`INSERT INTO royale_rooms (code, state) VALUES (${code}, ${JSON.stringify(stored)}) ON CONFLICT (code) DO NOTHING RETURNING code`) as unknown[];
    if (inserted.length > 0)
      return {
        status: 201,
        body: {
          code,
          playerId: host.id,
          token: host.token,
          room: viewFor(stored.room, host.id),
          version: 0,
        },
      };
  }
  return { status: 503, body: { error: 'Could not make a room code. Try again.' } };
}

async function joinRoyale(code: string, look: Record<string, string> | null): Promise<ApiResponse> {
  let joined: ReturnType<typeof newPlayer> | null = null;
  const stored = await withRoom(code, (current) => {
    joined = newPlayer(current.room, look);
    const room = reduceRoyale(current.room, { type: 'join', player: joined.player }, CATALOG);
    if (room === current.room) return null;
    return { room, tokens: { ...current.tokens, [joined.id]: hash(joined.token) } };
  });
  if (!stored)
    return {
      status: 404,
      body: { error: 'No room with that code. Check the code and try again.' },
    };
  const player = joined as ReturnType<typeof newPlayer> | null;
  if (!player || !stored.room.players[player.id])
    return { status: 409, body: { error: 'That room is full.' } };
  return {
    status: 200,
    body: {
      code,
      playerId: player.id,
      token: player.token,
      room: viewFor(stored.room, player.id),
    },
  };
}

function makeBots(room: RoyaleState, count: number) {
  const bots = [];
  let current = room;
  for (let i = 0; i < count; i++) {
    const { player } = newPlayer(current, null);
    const bot = { ...player, name: `Bot ${player.name}`, bot: true, joinedAt: player.joinedAt + i };
    bots.push(bot);
    current = { ...current, players: { ...current.players, [bot.id]: bot } };
  }
  return bots;
}

function toAction(
  playerId: string,
  move: z.infer<typeof moveSchema>,
  room: RoyaleState,
): RoyaleAction {
  switch (move.type) {
    case 'bots':
      return { type: 'bots', id: playerId, bots: makeBots(room, move.count) };
    case 'heartbeat':
      return { type: 'heartbeat', id: playerId, now: Date.now() };
    case 'article':
      return { type: 'article', id: playerId, picks: move.picks };
    case 'verdict':
      return { type: 'verdict', id: playerId, checked: move.checked, decision: move.decision };
    default:
      return { type: move.type, id: playerId };
  }
}

async function act(
  code: string,
  playerId: string,
  authorization: string | undefined,
  move: z.infer<typeof moveSchema>,
): Promise<ApiResponse> {
  let isAllowed = true;
  const stored = await withRoom(code, (current) => {
    if (!authenticatePlayer(current, authorization, playerId)) {
      isAllowed = false;
      return null;
    }
    const room = reduceRoyale(current.room, toAction(playerId, move, current.room), CATALOG);
    return room === current.room ? null : { ...current, room };
  });
  if (!stored) return { status: 404, body: { error: 'That room has closed.' } };
  if (!isAllowed) return { status: 403, body: { error: 'You are not in this room.' } };
  return { status: 200, body: { room: viewFor(stored.room, playerId) } };
}

export async function handleRoyale(request: ApiRequest): Promise<ApiResponse> {
  try {
    if (request.method === 'GET') {
      const code = normalizeCode(firstParam(request.query.code));
      if (!code) return { status: 400, body: { error: 'Missing room code' } };
      const row = await readRoom(code, sinceParam(request.query.since));
      if (!row) return { status: 404, body: { error: 'No room with that code.' } };
      return row.state
        ? playerViewResponse(row.state, request.headers?.authorization, row.version)
        : unchangedPlayerResponse(
            row.tokens ?? {},
            row.players ?? {},
            request.headers?.authorization,
            row.version,
          );
    }
    if (request.method !== 'POST') return { status: 405, body: { error: 'Use GET or POST' } };
    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success)
      return { status: 400, body: { error: parsed.error.issues[0]?.message ?? 'Bad request' } };
    const body = parsed.data;
    if (body.action === 'create') return await createRoyale(body.look, body.roundCount);
    if (body.action === 'join') return await joinRoyale(body.code, body.look);
    return await act(body.code, body.playerId, request.headers?.authorization, body.move);
  } catch {
    return {
      status: 500,
      body: { error: 'The game server had a problem. Try again in a moment.' },
    };
  }
}
