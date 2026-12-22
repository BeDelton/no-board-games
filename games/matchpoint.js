import { randomInt } from 'node:crypto';
const INTERMISSION_MS = 10000;
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };

const PROMPTS = ['___ House', 'Fast ___', 'Sweet ___', '___ Cake', 'Big ___', 'Hot ___', '___ Park', 'Cold ___', '___ Store', 'Green ___', 'Night ___', '___ Ball', 'Super ___', '___ Day', 'Black ___', 'Fire ___', '___ Chip', 'Lucky ___',
  'Best fast food restaurant?', 'Best pizza topping?', 'Best ice cream flavor?', 'Best day of the week?', 'Best movie snack?', 'Worst household chore?', 'Best pet?', 'Best superpower?', 'Best season?', 'Best breakfast food?',
  'Best candy?', 'Best theme park ride?', 'Most overrated vacation spot?', 'A color that goes with everything?', 'Best sandwich filling?', 'Best fruit?', 'Best way to spend a Sunday?', 'Best sport to watch?',
  '___ Cream', '___ Box', 'Blue ___', '___ Fish', 'Gold ___', '___ Light', 'Snow ___', '___ Room', 'Red ___', '___ Dog', 'Sun ___', '___ Stick', 'Rock ___', '___ Bird', 'Water ___', '___ Bread', 'Pop ___', '___ Shop', 'Ice ___', '___ Board', 'Dream ___', '___ Time', 'Star ___', '___ Bar', 'Home ___', '___ Line', 'Best cereal?', 'Best drink on a hot day?', 'Best board game?', 'Best holiday?', 'Best place to nap?', 'Worst way to wake up?', 'Best car snack?', 'Best party game?', 'Most useless school subject?', 'Best animated movie?', 'Best condiment?', 'Scariest animal?', 'Best dessert?', 'Best thing to order at a coffee shop?', 'A food you eat with your hands?', 'Something you always lose?', 'Best smell?', 'Worst thing to step on?', 'Best vegetable?', 'A reason to be late?', 'Best city to visit?', 'Something found in every kitchen?', 'Best chip flavor?', 'Most annoying sound?', 'Best thing to bring camping?', 'First thing you do in the morning?', 'Best dipping sauce?', 'A job you could never do?',
  'Moon ___', 'Tree ___', 'Paper ___', 'Apple ___', 'Foot ___', 'Hand ___', 'Fly ___', 'Back ___', 'Over ___', 'Under ___', 'Door ___', 'Bed ___', 'Sea ___', 'Book ___', 'Key ___', 'Head ___', 'Eye ___', 'Wind ___', 'Air ___', 'Land ___', 'Horse ___', 'Play ___', 'Work ___', 'Table ___', 'Cup ___', 'Butter ___', 'Honey ___', 'Silver ___', 'Iron ___', 'Glass ___', 'Sand ___', 'Mail ___', 'Race ___', 'Camp ___', 'Ship ___', '___ Bell', '___ Bag', '___ Card', '___ Boat', '___ Pop', '___ Ring', '___ Field', '___ Station', '___ Party', '___ Machine', '___ Race', '___ Code', '___ Stone', '___ Club', '___ Game', 'Best pizza chain?', 'Best soda?', 'Best breakfast drink?', 'Best cookie?', 'Best cheese?', 'Best pasta shape?', 'Best thing at a movie theater?', 'Best way to travel?', 'Best month?', 'Best weather?', 'Best zoo animal?', 'Best farm animal?', 'Best sea creature?', 'A famous duo?', 'Something that is always cold?', 'Something that is always sticky?', 'A thing you do before bed?', 'A reason to call in sick?', 'Worst thing to lose?', 'Worst place to get stuck?', 'Best thing to do on a rainy day?', 'Best thing to find in your pocket?', 'A thing everyone pretends to like?', 'A sport you could never play?', 'Best thing about summer?', 'Best thing about winter?', 'First thing you would buy if rich?', 'An item you take to a desert island?', 'A word that describes your friends?', 'Something that makes a lot of noise?', 'Best birthday gift?', 'Best Halloween costume?', 'Best thing at a barbecue?', 'Most fun school subject?', 'A food that is better cold?', 'Best thing to dip in chocolate?', 'Something you find at the beach?', 'Something you find in a junk drawer?', 'Best instrument?', 'A color for a sports car?'];

export const defaults = () => ({ rounds: 8, seconds: 45, tutorial: true });
export const clean = s => ({
  rounds: Math.min(20, Math.max(3, Math.floor(Number(s.rounds)) || 8)),
  seconds: [20, 30, 45, 60, 90].includes(Number(s.seconds)) ? Number(s.seconds) : 45,
  tutorial: !!s.tutorial
});

