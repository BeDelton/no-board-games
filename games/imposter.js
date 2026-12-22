import { randomInt } from 'node:crypto';

const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };

// category: "Word:Hint" pairs
const WORDS = {
  food: 'Pizza:Delivery,Sushi:Raw,Pancake:Flip,Popcorn:Movies,Taco:Fold,Honey:Sticky,Watermelon:Seeds,Soup:Spoon,Chocolate:Gift,Pickle:Jar,Waffle:Squares,Lemon:Sour,Burger:Grill,Pasta:Boil,Donut:Hole,Cheese:Aged,Banana:Peel,Cookie:Jar,Salad:Toss,Bacon:Crispy,Avocado:Pit,Pretzel:Twist,Cereal:Bowl,Mango:Tropical,Burrito:Wrap,Cupcake:Frosting,Noodles:Slurp,Coconut:Shell,Pineapple:Crown,Bagel:Morning,Ketchup:Squeeze,Marshmallow:Campfire,Onion:Tears,Nachos:Share,Steak:Rare,Pie:Crust,Yogurt:Culture,Peanut:Allergy,Strawberry:Seeds,Lasagna:Layers,Omelette:Fold,Pudding:Wobble,Carrot:Crunch,Cinnamon:Spice,Lobster:Butter,Mushroom:Forest,Sandwich:Stack,Gravy:Pour,Peach:Fuzzy,Corn:Husk,Muffin:Top,Dumpling:Steam,Smoothie:Blend,Jelly:Spread,Churro:Dusted,Meatball:Round,Garlic:Breath,Cherry:Stem,Oatmeal:Warm',
  animals: 'Penguin:Formal,Giraffe:Tall,Shark:Teeth,Owl:Night,Kangaroo:Pocket,Elephant:Memory,Bee:Buzz,Octopus:Arms,Sloth:Slow,Camel:Desert,Frog:Jump,Bat:Upside,Lion:Mane,Dolphin:Smart,Koala:Sleepy,Snake:Slither,Horse:Saddle,Panda:Bamboo,Crab:Sideways,Parrot:Repeat,Turtle:Patient,Fox:Sly,Cow:Spots,Zebra:Stripes,Squirrel:Acorn,Whale:Huge,Spider:Web,Flamingo:Pink,Hedgehog:Spikes,Gorilla:Chest,Duck:Pond,Wolf:Pack,Jellyfish:Sting,Peacock:Show,Tiger:Stripes,Rabbit:Hop,Eagle:Sight,Monkey:Swing,Bear:Hibernate,Deer:Antlers,Seal:Clap,Ant:Colony,Butterfly:Change,Crocodile:Jaws,Rhino:Horn,Hippo:Mouth,Otter:Hands,Raccoon:Mask,Skunk:Smell,Snail:Shell,Swan:Graceful,Goat:Climb,Pig:Mud,Rooster:Alarm,Chameleon:Blend,Moose:Huge,Hamster:Wheel,Lizard:Sunbathe',
  places: 'Library:Quiet,Airport:Waiting,Beach:Sand,Hospital:White,Casino:Luck,Museum:Old,Farm:Early,Gym:Sweat,Cinema:Dark,Zoo:Cages,School:Bell,Castle:Stone,Bakery:Morning,Stadium:Crowd,Church:Bells,Prison:Bars,Theater:Curtain,Lighthouse:Guide,Island:Alone,Desert:Dry,Hotel:Keys,Market:Stalls,Aquarium:Glass,Laundromat:Spin,Barbershop:Chair,Volcano:Hot,Bank:Vault,Circus:Tent,Cave:Echo,Restaurant:Tip,Playground:Swing,Subway:Underground,Vineyard:Rows,Arcade:Tokens,Pharmacy:Counter,Park:Bench,Factory:Shifts,Harbor:Ropes,Temple:Calm,Mall:Escalator,Office:Desk,Kitchen:Heat,Attic:Dust,Garage:Tools,Jungle:Humid,Mountain:Summit,Bridge:Crossing,Carnival:Prizes,Courthouse:Verdict,Spa:Robe,Diner:Booth,Cemetery:Quiet,Nursery:Naps,Warehouse:Boxes,Campsite:Stars,Ski Resort:Lift,Gas Station:Pump,Art Gallery:Frames,Bus Stop:Schedule',
  objects: 'Umbrella:Forecast,Mirror:Copy,Candle:Wax,Ladder:Climb,Backpack:Straps,Clock:Hands,Scissors:Pair,Pillow:Soft,Key:Turn,Camera:Memory,Toothbrush:Morning,Balloon:Party,Hammer:Nail,Glasses:Frames,Blanket:Cozy,Wallet:Fold,Toaster:Pop,Remote:Couch,Compass:Direction,Envelope:Seal,Magnet:Attract,Suitcase:Zipper,Broom:Sweep,Lamp:Shade,Kettle:Whistle,Stapler:Office,Flashlight:Battery,Kite:Wind,Anchor:Heavy,Comb:Teeth,Bucket:Handle,Headphones:Private,Zipper:Track,Thermometer:Fever,Phone:Ring,Chair:Sit,Fork:Prongs,Pencil:Sharpen,Door:Knock,Window:View,Shoe:Laces,Hat:Brim,Belt:Buckle,Ring:Promise,Drum:Beat,Guitar:Strings,Telescope:Distant,Helmet:Protect,Rope:Knot,Sponge:Soak,Vacuum:Noise,Doorbell:Visitor,Calendar:Dates,Backscratcher:Reach,Hanger:Closet,Funnel:Narrow,Whistle:Referee,Parachute:Fall,Thimble:Finger',
  activities: 'Camping:Tent,Bowling:Lane,Fishing:Patience,Painting:Color,Karaoke:Microphone,Skiing:Cold,Gardening:Dirt,Surfing:Balance,Baking:Oven,Chess:Quiet,Dancing:Rhythm,Hiking:Boots,Yoga:Stretch,Golf:Swing,Knitting:Yarn,Boxing:Gloves,Climbing:Grip,Archery:Aim,Swimming:Laps,Shopping:Bags,Reading:Pages,Driving:Road,Cycling:Helmet,Photography:Focus,Skating:Ice,Cooking:Recipe,Juggling:Balls,Sailing:Wind,Running:Pace,Sewing:Thread,Magic:Trick,Sledding:Hill,Sculpting:Clay,Birdwatching:Binoculars,Tennis:Racket,Soccer:Goal,Hunting:Quiet,Singing:Voice,Drawing:Sketch,Pottery:Wheel,Gaming:Controller,Skateboarding:Tricks,Kayaking:Paddle,Meditating:Breathe,Wrestling:Pin,Fencing:Mask,Snorkeling:Tube,Horseback Riding:Saddle,Stargazing:Night,Acting:Script,Cheerleading:Chant,Snowboarding:Powder,Scuba Diving:Tank,Darts:Bullseye,Billiards:Cue,Collecting:Shelf,Volunteering:Help,Mowing:Lawn,Babysitting:Bedtime'
};
const FLAGS = [...Object.keys(WORDS), 'hint', 'starter', 'order', 'online', 'tutorial'];

