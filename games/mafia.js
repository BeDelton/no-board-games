import { randomInt } from 'node:crypto';

const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };
const pick = a => a[randomInt(a.length)];
// How long the phones spend animating a result. The host's chosen break starts after that.
function sceneMs(ev, reveal) {
  const sky = 3000;
  if (ev.type === 'night') return sky + (ev.out ? 3800 : 0);
  const most = Math.max(0, ...Object.values(ev.votes));
  return sky + most * 600 + 4200 + (ev.out ? 1500 + (reveal ? 2000 : 0) : 0);
}
const pause = g => sceneMs(g.event, g.settings.reveal) + (g.settings.wait || 15) * 1000;
const alive = g => g.players.filter(p => p.alive);

export const defaults = () => ({ mafia: 1, detective: true, doctor: true, selfSave: true, reveal: true, tutorial: true, wait: 15 });
export const clean = s => ({ mafia: Math.min(5, Math.max(1, Math.floor(Number(s.mafia)) || 1)), detective: !!s.detective, doctor: !!s.doctor, selfSave: !!s.selfSave, reveal: !!s.reveal, tutorial: !!s.tutorial, wait: [10, 15, 30, 60].includes(Number(s.wait)) ? Number(s.wait) : 15 });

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

function resolve(g) {
  const living = alive(g);
  if (g.phase === 'night') {
    const by = role => living.filter(p => p.role === role).map(p => g.picks[p.id]).filter(Boolean);
    const target = g.players.find(p => p.id === tally(by('mafia'), true));
    const out = target && !by('doctor').includes(target.id) ? target : null;
    if (out) out.alive = false;
    g.log.push(out ? `Morning comes. ${out.name} was killed in the night.` : 'Morning comes. Nobody died.');
    g.event = { id: Date.now(), type: 'night', out: out?.id || null };
    g.picks = {};
    if (!checkWin(g)) { g.phase = 'day'; g.advanceAt = Date.now() + pause(g); g.advanceRemaining = null; g.paused = false; }
  } else {
    const out = g.players.find(p => p.id === tally(living.map(p => g.picks[p.id]).filter(Boolean), false));
    const votes = {};
    living.forEach(p => { const v = g.picks[p.id]; if (v) votes[v] = (votes[v] || 0) + 1; });
    if (out) out.alive = false;
    g.event = { id: Date.now(), type: 'vote', votes, out: out?.id || null, role: out && g.settings.reveal ? out.role : null };
    g.picks = {};
    if (!checkWin(g)) { g.phase = 'night'; g.round++; g.advanceAt = Date.now() + pause(g); g.advanceRemaining = null; g.paused = false; g.log.push('Night falls. Everyone, make your choice.'); }
  }
}

// Someone left mid-game: they are out, and votes for them are handed back.
export function depart(g, me) {
  if (!['night', 'day'].includes(g.phase) || !me.alive) return;
  me.alive = false;
  delete g.picks[me.id];
  for (const [id, target] of Object.entries(g.picks)) if (target === me.id) delete g.picks[id];
  g.log.push(`${me.name} left the game.`);
  if (!checkWin(g) && !g.advanceAt && !g.paused && alive(g).every(p => g.picks[p.id])) resolve(g);
}

export function start(g) {
    const n = g.players.length, s = g.settings;
    if (n < 4) fail('You need at least 4 players.');
    if (s.mafia * 2 >= n) fail('Too many Mafia for this many players.');
    const roles = Array(s.mafia).fill('mafia');
    if (s.detective) roles.push('detective');
    if (s.doctor) roles.push('doctor');
    while (roles.length < n) roles.push('villager');
    g.players.forEach(p => Object.assign(p, { alive: true, notes: [], role: roles.splice(randomInt(roles.length), 1)[0] }));
    Object.assign(g, { phase: 'night', round: 1, winner: null, picks: {}, event: null, log: ['Night falls. Everyone, make your choice.'] });
  }

export const actions = {
  tick(g) { if (!g.paused && g.advanceAt && Date.now() >= g.advanceAt) { g.advanceAt = null; g.advanceRemaining = null; } },
  pause(g, me) {
    if (g.host !== me.id) fail('Only the host can do that.');
    if (g.paused) { g.advanceAt = Date.now() + Math.max(0, g.advanceRemaining || 0); g.advanceRemaining = null; g.paused = false; }
    else if (g.advanceAt) { g.advanceRemaining = Math.max(0, g.advanceAt - Date.now()); g.advanceAt = null; g.paused = true; }
  },
  next(g, me) { if (g.host !== me.id) fail('Only the host can do that.'); g.advanceAt = null; g.advanceRemaining = null; g.paused = false; },
  pick(g, me, { target, round, phase }) {
    if (!['night', 'day'].includes(g.phase) || g.phase !== phase || g.round !== round) fail('That turn has ended.');
    if (g.paused || (g.advanceAt && Date.now() < g.advanceAt)) fail('The next phase has not started yet.');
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
  force(g) { if (['night', 'day'].includes(g.phase)) resolve(g); }
};

// Only send each player what they are allowed to know.
export function view(g, me) {
  const mafia = me.role === 'mafia';
  // Eliminated players watch with everything visible: all roles and who is choosing whom.
  const spectator = !me.alive && !me.left && ['night', 'day'].includes(g.phase);
  const nameOf = id => g.players.find(p => p.id === id)?.name || 'Nobody';
  const moves = spectator ? alive(g)
    .filter(p => g.picks[p.id] && (g.phase === 'day' || p.role !== 'villager'))
    .map(p => ({ from: p.name, role: g.phase === 'night' ? p.role : null, to: nameOf(g.picks[p.id]) })) : null;
  return {
    spectator, moves,
    phase: g.phase, round: g.round, settings: g.settings, log: g.log, event: g.event || null, winner: g.winner, advanceAt: g.advanceAt || null, advanceRemaining: g.advanceRemaining ?? null, paused: !!g.paused,
    me: { id: me.id, role: me.role, alive: me.alive, notes: me.notes, pick: g.picks[me.id] || null, host: g.host === me.id },
    players: g.players.map(p => ({
      id: p.id, name: p.name, alive: p.alive, host: p.id === g.host,
      role: spectator || g.phase === 'over' || p.id === me.id || (mafia && p.role === 'mafia') || (!p.alive && g.settings.reveal) ? p.role : null,
      wants: mafia && g.phase === 'night' && p.role === 'mafia' ? g.picks[p.id] || null : null
    })),
    waiting: g.phase === 'day' ? alive(g).filter(p => !g.picks[p.id]).map(p => p.name) : alive(g).filter(p => !g.picks[p.id]).length
  };
}
