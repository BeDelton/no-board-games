import { randomInt } from 'node:crypto';
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };
const PAIRS = 'Hot/Cold,Cheap/Expensive,Quiet/Loud,Boring/Exciting,Healthy/Unhealthy,Useless/Useful,Scary/Cute,Old/New,Soft/Hard,Underrated/Overrated,Casual/Fancy,Easy/Difficult,Common/Rare,Bad gift/Great gift,Slow/Fast,Smells bad/Smells great,Childish/Grown-up,Safe/Dangerous,Small talk/Deep talk,Snack/Meal,Weird/Normal,Forgettable/Memorable,Relaxing/Stressful,Villain/Hero,Bad movie/Great movie,Bad smell/Good smell,Ugly/Beautiful,Weak/Strong,Small/Big,Short/Long,Light/Heavy,Dry/Wet,Dirty/Clean,Sad/Happy,Calm/Angry,Shy/Outgoing,Lazy/Hardworking,Dumb/Smart,Rude/Polite,Modern/Traditional,Natural/Artificial,Fragile/Durable,Temporary/Permanent,Optional/Essential,Unknown/Famous,Niche/Mainstream,Trashy/Classy,Sweet/Savory,Mild/Spicy,Crunchy/Mushy,Breakfast food/Dinner food,Summer/Winter,Indoor/Outdoor,City/Countryside,Introvert activity/Extrovert activity,Round/Pointy,Smooth/Rough,Hard to spell/Easy to spell,Fun chore/Awful chore,Bad pet/Great pet,Bad superpower/Great superpower,Bad first date/Great first date,Waste of money/Worth every penny,Guilty pleasure/Proud hobby,Low effort/High effort,Low stakes/High stakes,Unpopular/Popular,Nerdy/Cool,Silly/Serious,Feels illegal/Totally fine,Needs skill/Needs luck,Gets worse with age/Gets better with age,Better hot/Better cold,For kids/For adults,Sport/Not a sport,Sandwich/Not a sandwich,Good song/Skip it,Unimportant/Important,Quick to learn/Takes a lifetime,Smelly job/Dream job,Messy/Tidy,Flexible/Strict,Quiet place/Chaotic place,Bad advice/Good advice,Boring animal/Amazing animal,Useless in an apocalypse/Essential in an apocalypse,Cheap date/Fancy date,Morning person/Night owl,Comfortable/Itchy,Least favorite day/Favorite day,Could survive it/Would not survive,Old-fashioned name/Trendy name,Bad topping/Great topping,Tastes like nothing/Full of flavor,Barely a problem/Total disaster,Easy to hide/Impossible to hide,Better alone/Better with friends,Mainly for looks/Mainly practical,Peaceful/Terrifying,Ordinary/Magical'.split(',');
const WRITE_MS = 5 * 60 * 1000;
const INTERMISSION_MS = 10000;

export const defaults = () => ({ solo: false, tutorial: true, prompts: 3 });
export const clean = s => ({ solo: !!Number(s.solo), tutorial: !!s.tutorial, prompts: Math.min(6, Math.max(1, Math.floor(Number(s.prompts)) || 3)) });

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Target and guesses run from 0 to 100. The 4 band always fits; 2 and 3 can run off an end.
const present = g => g.players.filter(p => !p.left);
const points = (guess, target) => { const d = Math.abs(guess - target); return d <= 2.5 ? 4 : d <= 7 ? 3 : d <= 11.5 ? 2 : 0; };

export function start(g) {
  if (g.players.length < 2) fail('You need at least 2 players.');
  // The room keeps its place in the deck, so pairs do not repeat until all have been used.
  let deck = g.pairDeck || [];
  const boards = [];
  g.players.forEach(p => {
    for (let i = 0; i < (g.settings.prompts || 3); i++) {
      if (!deck.length) deck = shuffle([...PAIRS]);
      const [left, right] = deck.pop().split('/');
      boards.push({ id: p.id + i, owner: p.id, left, right, target: 3 + randomInt(95), hint: '' });
    }
    p.score = 0; p.hintPts = 0; p.guessPts = 0;
  });
  g.pairDeck = deck;
  Object.assign(g, { phase: 'write', round: (g.round || 0) + 1, log: [], boards, submitted: {}, writeWarning: null, deadline: Date.now() + WRITE_MS + (g.settings.tutorial ? 30000 : 0), queue: [], team: 0 });
}

