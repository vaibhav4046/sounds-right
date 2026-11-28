import { createHash } from 'node:crypto';
import { createRoom, type RoyalePlayer } from '../src/core/royale';
import {
  authenticatePlayer,
  playerViewResponse,
  unchangedPlayerResponse,
  type Stored,
} from './royaleService';

const token = 'a-valid-test-token-with-at-least-20-chars';
const player: RoyalePlayer = {
  id: 'player-1',
  name: 'Player One',
  look: null,
  points: 0,
  joinedAt: 1,
  seenAt: 1,
};
const stored: Stored = {
  room: createRoom('ABC12', player, 1, 1),
  tokens: {
    [player.id]: createHash('sha256').update(token).digest('hex'),
  },
};

describe('royale player authentication', () => {
  it.each([undefined, 'Basic abc', 'Bearer invalid-token-value'])(
    'rejects missing or invalid credentials (%s)',
    (authorization) => {
      expect(authenticatePlayer(stored, authorization)).toBeNull();
      expect(playerViewResponse(stored, authorization).status).toBe(403);
    },
  );

  it('only authenticates a token for an existing player', () => {
    expect(authenticatePlayer(stored, `Bearer ${token}`)).toBe(player.id);
    expect(authenticatePlayer(stored, `Bearer ${token}`, 'another-player')).toBeNull();

    const departed = { ...stored, room: { ...stored.room, players: {} } };
    expect(authenticatePlayer(departed, `Bearer ${token}`)).toBeNull();
  });

  it('returns a player-scoped view after valid authentication', () => {
    const response = playerViewResponse(stored, `Bearer ${token}`, 7);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      version: 7,
      room: {
        players: { [player.id]: player },
        roles: {},
        articles: {},
        assignments: {},
        verdicts: {},
        roundPoints: {},
      },
    });
  });

  it('authenticates unchanged-poll responses without returning room state', () => {
    expect(
      unchangedPlayerResponse(stored.tokens, stored.room.players, undefined, 7).status,
    ).toBe(403);
    expect(unchangedPlayerResponse(stored.tokens, stored.room.players, `Bearer ${token}`, 7)).toEqual(
      { status: 200, body: { unchanged: true, version: 7 } },
    );
  });
});