// Capitals, accents, punctuation, spaces, articles and a trailing "s" never make two answers differ.
// Letters and numbers from any language count, and so do emoji.
const norm = t => {
  const words = String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\uFE0F]/g, '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator} ]/gu, '').split(' ').filter(Boolean);
  const kept = words.length > 1 ? words.filter(w => !['the', 'a', 'an'].includes(w)) : words;
  return kept.join('').replace(/(?<=.{3})s$/, '');
};

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function openRound(g) {
  g.prompt = g.deck[g.n];
  g.usedPrompts = [...(g.usedPrompts || []), g.prompt];
  g.answers = {};
  g.result = null;
  g.phase = 'answer';
  g.round++;
  g.deadline = Date.now() + g.settings.seconds * 1000 + (g.n === 0 && g.settings.tutorial ? 25000 : 0);
}

export function start(g) {
  if (g.players.length < 3) fail('You need at least 3 players.');
  // Prompts this room has not seen come first. Once they run short, start the list over.
  const total = Math.min(g.settings.rounds, PROMPTS.length);
  const used = g.usedPrompts || [];
  let deck = shuffle(PROMPTS.filter(p => !used.includes(p)));
  if (deck.length < total) {
    deck = [...deck, ...shuffle(PROMPTS.filter(p => !deck.includes(p)))];
    g.usedPrompts = [];
  }
  g.players.forEach(p => { p.score = 0; });
  Object.assign(g, { deck, n: 0, total, round: (g.round || 0) + 1 });
  openRound(g);
}

function reveal(g) {
  if (g.phase !== 'answer') return;
  const groups = {};
  g.players.forEach(p => {
    const raw = g.answers[p.id], key = raw && norm(raw);
    if (key) (groups[key] ||= { answer: raw, ids: [] }).ids.push(p.id);
  });
  const rank = x => (x.ids.length === 2 ? 0 : x.ids.length > 2 ? 1 : 2);
  const list = Object.values(groups).sort((a, b) => rank(a) - rank(b));
  // Exactly two matching answers score. One, or three or more, score nothing.
  list.filter(x => x.ids.length === 2).forEach(x => x.ids.forEach(id => { g.players.find(p => p.id === id).score++; }));
  g.result = { groups: list, silent: g.players.filter(p => !p.left && (!g.answers[p.id] || !norm(g.answers[p.id]))).map(p => p.id) };
  g.phase = 'reveal';
  g.round++;
  g.advanceAt = Date.now() + INTERMISSION_MS;
}

function advance(g) {
  if (g.n + 1 >= g.total) return Object.assign(g, { phase: 'over', round: g.round + 1, advanceAt: null, advanceRemaining: null, paused: false });
  g.n++;
  g.advanceAt = null;
  g.advanceRemaining = null;
  g.paused = false;
  openRound(g);
}

export function depart(g) {
  const here = g.players.filter(p => !p.left);
  if (g.phase === 'answer' && here.length && here.every(p => g.answers[p.id])) reveal(g);
}

export const actions = {
  answer(g, me, { text }) {
    if (g.phase !== 'answer' || Date.now() > g.deadline + 3000) fail('That round has ended.');
    if (g.answers[me.id]) return;
    text = String(text || '').trim().slice(0, 40);
    if (!norm(text)) fail('Type an answer first.');
    g.answers[me.id] = text;
    if (g.players.every(p => p.left || g.answers[p.id])) reveal(g);
  },
  // A few seconds of grace after the timer lets everyone's automatic last-second answer arrive first.
  tick(g) {
    if (g.phase === 'answer' && Date.now() >= g.deadline + 3000) reveal(g);
    if (g.phase === 'reveal' && !g.paused && g.advanceAt && Date.now() >= g.advanceAt) advance(g);
  },
  force(g) { reveal(g); },
  pause(g, me) {
    if (g.host !== me.id) fail('Only the host can do that.');
    if (g.phase !== 'reveal') return;
    if (g.paused) { g.advanceAt = Date.now() + Math.max(0, g.advanceRemaining || 0); g.advanceRemaining = null; g.paused = false; }
    else if (g.advanceAt) { g.advanceRemaining = Math.max(0, g.advanceAt - Date.now()); g.advanceAt = null; g.paused = true; }
  },
  next(g, me) {
    if (g.host !== me.id) fail('Only the host can do that.');
    if (g.phase !== 'reveal') return;
    advance(g);
  }
};

// Nobody sees anyone else's answer until the reveal.
export function view(g, me) {
  const playing = g.phase !== 'lobby';
  const out = {
    phase: g.phase, round: g.round, settings: g.settings, n: g.n, total: g.total,
    me: { id: me.id, host: g.host === me.id, answer: playing ? g.answers?.[me.id] || null : null },
    players: g.players.map(p => ({ id: p.id, name: p.name, host: p.id === g.host, score: p.score || 0, locked: playing && !!g.answers?.[p.id] }))
  };
  if (g.phase === 'answer') Object.assign(out, { prompt: g.prompt, deadline: g.deadline });
  if (g.phase === 'reveal') Object.assign(out, { prompt: g.prompt, result: g.result, advanceAt: g.advanceAt || null, advanceRemaining: g.advanceRemaining ?? null, paused: !!g.paused });
  return out;
}
