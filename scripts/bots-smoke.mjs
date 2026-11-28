import { readdirSync } from 'node:fs';
const ROUND_FILES = readdirSync('src/content/rounds').filter((f) => f.endsWith('.json')).sort().map((f) => f.replace('.json', ''));
const base = process.argv[2] ?? 'http://localhost:5180';
const api = async (body) => {
  const res = await fetch(`${base}/api/royale`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${json.error}`);
  return json;
};
const host = await api({ action: 'create', roundCount: 3 });
const act = (move) => api({ action: 'act', code: host.code, playerId: host.playerId, token: host.token, move });
let { room } = await act({ type: 'bots', count: 3 });
console.log('players:', Object.values(room.players).map((p) => `${p.name}${p.bot ? ' [bot]' : ''}`).join(', '));
({ room } = await act({ type: 'start' }));
for (let r = 0; r < 3; r++) {
  const role = room.roles[host.playerId];
  if (room.phase === 'write' && role === 'ai') {
    const roundId = ROUND_FILES[room.order[room.round]];
    const picks = roundId
      ? Object.fromEntries((await import(`../src/content/rounds/${roundId}.json`, { with: { type: 'json' } })).default.slots.map((s) => [s.id, s.options[0].id]))
      : null;
    if (picks) ({ room } = await act({ type: 'article', picks }));
  }
  if (room.phase === 'check' && room.assignments[host.playerId]) ({ room } = await act({ type: 'verdict', checked: ['s2', 's3'], decision: 'hold' }));
  console.log(`round ${r + 1}: host was ${role}, phase now ${room.phase}, points ${JSON.stringify(room.roundPoints)}`.slice(0, 160));
  if (room.phase !== 'results') throw new Error('round did not finish');
  ({ room } = await act({ type: 'next' }));
}
console.log('final phase:', room.phase);
