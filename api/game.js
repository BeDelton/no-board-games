import { randomInt, randomUUID } from 'node:crypto';
import { createClient } from 'redis';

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
const alive = g => g.players.filter(p => p.alive);
const save = g => redis('SET', 'room:' + g.code, JSON.stringify(g), 'EX', TTL);

function newPlayer(name) {
  name = String(name || '').trim().slice(0, 16);
  if (!name) fail('Enter your name.');
  return { id: randomUUID().slice(0, 8), token: randomUUID(), name, alive: true, role: null, notes: [] };
}

// Most-picked id. Ties: random (night) or nobody (day vote).
function tally(ids, randomTie) {
  const n = {};
  ids.forEach(i => (n[i] = (n[i] || 0) + 1));
  const max = Math.max(0, ...Object.values(n));
  const top = Object.keys(n).filter(i => n[i] === max);
  return top.length === 1 ? top[0] : randomTie && top.length ? pick(top) : null;
}

function checkWin(g) {
  const m = alive(g).filter(p => p.role === 'mafia').length;
  if (m === 0) g.winner = 'town';
  else if (m >= alive(g).length - m) g.winner = 'mafia';
  if (g.winner) g.phase = 'over';
  return g.winner;
}

function kill(g, p, how) {
  p.alive = false;
  g.log.push(`${p.name} ${how}.` + (g.settings.reveal ? ` They were ${p.role === 'mafia' ? 'Mafia' : 'a ' + p.role}.` : ''));
}

function resolve(g) {
  const living = alive(g);
  if (g.phase === 'night') {
    const by = role => living.filter(p => p.role === role).map(p => g.picks[p.id]).filter(Boolean);
    const target = g.players.find(p => p.id === tally(by('mafia'), true));
    if (target && !by('doctor').includes(target.id)) kill(g, target, 'was killed in the night');
    else g.log.push('Morning comes. Nobody died.');
    g.picks = {};
    if (!checkWin(g)) g.phase = 'day';
  } else {
    const out = g.players.find(p => p.id === tally(living.map(p => g.picks[p.id]).filter(Boolean), false));
    if (out) kill(g, out, 'was voted out');
    else g.log.push('The town could not agree. Nobody was voted out.');
    g.picks = {};
    if (!checkWin(g)) { g.phase = 'night'; g.round++; g.log.push('Night falls. Everyone, make your choice.'); }
  }
}

const actions = {
  leave(g, me) {
    // Mid-game the seat stays so roles are not disturbed; the host job still moves on.
    if (g.phase === 'lobby' || g.phase === 'over') g.players = g.players.filter(p => p !== me);
    if (g.host === me.id) g.host = g.players.find(p => p !== me)?.id || null;
  },
  settings(g, me, { settings: s }) {
    g.settings = { mafia: Math.min(5, Math.max(1, Number(s.mafia) || 1)), detective: !!s.detective, doctor: !!s.doctor, selfSave: !!s.selfSave, reveal: !!s.reveal };
  },
  start(g) {
    const n = g.players.length, s = g.settings;
    if (n < 4) fail('You need at least 4 players.');
    if (s.mafia * 2 >= n) fail('Too many Mafia for this many players.');
    const roles = Array(s.mafia).fill('mafia');
    if (s.detective) roles.push('detective');
    if (s.doctor) roles.push('doctor');
    while (roles.length < n) roles.push('villager');
    g.players.forEach(p => Object.assign(p, { alive: true, notes: [], role: roles.splice(randomInt(roles.length), 1)[0] }));
    Object.assign(g, { phase: 'night', round: 1, winner: null, picks: {}, log: ['Night falls. Everyone, make your choice.'] });
  },
  pick(g, me, { target, round, phase }) {
    if (!['night', 'day'].includes(g.phase) || g.phase !== phase || g.round !== round) fail('That turn has ended.');
    if (!me.alive) fail('Eliminated players cannot act.');
    if (g.picks[me.id]) fail('Your choice is already locked.');
    const t = g.players.find(p => p.id === target && p.alive);
    if (!t && !(g.phase === 'day' && target === 'skip')) fail('Choose a living player.');
    if (g.phase === 'night') {
      if (me.role === 'mafia' && t.role === 'mafia') fail('Choose someone outside the Mafia.');
      if (me.role === 'doctor' && t === me && !g.settings.selfSave) fail('You cannot save yourself.');
      if (me.role === 'detective') me.notes.push(`${t.name} is ${t.role === 'mafia' ? '' : 'not '}Mafia.`);
    }
    g.picks[me.id] = target;
    if (alive(g).every(p => g.picks[p.id])) resolve(g);
  },
  force(g) { if (['night', 'day'].includes(g.phase)) resolve(g); },
  lobby(g) {
    Object.assign(g, { phase: 'lobby', winner: null, log: [], picks: {} });
    g.players.forEach(p => Object.assign(p, { alive: true, role: null, notes: [] }));
  }
};
const hostOnly = ['settings', 'start', 'force', 'lobby'];

