import { randomInt } from 'node:crypto';
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };
const PICK_MS = 30000, GRACE = 3000, STING = 1500, SLIDE_MS = 2000, SCORES_MS = 10000;

// [question, real answer, kind of answer, two house lies used when players write too few]
export const QUESTIONS = [
  ['A group of flamingos is called a ___.', 'flamboyance', 'one word', 'parade', 'blush'],
  ['The plastic tip on a shoelace is called an ___.', 'aglet', 'one word', 'ombril', 'eyelin'],
  ['Scotland’s national animal is the ___.', 'unicorn', 'an animal', 'puffin', 'red stag'],
  ['Wombat droppings are shaped like ___.', 'cubes', 'plural thing', 'stars', 'spirals'],
  ['In 1932, the Australian military went to “war” against ___.', 'emus', 'plural animal', 'rabbits', 'cane toads'],
  ['The dot over a lowercase i is called a ___.', 'tittle', 'one word', 'pip', 'mote'],
  ['The first product ever scanned with a supermarket barcode was a pack of ___.', 'chewing gum', 'a thing', 'batteries', 'crackers'],
  ['Before video games, Nintendo was founded to make ___.', 'playing cards', 'plural thing', 'paper fans', 'rice cookers'],
  ['The pleasant smell of rain on dry ground is called ___.', 'petrichor', 'one word', 'ozonia', 'dewmist'],
  ['A group of owls is called a ___.', 'parliament', 'one word', 'council', 'whisper'],
  ['A baby pigeon is called a ___.', 'squab', 'one word', 'pidge', 'coolet'],
  ['The metal band holding a pencil’s eraser is called a ___.', 'ferrule', 'one word', 'crimp', 'gasket'],
  ['The smooth spot between your eyebrows is called the ___.', 'glabella', 'one word', 'mesa', 'frontlet'],
  ['Sea otters sometimes hold ___ while they sleep.', 'hands', 'plural thing', 'rocks', 'clams'],
  ['A shrimp’s heart is located in its ___.', 'head', 'body part', 'tail', 'antenna'],
  ['Bubble Wrap was first meant to be sold as ___.', 'wallpaper', 'a material', 'insoles', 'swim floats'],
  ['Butterflies taste with their ___.', 'feet', 'body parts', 'wings', 'eyelids'],
  ['The # symbol is also called an ___.', 'octothorpe', 'one word', 'hexaline', 'quadrille'],
  ['A group of porcupines is called a ___.', 'prickle', 'one word', 'bristle', 'quiver'],
  ['A group of jellyfish is called a ___.', 'smack', 'one word', 'wobble', 'pulse'],
  ['A group of rhinos is called a ___.', 'crash', 'one word', 'stomp', 'charge'],
  ['A group of ferrets is called a ___.', 'business', 'one word', 'scramble', 'noodle'],
  ['A group of giraffes is called a ___.', 'tower', 'one word', 'stretch', 'ladder'],
  ['A group of pandas is called an ___.', 'embarrassment', 'one word', 'armful', 'amble'],
  ['A group of lemurs is called a ___.', 'conspiracy', 'one word', 'chorus', 'leap'],
  ['A group of apes is called a ___.', 'shrewdness', 'one word', 'huddle', 'rumpus'],
  ['A group of hippos is called a ___.', 'bloat', 'one word', 'wallow', 'bulge'],
  ['A baby oyster is called a ___.', 'spat', 'one word', 'pip', 'nacre'],
  ['A baby echidna is called a ___.', 'puggle', 'one word', 'nubbin', 'spinelet'],
  ['A baby hare is called a ___.', 'leveret', 'one word', 'harelet', 'bunling'],
  ['A baby swan is called a ___.', 'cygnet', 'one word', 'swanling', 'gosset'],
  ['A baby eel is called an ___.', 'elver', 'one word', 'eelet', 'wriggler'],
  ['A baby llama is called a ___.', 'cria', 'one word', 'llamito', 'foalet'],
  ['An octopus has this many hearts: ___.', 'three', 'a number', 'two', 'five'],
  ['Octopus blood is the color ___.', 'blue', 'a color', 'green', 'yellow'],
  ['Under its fur, a polar bear’s skin is ___.', 'black', 'a color', 'pink', 'blue'],
  ['Koalas have ___ much like human ones.', 'fingerprints', 'plural thing', 'eyebrows', 'dimples'],
  ['Gentoo penguins court each other by offering ___.', 'pebbles', 'plural thing', 'feathers', 'fish heads'],
  ['Frogs use their ___ to help swallow food.', 'eyes', 'body parts', 'knees', 'ears'],
  ['Horses are physically unable to ___.', 'vomit', 'an action', 'yawn', 'burp'],
  ['Some sea cucumbers breathe through their ___.', 'bottoms', 'body part', 'skin flaps', 'tentacles'],
  ['Wood frogs can survive winter by partly ___.', 'freezing', 'an action', 'melting', 'shrinking'],
  ['Cats cannot taste ___.', 'sweetness', 'one word', 'salt', 'bitterness'],
  ['A narwhal’s long tusk is really a ___.', 'tooth', 'body part', 'horn', 'whisker'],
  ['In winter, a reindeer’s eyes turn from gold to ___.', 'blue', 'a color', 'red', 'silver'],
  ['Hummingbirds are famous for being able to fly ___.', 'backwards', 'one word', 'upside down', 'asleep'],
  ['Elephants are unable to ___.', 'jump', 'an action', 'swim', 'kneel'],
  ['Oxford University is older than the ___ Empire.', 'aztec', 'one word', 'ottoman', 'mughal'],
  ['Cleopatra lived closer to the Moon landing than to the building of the ___.', 'great pyramid', 'a landmark', 'sphinx', 'stonehenge'],
  ['In the 1830s, ___ was sold as medicine.', 'ketchup', 'a food', 'mustard', 'gravy'],
  ['Play-Doh started out as a cleaner for ___.', 'wallpaper', 'a thing', 'carpets', 'windows'],
  ['Before orange ones took over, many carrots were ___.', 'purple', 'a color', 'blue', 'pink'],
  ['The early Olympics of the 1900s once included ___ as a sport.', 'tug of war', 'an activity', 'pillow fighting', 'sack racing'],
  ['The shortest recorded war was between Britain and ___.', 'zanzibar', 'a place', 'malta', 'tonga'],
  ['The first item sold on eBay was a broken ___.', 'laser pointer', 'a thing', 'fax machine', 'toaster'],
  ['The first famous webcam was set up to watch a ___.', 'coffee pot', 'a thing', 'fish tank', 'vending machine'],
  ['In 1947, engineers taped a real ___ into a computer log as a “bug.”', 'moth', 'an animal', 'beetle', 'cockroach'],
  ['Google’s search engine was first called ___.', 'backrub', 'one word', 'webcrumb', 'lookabout'],
  ['In Italy, the @ symbol is nicknamed the ___.', 'snail', 'an animal', 'curl', 'cinnamon bun'],
  ['In Victorian prisons, ___ were used as punishment.', 'treadmills', 'plural thing', 'bagpipes', 'jigsaws'],
  ['The cotton candy machine was co-invented by a ___.', 'dentist', 'a job', 'clown', 'baker'],
  ['Fortune cookies trace back to ___.', 'japan', 'a country', 'china', 'italy'],
  ['The Caesar salad was invented in ___.', 'mexico', 'a country', 'italy', 'greece'],
  ['Hawaiian pizza was invented in ___.', 'canada', 'a country', 'australia', 'brazil'],
  ['Botanically speaking, bananas are ___.', 'berries', 'plural thing', 'nuts', 'vegetables'],
  ['Vanilla comes from a type of ___.', 'orchid', 'a plant', 'cactus', 'lily'],
  ['Saffron comes from a type of ___ flower.', 'crocus', 'one word', 'tulip', 'poppy'],
  ['Apples belong to the ___ family.', 'rose', 'a plant', 'fig', 'melon'],
  ['On Venus, a day is longer than its ___.', 'year', 'one word', 'month', 'winter'],
  ['In a big enough bathtub, the planet ___ would float.', 'saturn', 'a planet', 'mars', 'neptune'],
  ['Sunsets on Mars look ___.', 'blue', 'a color', 'green', 'purple'],
  ['The hardest substance in the human body is tooth ___.', 'enamel', 'one word', 'dentin', 'cement'],
  ['The groove between your nose and upper lip is the ___.', 'philtrum', 'one word', 'divot', 'rimula'],
  ['The pale half-moon on a fingernail is called the ___.', 'lunula', 'one word', 'crescet', 'selene'],
  ['The space between your thumb and forefinger is the ___.', 'purlicue', 'one word', 'thenlet', 'crotchet'],
  ['The word for stomach rumbling is ___.', 'borborygmus', 'one word', 'gastrumble', 'murmuria'],
  ['The dent in the bottom of a wine bottle is called a ___.', 'punt', 'one word', 'dimple', 'well'],
  ['A fancy holder for a hot cup is called a ___.', 'zarf', 'one word', 'cosset', 'trivet'],
  ['The colors you see when rubbing closed eyes are called ___.', 'phosphenes', 'one word', 'flickets', 'luminals'],
  ['The punctuation mark mixing ? and ! is the ___.', 'interrobang', 'one word', 'quexclaim', 'shockmark'],
  ['Iceland is famous for having no native ___.', 'mosquitoes', 'plural animal', 'squirrels', 'pigeons'],
  ['Finland hosts the world championship of ___ carrying.', 'wife', 'one word', 'log', 'cheese'],
  ['The only national flag that is not a rectangle or square belongs to ___.', 'nepal', 'a country', 'bhutan', 'qatar'],
  ['In Gloucestershire, England, people chase a rolling ___ down a steep hill.', 'cheese', 'a food', 'pumpkin', 'pie'],
  ['Scientists have found that wombat fur can glow under ___ light.', 'ultraviolet', 'one word', 'infrared', 'candle'],
  ['Ancient Romans often cleaned up after using the toilet with a ___ on a stick.', 'sponge', 'a thing', 'fig leaf', 'wool tuft'],
  ['A group of ravens is sometimes called an ___.', 'unkindness', 'one word', 'omen', 'ambush'],
  ['The fear of the number 13 is called ___.', 'triskaidekaphobia', 'one word', 'tredecaphobia', 'numerophobia'],
  ['The little loop on the back of a dress shirt is called a ___ loop.', 'locker', 'one word', 'butler', 'tailor'],
  ['The plastic table in the middle of a pizza box is called a pizza ___.', 'saver', 'one word', 'stool', 'tripod'],
  ['The bumps on the outside of a raspberry are called ___.', 'drupelets', 'one word', 'berrylets', 'nodules'],
  ['In 1919, a deadly flood of ___ swept through Boston.', 'molasses', 'a food', 'beer', 'syrup'],
  ['The dance plague of 1518 took place in the city of ___.', 'strasbourg', 'a place', 'vienna', 'bruges'],
  ['Napoleon was once attacked by a horde of ___ during a hunt.', 'rabbits', 'plural animal', 'geese', 'squirrels'],
  ['The Great Stink of 1858 struck the city of ___.', 'london', 'a place', 'paris', 'chicago'],
  ['Astronauts grow slightly ___ while in space.', 'taller', 'one word', 'hairier', 'heavier'],
  ['The Hawaiian alphabet has only this many letters: ___.', 'thirteen', 'a number', 'nine', 'eighteen'],
  ['A starfish can push its ___ outside its body to eat.', 'stomach', 'body part', 'teeth', 'tongue'],
  ['Male platypuses have venomous spurs on their ___.', 'back legs', 'body parts', 'tails', 'bills'],
  ['The mantis shrimp is famous for its extremely fast ___.', 'punch', 'one word', 'sneeze', 'blink'],
  ['Crows can remember human ___.', 'faces', 'plural thing', 'birthdays', 'names'],
  ['Prairie dogs greet each other with what looks like a ___.', 'kiss', 'an action', 'handshake', 'bow'],
  ['The national animal of Canada is the ___.', 'beaver', 'an animal', 'moose', 'loon'],
  ['The first food eaten by a NASA astronaut in orbit was ___.', 'applesauce', 'a food', 'peanut butter', 'beef jerky']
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
  let deck = (g.taleDeck || []).filter(i => i < QUESTIONS.length);
  if (deck.length < g.settings.rounds) deck = [...deck, ...shuffle(QUESTIONS.map((_, i) => i).filter(i => !deck.includes(i)))];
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
