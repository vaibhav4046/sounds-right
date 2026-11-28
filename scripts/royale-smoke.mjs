import { readdirSync, readFileSync } from 'node:fs';

const ROUND_FILES = readdirSync('src/content/rounds').filter((f) => f.endsWith('.json')).sort();
const base = process.argv[2] ?? 'http://localhost:5180';
const players = Number(process.argv[3] ?? 12);

const post = async (body, token) => {
  const headers = { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(`${base}/api/royale`, { method: 'POST', headers, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${json.error}`);
  return json;
};
const view = async (p, code) => {
  const res = await fetch(`${base}/api/royale?code=${code}`, { headers: { authorization: `Bearer ${p.token}` } });
  return (await res.json()).room;
};
const assert = (ok, message) => {
  if (!ok) throw new Error(`FAILED: ${message}`);
  console.log(`ok - ${message}`);
};
const fakePicks = (index) => {
  const round = JSON.parse(readFileSync(`src/content/rounds/${ROUND_FILES[index]}`, 'utf8'));
  return Object.fromEntries(round.slots.map((s) => [s.id, (s.options.find((o) => o.kind === 'fabricated') ?? s.options[0]).id]));
};

const started = Date.now();
const host = await post({ action: 'create', roundCount: 2 });
const code = host.code;
const joins = await Promise.all(Array.from({ length: players - 1 }, () => post({ action: 'join', code })));
const everyone = [host, ...joins];
const act = (p, move) => post({ action: 'act', code, playerId: p.playerId, move }, p.token);

let room = await view(host, code);
assert(Object.keys(room.players).length === players, `${players} players joined at the same moment, none lost`);
assert(new Set(Object.values(room.players).map((p) => p.name)).size === players, 'every nickname is unique');
assert((await fetch(`${base}/api/royale?code=${code}`)).status === 403, 'a stranger without a token cannot read the room');
const forged = await fetch(`${base}/api/royale`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${'x'.repeat(30)}` }, body: JSON.stringify({ action: 'act', code, playerId: host.playerId, move: { type: 'start' } }) });
assert(forged.status === 403, 'a forged token is refused');
await act(joins[0], { type: 'start' });
assert((await view(host, code)).phase === 'lobby', 'only the host can start');
await act(host, { type: 'start' });

for (let r = 0; r < 2; r++) {
  const views = await Promise.all(everyone.map((p) => view(p, code)));
  const ais = everyone.filter((p, i) => views[i].roles[p.playerId] === 'ai');
  assert(views.every((v, i) => Object.keys(v.roles).every((id) => id === everyone[i].playerId)), `round ${r + 1}: each player sees only their own role`);
  const picks = fakePicks(views[0].order[views[0].round]);
  await Promise.all(ais.map((p) => act(p, { type: 'article', picks })));
  const checking = await Promise.all(everyone.map((p) => view(p, code)));
  assert(checking[0].phase === 'check', `round ${r + 1}: all ${ais.length} AIs wrote at once and the room moved to checking`);
  const humans = everyone.filter((p, i) => checking[i].assignments[p.playerId]);
  await Promise.all(humans.map((p, i) => act(p, { type: 'verdict', checked: ['s2', 's3', 's4'], decision: i % 3 === 0 ? 'share' : 'hold' })));
  const results = await Promise.all(everyone.map((p) => view(p, code)));
  assert(results[0].phase === 'results', `round ${r + 1}: all ${humans.length} humans decided at once and results appeared`);
  const scored = humans.filter((p) => results[everyone.indexOf(p)].verdicts[p.playerId]).length;
  assert(scored === humans.length, `round ${r + 1}: no verdict was lost under concurrency`);
  await act(host, { type: 'next' });
}
room = await view(host, code);
assert(room.phase === 'podium', 'the game ended on the podium');
const totals = Object.values(room.players).map((p) => p.points);
assert(totals.some((t) => t > 0), `points awarded (top ${Math.max(...totals)})`);
console.log(`done in ${Date.now() - started} ms for ${players} players, room ${code}`);
