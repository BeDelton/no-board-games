import { randomInt } from 'node:crypto';
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };
const PICK_MS = 30000, GRACE = 3000, STING = 1500, SLIDE_MS = 2000, SCORES_MS = 10000;

// [question, real answer, kind of answer, two house lies used when players write too few]
const QUESTIONS = [
  ['A group of flamingos is called a ___.', 'flamboyance', 'one word', 'parade', 'blush'],
  ['The plastic tip on a shoelace is called an ___.', 'aglet', 'one word', 'ombril', 'eyelin'],
  ['Scotland’s national animal is the ___.', 'unicorn', 'an animal', 'puffin', 'red stag'],
  ['Wombat droppings are shaped like ___.', 'cubes', 'plural thing', 'stars', 'spirals'],
  ['In 1932, the Australian military went to “war” against ___.', 'emus', 'plural animal', 'rabbits', 'cane toads'],
  ['The dot over a lowercase i is called a ___.', 'tittle', 'one word', 'pip', 'mote'],
  ['Some of the Pringles can designer’s ashes were buried in a ___.', 'pringles can', 'a thing', 'potato field', 'cereal box'],
  ['Before video games, Nintendo was founded to make ___.', 'playing cards', 'plural thing', 'paper fans', 'rice cookers'],
  ['The pleasant smell of rain on dry ground is called ___.', 'petrichor', 'one word', 'ozonia', 'dewmist'],
  ['A group of owls is called a ___.', 'parliament', 'one word', 'council', 'whisper'],
  ['A baby puffin is called a ___.', 'puffling', 'one word', 'pufflet', 'chicklin'],
  ['The metal band holding a pencil’s eraser is called a ___.', 'ferrule', 'one word', 'crimp', 'gasket'],
  ['The smooth spot between your eyebrows is called the ___.', 'glabella', 'one word', 'mesa', 'frontlet'],
  ['Sea otters sometimes hold ___ while they sleep.', 'hands', 'plural thing', 'rocks', 'clams'],
  ['A shrimp’s heart is located in its ___.', 'head', 'body part', 'tail', 'antenna'],
  ['Bubble Wrap was first meant to be sold as ___.', 'wallpaper', 'a material', 'insoles', 'swim floats'],
  ['Butterflies taste with their ___.', 'feet', 'body parts', 'wings', 'eyelids'],
  ['The # symbol is also called an ___.', 'octothorpe', 'one word', 'hexaline', 'quadrille']
];

// Every answer, true or false, goes through this, so formatting never gives one away.
export const format = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toUpperCase()
  .replace(/[^A-Z0-9]+/g, ' ').trim().replace(/^(A|AN|THE) (?=.)/, '');
const key = t => format(t).replace(/ /g, '').replace(/(?<=.{3})S$/, '');

export const defaults = () => ({ rounds: 5, seconds: 60, tutorial: true });
export const clean = s => ({ rounds: [3, 5, 7, 10].includes(Number(s.rounds)) ? Number(s.rounds) : 5, seconds: [45, 60, 90].includes(Number(s.seconds)) ? Number(s.seconds) : 60, tutorial: !!s.tutorial });

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const here = g => g.players.filter(p => !p.left);

