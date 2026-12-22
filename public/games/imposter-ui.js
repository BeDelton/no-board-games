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
    ? (() => {
        const imposters = players.filter(p => p.imposter), crew = players.filter(p => !p.imposter);
        const roles = players.map(p => `<li><span class="name">${esc(p.name)}</span><b>${p.imposter ? 'Imposter' : 'Crew'}</b></li>`).join('');
        return `<section class="end-board"><p class="eyebrow">Imposter</p><h1>${S.winner === 'crew' ? 'Crew wins!' : 'Imposters win!'}</h1>
          <div class="end-champion">The word was “${esc(S.word)}”<small>${esc(S.category || 'Secret word')}</small></div>
          <div class="end-stats"><div class="end-stat"><b>${imposters.length}</b><span>Imposters</span></div><div class="end-stat"><b>${crew.length}</b><span>Crew</span></div>${S.votes ? `<div class="end-stat"><b>${S.votes}</b><span>${S.votes === 1 ? 'Voting round' : 'Voting rounds'}</span></div>` : ''}</div>
          <h2>Who was who</h2><ul class="roster">${roles}</ul>${me.host ? '<button class="go" data-a="lobby">Play again</button>' : '<p class="wait">Waiting for the host.</p>'}</section>`;
      })()
    : (S.settings.online ? ballot() : '') + (me.host ? `<button ${S.settings.online ? '' : 'class="go"'} data-a="force">${S.settings.online ? 'End game and reveal' : 'Reveal imposters'}</button>` : '');
  // The closed box is identical for everyone, and its size never changes.
  return `<h1>Imposter</h1><button id="word" style="height:11rem;text-align:center;font-size:1.4rem;white-space:pre-line;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;border-color:var(--accent)">${held ? secret() : CLOSED}</button>
  ${turns}${end}<button class="leave-link" data-a="leave">Leave game</button>`;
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
  const waitingNames = players.filter(p => waiting.includes(p.id)).map(p => esc(p.name));
  const status = waiting.length
    ? `<div class="imp-vote-status" role="status" style="display:flex;flex-direction:column;gap:.15rem;align-items:center;text-align:center;margin:.65rem 0;padding:.65rem .8rem;border:var(--line);border-radius:.8rem;background:var(--panel)"><b>Waiting for ${waiting.length} ${waiting.length === 1 ? 'vote' : 'votes'}</b><span style="font-size:.82rem;overflow-wrap:anywhere">${waitingNames.join(' · ')}</span></div>`
    : '<div class="imp-vote-status ready" role="status" style="display:flex;flex-direction:column;gap:.15rem;align-items:center;text-align:center;margin:.65rem 0;padding:.65rem .8rem;border:var(--line);border-radius:.8rem;background:#bfe3c9"><b>All votes are in</b><span>Revealing the result…</span></div>';
  return `<h2>${!me.alive ? 'You are out. Watch quietly.' : candidates ? 'Tie. Vote again between the tied players' : 'Talk it out, then vote'}</h2>
  <div class="circle ${n > 10 ? 'many' : ''}">${seats}</div>
  ${status}
  ${me.alive ? `<button class="go" data-a="pick" ${me.pick || !chosen ? 'disabled' : ''}>${me.pick ? 'Vote locked' : 'Lock in vote'}</button>` : ''}
  ${me.host ? '<button data-a="tally">Count votes now (if someone is away)</button>' : ''}`;
}

// Tutorial wording follows the rules the host chose.
const box = (a, b) => `<div class="tbox"><span>${a}</span><span style="color:${b.includes('Imposter') ? 'var(--blood)' : 'inherit'}">${b}</span></div>`;
function scenes() {
  const s = S.settings;
  const who = s.order ? 'The app shows a random speaking order, so just follow it.' : s.starter ? 'The app tells you who goes first.' : 'Decide who goes first.';
  const clue = w => `<span class="mp-chip" style="animation-delay:${w}s">${['Cheesy', 'Delivery', 'Round'][Math.round(w * 2)]}</span>`;
  return [
    ['deal', 'One secret word is picked. Everyone knows the word except the imposter. Everyone else is the crew. The crew must find the imposter. The imposter must avoid being found.', 'The big idea'],
    [box('Hold to reveal', 'Category: Food\nPizza'), 'Press and hold the big box on your screen to peek at your card. Let go to hide it. Everyone sees the category, and the crew also sees the secret word.', 'Step 1 · Look at your card'],
    [box('Hold to reveal', 'Category: Food\nImposter' + (s.hint ? '\nHint: Delivery' : '')), 'If your box says Imposter in red, you do not know the word. ' + (s.hint ? 'You get a small hint to help. ' : '') + 'Do not tell anyone, and bluff your way through.', 'If you are the imposter'],
    [`<div class="mp-vis"><div class="mp-row">${clue(0)}${clue(.5)}${clue(1)}</div></div>`, `Take turns saying one short clue about the word out loud. Never say the word itself. Crew: be clear enough that the crew knows you know it, but vague enough that the imposter cannot guess it. Imposter: listen and blend in. ${who}`, 'Step 2 · Give clues'],
    ['vote', s.online
      ? 'When you are ready, everyone taps the player they think is the imposter and locks in. If you vote out someone who is not the imposter, the imposters win. If you vote out every imposter, the crew wins. A tie means everyone votes again between the tied players.'
      : 'When you are ready, vote out loud on who you think the imposter is. Then the host taps "Reveal imposters" to show the word and who the imposters were.', 'Step 3 · Find the imposter']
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


const art = `<svg viewBox="0 0 160 100" aria-hidden="true"><path d="M18 44q62-30 124 0 4 30-24 30-20 0-38-14-18 14-38 14-28 0-24-30z" fill="#26201b"/><ellipse cx="55" cy="52" rx="14" ry="9" fill="#fffaf0"/><ellipse cx="105" cy="52" rx="14" ry="9" fill="#fffaf0"/><circle cx="58" cy="52" r="4.500" fill="#26201b"/><circle cx="102" cy="52" r="4.500" fill="#26201b"/><circle cx="132" cy="22" r="14" fill="#f2c14e" stroke="#26201b" stroke-width="3"/><text x="132" y="29" font-size="20" text-anchor="middle" font-family="Alfa Slab One,Georgia,serif" fill="#26201b">?</text></svg>`;
return { art, name: 'Imposter', min: 3, blurb: 'Everyone knows a secret word except the imposter. Give clues and work out who is bluffing.', rules, howto: scenes, play, onTurn };
})();
