import test from 'node:test';
import assert from 'node:assert/strict';

process.env.REDIS_URL = 'memory';
const { default: handler, useClient } = await import('../api/game.js');

// Just enough of Redis to run the API in memory.
const db = new Map();
useClient({
  async sendCommand([cmd, ...a]) {
    if (cmd === 'GET') return db.get(a[0]) ?? null;
    if (cmd === 'SET') {
      if (a.includes('NX') && db.has(a[0])) return null;
      db.set(a[0], a[1]);
      return 'OK';
    }
    const [script, , key, x, y] = a;
    if (script.includes('INCR')) { const n = Number(db.get(key) || 0) + 1; db.set(key, String(n)); return n; }
    if (db.get(key) !== x) return 0;
    db.set(key, y);
    return 1;
  }
});

let address = 0;
async function call(body, ip = 'ip' + ++address) {
  let status = 200, out;
  const res = { status(c) { status = c; return this; }, json(j) { out = j; }, end() {} };
  await handler({ method: 'POST', body, headers: { 'x-real-ip': ip } }, res);
  return { status, ...out };
}

async function room(game, names) {
  const first = await call({ action: 'create', name: names[0] });
  const code = first.state.code, tokens = [first.token];
  for (const name of names.slice(1)) tokens.push((await call({ action: 'join', code, name })).token);
  const as = (i, action, data = {}) => call({ action, code, token: tokens[i], ...data });
  await as(0, 'choose', { game });
  const state = async i => (await as(i, 'state')).state;
  const stored = () => JSON.parse(db.get('room:' + code));
  const edit = fn => { const g = stored(); fn(g); db.set('room:' + code, JSON.stringify(g)); };
  return { code, as, state, stored, edit };
}

test('a night death is named in the log', async () => {
  const r = await room('mafia', ['a', 'b', 'c', 'd', 'e']);
  await r.as(0, 'start');
  const players = r.stored().players;
  const mafia = players.findIndex(p => p.role === 'mafia');
  const victim = players.findIndex(p => p.role === 'villager');
  for (let i = 0; i < 5; i++) {
    const target = i === mafia || players[i].role === 'doctor' ? (i === mafia ? players[victim] : players[mafia]) : players[i === victim ? mafia : victim];
    await r.as(i, 'pick', { target: target.id, round: 1, phase: 'night' });
  }
  assert.match((await r.state(0)).log.at(-1), new RegExp(`${players[victim].name} was killed`));
});

test('the host job skips players who already left', async () => {
  const r = await room('countup', ['a', 'b', 'c', 'd']);
  await r.as(0, 'start');
  await r.as(1, 'leave');
  await r.as(0, 'leave');
  const s = await r.state(2);
  assert.equal(s.players.find(p => p.host).name, 'c');
  assert.deepEqual(s.players.slice(0, 2).map(p => p.count), [0, 0]);
});

test('a silent host is replaced and their cards can be discarded', async () => {
  const r = await room('countup', ['a', 'b']);
  await r.as(0, 'start');
  r.edit(g => { g.players[0].seen -= 4 * 60 * 1000; });
  const s = await r.state(1);
  assert.equal(s.me.host, true);
  assert.equal((await r.as(1, 'force')).status, 200);
  assert.equal(r.stored().players[0].hand.length, 0);
});

test('Match Point stops waiting for a player who left', async () => {
  const r = await room('matchpoint', ['a', 'b', 'c', 'd']);
  await r.as(0, 'start');
  for (const i of [0, 1, 2]) await r.as(i, 'answer', { text: 'x' });
  await r.as(3, 'leave');
  assert.equal(r.stored().phase, 'reveal');
});

test('Match Point accepts other scripts and emoji', async () => {
  const r = await room('matchpoint', ['a', 'b', 'c']);
  await r.as(0, 'start');
  for (const [i, text] of ['🍕', '🍕', '寿司'].entries()) assert.equal((await r.as(i, 'answer', { text })).status, 200);
  assert.deepEqual(r.stored().players.map(p => p.score), [1, 1, 0]);
});

test('leaving the Imposter end screen frees the seat, and no votes are counted offline', async () => {
  const r = await room('imposter', ['a', 'b', 'c']);
  await r.as(0, 'start');
  await r.as(0, 'force');
  assert.equal((await r.state(0)).votes, 0);
  await r.as(2, 'leave');
  await r.as(0, 'lobby');
  assert.equal(r.stored().players.length, 2);
});

test('missing settings are a client error', async () => {
  const r = await room('mafia', ['a']);
  assert.equal((await r.as(0, 'settings')).status, 400);
});

test('room creation and wrong codes are limited per address', async () => {
  for (let i = 0; i < 20; i++) assert.equal((await call({ action: 'create', name: 'x' }, 'spam')).status, 200);
  assert.equal((await call({ action: 'create', name: 'x' }, 'spam')).status, 400);
  for (let i = 0; i < 30; i++) await call({ action: 'join', code: 'IIII', name: 'x' }, 'guess');
  assert.match((await call({ action: 'join', code: 'IIII', name: 'x' }, 'guess')).error, /Too many wrong codes/);
});