export const defaults = () => ({ imposters: 1, ...Object.fromEntries(FLAGS.map(k => [k, k !== 'order' && k !== 'online'])) });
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
  // No word comes up twice in a room until the chosen categories run out.
  const words = k => WORDS[k].split(',').map(x => x.split(':'));
  let used = g.usedWords || [];
  const unused = k => words(k).filter(([w]) => !used.includes(w));
  if (!cats.some(k => unused(k).length)) used = used.filter(w => !cats.some(k => words(k).some(x => x[0] === w)));
  const open = cats.filter(k => unused(k).length);
  const category = open[randomInt(open.length)];
  const list = unused(category);
  const [word, hint] = list[randomInt(list.length)];
  g.usedWords = [...used, word];
  const ids = shuffle(g.players.map(p => p.id));
  const imposters = shuffle(ids).slice(0, s.imposters);
  g.players.forEach(p => Object.assign(p, { alive: true, role: imposters.includes(p.id) ? 'imposter' : 'crew' }));
  Object.assign(g, { votes: 0, picks: {}, event: null, winner: null, candidates: null, category, phase: 'play', round: (g.round || 0) + 1, log: [], word, hint, order: s.order ? ids : null, starter: s.starter ? ids[0] : null });
}

const alive = g => g.players.filter(p => p.alive);