function middlePositions(g, index) {
  const owner = g.queue[index]?.owner;
  return Object.fromEntries(present(g).filter(p => p.id !== owner).map(p => [p.id, 50]));
}
function open(g) {
  Object.assign(g, { phase: 'guess', index: 0, dial: 50, guesses: {}, live: middlePositions(g, 0), result: null, round: g.round + 1 });
}
function finishWriting(g) {
  g.queue = shuffle(g.boards.filter(b => b.hint));
  if (g.queue.length) {
    g.writeWarning = null;
    open(g);
  } else {
    // Do not turn a missed/late submission into an instant game over.
    // Re-open writing so the group can add at least one hint.
    g.submitted = {};
    g.writeWarning = 'No hints came through. Add your hints and submit again.';
    g.deadline = Date.now() + WRITE_MS;
  }
}
function reveal(g) {
  if (g.phase !== 'guess' || g.result) return;
  const b = g.queue[g.index], writer = g.players.find(p => p.id === b.owner);
  if (!g.settings.solo) {
    const pts = points(g.dial, b.target);
    g.team += pts;
    // Who gets credit: the writer for the hint, everyone else for guessing it.
    if (writer) writer.hintPts = (writer.hintPts || 0) + pts;
    g.players.forEach(p => { if (p.id !== b.owner) p.guessPts = (p.guessPts || 0) + pts; });
    g.result = { pts };
    g.advanceAt = Date.now() + INTERMISSION_MS;
    return;
  }
  let bonus = 0;
  const rows = Object.entries(g.guesses).map(([id, at]) => {
    const pts = points(at, b.target), p = g.players.find(x => x.id === id);
    if (p) { p.score += pts; p.guessPts = (p.guessPts || 0) + pts; }
    bonus += pts === 4 ? 2 : pts ? 1 : 0;
    return { id, at, pts };
  });
  if (writer) { writer.score += bonus; writer.hintPts = (writer.hintPts || 0) + bonus; }
  g.result = { rows, bonus };
  g.advanceAt = Date.now() + INTERMISSION_MS;
}

function guesser(g, me, n) {
  if (g.phase !== 'guess' || g.result || n !== g.index) fail('That board is finished.');
  if (g.queue[g.index].owner === me.id) fail('You wrote this hint, so the others guess.');
}
const clamp = v => Math.min(100, Math.max(0, Number(v) || 0));

function advance(g) {
  if (g.index + 1 >= g.queue.length) return Object.assign(g, { phase: 'over', round: g.round + 1, advanceAt: null, advanceRemaining: null, paused: false });
  const index = g.index + 1;
  Object.assign(g, { index, dial: 50, guesses: {}, live: middlePositions(g, index), result: null, round: g.round + 1, advanceAt: null, advanceRemaining: null, paused: false });
}

// Stop waiting on someone who left.
export function depart(g, me) {
  const here = present(g);
  if (g.phase === 'write' && here.length && here.every(p => g.submitted[p.id])) finishWriting(g);
  if (g.phase === 'guess' && g.settings.solo && !g.result) {
    delete g.live[me.id];
    const writer = g.queue[g.index].owner;
    if (Object.keys(g.guesses).length && here.every(p => p.id === writer || p.id in g.guesses)) reveal(g);
  }
}

