(window.Games ||= {}).dial = (() => {
let local = null, dragging = false, ticked = 0;
const drafts = {};

const xy = (v, r) => [100 - r * Math.cos(v / 100 * Math.PI), 100 - r * Math.sin(v / 100 * Math.PI)];
function wedge(from, to, color) {
  const a = Math.max(0, from), b = Math.min(100, to);
  return b > a ? `<path d="M100 100L${xy(a, 86)}A86 86 0 0 1 ${xy(b, 86)}Z" fill="${color}"/>` : '';
}
function dial(target, needles = [], live = false) {
  let bands = '';
  if (target != null) {
    bands = [[-15, -9, '#b39ddb', 2], [9, 15, '#b39ddb', 2], [-9, -3, '#4db6ac', 3], [3, 9, '#4db6ac', 3], [-3, 3, '#ffb74d', 4]].map(([a, b, c, n]) => {
      const mid = target + (a + b) / 2, [x, y] = xy(mid, 72);
      return wedge(target + a, target + b, c) + (mid >= 0 && mid <= 100 ? `<text x="${x}" y="${y}" font-size="7" text-anchor="middle" fill="#1d2540">${n}</text>` : '');
    }).join('');
  }
  return `<svg ${live ? 'id="dial"' : ''} viewBox="0 0 200 110" style="width:100%;touch-action:none" role="img" aria-label="Dial">
  <path d="M6 100A94 94 0 0 1 194 100Z" fill="var(--panel)"/><path d="M14 100A86 86 0 0 1 186 100Z" fill="#f3efe6"/>${bands}
  ${needles.map(([v, label]) => { const [x, y] = xy(v, 66), [tx, ty] = xy(v, 55); return `<line class="needle" x1="100" y1="100" x2="${x}" y2="${y}" stroke="#d32f45" stroke-width="3" stroke-linecap="round"/>${label ? `<text x="${tx}" y="${ty}" font-size="7" text-anchor="middle" fill="#1d2540">${label}</text>` : ''}`; }).join('')}
  <circle cx="100" cy="100" r="10" fill="#d32f45"/></svg>`;
}
const ends = b => `<div style="display:flex;justify-content:space-between;gap:1rem;font-weight:700"><span>← ${esc(b.left)}</span><span>${esc(b.right)} →</span></div>`;
const clock = () => { const s = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function rules(s, off) {
  return `<label>Dial<select data-s="solo" ${off}><option value="0">Shared dial</option><option value="1" ${s.solo ? 'selected' : ''}>Solo dials</option></select></label>`;
}

function play() {
  const { phase, me, players, settings } = S;
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone');
  let body = '';
  if (phase === 'write') {
    body = `<h2 id="clock">${clock()}</h2><p>Write a hint that points to the middle of the colors on each board.</p>` + S.boards.map(b => `
      ${ends(b)}${dial(b.target)}
      <input data-draft="${b.id}" maxlength="60" placeholder="Your hint" value="${esc(drafts[b.id] ?? b.hint)}">
      <button data-d="hint" data-id="${b.id}">${b.hint ? 'Saved. Tap to update' : 'Save hint'}</button>`).join('')
      + (me.host ? '<button data-a="force">End writing now</button>' : '');
  } else if (phase === 'guess') {
    const { board, result, locked } = S, writer = board.owner === me.id;
    const canMove = !writer && !result && locked == null;
    const at = settings.solo ? locked ?? local ?? 50 : local ?? S.dial;
    const needles = result?.rows ? result.rows.map(r => [r.at, name(r.id)]) : writer && !result && settings.solo ? [] : [[at]];
    body = `<p>Hint ${S.index + 1} of ${S.total}, by ${name(board.owner)}${settings.solo ? '' : ` · Team score ${S.team}`}</p>
      <h2 style="text-align:center">“${esc(board.hint)}”</h2>${ends(board)}${dial(board.target, needles, canMove)}`;
    if (result) {
      body += result.rows
        ? result.rows.map(r => `<div>${name(r.id)}: +${r.pts}</div>`).join('') + `<div>${name(board.owner)} (hint): +${result.bonus}</div>`
        : `<h2>+${result.pts} points</h2>`;
      body += me.host ? `<button class="go" data-d="next">${S.index + 1 < S.total ? 'Next hint' : 'See final score'}</button>` : '<p>Waiting for the host.</p>';
    } else {
      body += writer ? '<p>Your hint. Stay quiet while the others guess.</p>'
        : canMove ? '<p>Drag the red dial.</p><button class="go" data-d="lock">Lock in guess</button>' : '<p>Locked. Waiting for the others.</p>';
      if (me.host) body += '<button data-a="tally">Reveal now</button>';
    }
  } else {
    body = settings.solo
      ? `<h2>Final scores</h2>` + [...players].sort((a, b) => b.score - a.score).map(p => `<div>${esc(p.name)}: ${p.score}</div>`).join('')
      : `<h2>Team score: ${S.team} of ${S.max}</h2>`;
    if (me.host) body += '<button class="go" data-a="lobby">Play again</button>';
  }
  return `<h1>Dead Center</h1>${body}<button data-a="leave">Leave game</button>`;
}

function onTurn(phase) {
  endCut();
  local = null; dragging = false;
  if (phase === 'write') Object.keys(drafts).forEach(k => delete drafts[k]);
  if (phase !== 'over' || !S.settings.solo) return;
  const best = Math.max(...S.players.map(p => p.score));
  const top = S.players.filter(p => p.score === best);
  winScene({ won: p => p.score === best, cls: 'gold', title: top.length > 1 ? "It's a draw" : `${esc(top[0].name)} wins` });
}

// Move only the needle while dragging, so the page is not redrawn under your finger.
function turn(e) {
  const svg = $('#dial');
  if (!svg) return;
  const r = svg.getBoundingClientRect(), k = r.width / 200;
  const dx = e.clientX - (r.left + 100 * k), dy = Math.max(0, r.top + 100 * k - e.clientY);
  local = 100 - Math.atan2(dy, dx) / Math.PI * 100;
  const [x, y] = xy(local, 66), line = svg.querySelector('.needle');
  line.setAttribute('x2', x); line.setAttribute('y2', y);
}
document.addEventListener('pointerdown', e => { if (e.target.closest?.('#dial')) { dragging = true; turn(e); } });
document.addEventListener('pointermove', e => { if (dragging) turn(e); });
document.addEventListener('pointerup', async () => {
  if (!dragging) return;
  dragging = false;
  if (!S.settings.solo) { const sent = local; await api('move', { at: sent, n: S.index }); if (local === sent && !dragging) local = null; }
});
document.addEventListener('pointercancel', () => { dragging = false; });
document.addEventListener('input', e => { if (e.target.dataset.draft) drafts[e.target.dataset.draft] = e.target.value; });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const { d, id } = b.dataset;
  if (d === 'hint') api('hint', { id, text: drafts[id] ?? S.boards.find(x => x.id === id).hint });
  else api(d, { n: S.index, at: local ?? S.dial ?? 50 });
});
setInterval(() => {
  if (S?.game !== 'dial' || S.phase !== 'write') return;
  const el = $('#clock');
  if (el) el.textContent = clock();
  if (Date.now() >= S.deadline && Date.now() - ticked > 3000) { ticked = Date.now(); api('tick'); }
}, 500);

return { name: 'Dead Center', rules, play, onTurn };
})();
