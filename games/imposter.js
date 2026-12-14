import { randomInt } from 'node:crypto';

const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };

// category: "Word:Hint" pairs
const WORDS = {
  food: 'Pizza:Delivery,Sushi:Raw,Pancake:Flip,Popcorn:Movies,Taco:Fold,Honey:Sticky,Watermelon:Seeds,Soup:Spoon,Chocolate:Gift,Pickle:Jar,Waffle:Squares,Lemon:Sour',
  animals: 'Penguin:Formal,Giraffe:Tall,Shark:Teeth,Owl:Night,Kangaroo:Pocket,Elephant:Memory,Bee:Buzz,Octopus:Arms,Sloth:Slow,Camel:Desert,Frog:Jump,Bat:Upside',
  places: 'Library:Quiet,Airport:Waiting,Beach:Sand,Hospital:White,Casino:Luck,Museum:Old,Farm:Early,Gym:Sweat,Cinema:Dark,Zoo:Cages,School:Bell,Castle:Stone',
  objects: 'Umbrella:Forecast,Mirror:Copy,Candle:Wax,Ladder:Climb,Backpack:Straps,Clock:Hands,Scissors:Pair,Pillow:Soft,Key:Turn,Camera:Memory,Toothbrush:Morning,Balloon:Party',
  activities: 'Camping:Tent,Bowling:Lane,Fishing:Patience,Painting:Color,Karaoke:Microphone,Skiing:Cold,Gardening:Dirt,Surfing:Balance,Baking:Oven,Chess:Quiet,Dancing:Rhythm,Hiking:Boots'
};
const FLAGS = [...Object.keys(WORDS), 'hint', 'starter', 'order'];

export const defaults = () => ({ imposters: 1, ...Object.fromEntries(FLAGS.map(k => [k, k !== 'order'])) });
export const clean = s => ({ imposters: Math.min(5, Math.max(1, Math.floor(Number(s.imposters)) || 1)), ...Object.fromEntries(FLAGS.map(k => [k, !!s[k]])) });

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function start(g) {
  const s = g.settings, n = g.players.length;
  if (n < 3) fail('You need at least 3 players.');
  if (s.imposters * 2 >= n) fail('Too many imposters for this many players.');
  const cats = Object.keys(WORDS).filter(k => s[k]);
  if (!cats.length) fail('Pick at least one word category.');
  const category = cats[randomInt(cats.length)];
  const list = WORDS[category].split(',');
  const [word, hint] = list[randomInt(list.length)].split(':');
  const ids = shuffle(g.players.map(p => p.id));
  const imposters = shuffle(ids).slice(0, s.imposters);
  g.players.forEach(p => Object.assign(p, { alive: true, role: imposters.includes(p.id) ? 'imposter' : 'crew' }));
  Object.assign(g, { category, phase: 'play', round: (g.round || 0) + 1, log: [], word, hint, order: s.order ? ids : null, starter: s.starter ? ids[0] : null });
}

export const actions = {
  force(g) { if (g.phase === 'play') g.phase = 'reveal'; }
};

// Imposters are never sent the word.
export function view(g, me) {
  const playing = g.phase !== 'lobby', over = g.phase === 'reveal', imposter = me.role === 'imposter';
  return {
    phase: g.phase, round: g.round, settings: g.settings,
    category: playing ? g.category : null,
    me: { id: me.id, host: g.host === me.id, imposter: playing && imposter, word: playing && !imposter ? g.word : null, hint: playing && imposter && g.settings.hint ? g.hint : null },
    players: g.players.map(p => ({ id: p.id, name: p.name, host: p.id === g.host, imposter: over && p.role === 'imposter' })),
    word: over ? g.word : null,
    starter: playing ? g.starter : null,
    order: playing ? g.order : null
  };
}