function open(g) {
  Object.assign(g, { phase: 'answer', round: g.round + 1, answers: {}, votes: {}, options: [], deadline: Date.now() + STING + g.settings.seconds * 1000 + (g.n === 0 && g.settings.tutorial ? 25000 : 0) });
}
export function start(g) {
  if (g.players.length < 3) fail('You need at least 3 players.');
  let deck = g.taleDeck || [];
  if (deck.length < g.settings.rounds) deck = shuffle(QUESTIONS.map((_, i) => i));
  g.players.forEach(p => Object.assign(p, { score: 0, fooled: 0, found: 0 }));
  Object.assign(g, { picksFor: deck.slice(0, g.settings.rounds), taleDeck: deck.slice(g.settings.rounds), n: 0, round: g.round || 0 });
  open(g);
}
function toPick(g) {
  if (g.phase !== 'answer') return;
  const [, truth, , ...house] = QUESTIONS[g.picksFor[g.n]];
  const list = [{ text: format(truth), truth: true, by: [] }];
  for (const [id, text] of Object.entries(g.answers)) {
    const same = list.find(o => key(o.text) === key(text));
    if (same) same.by.push(id); else list.push({ text, by: [id] });
  }
  for (const lie of house) if (list.length < 4 && !list.some(o => key(o.text) === key(lie))) list.push({ text: format(lie), by: [] });
  Object.assign(g, { phase: 'pick', round: g.round + 1, options: shuffle(list), deadline: Date.now() + STING + PICK_MS });
}
function reveal(g) {
  if (g.phase !== 'pick') return;
  for (const [voter, i] of Object.entries(g.votes)) {
    const o = g.options[i], p = g.players.find(x => x.id === voter);
    if (!p) continue;
    if (o.truth) { p.score += 2; p.found++; }
    else o.by.forEach(id => { const liar = g.players.find(x => x.id === id); if (liar) { liar.score++; liar.fooled++; } });
  }
  // Long enough for every slide, then time to read the scores.
  const slides = g.options.filter((o, i) => o.truth || Object.values(g.votes).includes(i)).length;
  Object.assign(g, { phase: 'reveal', round: g.round + 1, deadline: Date.now() + slides * SLIDE_MS + SCORES_MS });
}
function settle(g) {
  const ids = here(g).map(p => p.id);
  if (!ids.length) return;
  if (g.phase === 'answer' && ids.every(id => g.answers[id])) toPick(g);
  else if (g.phase === 'pick' && ids.every(id => id in g.votes)) reveal(g);
}
export const depart = settle;

export const actions = {
  answer(g, me, { text }) {
    if (g.phase !== 'answer' || Date.now() > g.deadline + GRACE) fail('Time is up for that one.');
    const a = format(text);
    if (!a) fail('Type an answer using letters or numbers.');
    if (a.length > 24 || a.split(' ').length > 4) fail('Keep it to 4 words and 24 characters.');
    if (key(a) === key(QUESTIONS[g.picksFor[g.n]][1])) fail('That’s the real answer! Make something up.');
    g.answers[me.id] = a;
    settle(g);
  },
  vote(g, me, { i }) {
    if (g.phase !== 'pick' || !g.options[i]) fail('Voting has closed.');
    if (g.options[i].by.includes(me.id)) fail('You can’t pick your own fake.');
    g.votes[me.id] = Number(i);
    settle(g);
  },
  tick(g) {
    if (g.phase === 'reveal') { if (Date.now() >= g.deadline) actions.next(g); return; }
    if (Date.now() < g.deadline + GRACE) return;
    if (g.phase === 'answer') toPick(g); else reveal(g);
  },
  force(g) { if (g.phase === 'answer') toPick(g); else reveal(g); },
  next(g) {
    if (g.phase !== 'reveal') return;
    if (g.n + 1 >= g.picksFor.length) return Object.assign(g, { phase: 'over', round: g.round + 1 });
    g.n++;
    open(g);
  }
};

export function view(g, me) {
  const out = {
    phase: g.phase, round: g.round, settings: g.settings,
    me: { id: me.id, host: g.host === me.id },
    players: g.players.map(p => ({ id: p.id, name: p.name, host: p.id === g.host, score: p.score || 0, fooled: p.fooled || 0, found: p.found || 0,
      done: g.phase === 'answer' ? !!g.answers?.[p.id] : g.phase === 'pick' && p.id in (g.votes || {}) }))
  };
  if (g.phase === 'lobby') return out;
  Object.assign(out, { n: g.n, total: g.picksFor.length, deadline: g.deadline });
  const [question, , kind] = QUESTIONS[g.picksFor[g.n]];
  Object.assign(out, { question, kind });
  if (g.phase === 'answer') out.me.answer = g.answers[me.id] || null;
  if (g.phase === 'pick') {
    out.options = g.options.map(o => ({ text: o.text, mine: o.by.includes(me.id) }));
    out.me.vote = g.votes[me.id] ?? null;
  }
  // Who wrote what, and which one is true, stay on the server until the reveal.
  if (g.phase === 'reveal') out.options = g.options.map((o, i) => ({ text: o.text, truth: !!o.truth, by: o.by, voters: Object.keys(g.votes).filter(id => g.votes[id] === i) }));
  return out;
}
