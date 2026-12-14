(window.Games ||= {}).imposter = (() => {
const CLOSED = 'Hold to reveal';

function rules(s, off) {
  const box = (k, t) => `<label>${t}<input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''} ${off}></label>`;
  return `<label>Imposters<input type="number" min="1" max="5" data-s="imposters" value="${s.imposters}" ${off}></label>
  ${box('hint', 'Give imposters a hint')}${box('starter', 'Random starter')}${box('order', 'Random order')}
  <h2>Word categories</h2>${box('food', 'Food')}${box('animals', 'Animals')}${box('places', 'Places')}${box('objects', 'Objects')}${box('activities', 'Activities')}`;
}

function play() {
  const { players, me, phase, order, starter } = S;
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone who left');
  const turns = order ? `<h2>Speaking order</h2><ol>${order.map(id => `<li>${name(id)}</li>`).join('')}</ol>` : starter ? `<h2>${name(starter)} starts</h2>` : '';
  const end = phase === 'reveal'
    ? `<h2>The word was ${esc(S.word)}</h2><p>Imposters: ${players.filter(p => p.imposter).map(p => esc(p.name)).join(', ')}</p>${me.host ? '<button class="go" data-a="lobby">Play again</button>' : ''}`
    : me.host ? '<button class="go" data-a="force">Reveal imposters</button>' : '';
  // The closed box is identical for everyone, and its size never changes.
  return `<h1>Imposter</h1><button id="word" style="height:11rem;text-align:center;font-size:1.4rem;white-space:pre-line;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;border-color:var(--accent)">${CLOSED}</button>
  ${turns}${end}<button data-a="leave">Leave game</button>`;
}

// Category on top for everyone, then the word or a red "Imposter".
const secret = () => `Category: ${esc(S.category[0].toUpperCase() + S.category.slice(1))}\n` + (S.me.imposter
  ? '<strong style="color:#ff5c6c">Imposter</strong>' + (S.me.hint ? '\nHint: ' + esc(S.me.hint) : '')
  : `<strong>${esc(S.me.word)}</strong>`);
const set = (el, open) => { if (el) el.innerHTML = open ? secret() : CLOSED; };
const isKey = e => e.target.id === 'word' && (e.key === ' ' || e.key === 'Enter');
document.addEventListener('pointerdown', e => { if (e.target.id === 'word') set(e.target, true); });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => set($('#word'), false)));
document.addEventListener('keydown', e => { if (isKey(e)) set(e.target, true); });
document.addEventListener('keyup', e => { if (e.target.id === 'word') set(e.target, false); });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('#word')) e.preventDefault(); });

return { name: 'Imposter', rules, play, onTurn() {} };
})();
