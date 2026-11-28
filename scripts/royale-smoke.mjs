import { readdirSync } from 'node:fs';
const ROUND_FILES = readdirSync('src/content/rounds').filter((f) => f.endsWith('.json')).sort().map((f) => f.replace('.json', ''));
const base = process.argv[2] ?? 'http://localhost:5180';
const players = Number(process.argv[3] ?? 12);
const api = async (body) => {
  const res = await fetch(`${base}/api/royale`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${json.error}`);
  return json;
};
const get = async (code) => (await fetch(`${base}/api/royale?code=${code}`)).json();
const assert = (ok, message) => { if (!ok) throw new Error(`FAILED: ${message}`); console.log(`ok - ${message}`); };

const started = Date.now();
const host = await api({ action: 'create', roundCount: 2 });
const code = host.code;
const joins = await Promise.all(Array.from({ length: players - 1 }, () => api({ action: 'join', code })));
const everyone = [host, ...joins];
let { room } = await get(code);
assert(Object.keys(room.players).length === players, `${players} players joined at the same moment, none lost`);
assert(new Set(Object.values(room.players).map((p) => p.name)).size === players, 'every nickname is unique');

const act = (p, move) => api({ action: 'act', code, playerId: p.playerId, token: p.token, move });
await assert((await fetch(`${base}/api/royale`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'act', code, playerId: host.playerId, token: 'x'.repeat(30), move: { type: 'start' } }) })).status === 403, 'a forged token is refused');
await act(joins[0], { type: 'start' });
assert((await get(code)).room.phase === 'lobby', 'only the host can start');
await act(host, { type: 'start' });

for (let r = 0; r < 2; r++) {
  room = (await get(code)).room;
  const roundId = ROUND_FILES[room.order[room.round]];
  const ais = everyone.filter((p) => room.roles[p.playerId] === 'ai');
  const content = (await import(`../src/content/rounds/${roundId}.json`, { with: { type: 'json' } })).default;
  const fakes = Object.fromEntries(content.slots.map((s) => [s.id, (s.options.find((o) => o.kind === 'fabricated') ?? s.options[0]).id]));
  await Promise.all(ais.map((p) => act(p, { type: 'article', picks: fakes })));
  room = (await get(code)).room;
  assert(room.phase === 'check', `round ${r + 1}: all ${ais.length} AIs wrote at once and the room moved to checking`);
  const humans = everyone.filter((p) => room.assignments[p.playerId]);
  await Promise.all(humans.map((p, i) => act(p, { type: 'verdict', checked: ['s2', 's3', 's4'], decision: i % 3 === 0 ? 'share' : 'hold' })));
  room = (await get(code)).room;
  assert(room.phase === 'results', `round ${r + 1}: all ${humans.length} humans decided at once and results appeared`);
  assert(Object.keys(room.verdicts).length === humans.length, `round ${r + 1}: no verdict was lost under concurrency`);
  await act(host, { type: 'next' });
}
room = (await get(code)).room;
assert(room.phase === 'podium', 'the game ended on the podium');
const totals = Object.values(room.players).map((p) => p.points);
assert(totals.some((t) => t > 0), `points awarded (top ${Math.max(...totals)})`);
console.log(`done in ${Date.now() - started} ms for ${players} players, room ${code}`);
