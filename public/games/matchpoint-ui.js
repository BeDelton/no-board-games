(window.Games ||= {}).matchpoint = (() => {
let draft = '', shown = '', ticked = 0, polled = 0, sending = false, autoSent = false;

function rules(s, off) {
  return `<label>Rounds<input type="number" min="3" max="20" data-s="rounds" value="${s.rounds}" ${off}></label>
  <label>Time to answer<select data-s="seconds" ${off}>${[20, 30, 45, 60, 90].map(n => `<option value="${n}" ${s.seconds === n ? 'selected' : ''}>${n} seconds</option>`).join('')}</select></label>
  <label>Show tutorial<input type="checkbox" data-s="tutorial" ${s.tutorial ? 'checked' : ''} ${off}></label>`;
}
const clock = () => { const s = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const intermissionClock = () => Math.max(0, Math.ceil((S.paused ? (S.advanceRemaining || 0) : (S.advanceAt || Date.now()) - Date.now()) / 1000));

function play() {
  const { phase, me, players, n, total } = S;
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone');
  shown = `${phase}:${S.round}`;
  const head = `<p class="eyebrow">Round ${n + 1} of ${total}</p>`;
  if (phase === 'answer') {
    const locked = me.answer || (sending && draft);
    const wait = players.filter(p => !p.locked && !p.left && p.id !== me.id);
    if (locked) {
      // Waiting screen: your answer slides toward a mystery answer, over and over.
      return `${head}<div class="mp-prompt" style="font-size:1.5rem">${esc(S.prompt)}</div><div class="mp-clock" id="clock">${clock()}</div>
      <div class="mp-wait" aria-hidden="true"><span class="mp-b a">${esc(locked)}</span><span class="mp-b b">?</span></div>
      <h2 style="text-align:center">Answer locked!</h2>
      <p style="text-align:center">${wait.length ? 'Waiting on' : 'Everyone is in. Revealing the answers.'}</p>
      ${wait.length ? `<div class="waiters">${wait.map(p => `<span>${esc(p.name)}</span>`).join('')}</div>` : ''}<div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>
      ${me.host ? '<button data-a="force">Reveal now (if someone is away)</button>' : ''}<button class="leave-link" data-a="leave">Leave game</button>`;
    }
    return `${head}<div class="mp-prompt">${esc(S.prompt)}</div><div class="mp-clock" id="clock">${clock()}</div>
    <input id="ans" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Your answer" value="${esc(draft)}">
    <button class="go" data-d="answer">Lock in answer</button><p class="wait">Match exactly one other player, no more, no less.</p>
    <div class="mp-people">${players.filter(p => !p.left).map(p => `<span class="${p.locked ? 'done' : ''}">${p.locked ? '✓ ' : ''}${esc(p.name)}</span>`).join('')}</div>
    ${me.host ? '<button data-a="force">Reveal now (if someone is away)</button>' : ''}<button class="leave-link" data-a="leave">Leave game</button>`;
  }
  if (phase === 'reveal') {
    const { groups, silent } = S.result;
    const cards = groups.map((g, i) => {
      const kind = g.ids.length === 2 ? 'pair' : g.ids.length > 2 ? 'crowd' : 'solo';
      const tag = kind === 'pair' ? 'Match! +1' : kind === 'crowd' ? 'Too many' : 'No match';
      return `<div class="mp-group ${kind}" style="animation-delay:${i * .7}s"><span class="mp-tag">${tag}</span><b>${esc(g.answer)}</b><small>${g.ids.map(name).join(', ')}</small></div>`;
    }).join('');
    const delay = groups.length * .7;
    return `${head}<div class="mp-prompt mp-round-intro" style="font-size:1.4rem">${esc(S.prompt)}</div>${cards}
    ${silent.length ? `<p>No answer: ${silent.map(name).join(', ')}</p>` : ''}
    <h2>Scores</h2><ul class="roster">${[...players].sort((a, b) => b.score - a.score).map(p => `<li><span class="name">${esc(p.name)}</span><b>${p.score}</b></li>`).join('')}</ul>
    <p class="mp-intermission" id="intermission-clock" role="status">${S.paused ? 'Paused' : (n + 1 < total ? 'Next round' : 'Final scores') + ' in'} ${intermissionClock()}s</p>
    ${me.host ? `<div class="intermission-actions"><button class="go" data-d="next" style="animation:mpin .5s ${delay}s both">${n + 1 < total ? 'Next round now' : 'See final scores now'}</button><button class="timer-toggle" data-d="pause" aria-pressed="${!!S.paused}">${S.paused ? 'Resume timer' : 'Pause timer'}</button></div>` : '<p class="wait">Moving on automatically…</p>'}<button class="leave-link" data-a="leave">Leave game</button>`;
  }
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const high = ranked[0]?.score ?? 0;
  const winners = ranked.filter(p => p.score === high);
  const headline = winners.length === 1 ? `${esc(winners[0].name)} wins!` : winners.length > 1 ? "It's a tie!" : 'Game complete';
  const pairsFound = Math.round(ranked.reduce((sum, player) => sum + player.score, 0) / 2);
  const rows = ranked.map((p, i) => `<li class="${p.score === high ? 'mp-leader' : ''}"><span class="name"><small class="mp-rank">${i === 0 ? '1st' : i === 1 ? '2nd' : i === 2 ? '3rd' : `${i + 1}th`}</small>${esc(p.name)}${p.score === high ? '<small class="mp-winner-tag">WINNER</small>' : ''}</span><b>${p.score}</b></li>`).join('');
  return `<div class="mp-final"><p class="eyebrow">Match Point · ${total} rounds</p><h1>Final scores</h1><div class="mp-champion">${headline}<small>${high} ${high === 1 ? 'point' : 'points'}</small></div><div class="end-stats"><div class="end-stat"><b>${pairsFound}</b><span>Exact pairs found</span></div><div class="end-stat"><b>${total}</b><span>Prompts played</span></div><div class="end-stat"><b>${players.length}</b><span>Players</span></div></div><ul class="roster">${rows}</ul>
  ${me.host ? '<button class="go" data-a="lobby">Play again</button>' : '<p class="wait">Waiting for the host.</p>'}<button class="leave-link" data-a="leave">Leave game</button></div>`;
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
  draft = ''; autoSent = false;
  if (phase === 'answer' && S.n === 0 && S.settings.tutorial) tutorial(SCENES, () => {});
  if (phase === 'over') {
    const best = Math.max(...S.players.map(p => p.score));
    const top = S.players.filter(p => p.score === best);
    winScene({ won: p => p.score === best, cls: 'gold', title: top.length > 1 ? "It's a tie!" : `${top[0].name} wins!` });
  }
}

document.addEventListener('input', e => { if (e.target.id === 'ans') draft = e.target.value; });
document.addEventListener('keydown', e => { if (S?.game === 'matchpoint' && e.target.id === 'ans' && e.key === 'Enter') { e.preventDefault(); submit(); } });
function submit() {
  const t = (draft || $('#ans')?.value || '').trim();
  if (!t || sending || S.me.answer) return;
  draft = t; sending = true;
  document.activeElement?.blur(); last = ''; render();   // drop the keyboard and show the waiting screen right away
  api('answer', { text: t }).finally(() => { sending = false; last = ''; render(); });
}
document.addEventListener('click', e => {
  if (S?.game !== 'matchpoint') return;
  const b = e.target.closest('[data-d]');
  if (!b) return;
  if (b.dataset.d === 'answer') submit(); else api(b.dataset.d);
});
setInterval(() => {
  if (S?.game !== 'matchpoint') return;
  if (S.phase === 'reveal') {
    const el = $('#intermission-clock');
    if (el) el.textContent = `${S.paused ? 'Paused' : (S.n + 1 < S.total ? 'Next round' : 'Final scores') + ' in'} ${intermissionClock()}s`;
    return;
  }
  if (S.phase !== 'answer') return;
  const el = $('#clock');
  if (el) { const left = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)); el.textContent = clock(); el.classList.toggle('urgent', left <= 3); el.classList.toggle('warning', left > 3 && left <= 10); }
  if (Date.now() >= S.deadline) {
    // Time is up: lock in whatever has been typed, as Dead Center does, then let the server move on.
    if (!S.me.answer && !sending && !autoSent && (draft || $('#ans')?.value || '').trim()) { autoSent = true; submit(); }
    if (Date.now() >= S.deadline + 3500 && Date.now() - ticked > 3000) { ticked = Date.now(); api('tick'); }
  }
  if (!document.hidden && Date.now() - polled > 1500) { polled = Date.now(); api('state'); }
}, 500);

// Do not redraw the page while someone is typing, unless the round has moved on.
const busy = () => !sending && document.activeElement?.id === 'ans' && S.phase === 'answer' && shown === `answer:${S.round}`;

return { name: 'Match Point', min: 3, blurb: 'Fill the blank or answer the question. Match exactly one other player.', rules, howto: () => SCENES, play, onTurn, busy };
})();
