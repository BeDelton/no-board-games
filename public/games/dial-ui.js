(window.Games ||= {}).dial = (() => {
let local = null, dragging = false, ticked = 0, sentAt = 0, polled = 0;
const cur = {};
const drafts = {};

const xy = (v, r) => [100 - r * Math.cos(v / 100 * Math.PI), 100 - r * Math.sin(v / 100 * Math.PI)];
function wedge(from, to, color) {
  const a = Math.max(0, from), b = Math.min(100, to);
  return b > a ? `<path d="M100 100L${xy(a, 86)}A86 86 0 0 1 ${xy(b, 86)}Z" fill="${color}"/>` : '';
}
const BANDS = [[-11.5, -7, '#b39ddb', 2], [7, 11.5, '#b39ddb', 2], [-7, -2.5, '#4db6ac', 3], [2.5, 7, '#4db6ac', 3], [-2.5, 2.5, '#ffb74d', 4]];
function bandsAt(target) {
  return BANDS.map(([a, b, c, n]) => {
    const mid = target + (a + b) / 2, [x, y] = xy(mid, 79);
    return wedge(target + a, target + b, c) + (mid >= 0 && mid <= 100 ? `<circle cx="${x}" cy="${y}" r="4.4" fill="#1d2540"/><text x="${x}" y="${y + 2.2}" font-size="6.2" font-weight="700" text-anchor="middle" fill="#fff">${n}</text>` : '');
  }).join('');
}
function dial(target, needles = [], live = false) {
  const bands = target != null ? bandsAt(target) : '';
  const bars = needles.map(([k, v, label], i) => {
    if (cur[k] === undefined) cur[k] = v;
    const r = [72, 56, 40][i % 3], w = label ? label.length * 3.6 + 8 : 0;
    const [x, y] = xy(cur[k], r);
    return `<g class="needle" data-k="${k}" data-v="${v}" transform="rotate(${cur[k] * 1.8} 100 100)"><line x1="100" y1="100" x2="34" y2="100" stroke="#14213d" stroke-width="5.5" stroke-linecap="round"/><line x1="100" y1="100" x2="34" y2="100" stroke="#ff3b4e" stroke-width="3.2" stroke-linecap="round"/></g>`
      + (label ? `<g class="tag" data-k="${k}" data-r="${r}" transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-6" width="${w}" height="12" rx="6" fill="#1d2540" stroke="#ffb74d"/><text y="2.3" font-size="6.5" font-weight="700" text-anchor="middle" fill="#fff">${esc(label)}</text></g>` : '');
  }).join('');
  return `<svg ${live ? 'id="dial"' : ''} viewBox="0 0 200 110" style="width:100%;touch-action:none;overflow:visible" role="img" aria-label="Dial">
  <path d="M6 100A94 94 0 0 1 194 100Z" fill="var(--ink)"/><path d="M14 100A86 86 0 0 1 186 100Z" fill="#2f4f86"/>${bands}${bars}
  <circle cx="100" cy="100" r="10" fill="#ff3b4e" stroke="#14213d" stroke-width="2"/></svg>`;
}
// Glide every needle and its name toward the latest position.
function glide() {
  document.querySelectorAll('.needle').forEach(n => {
    const k = n.dataset.k, v = Number(n.dataset.v);
    cur[k] += (v - cur[k]) * (k.startsWith('end') ? 0.03 : 0.1);
    n.setAttribute('transform', `rotate(${cur[k] * 1.8} 100 100)`);
    const tag = n.parentNode.querySelector(`.tag[data-k="${k}"]`);
    if (tag) tag.setAttribute('transform', `translate(${xy(cur[k], Number(tag.dataset.r))})`);
  });
  requestAnimationFrame(glide);
}
const zones = () => {
  const names = ['Poor', 'Okay', 'Good', 'Amazing'];
  const arcs = names.map((t, i) => wedge(i * 25, i * 25 + 25, ['#e57373', '#ffb74d', '#4db6ac', '#b39ddb'][i])).join('');
  const tags = names.map((t, i) => {
    const [x, y] = xy(i * 25 + 12.5, i === 3 ? 90 : 96), w = t.length * 3.9 + 9;
    return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-5.5" width="${w}" height="11" rx="5.5" fill="var(--panel)" stroke="var(--ink)"/><text y="2.2" font-size="6.5" font-weight="700" text-anchor="middle" fill="var(--ink)">${t}</text></g>`;
  }).join('');
  return arcs + tags;
};
// Final gauge: the needle sweeps across Poor to Amazing.
function gauge() {
  const solo = S.settings.solo;
  const who = solo ? S.players.map(p => ['end' + p.id, p.max ? p.score / p.max * 100 : 0, p.name]) : [['endteam', S.max ? S.team / S.max * 100 : 0, '']];
  who.forEach(([k]) => { cur[k] = 0; });
  const svg = dial(null, who).replace(/<path d="M14 100[^>]*>/, m => m + zones());
  const list = solo ? [...S.players].sort((a, b) => b.score / b.max - a.score / a.max).map(p => `<div>${esc(p.name)}: ${p.score} of ${p.max}</div>`).join('') : `<h2>${S.team} of ${S.max} points</h2>`;
  const el = overlay('win', `<h1>How did you do?</h1><div style="width:min(22rem,90vw);margin:1rem 0">${svg}</div>${list}<button>Continue</button>`);
  el.querySelector('button').onclick = endCut;
}
const ends = b => `<div style="display:flex;justify-content:space-between;gap:1rem;font-weight:700"><span>← ${esc(b.left)}</span><span>${esc(b.right)} →</span></div>`;
const clock = () => { const s = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function rules(s, off) {
  return `<label>Show tutorial<input type="checkbox" data-s="tutorial" ${s.tutorial ? 'checked' : ''} ${off}></label><label>Dial<select data-s="solo" ${off}><option value="0">Shared dial</option><option value="1" ${s.solo ? 'selected' : ''}>Solo dials</option></select></label>`;
}

function play() {
  const { phase, me, players, settings } = S;
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone');
  let body = '';
  if (phase === 'write') {
    const i = Number(chosen) || 0, b = S.boards[i];
    body = `<h2 id="clock">${clock()}</h2><p>Prompt ${i + 1} of ${S.boards.length}. Hint at the middle of the colors.</p>
      ${dial(b.target)}${ends(b)}
      <input data-draft="${b.id}" maxlength="60" placeholder="Your hint" value="${esc(drafts[b.id] ?? b.hint)}">
      <div style="display:flex;gap:.5rem"><button data-page="${i - 1}" ${i ? '' : 'disabled'}>Back</button><button data-page="${i + 1}" ${i + 1 < S.boards.length ? '' : 'disabled'}>Next prompt</button></div>
      <button class="go" data-d="hint" data-id="${b.id}">${b.hint ? 'Saved. Tap to update' : 'Save hint'}</button>
      <p>${S.boards.filter(x => x.hint).length} of ${S.boards.length} saved</p>`
      + (me.host ? '<button data-a="force">End writing now</button>' : '');
  } else if (phase === 'guess') {
    const { board, result, locked } = S, writer = board.owner === me.id;
    const canMove = !writer && !result && locked == null;
    const at = settings.solo ? locked ?? local ?? 50 : local ?? S.dial;
    const who = id => players.find(p => p.id === id)?.name || 'Someone';
    const needles = result?.rows ? result.rows.map(r => [r.id, r.at, who(r.id)])
      : writer && settings.solo ? Object.entries(S.live || {}).map(([id, v]) => [id, v, who(id)])
      : [[settings.solo ? me.id : 'dial', at, '']];
    if (canMove) cur[needles[0][0]] = at;
    body = `<p>Hint ${S.index + 1} of ${S.total}, by ${name(board.owner)}${settings.solo ? '' : ` · Team score ${S.team}`}</p>
      <h2 style="text-align:center">“${esc(board.hint)}”</h2>${dial(board.target, needles, canMove)}${ends(board)}`;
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
    body = '<h2>Game over</h2>';
    if (me.host) body += '<button class="go" data-a="lobby">Play again</button>';
  }
  return `<h1>Dead Center</h1>${body}<button data-a="leave">Leave game</button>`;
}

// Tutorial art: a small animated dial.
const tutDial = (inner, extra = '') => `<div style="position:relative">
  <svg viewBox="0 0 200 110" style="width:16rem;overflow:visible" aria-hidden="true"><path d="M6 100A94 94 0 0 1 194 100Z" fill="var(--ink)"/><path d="M14 100A86 86 0 0 1 186 100Z" fill="#2f4f86"/>${inner}<circle cx="100" cy="100" r="10" fill="#ff3b4e" stroke="#14213d" stroke-width="2"/></svg>${extra}</div>`;
const sweep = (deg, delay = 0) => `<g class="tn" style="--to:${deg}deg;animation-delay:${delay}s"><line x1="100" y1="100" x2="34" y2="100" stroke="#14213d" stroke-width="5.5" stroke-linecap="round"/><line x1="100" y1="100" x2="34" y2="100" stroke="#ff3b4e" stroke-width="3.2" stroke-linecap="round"/></g>`;
const tag = (deg, text, r = 64) => { const p = xy(deg / 1.8, r), w = text.length * 3.8 + 9; return `<g transform="translate(${p})"><g class="tt"><rect x="${-w / 2}" y="-6" width="${w}" height="12" rx="6" fill="#1d2540" stroke="#ffb74d"/><text y="2.3" font-size="6.5" font-weight="700" text-anchor="middle" fill="#fff">${text}</text></g></g>`; };
const bubble = t => `<div class="tbubble">${t}</div>`;
const tends = (l, r) => `<div style="display:flex;justify-content:space-between;width:16rem;font-weight:700;margin-top:.3rem"><span>← ${l}</span><span>${r} →</span></div>`;
const INTRO = [
  [tutDial(bandsAt(50), tends('Hot', 'Cold')), 'Every board hides a target between two opposites, like Hot and Cold. Only the person who writes the hint can see where the target is.'],
  [tutDial(bandsAt(50), bubble('“Cozy”') + tends('Hot', 'Cold')), 'You get 3 boards and 5 minutes. Write a short clue that points at the middle of the colors. For a spot between Hot and Cold, “Cozy” might work.']
];
const SCORING = 'Land in the middle for 4 points, the next bands for 3, the outer bands for 2. Miss the colors and you score 0.';
const SHARED = [...INTRO,
  [tutDial(sweep(90), tends('Hot', 'Cold')), 'Next, hints appear one at a time. Everyone except the writer guesses together on one dial. Talk it over, drag the red needle to where the clue points, then lock it in.'],
  [tutDial(bandsAt(50) + sweep(88), bubble('+4') + tends('Hot', 'Cold')), SCORING],
  [tutDial(zones() + sweep(144)), 'All the points go into one team score. At the end, see if your team reaches Amazing!']];
const SOLO = [...INTRO,
  [tutDial(sweep(70) + sweep(112, .3) + tag(70, 'Ann', 56) + tag(112, 'Ben', 44), tends('Hot', 'Cold')), 'Next, hints appear one at a time. Each guesser drags their own needle and locks it in. The writer can watch them move but stays quiet.'],
  [tutDial(bandsAt(50) + sweep(88) + sweep(110, .3) + tag(88, 'Ann +4', 60) + tag(110, 'Ben +2', 44), tends('Hot', 'Cold')), SCORING + ' The writer earns 1 point for each guesser in the colors, and 2 for each in the 4.'],
  [tutDial(zones() + sweep(130) + sweep(104, .3) + tag(130, 'Ann', 56) + tag(104, 'Ben', 44)), 'The needles on the final gauge show everyone\'s total. Most points wins!']];

function onTurn(phase) {
  endTutorial();
  endCut();
  local = null; dragging = false;
  if (phase === 'write') Object.keys(drafts).forEach(k => delete drafts[k]);
  Object.keys(cur).forEach(k => delete cur[k]);
  if (phase === 'write' && S.settings.tutorial) tutorial(S.settings.solo ? SOLO : SHARED, () => {});
  if (phase === 'over') gauge();
}

// Move only the needle while dragging, so the page is not redrawn under your finger.
function turn(e) {
  const svg = $('#dial');
  if (!svg) return;
  const r = svg.getBoundingClientRect(), k = r.width / 200;
  const dx = e.clientX - (r.left + 100 * k), dy = Math.max(0, r.top + 100 * k - e.clientY);
  local = 100 - Math.atan2(dy, dx) / Math.PI * 100;
  const n = svg.querySelector('.needle');
  cur[n.dataset.k] = local; n.dataset.v = local;
  n.setAttribute('transform', `rotate(${local * 1.8} 100 100)`);
  // Share the position while dragging so others can watch it move.
  if (Date.now() - sentAt > 500) { sentAt = Date.now(); api('move', { at: local, n: S.index }); }
}
document.addEventListener('pointerdown', e => { if (e.target.closest?.('#dial')) { dragging = true; turn(e); } });
document.addEventListener('pointermove', e => { if (dragging) turn(e); });
document.addEventListener('pointerup', async () => {
  if (!dragging) return;
  dragging = false;
  const sent = local;
  await api('move', { at: sent, n: S.index });
  if (!S.settings.solo && local === sent && !dragging) local = null;
  render();
});
document.addEventListener('pointercancel', () => { dragging = false; });
document.addEventListener('input', e => { if (e.target.dataset.draft) drafts[e.target.dataset.draft] = e.target.value; });
document.addEventListener('click', e => {
  const page = e.target.closest('[data-page]');
  if (page) {
    // Keep whatever was typed when moving between prompts.
    const b = S.boards[Number(chosen) || 0], text = drafts[b.id];
    chosen = page.dataset.page; render();
    if (text !== undefined && text.trim() !== b.hint) api('hint', { id: b.id, text });
    return;
  }
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const { d, id } = b.dataset;
  if (d === 'hint') api('hint', { id, text: drafts[id] ?? S.boards.find(x => x.id === id).hint });
  else api(d, { n: S.index, at: local ?? S.dial ?? 50 });
});
requestAnimationFrame(glide);
setInterval(() => {
  if (S?.game !== 'dial') return;
  // Refresh faster while a dial is moving.
  if (S.phase === 'guess' && !S.result && !dragging && !document.hidden && Date.now() - polled > 900) { polled = Date.now(); api('state'); }
  if (S.phase !== 'write') return;
  const el = $('#clock');
  if (el) el.textContent = clock();
  if (Date.now() >= S.deadline && Date.now() - ticked > 3000) { ticked = Date.now(); api('tick'); }
}, 500);

return { name: 'Dead Center', min: 2, blurb: 'Write clues that point to a hidden spot between two opposites, then guess where it is on the dial.', rules, play, onTurn, busy: () => dragging };
})();
