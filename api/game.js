import { randomInt, randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import * as mafia from '../games/mafia.js';
import * as imposter from '../games/imposter.js';
import * as dial from '../games/dial.js';
import * as countup from '../games/countup.js';
import * as matchpoint from '../games/matchpoint.js';

// Add each new game here.
const GAMES = { mafia, imposter, dial, countup, matchpoint };
const gameOf = g => GAMES[g.game] || mafia;
const view = (g, me) => ({ code: g.code, game: g.game, ...gameOf(g).view(g, me) });

const TTL = 6 * 3600;

let client;
async function redis(...cmd) {
  if (!client) {
    client = createClient({ url: process.env.REDIS_URL });
    client.on('error', e => console.error('Redis:', e.message));
    client = client.connect().catch(e => { client = null; throw e; });
  }
  return (await client).sendCommand(cmd.map(String));
}
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };
const pick = a => a[randomInt(a.length)];
const save = g => redis('SET', 'room:' + g.code, JSON.stringify(g), 'EX', TTL);

function newPlayer(name) {
  name = String(name || '').trim().slice(0, 16);
  if (!name) fail('Enter your name.');
  return { id: randomUUID().slice(0, 8), token: randomUUID(), name, alive: true, role: null, notes: [] };
}

const actions = {
  leave(g, me) {
    // Mid-game the seat stays so roles are not disturbed; the host job still moves on.
    if (g.phase === 'lobby' || g.phase === 'over') g.players = g.players.filter(p => p !== me);
    if (g.host === me.id) g.host = g.players.find(p => p !== me)?.id || null;
  },
  kick(g, me, { id }) {
    if (id === me.id) fail('You cannot kick yourself.');
    g.players = g.players.filter(p => p.id !== id);
  },
  choose(g, me, { game }) {
    if (!Object.hasOwn(GAMES, game)) fail('That game is not available yet.');
    Object.assign(g, { game, settings: GAMES[game].defaults() });
  },
  settings(g, me, { settings }) { g.settings = gameOf(g).clean(settings); },
  start(g) { gameOf(g).start(g); },
  lobby(g) {
    Object.assign(g, { phase: 'lobby', winner: null, log: [], picks: {} });
    g.players.forEach(p => Object.assign(p, { alive: true, role: null, notes: [] }));
  }
};
const hostOnly = ['kick', 'choose', 'settings', 'start', 'force', 'tally', 'lobby', 'next', 'pause'];

// Read the room, change it, and write it back only if nobody else changed it in between.
// That is two database round trips (the old lock took five) and players never wait in line.
const CAS = "if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) return 1 end return 0";
async function update(code, fn) {
  const key = 'room:' + code;
  for (let i = 0; i < 8; i++) {
    const raw = await redis('GET', key);
    if (!raw) fail('No room with that code.');
    const g = JSON.parse(raw);
    const out = await fn(g);
    const next = JSON.stringify(g);
    if (next === raw) return out;
    if (Number(await redis('EVAL', CAS, 1, key, raw, next, TTL)) === 1) return out;
  }
  fail('The room is busy. Try again.');
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).end();
    if (!process.env.REDIS_URL) fail('Database not connected. See the README, step 3.');
    const body = req.body || {};
    const { action, token } = body;

    if (action === 'create') {
      const me = newPlayer(body.name);
      for (let i = 0; i < 5; i++) {
        const code = Array.from({ length: 4 }, () => pick('ABCDEFGHJKLMNPQRSTUVWXYZ')).join('');
        const g = { code, host: me.id, players: [me], game: 'mafia', settings: mafia.defaults(), phase: 'lobby', round: 0, picks: {}, log: [], winner: null };
        if (await redis('SET', 'room:' + code, JSON.stringify(g), 'NX', 'EX', TTL))
          return res.json({ token: me.token, state: view(g, me) });
      }
      fail('Could not make a room. Try again.');
    }

    const code = String(body.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const load = async () => JSON.parse(await redis('GET', 'room:' + code) || 'null') || fail('No room with that code.');

    if (action === 'state') {
      const state = await update(code, async g => {
        const me = g.players.find(p => p.token === token) || fail('You are not in this room.');
        const tick = gameOf(g).actions.tick;
        if (tick) tick(g, me, body);
        return view(g, me);
      });
      return res.json({ state });
    }

    const out = await update(code, async g => {
      let me = g.players.find(p => p.token === token);
      if (action === 'join') {
        if (!me) {
          if (g.phase !== 'lobby') fail('That game has already started.');
          if (g.players.length >= 20) fail('That room is full.');
          me = newPlayer(body.name);
          if (g.players.some(p => p.name.toLowerCase() === me.name.toLowerCase())) fail('That name is taken.');
          g.players.push(me);
        }
      } else {
        if (!me) fail('You are not in this room.');
        const act = actions[action] && Object.hasOwn(actions, action) ? actions[action] : Object.hasOwn(gameOf(g).actions, action) ? gameOf(g).actions[action] : null;
        if (!act) fail('Unknown action.');
        if (hostOnly.includes(action) && g.host !== me.id) fail('Only the host can do that.');
        if (['kick', 'choose', 'start', 'settings'].includes(action) && g.phase !== 'lobby') fail('The game is already running.');
        act(g, me, body);
      }
      return { token: me.token, state: view(g, me) };
    });
    res.json(out);
  } catch (e) {
    if (!e.user) console.error(e);
    res.status(e.user ? 400 : 500).json({ error: e.user ? e.message : 'Server error. Try again.' });
  }
}