function tally(g) {
  const votes = {};
  alive(g).forEach(p => { const v = g.picks[p.id]; if (v) votes[v] = (votes[v] || 0) + 1; });
  const max = Math.max(0, ...Object.values(votes));
  if (!max) return;
  const top = Object.keys(votes).filter(id => votes[id] === max);
  const out = top.length === 1 ? g.players.find(p => p.id === top[0]) : null;
  g.candidates = out ? null : top; // a tie means everyone revotes between the tied players
  if (out) out.alive = false;
  g.event = { id: Date.now(), votes, out: out?.id || null, role: out?.role || null };
  g.picks = {};
  g.votes = (g.votes || 0) + 1;
  g.round++;
  // One wrong vote and the imposters win. A tie removes nobody.
  if (out && out.role !== 'imposter') g.winner = 'imposters';
  else if (!alive(g).some(p => p.role === 'imposter')) g.winner = 'crew';
  if (g.winner) g.phase = 'reveal';
}

export function depart(g, me) {
  if (g.phase !== 'play') return;
  me.alive = false;
  delete g.picks[me.id];
  for (const [id, target] of Object.entries(g.picks)) if (target === me.id) delete g.picks[id];
  if (g.candidates) {
    g.candidates = g.candidates.filter(id => id !== me.id);
    if (g.candidates.length < 2) g.candidates = null;
  }
  const left = alive(g);
  const winner = !left.some(p => p.role === 'imposter') ? 'crew' : !left.some(p => p.role === 'crew') ? 'imposters' : null;
  if (winner) Object.assign(g, { winner, phase: 'reveal', event: null, round: g.round + 1 });
  else if (g.settings.online && left.every(p => g.picks[p.id])) tally(g);
}

export const actions = {
  pick(g, me, { target, round, phase }) {
    if (!g.settings.online || g.phase !== 'play' || phase !== 'play' || round !== g.round) fail('That vote has ended.');
    if (!me.alive) fail('Eliminated players cannot vote.');
    if (g.picks[me.id]) fail('Your vote is already locked.');
    if (!alive(g).some(p => p.id === target) || (g.candidates && !g.candidates.includes(target))) fail('You cannot vote for that player.');
    g.picks[me.id] = target;
    if (alive(g).every(p => g.picks[p.id])) tally(g);
  },
  tally(g) { if (g.settings.online && g.phase === 'play') tally(g); },
  force(g) { if (g.phase === 'play') { g.phase = 'reveal'; g.event = null; } }
};

// Imposters are never sent the word.
export function view(g, me) {
  const playing = g.phase !== 'lobby', over = g.phase === 'reveal', imposter = me.role === 'imposter';
  return {
    phase: g.phase, round: g.round, settings: g.settings,
    category: playing ? g.category : null,
    winner: g.winner || null, votes: g.votes || 0, event: g.event || null, candidates: g.candidates || null,
    waiting: alive(g).filter(p => !g.picks?.[p.id]).map(p => p.id),
    me: { id: me.id, alive: me.alive, pick: g.picks?.[me.id] || null, host: g.host === me.id, imposter: playing && imposter, word: playing && !imposter ? g.word : null, hint: playing && imposter && g.settings.hint ? g.hint : null },
    players: g.players.map(p => ({ id: p.id, name: p.name, host: p.id === g.host, alive: p.alive, imposter: over && p.role === 'imposter' })),
    word: over ? g.word : null,
    starter: playing ? g.starter : null,
    order: playing ? g.order : null
  };
}
