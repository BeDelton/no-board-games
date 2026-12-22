import { randomInt } from 'node:crypto';
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };

export const AWAY_MS = 60000;

export const defaults = () => ({ lives: 0, levels: 3, tutorial: true });
export const clean = s => ({
  lives: Math.min(9, Math.max(0, Math.floor(Number(s.lives)) || 0)), // 0 = one per player, up to 4
  levels: Math.min(12, Math.max(1, Math.floor(Number(s.levels)) || 1)),
  tutorial: !!s.tutorial
});

function deal(g) {
  const deck = Array.from({ length: 100 }, (_, i) => i + 1);
  for (let i = deck.length - 1; i > 0; i--) { const j = randomInt(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  g.players.forEach(p => { p.hand = p.left ? [] : deck.splice(0, g.level).sort((a, b) => a - b); });
  g.pile = [];
}

export function start(g) {
  const n = g.players.length;
  if (n < 2) fail('You need at least 2 players.');
  const lives = g.settings.lives || Math.min(n, 4);
  Object.assign(g, {
    phase: 'play', level: 1, levels: Math.min(g.settings.levels, Math.floor(100 / n)), lives, maxLives: lives,
    round: (g.round || 0) + 1, event: null, won: null, bonus: false, log: []
  });
  deal(g);
}

const highest = g => Math.floor(100 / g.players.length);

// Once every hand is empty: win, or deal the next level.
function finishLevel(g, event) {
  if (!g.players.every(p => !p.hand.length)) return;
  if (g.level >= g.levels) return Object.assign(g, { phase: 'over', won: true, round: g.round + 1 });
  g.level++;
  deal(g);
  g.round++;
  g.event = { id: Date.now() + 1, ...(event || {}), level: g.level };
}

export function depart(g, me) {
  if (g.phase !== 'play') return;
  me.hand = [];
  if (g.players.some(p => !p.left)) finishLevel(g);
}

export const actions = {
  // After winning, the host can keep going with one more level at a time. Lives carry over.
  more(g, me) {
    if (g.host !== me.id) fail('Only the host can do that.');
    if (g.phase !== 'over' || !g.won) fail('You can only keep going after winning.');
    if (g.level >= highest(g)) fail('That is the highest level the deck allows.');
    Object.assign(g, { level: g.level + 1, levels: g.level + 1, bonus: true, phase: 'play', won: null, round: g.round + 1 });
    deal(g);
    g.event = { id: Date.now(), level: g.level };
  },
  play(g, me, { card }) {
    if (g.phase !== 'play') fail('The game is not running.');
    if (card !== me.hand[0]) fail('That card is no longer your lowest.');
    me.hand.shift();
    g.pile.push({ card, by: me.id });
    let event = null;
    // Anyone still holding a lower card means the cards went out of order.
    const holders = g.players.filter(p => p.hand.some(c => c < card));
    if (holders.length) {
      const lost = holders.map(p => ({ id: p.id, cards: p.hand.filter(c => c < card) }));
      g.players.forEach(p => { p.hand = p.hand.filter(c => c > card); });
      g.lives--;
      g.round++;
      event = { id: Date.now(), mistake: { by: me.id, card, lost, lives: g.lives } };
      g.event = event;
      if (g.lives <= 0) return Object.assign(g, { phase: 'over', won: false, round: g.round + 1 });
    }
    finishLevel(g, event);
  },
  // Host only: throw away the cards of players who have gone quiet, so the level can finish.
  force(g) {
    if (g.phase !== 'play') return;
    const gone = g.players.filter(p => p.hand.length && p.seen && Date.now() - p.seen > AWAY_MS);
    if (!gone.length) fail('Everyone with cards is still connected.');
    gone.forEach(p => { p.hand = []; });
    g.round++;
    finishLevel(g);
  }
};

// Each player only receives their own hand, plus how many cards the others hold.
export function view(g, me) {
  const playing = g.phase !== 'lobby';
  return {
    phase: g.phase, round: g.round, settings: g.settings,
    level: g.level, levels: g.levels, bonus: !!g.bonus, canMore: g.phase === 'over' && !!g.won && g.level < highest(g), lives: g.lives, maxLives: g.maxLives, won: g.won, event: g.event || null,
    pile: playing ? g.pile.slice(-8) : [], played: playing ? g.pile.length : 0,
    me: { id: me.id, host: g.host === me.id, hand: playing ? me.hand || [] : [] },
    players: g.players.map(p => ({ id: p.id, name: p.name, host: p.id === g.host, count: playing ? p.hand?.length || 0 : 0 }))
  };
}
