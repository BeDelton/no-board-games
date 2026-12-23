window.Games.fakefacts = (() => {
let draft = '', since = 0, stingTimer;
const name = id => esc(S.players.find(p => p.id === id)?.name || 'Someone');
const left = () => Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000));
// Delays count from when the screen first appeared, so a redraw never restarts the show.
const at = s => `style="animation-delay:${(s - (Date.now() - since) / 1000).toFixed(2)}s"`;

function endSting() {
  clearTimeout(stingTimer);
  document.querySelector('.tt-sting')?.remove();
  document.documentElement.classList.remove('tt-on');
  document.querySelector('meta[name=theme-color]').content = '#f3ead9';
}
// A full screen between rounds. The page color changes with it so phone bars match.
function sting(title, sub, after) {
  endSting();
  const el = document.createElement('section');
  el.className = 'tt-sting';
  el.innerHTML = `<div class="tt-rays"></div><h1 role="status">${[...title].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h1><p>${sub}</p>`;
  document.documentElement.classList.add('tt-on');
  document.querySelector('meta[name=theme-color]').content = '#f3ead9';
  document.body.append(el);
  window.scrollTo(0, 0);
  stingTimer = setTimeout(() => { endSting(); after?.(); }, 1500);
}

const foot = () => `${S.me.host && S.phase !== 'reveal' ? '<button data-a="force">Move on (if someone is away)</button>' : ''}<button class="leave-link" data-a="leave">Leave game</button>`;
const chips = () => `<div class="tt-chips">${S.players.map(p => `<span class="${p.done ? 'in' : ''}">${p.done ? '✓ ' : ''}${esc(p.name)}</span>`).join('')}</div>`;
const board = (from = 0) => [...S.players].sort((a, b) => b.score - a.score).map((p, i) => `<li class="tt-pop" ${at(from + .1 + i * .05)}><span>${esc(p.name)}</span><b>${p.score}</b></li>`).join('');

function play() {
  const { phase, me, options, n, total } = S;
  if (phase === 'over') {
    const most = (k, title, unit) => { const max = Math.max(...S.players.map(p => p[k])); return max ? [[title, `${S.players.filter(p => p[k] === max).map(p => p.name).join(' & ')}: ${max} ${unit}`]] : []; };
    return `<h1 class="tt-pop">Final scores</h1><ol class="tt-board">${board()}</ol>
      ${[...most('fooled', 'Smoothest liar', 'fooled'), ...most('found', 'Truth hound', 'found')].map(([t, v], i) => `<p class="tt-q tt-pop" ${at(1.5 + i * .4)}><b>${t}</b><br>${esc(v)}</p>`).join('')}
      ${me.host ? '<button class="go" data-a="lobby">Play again</button>' : '<p class="wait">Waiting for the host.</p>'}<button class="leave-link" data-a="leave">Leave game</button>`;
  }
  const head = `<p class="tt-head">Round ${n + 1} of ${total}${phase === 'reveal' ? `<br>${n + 1 < total ? 'Next round' : 'Final scores'} in ` : ' · '}<span id="tt-clock">${left()}</span>s</p><div class="tt-q">${esc(S.question)}</div>`;
  if (phase === 'answer') return `${head}${me.answer
    ? `<p class="tt-mine tt-pop">${esc(me.answer)}</p><p class="wait">Your fake fact is in.</p>${chips()}`
    : `<label for="tt-in">Make up an answer (${esc(S.kind)})</label><input id="tt-in" maxlength="24" autocomplete="off" value="${esc(draft)}"><button class="go" data-tt="send">Send my fake</button>`}${foot()}`;
  if (phase === 'pick') return `${head}<p>Which one is true?</p><div class="tt-opts ${options.length > 6 ? 'two' : ''}">${options.map((o, i) => `<button class="tt-opt tt-pop ${me.vote === i ? 'sel' : ''}" ${at(1.5 + i * .06)} data-tt="vote" data-i="${i}" ${o.mine ? 'disabled' : ''}>${esc(o.text)}${o.mine ? '<small>yours</small>' : ''}</button>`).join('')}</div>${chips()}${foot()}`;
  // One slide at a time, all in the same spot: each lie that caught someone, then the truth, then the scores.
  const shown = [...options.filter(o => !o.truth && o.voters.length), ...options.filter(o => o.truth)];
  const step = 2, end = shown.length * step;
  const unused = options.filter(o => !o.truth && !o.voters.length && o.by.length);
  return `${head}<div class="tt-stage">${shown.map((o, i) => `<div class="tt-slide" ${at(i * step)}><div class="tt-card ${o.truth ? 'truth' : ''}" ${at(i * step)}>
      <h2>${esc(o.text)}</h2>
      <p>${o.voters.length ? o.voters.map((id, j) => `<span class="tt-chip tt-pop" ${at(i * step + .25 + j * .02)}>${name(id)}</span>`).join('') : 'Nobody found it!'}</p>
      <div class="tt-stamp" ${at(i * step + .65)}>${o.truth ? 'THE TRUTH' : o.by.length ? `LIE by ${o.by.map(name).join(' & ')}` : 'HOUSE LIE'}</div></div></div>`).join('')}
    <div class="tt-final" ${at(end)}><p class="tt-answer">Truth: <b>${esc(options.find(o => o.truth).text)}</b></p><ol class="tt-board">${board(end)}</ol>
      ${unused.length ? `<p class="tt-unused">Fooled nobody: ${unused.map(o => `${esc(o.text)} (${o.by.map(name).join(' & ')})`).join(', ')}</p>` : ''}
      ${me.host ? `<button class="go" data-a="next">${n + 1 < total ? 'Next round' : 'Final scores'}</button>` : '<p class="wait">Waiting for the host.</p>'}</div></div>${foot()}`;
}