// Only send each player what they are allowed to know.
function view(g, me) {
  const mafia = me.role === 'mafia';
  return {
    code: g.code, phase: g.phase, round: g.round, settings: g.settings, log: g.log, winner: g.winner,
    me: { id: me.id, role: me.role, alive: me.alive, notes: me.notes, pick: g.picks[me.id] || null, host: g.host === me.id },
    players: g.players.map(p => ({
      id: p.id, name: p.name, alive: p.alive, host: p.id === g.host,
      role: g.phase === 'over' || p.id === me.id || (mafia && p.role === 'mafia') || (!p.alive && g.settings.reveal) ? p.role : null,
      wants: mafia && g.phase === 'night' && p.role === 'mafia' ? g.picks[p.id] || null : null
    })),
    waiting: g.phase === 'day' ? alive(g).filter(p => !g.picks[p.id]).map(p => p.name) : alive(g).filter(p => !g.picks[p.id]).length
  };
}

async function locked(code, fn) {
  const key = 'lock:' + code, id = randomUUID();
  for (let i = 0; i < 40; i++) {
    if (await redis('SET', key, id, 'NX', 'PX', 5000)) {
      try { return await fn(); }
      finally { if (await redis('GET', key) === id) await redis('DEL', key); }
    }
    await new Promise(r => setTimeout(r, 100));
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
        const g = { code, host: me.id, players: [me], settings: { mafia: 1, detective: true, doctor: true, selfSave: true, reveal: true }, phase: 'lobby', round: 0, picks: {}, log: [], winner: null };
        if (await redis('SET', 'room:' + code, JSON.stringify(g), 'NX', 'EX', TTL))
          return res.json({ token: me.token, state: view(g, me) });
      }
      fail('Could not make a room. Try again.');
    }

    const code = String(body.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const load = async () => JSON.parse(await redis('GET', 'room:' + code) || 'null') || fail('No room with that code.');

    if (action === 'state') {
      const g = await load();
      const me = g.players.find(p => p.token === token) || fail('You are not in this room.');
      return res.json({ state: view(g, me) });
    }

    const out = await locked(code, async () => {
      const g = await load();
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
        if (!Object.hasOwn(actions, action)) fail('Unknown action.');
        if (hostOnly.includes(action) && g.host !== me.id) fail('Only the host can do that.');
        if ((action === 'start' || action === 'settings') && g.phase !== 'lobby') fail('The game is already running.');
        actions[action](g, me, body);
      }
      await save(g);
      return { token: me.token, state: view(g, me) };
    });
    res.json(out);
  } catch (e) {
    if (!e.user) console.error(e);
    res.status(e.user ? 400 : 500).json({ error: e.user ? e.message : 'Server error. Try again.' });
  }
}
