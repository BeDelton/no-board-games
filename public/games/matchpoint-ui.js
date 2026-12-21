(window.Games ||= {}).matchpoint = (() => {
let draft = '', shown = '', ticked = 0, polled = 0, sending = false;

function rules(s, off) {
  return `<label>Rounds<input type="number" min="3" max="20" data-s="rounds" value="${s.rounds}" ${off}></label>
  <label>Time to answer<select data-s="seconds" ${off}>${[20, 30, 45, 60, 90].map(n => `<option value="${n}" ${s.seconds === n ? 'selected' : ''}>${n} seconds</option>`).join('')}</select></label>
  <label>Show tutorial<input type="checkbox" data-s="tutorial" ${s.tutorial ? 'checked' : ''} ${off}></label>`;
}
const clock = () => { const s = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function play() {
  const { phase, me, players, n, total } = S;
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone');
  shown = `${phase}:${S.round}`;
  const head = `<p class="eyebrow">Round ${n + 1} of ${total}</p>`;
  if (phase === 'answer') {
    const locked = me.answer || (sending && draft);
    return `${head}<div class="mp-prompt">${esc(S.prompt)}</div><div class="mp-clock" id="clock">${clock()}</div>
    ${locked ? `<div class="card"><p>Locked in: <b>${esc(locked)}</b></p></div><p class="wait">Waiting for everyone else. No talking.</p>`
      : `<input id="ans" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Your answer" value="${esc(draft)}">
         <button class="go" data-d="answer">Lock in answer</button><p class="wait">Match exactly one other player, no more, no less.</p>`}
    <div class="mp-people">${players.map(p => `<span class="${p.locked ? 'done' : ''}">${p.locked ? '✓ ' : ''}${esc(p.name)}</span>`).join('')}</div>
    ${me.host ? '<button data-a="force">Reveal now (if someone is away)</button>' : ''}<button data-a="leave">Leave game</button>`;
  }
  if (phase === 'reveal') {
    const { groups, silent } = S.result;
    const cards = groups.map((g, i) => {
      const kind = g.ids.length === 2 ? 'pair' : g.ids.length > 2 ? 'crowd' : 'solo';
      const tag = kind === 'pair' ? 'Match! +1' : kind === 'crowd' ? 'Too many' : 'No match';
      return `<div class="mp-group ${kind}" style="animation-delay:${i * .7}s"><span class="mp-tag">${tag}</span><b>${esc(g.answer)}</b><small>${g.ids.map(name).join(', ')}</small></div>`;
    }).join('');
    const delay = groups.length * .7;
    return `${head}<div class="mp-prompt" style="font-size:1.4rem">${esc(S.prompt)}</div>${cards}
    ${silent.length ? `<p>No answer: ${silent.map(name).join(', ')}</p>` : ''}
    <h2>Scores</h2><ul class="roster">${[...players].sort((a, b) => b.score - a.score).map(p => `<li><span class="name">${esc(p.name)}</span><b>${p.score}</b></li>`).join('')}</ul>
    ${me.host ? `<button class="go" data-d="next" style="animation:mpin .5s ${delay}s both">${n + 1 < total ? 'Next round' : 'See final scores'}</button>` : '<p class="wait">Waiting for the host.</p>'}<button data-a="leave">Leave game</button>`;
  }
  return `<h1>Final scores</h1><ul class="roster">${[...players].sort((a, b) => b.score - a.score).map(p => `<li><span class="name">${esc(p.name)}</span><b>${p.score}</b></li>`).join('')}</ul>
  ${me.host ? '<button class="go" data-a="lobby">Play again</button>' : '<p class="wait">Waiting for the host.</p>'}<button data-a="leave">Leave game</button>`;
}

const chip = (t, c = '', d = 0) => `<span class="mp-chip ${c}" style="animation-delay:${d}s">${t}</span>`;
const SCENES = [
  [`<div class="mp-vis"><div class="mp-prompt" style="margin:0">___ House</div><div style="font-weight:700">or</div><div class="mp-prompt" style="font-size:1.2rem;margin:0">Best fast food restaurant?</div></div>`,
    'Every round shows a prompt on your screen. It is either a blank to fill in, or a question to answer. Your goal is to give the same answer as exactly one other player.', 'The big idea'],
  [`<div class="mp-vis"><div class="mp-input"><span class="mp-type">Tree</span></div><div class="mp-clock" style="margin:0">0:39</div></div>`,
    'Tap the box and type your answer, a word or two. Then tap "Lock in answer". You only get one try. A timer counts down, so do not take too long.', 'Step 1 · Type your answer'],
  [`<div class="mp-vis"><div class="mp-people"><span class="done">✓ Maya</span><span class="done">✓ Dev</span><span>Ana</span></div></div>`,
    'After you lock in, wait for the others. A name turns green when that player has locked in. You cannot see what anyone typed. No talking!', 'Step 2 · Wait'],
  [`<div class="mp-vis"><div class="mp-row">${chip('Tree', 'ok', .2)}${chip('Tree', 'ok', .8)}${chip('Haunted', '', 1.4)}</div><b>Match! +1 each for the two Trees</b></div>`,
    'When everyone is done, all the answers are revealed. If exactly two players gave the same answer, both of them score 1 point.', 'Step 3 · The reveal'],
  [`<div class="mp-vis"><div class="mp-row">${chip('Tree', 'no', .2)}${chip('Tree', 'no', .6)}${chip('Tree', 'no', 1)}</div><div class="mp-row">${chip('Haunted', '', 1.6)}</div><b>Nobody scores here</b></div>`,
    'If three or more players match, nobody in that group scores. If your answer matches nobody, you do not score either.', 'When you do not score'],
  [`<div class="mp-vis"><div class="mp-row"><div class="mp-chip">Round 1</div><div class="mp-chip">Round 2</div><div class="mp-chip ok">Round 3</div></div></div>`,
    'The host taps Next round to continue. After the last round, the highest score wins. Tip: pick the answer you think exactly one other person will also pick.', 'The goal']
];


function onTurn(phase) {
  endTutorial(); endCut();
  draft = '';
  if (phase === 'answer' && S.n === 0 && S.settings.tutorial) tutorial(SCENES, () => {});
  if (phase === 'over') {
    const best = Math.max(...S.players.map(p => p.score));
    const top = S.players.filter(p => p.score === best);
    winScene({ won: p => p.score === best, cls: 'gold', title: top.length > 1 ? "It's a tie!" : `${esc(top[0].name)} wins!` });
  }
}

document.addEventListener('input', e => { if (e.target.id === 'ans') draft = e.target.value; });
document.addEventListener('keydown', e => { if (S?.game === 'matchpoint' && e.target.id === 'ans' && e.key === 'Enter') submit(); });
function submit() {
  const t = (draft || $('#ans')?.value || '').trim();
  if (!t || sending || S.me.answer) return;
  draft = t; sending = true;
  $('#ans')?.blur(); last = ''; render();           // show "Locked in" right away
  api('answer', { text: t }).finally(() => { sending = false; last = ''; render(); });
}
document.addEventListener('click', e => {
  if (S?.game !== 'matchpoint') return;
  const b = e.target.closest('[data-d]');
  if (!b) return;
  if (b.dataset.d === 'answer') submit(); else api(b.dataset.d);
});
setInterval(() => {
  if (S?.game !== 'matchpoint' || S.phase !== 'answer') return;
  const el = $('#clock');
  if (el) el.textContent = clock();
  if (Date.now() >= S.deadline && Date.now() - ticked > 3000) { ticked = Date.now(); api('tick'); }
  if (!document.hidden && Date.now() - polled > 1500) { polled = Date.now(); api('state'); }
}, 500);

// Do not redraw the page while someone is typing, unless the round has moved on.
const busy = () => document.activeElement?.id === 'ans' && S.phase === 'answer' && shown === `answer:${S.round}`;

return { name: 'Match Point', min: 3, blurb: 'Fill the blank or answer the question. Match exactly one other player.', rules, play, onTurn, busy };
})();