export const actions = {
  // Everyone hands in all of their hints at once. A few seconds of grace lets a last-second auto-submit through.
  submit(g, me, { hints }) {
    if (g.submitted?.[me.id]) return; // a repeat tap or the timer auto-submit: nothing to do
    if (g.phase !== 'write' || Date.now() > g.deadline + 8000) fail('Writing time is over.');
    (Array.isArray(hints) ? hints : []).forEach(h => {
      const b = g.boards.find(x => x.id === h?.id && x.owner === me.id);
      if (b) b.hint = String(h.text || '').trim().slice(0, 60);
    });
    g.submitted[me.id] = true;
    if (present(g).every(p => g.submitted[p.id])) finishWriting(g);
  },
  // A few seconds of grace after the timer lets everyone's automatic last-second submit arrive first.
  tick(g) {
    if (g.phase === 'write' && Date.now() >= g.deadline + 8500) finishWriting(g);
    if (g.phase === 'guess' && g.result && !g.paused && g.advanceAt && Date.now() >= g.advanceAt) advance(g);
  },
  force(g) {
    if (g.phase !== 'write') return;
    if (!g.boards.some(b => b.hint)) fail('No hints have been submitted yet. Submit your hints before ending the writing phase.');
    finishWriting(g);
  },
  move(g, me, { at, n }) {
    guesser(g, me, n);
    if (!g.settings.solo) g.dial = clamp(at);
    else if (!(me.id in g.guesses)) g.live[me.id] = clamp(at);
  },
  lock(g, me, { at, n }) {
    guesser(g, me, n);
    if (!g.settings.solo) { g.dial = clamp(at); return reveal(g); }
    if (me.id in g.guesses) return; // A locked solo guess cannot be changed by a repeat request.
    g.guesses[me.id] = clamp(at);
    const writer = g.queue[g.index].owner;
    if (present(g).every(p => p.id === writer || p.id in g.guesses)) reveal(g);
  },
  tally(g) { reveal(g); },
  pause(g, me) {
    if (g.host !== me.id) fail('Only the host can do that.');
    if (g.phase !== 'guess' || !g.result) return;
    if (g.paused) { g.advanceAt = Date.now() + Math.max(0, g.advanceRemaining || 0); g.advanceRemaining = null; g.paused = false; }
    else if (g.advanceAt) { g.advanceRemaining = Math.max(0, g.advanceAt - Date.now()); g.advanceAt = null; g.paused = true; }
  },
  next(g, me) {
    if (g.host !== me.id) fail('Only the host can do that.');
    if (g.phase === 'guess' && g.result) advance(g);
  }
};

// Targets stay on the server until the writer or a reveal is allowed to see them.
export function view(g, me) {
  const out = {
    phase: g.phase, round: g.round, settings: g.settings, me: { id: me.id, host: g.host === me.id },
    players: g.players.map(p => ({ id: p.id, name: p.name, host: p.id === g.host, score: p.score || 0, hintPts: p.hintPts || 0, guessPts: p.guessPts || 0 }))
  };
  if (g.phase === 'write') {
    // Others' progress is only sent once you have submitted, so your typing is never redrawn.
    const done = !!g.submitted[me.id];
    Object.assign(out, { deadline: g.deadline, boards: g.boards.filter(b => b.owner === me.id), submitted: done, waiting: done ? present(g).filter(p => !g.submitted[p.id]).map(p => p.id) : null });
  }
  if (g.phase === 'guess') {
    const b = g.queue[g.index];
    Object.assign(out, {
      advanceAt: g.advanceAt || null, advanceRemaining: g.advanceRemaining ?? null, paused: !!g.paused, index: g.index, total: g.queue.length, team: g.team, dial: g.settings.solo ? null : g.dial,
      board: { ...b, target: g.result || b.owner === me.id ? b.target : null },
      locked: g.guesses[me.id] ?? null, live: g.settings.solo && b.owner === me.id ? { ...g.live, ...g.guesses } : null, result: g.result
    });
  }
  if (g.phase === 'over') {
    out.team = g.team; out.max = g.queue.length * 4;
    out.players.forEach(p => { p.max = g.queue.reduce((t, b) => t + (b.owner === p.id && g.settings.solo ? 2 * (g.players.length - 1) : 4), 0); });
  }
  return out;
}