test('the host job only moves after three minutes of silence', async () => {
  const r = await room('mafia', ['a', 'b']);
  r.edit(g => { g.players[0].seen -= 2 * 60 * 1000; });
  assert.equal((await r.state(1)).me.host, false);
  r.edit(g => { g.players[0].seen -= 2 * 60 * 1000; });
  assert.equal((await r.state(1)).me.host, true);
});

test('only the host can send a running game back to the lobby', async () => {
  const r = await room('mafia', ['a', 'b', 'c', 'd']);
  await r.as(0, 'start');
  assert.equal((await r.as(1, 'end')).status, 400);
  assert.equal((await r.as(0, 'end')).status, 200);
  const g = r.stored();
  assert.equal(g.phase, 'lobby');
  assert.ok(g.players.every(p => p.role === null && p.alive));
});

test('only eliminated Mafia players see everything', async () => {
  const r = await room('mafia', ['a', 'b', 'c', 'd', 'e']);
  await r.as(0, 'start');
  r.edit(g => { g.players[4].alive = false; });
  assert.ok((await r.state(4)).players.every(p => p.role));
  const living = await r.state(0);
  assert.equal(living.spectator, false);
  assert.equal(living.moves, null);
});

test('word and prompt lists have no duplicates', async () => {
  const { readFile } = await import('node:fs/promises');
  const imposter = await readFile(new URL('../games/imposter.js', import.meta.url), 'utf8');
  for (const [, list] of imposter.matchAll(/^  \w+: '([^']*)'/gm)) {
    const words = list.split(',').map(x => x.split(':')[0]);
    assert.equal(new Set(words).size, words.length);
  }
  const matchpoint = await readFile(new URL('../games/matchpoint.js', import.meta.url), 'utf8');
  const prompts = [...matchpoint.split('const PROMPTS')[1].split('];')[0].matchAll(/'([^']*)'/g)].map(m => m[1]);
  assert.equal(new Set(prompts).size, prompts.length);
  console.log('prompts', prompts.length);
});

test('words, prompts and dial pairs do not repeat within a room', async () => {
  const imposter = await room('imposter', ['a', 'b', 'c']);
  const words = [];
  for (let i = 0; i < 40; i++) {
    await imposter.as(0, 'start');
    words.push(imposter.stored().word);
    await imposter.as(0, 'end');
  }
  assert.equal(new Set(words).size, 40);

  const match = await room('matchpoint', ['a', 'b', 'c']);
  const prompts = [];
  for (let game = 0; game < 4; game++) {
    await match.as(0, 'start');
    prompts.push(...match.stored().deck.slice(0, 8));
    for (let n = 0; n < 8; n++) {
      await match.as(0, 'force');
      await match.as(0, 'next');
    }
    await match.as(0, 'lobby');
  }
  assert.equal(new Set(prompts).size, 32);

  const dial = await room('dial', ['a', 'b']);
  const pairs = [];
  for (let game = 0; game < 4; game++) {
    await dial.as(0, 'start');
    pairs.push(...dial.stored().boards.map(b => b.left + '/' + b.right));
    await dial.as(0, 'end');
  }
  assert.equal(new Set(pairs).size, 24);
});

test('Fake Facts formats answers alike and scores truth and lies', async () => {
  const r = await room('fakefacts', ['a', 'b', 'c']);
  await r.as(0, 'start');
  await r.as(0, 'answer', { text: '  the blue-moon!! ' });
  await r.as(1, 'answer', { text: 'Blue Moon' });
  await r.as(2, 'answer', { text: 'green sun' });
  const g = r.stored();
  assert.equal(g.phase, 'pick');
  assert.ok(g.options.every(o => /^[A-Z0-9 ]+$/.test(o.text)));
  const truth = g.options.findIndex(o => o.truth), lie = g.options.findIndex(o => o.text === 'GREEN SUN');
  await r.as(0, 'vote', { i: lie });
  await r.as(1, 'vote', { i: truth });
  await r.as(2, 'vote', { i: truth });
  assert.deepEqual(r.stored().players.map(p => p.score), [0, 2, 3]);
  assert.equal(r.stored().phase, 'reveal');
});

test('Fake Facts adds the truth on top of every player’s fake', async () => {
  const r = await room('fakefacts', ['a', 'b', 'c', 'd', 'e']);
  await r.as(0, 'start');
  for (let i = 0; i < 5; i++) await r.as(i, 'answer', { text: 'fake ' + i });
  const { options } = r.stored();
  assert.equal(options.length, 6);
  assert.equal(options.filter(o => o.truth && !o.by.length).length, 1);
});

test('Fake Facts puts a countdown on the reveal', async () => {
  const r = await room('fakefacts', ['a', 'b', 'c']);
  await r.as(0, 'start');
  await r.as(0, 'force');
  await r.as(0, 'force');
  const g = r.stored();
  assert.equal(g.phase, 'reveal');
  const ms = g.deadline - Date.now();
  assert.ok(ms > 11000 && ms <= 12000);
});

test('Mafia leaves the chosen break after the night animation', async () => {
  const r = await room('mafia', ['a', 'b', 'c', 'd']);
  await r.as(0, 'settings', { settings: { mafia: 1, wait: 30, tutorial: false } });
  await r.as(0, 'start');
  await r.as(0, 'force');
  const left = r.stored().advanceAt - Date.now();
  assert.ok(left > 32000 && left <= 33000);
});
