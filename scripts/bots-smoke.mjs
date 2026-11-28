import { readdirSync, readFileSync } from 'node:fs';

const ROUND_FILES = readdirSync('src/content/rounds').filter((f) => f.endsWith('.json')).sort();
const base = process.argv[2] ?? 'http://localhost:5180';
const post = async (body, token) => {
  const headers = { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(`${base}/api/royale`, { method: 'POST', headers, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${json.error}`);
  return json;
};
const host = await post({ action: 'create', roundCount: 3 });
const act = (move) => post({ action: 'act', code: host.code, playerId: host.playerId, move }, host.token);
let { room } = await act({ type: 'bots', count: 3 });
console.log('players:', Object.values(room.players).map((p) => `${p.name}${p.bot ? ' [bot]' : ''}`).join(', '));
({ room } = await act({ type: 'start' }));
for (let r = 0; r < 3; r++) {
  const role = room.roles[host.playerId];
  if (room.phase === 'write' && role === 'ai') {
    const round = JSON.parse(readFileSync(`src/content/rounds/${ROUND_FILES[room.order[room.round]]}`, 'utf8'));
    ({ room } = await act({ type: 'article', picks: Object.fromEntries(round.slots.map((s) => [s.id, s.options[0].id])) }));
  }
  if (room.phase === 'check' && room.assignments[host.playerId]) {
    ({ room } = await act({ type: 'verdict', checked: ['s2', 's3'], decision: 'hold' }));
  }
  console.log(`round ${r + 1}: host was ${role}, phase now ${room.phase}, host points +${room.roundPoints[host.playerId] ?? 0}`);
  if (room.phase !== 'results') throw new Error('round did not finish');
  ({ room } = await act({ type: 'next' }));
}
console.log('final phase:', room.phase);