function onTurn(phase) {
  endTutorial(); endCut(); endSting();
  since = Date.now();
  if (phase === 'answer') { draft = ''; sting(`ROUND ${S.n + 1}`, S.n + 1 === S.total ? 'Last one. Lie like you mean it.' : 'Time to fib.',
      // The tutorial follows the first round's title screen.
      S.n === 0 && S.settings.tutorial ? () => tutorial(SCENES, () => {}) : null);
  }
  if (phase === 'pick') sting('SPOT IT', 'One of these is true.');
  if (phase === 'over') {
    const best = Math.max(...S.players.map(p => p.score)), top = S.players.filter(p => p.score === best);
    winScene({ won: p => p.score === best, cls: 'gold', title: top.length > 1 ? 'It’s a tie!' : `${top[0].name} wins!` });
  }
}

const send = () => { const text = draft.trim(); if (text) { document.activeElement?.blur(); api('answer', { text }); } };
document.addEventListener('input', e => { if (e.target.id === 'tt-in') draft = e.target.value; });
document.addEventListener('keydown', e => { if (e.target.id === 'tt-in' && e.key === 'Enter') { e.preventDefault(); send(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tt]');
  if (!b || S?.game !== 'fakefacts') return;
  if (b.dataset.tt === 'send') send(); else api('vote', { i: Number(b.dataset.i) });
});
setInterval(() => { const c = document.querySelector('#tt-clock'); if (c && S?.game === 'fakefacts') c.textContent = left(); }, 500);

const rules = (s, off) => [['rounds', 'Rounds', [3, 5, 7, 10]], ['seconds', 'Seconds to write', [45, 60, 90]]]
  .map(([k, label, list]) => `<label>${label}<select data-s="${k}" ${off}>${list.map(v => `<option ${s[k] === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`).join('') + `<label><input type="checkbox" data-s="tutorial" ${s.tutorial ? 'checked' : ''} ${off}> Show tutorial</label>`;
const card = t => `<div class="tt-q">${t}</div>`;
const SCENES = [
  [card('A group of owls is called a ___.'), 'Everyone secretly makes up a believable answer.', 'Make it up'],
  [card('COUNCIL · WHISPER · BLINK · PARLIAMENT'), 'The real answer is added as an extra, mixed in with everyone’s fakes. Pick the one you think is true.', 'Spot the truth'],
  [card('+2 truth · +1 per person fooled'), 'Find the truth for 2 points. Each player your lie fools earns you 1.', 'Score']
];
const INK = 'stroke="#26201b" stroke-width="4" stroke-linejoin="round"';
const art = `<svg viewBox="0 0 240 150" aria-hidden="true"><rect width="240" height="150" fill="#f3ead9"/><g class="bob"><g transform="rotate(-6 120 75)"><rect x="52" y="24" width="136" height="102" rx="10" fill="#fffaf0" ${INK}/><path d="M70 48h100M70 66h100M70 84h62" ${INK} stroke-linecap="round"/></g></g><g class="ff-stamp"><rect x="92" y="88" width="112" height="42" rx="6" fill="#fff" stroke="#c62839" stroke-width="5"/><text x="148" y="119" font-size="28" font-family="Alfa Slab One,Georgia,serif" text-anchor="middle" fill="#c62839">FAKE!</text></g></svg>`;
return { art, name: 'Fake Facts', min: 3, blurb: 'Invent fake answers, fool your friends and spot the truth.', rules, howto: () => SCENES, play, onTurn, leave: endSting,
  busy: () => document.activeElement?.id === 'tt-in' && S.phase === 'answer' };
})();
