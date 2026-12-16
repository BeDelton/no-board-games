(window.Games ||= {}).imposter = (() => {
const CLOSED = 'Hold to reveal';
let held = false, seen = null;

function rules(s, off) {
  const box = (k, t) => `<label>${t}<input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''} ${off}></label>`;
  return `<label>Imposters<input type="number" min="1" max="5" data-s="imposters" value="${s.imposters}" ${off}></label>
  ${box('hint', 'Give imposters a hint')}${box('starter', 'Random starter')}${box('order', 'Random order')}${box('online', 'Online voting')}${box('tutorial', 'Show tutorial')}
  <h2>Word categories</h2>${box('food', 'Food')}${box('animals', 'Animals')}${box('places', 'Places')}${box('objects', 'Objects')}${box('activities', 'Activities')}`;
}

function play() {
  const { players, me, phase, order, starter } = S;
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone who left');
  const turns = order ? `<h2>Speaking order</h2><ol>${order.map(id => `<li>${name(id)}</li>`).join('')}</ol>` : starter ? `<h2>${name(starter)} starts</h2>` : '';
  const end = phase === 'reveal'
    ? `<h2>The word was ${esc(S.word)}</h2><p>Imposters: ${players.filter(p => p.imposter).map(p => esc(p.name)).join(', ')}</p>${me.host ? '<button class="go" data-a="lobby">Play again</button>' : ''}`
    : (S.settings.online ? ballot() : '') + (me.host ? `<button ${S.settings.online ? '' : 'class="go"'} data-a="force">${S.settings.online ? 'End game and reveal' : 'Reveal imposters'}</button>` : '');
  // The closed box is identical for everyone, and its size never changes.
  return `<h1>Imposter</h1><button id="word" style="height:11rem;text-align:center;font-size:1.4rem;white-space:pre-line;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;border-color:var(--accent)">${held ? secret() : CLOSED}</button>
  ${turns}${end}<button data-a="leave">Leave game</button>`;
}

// The same table of dots and lock-in button as Mafia's day vote.
function ballot() {
  const { players, me, candidates, waiting } = S, n = players.length, mine = players.findIndex(p => p.id === me.id);
  const sel = me.pick || chosen;
  const seats = players.map((p, k) => {
    const a = Math.PI / 2 + (k - mine) * 2 * Math.PI / n, r = n > 10 ? 42 : 32;
    const open = me.alive && !me.pick && p.alive && (!candidates || candidates.includes(p.id));
    const voted = p.alive && !waiting.includes(p.id);
    return `<button class="seat ${p.alive ? '' : 'dead'} ${voted ? 'voted' : ''}" style="left:${50 + r * Math.cos(a)}%;top:${50 + r * Math.sin(a)}%" data-pick="${p.id}" aria-pressed="${sel === p.id}" ${open ? '' : 'disabled'}><span>${voted ? '✓ ' : ''}${esc(p.name)}</span><i></i><span>${p.id === me.id ? 'you' : '&nbsp;'}</span></button>`;
  }).join('');
  return `<h2>${!me.alive ? 'You are out. Watch quietly.' : candidates ? 'Tie. Vote again between the tied players' : 'Talk it out, then vote'}</h2>
  <div class="circle ${n > 10 ? 'many' : ''}">${seats}</div>
  ${me.alive ? `<button class="go" data-a="pick" ${me.pick || !chosen ? 'disabled' : ''}>${me.pick ? 'Vote locked' : 'Lock in vote'}</button>` : ''}
  ${me.host ? '<button data-a="tally">Count votes now (if someone is away)</button>' : ''}`;
}

// Tutorial wording follows the rules the host chose.
const box = (a, b) => `<div class="tbox"><span>${a}</span><span style="color:${b.includes('Imposter') ? 'var(--blood)' : 'inherit'}">${b}</span></div>`;
function scenes() {
  const s = S.settings;
  const who = s.order ? 'The app shows a random speaking order.' : s.starter ? 'The app picks who starts.' : 'Decide who starts.';
  return [
    [box('Hold to reveal', 'Category: Food\nPizza'), 'Everyone gets the same secret word, except the imposter. Hold your box to peek, then let go. Everyone also sees the category.'],
    [box('Hold to reveal', 'Category: Food\nImposter' + (s.hint ? '\nHint: Delivery' : '')), 'If you are the imposter, your box says Imposter instead of the word' + (s.hint ? ', plus a small hint about it' : '') + '. Nobody else can see yours.'],
    ['deal', `Take turns giving a short clue about the word without saying it. ${who} The imposter has to bluff and blend in, and everyone else tries to spot who does not know the word.`],
    s.online
      ? ['vote', 'Then everyone votes on who the imposter is. Vote out a player who is not an imposter and the imposters win. Vote out every imposter and you win. A tie means a revote between the tied players.']
      : ['vote', 'When you are ready, vote out loud. Then the host taps Reveal imposters to show the word and who the imposters were.']
  ];
}
function onTurn() {
  endCut(); endTutorial();
  if (!S.event && S.phase === 'play' && S.settings.tutorial) return tutorial(scenes(), () => {});
  const ev = S.event, fresh = ev && ev.id !== seen;
  seen = ev?.id || null;
  if (!fresh) return;
  const impsWon = S.winner === 'imposters';
  voteScene(ev, { none: "It's a tie. Vote again", role: ev.role && (ev.role === 'imposter' ? 'They were an imposter' : 'They were not an imposter') }, () => {
    if (S.winner) winScene({ won: p => p.imposter === impsWon, cls: impsWon ? 'red' : 'gold', title: impsWon ? 'The imposters win' : 'The crew wins' });
  });
}

// Category on top for everyone, then the word or a red "Imposter".
const secret = () => `Category: ${esc(S.category[0].toUpperCase() + S.category.slice(1))}\n` + (S.me.imposter
  ? '<strong style="color:var(--blood)">Imposter</strong>' + (S.me.hint ? '\nHint: ' + esc(S.me.hint) : '')
  : `<strong>${esc(S.me.word)}</strong>`);
const set = (el, open) => { held = open; if (el) el.innerHTML = open ? secret() : CLOSED; };
const isKey = e => e.target.id === 'word' && (e.key === ' ' || e.key === 'Enter');
document.addEventListener('pointerdown', e => { if (e.target.id === 'word') set(e.target, true); });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => set($('#word'), false)));
document.addEventListener('keydown', e => { if (isKey(e)) set(e.target, true); });
document.addEventListener('keyup', e => { if (e.target.id === 'word') set(e.target, false); });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('#word')) e.preventDefault(); });

return { name: 'Imposter', min: 3, blurb: 'Everyone knows a secret word except the imposter. Give clues and work out who is bluffing.', rules, play, onTurn };
})();
