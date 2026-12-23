(window.Games ||= {}).dial = (() => {
let local = null, dragging = false, ticked = 0, sentAt = 0, polled = 0, autoSent = false, sending = false, lastDialIndex = null;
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
function dial(target, needles = [], animated = false, interactive = false) {
  const bands = target != null ? bandsAt(target) : '';
  const bars = needles.map(([k, v, label], i) => {
    if (cur[k] === undefined) cur[k] = v;
    const r = [72, 56, 40][i % 3], w = label ? label.length * 3.6 + 8 : 0;
    const [x, y] = xy(cur[k], r);
    return `<g class="needle" data-k="${k}" data-v="${v}" transform="rotate(${cur[k] * 1.8} 100 100)"><line x1="100" y1="100" x2="34" y2="100" stroke="#14213d" stroke-width="5.5" stroke-linecap="round"/><line x1="100" y1="100" x2="34" y2="100" stroke="#ff3b4e" stroke-width="3.2" stroke-linecap="round"/></g>`
      + (label ? `<g class="tag" data-k="${k}" data-r="${r}" transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-6" width="${w}" height="12" rx="6" fill="#1d2540" stroke="#ffb74d"/><text y="2.3" font-size="6.5" font-weight="700" text-anchor="middle" fill="#fff">${esc(label)}</text></g>` : '');
  }).join('');
  return `<svg ${animated ? 'id="dial"' : ''} ${interactive ? 'data-interactive="true"' : ''} viewBox="0 0 200 110" style="width:100%;touch-action:none;overflow:visible" role="img" aria-label="Dial">
  <path d="M6 100A94 94 0 0 1 194 100Z" fill="var(--ink)"/><path d="M14 100A86 86 0 0 1 186 100Z" fill="#2f4f86"/>${bands}${bars}
  <circle cx="100" cy="100" r="10" fill="#ff3b4e" stroke="#14213d" stroke-width="2"/></svg>`;
}
// Animate only the live, draggable game dial. Tutorial artwork and the lobby
// game-card illustration use separate CSS animations and are never touched here.
let glideFrame = 0;
function glide() {
  glideFrame = 0;
  const svg = document.querySelector('#dial');
  if (document.hidden || S?.game !== 'dial' || !svg) return;

  svg.querySelectorAll('.needle').forEach(n => {
    const k = n.dataset.k, v = Number(n.dataset.v);
    cur[k] += (v - cur[k]) * (k.startsWith('end') ? 0.03 : 0.1);
    n.setAttribute('transform', `rotate(${cur[k] * 1.8} 100 100)`);
    const tag = svg.parentNode.querySelector(`.tag[data-k="${k}"]`);
    if (tag) tag.setAttribute('transform', `translate(${xy(cur[k], Number(tag.dataset.r))})`);
  });

  // No needles means there is nothing to animate; the DOM observer will
  // restart this loop if a live dial is added later.
  if (svg.querySelector('.needle')) glideFrame = requestAnimationFrame(glide);
}
function syncGlide() {
  const shouldRun = typeof S !== 'undefined' && !document.hidden && S?.game === 'dial' && document.querySelector('#dial .needle');
  if (shouldRun && !glideFrame) glideFrame = requestAnimationFrame(glide);
  if (!shouldRun && glideFrame) {
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
  }
}
const glideObserver = new MutationObserver(syncGlide);
glideObserver.observe(document.body, { childList: true, subtree: true });
document.addEventListener('visibilitychange', syncGlide);
const zones = () => {
  const names = ['Poor', 'Okay', 'Good', 'Amazing'];
  const arcs = names.map((t, i) => wedge(i * 25, i * 25 + 25, ['#e57373', '#ffb74d', '#4db6ac', '#b39ddb'][i])).join('');
  const tags = names.map((t, i) => {
    const [x, y] = xy(i * 25 + 12.5, i === 3 ? 90 : 96), w = t.length * 3.9 + 9;
    return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-5.5" width="${w}" height="11" rx="5.5" fill="var(--panel)" stroke="var(--ink)"/><text y="2.2" font-size="6.5" font-weight="700" text-anchor="middle" fill="var(--ink)">${t}</text></g>`;
  }).join('');
  return arcs + tags;
};
// Final gauge: the needle sweeps across Poor to Amazing. It is part of the page, not an
// overlay, so phones scroll it normally. A redraw does not replay the entrance.
let ended = false;
function gauge() {
  const { players, me, settings } = S, solo = settings.solo;
  const who = solo ? players.map(p => ['end' + p.id, p.max ? p.score / p.max * 100 : 0, p.name]) : [['endteam', S.max ? S.team / S.max * 100 : 0, '']];
  who.forEach(([k]) => { cur[k] ??= 0; });
  const svg = dial(null, who, true, false).replace(/<path d="M14 100[^>]*>/, m => m + zones());
  const top = Math.max(1, ...players.map(p => Math.max(p.hintPts, p.guessPts)));
  const rows = [...players].sort((a, b) => b.hintPts + b.guessPts - (a.hintPts + a.guessPts)).map((p, i) => `<div class="dc-row" style="--d:${3.4 + i * .3}s">
      <b class="dc-name">${esc(p.name)}<small>${p.hintPts + p.guessPts} total</small></b>
      <span class="dc-bar hint" style="--w:${p.hintPts / top * 100}%"><i>${p.hintPts}</i></span>
      <span class="dc-bar guess" style="--w:${p.guessPts / top * 100}%"><i>${p.guessPts}</i></span></div>`).join('');
  const bestHint = Math.max(0, ...players.map(p => p.hintPts));
  const bestGuess = Math.max(0, ...players.map(p => p.guessPts));
  const hintLeaders = players.filter(p => p.hintPts === bestHint && bestHint > 0).map(p => esc(p.name)).join(', ');
  const guessLeaders = players.filter(p => p.guessPts === bestGuess && bestGuess > 0).map(p => esc(p.name)).join(', ');
  const awards = `<div class="end-awards">
    <div><small>Best hint writer</small><b>${hintLeaders || 'Everyone'}</b><span>${bestHint} hint points</span></div>
    <div><small>Sharpest guesser</small><b>${guessLeaders || 'Everyone'}</b><span>${bestGuess} guess points</span></div>
  </div>`;
  const note = solo ? 'Hint points are what you earned as the writer. Guess points are what you earned guessing.'
    : "Hint points are the team points scored on your hints. Guess points are the team points scored on everyone else's hints.";
  const still = ended ? ' still' : '';
  ended = true;
  return `<section class="end-board dc-final${still}"><h1>How did you do?</h1><div style="width:min(22rem,100%);margin:0 auto">${svg}</div>
    ${solo ? '' : `<h2 class="dc-fade" style="--d:2.6s">${S.team} of ${S.max} points</h2>`}
    <div class="dc-fade" style="--d:3.2s">${awards}<div class="dc-legend"><span class="hint">Hint points</span><span class="guess">Guess points</span></div>${rows}<p class="dc-note">${note}</p></div>
    <div class="dc-fade dc-end" style="--d:${3.6 + players.length * .3}s">${me.host ? '<button class="go" data-a="lobby">Play again</button>' : '<p class="wait">Waiting for the host to play again.</p>'}</div>
    <button class="leave-link" data-a="leave">Leave game</button></section>`;
}
const ends = b => `<div style="display:flex;justify-content:space-between;gap:1rem;font-weight:700"><span>← ${esc(b.left)}</span><span>${esc(b.right)} →</span></div>`;
const clock = () => { const s = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const intermissionClock = () => Math.max(0, Math.ceil((S.paused ? (S.advanceRemaining || 0) : (S.advanceAt || Date.now()) - Date.now()) / 1000));

function rules(s, off) {
  return `<label>Show tutorial<input type="checkbox" data-s="tutorial" ${s.tutorial ? 'checked' : ''} ${off}></label><label>Dial<select data-s="solo" ${off}><option value="0">Shared dial</option><option value="1" ${s.solo ? 'selected' : ''}>Solo dials</option></select></label><label>Prompts per player<select data-s="prompts" ${off}>${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${(s.prompts || 3) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
}

function play() {
  const { phase, me, players, settings } = S;
  if (phase === 'guess' && settings.solo && lastDialIndex !== S.index) {
    players.forEach(p => { delete cur[p.id]; });
    lastDialIndex = S.index;
  }
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone');
  let body = '';
  if (phase === 'write' && (S.submitted || sending)) {
    const waiting = S.waiting ?? players.filter(p => p.id !== me.id).map(p => p.id);
    const names = waiting.map(id => `<span>${name(id)}</span>`).join('');
    body = `<h2 id="clock">${clock()}</h2>
      <div class="dc-wait">${tutDial(`<g class="tn loop"><line x1="100" y1="100" x2="34" y2="100" stroke="#14213d" stroke-width="5.5" stroke-linecap="round"/><line x1="100" y1="100" x2="34" y2="100" stroke="#ff3b4e" stroke-width="3.2" stroke-linecap="round"/></g>`)}</div>
      <h2 style="text-align:center">Hints submitted!</h2>
      <p style="text-align:center">${waiting.length ? 'Waiting on' : 'Everyone is done. Starting the guessing phase.'}</p>
      ${waiting.length ? `<div class="waiters">${names}</div>` : ''}<div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>
      ${me.host ? '<button data-a="force">End writing now (if someone is away)</button>' : ''}`;
  } else if (phase === 'write') {
    const i = Number(chosen) || 0, b = S.boards[i];
    const filled = S.boards.filter(x => (drafts[x.id] ?? x.hint ?? '').trim()).length;
    body = `<h2 id="clock">${clock()}</h2>${S.writeWarning ? `<p class="lobby-alert" role="status">${esc(S.writeWarning)}</p>` : ''}<p>Prompt ${i + 1} of ${S.boards.length}. Hint at the middle of the colors.</p>
      ${dial(b.target)}${ends(b)}
      <input data-draft="${b.id}" maxlength="60" placeholder="Your hint" value="${esc(drafts[b.id] ?? b.hint)}">
      <div style="display:flex;gap:.5rem"><button data-page="${i - 1}" ${i ? '' : 'disabled'}>Back</button><button data-page="${i + 1}" ${i + 1 < S.boards.length ? '' : 'disabled'}>Next prompt</button></div>
      <p id="filled">${filled} of ${S.boards.length} boxes filled</p>
      <button id="submit" class="go sub ${filled === S.boards.length ? 'ready' : ''}" data-d="submit" ${filled === S.boards.length ? '' : 'disabled'}>Submit all answers</button>
      ${me.host ? (S.submitted ? '<button data-a="force">End writing now</button>' : '<p class="wait">Submit all your hints before ending the writing phase early.</p>') : ''}`;
  } else if (phase === 'guess') {
    const { board, result, locked } = S, writer = board.owner === me.id;
    const canMove = !writer && !result && locked == null;
    const at = settings.solo ? locked ?? local ?? 50 : local ?? S.dial;
    const who = id => players.find(p => p.id === id)?.name || 'Someone';
    const needles = result?.rows ? result.rows.map(r => [r.id, r.at, who(r.id)])
      : writer && settings.solo ? Object.entries(S.live || {}).map(([id, v]) => [id, v, who(id)])
      : [[settings.solo ? me.id : 'dial', at, '']];
    if (canMove) cur[needles[0][0]] = at;
    body = `<p class="dc-round-intro">Hint ${S.index + 1} of ${S.total}, by ${name(board.owner)}${settings.solo ? '' : ` · Team score ${S.team}`}</p>
      <h2 style="text-align:center">“${esc(board.hint)}”</h2>${dial(board.target, needles, true, canMove)}${ends(board)}`;
    if (result) {
      body += result.rows
        ? result.rows.map(r => `<div class="dc-result">${name(r.id)}: +${r.pts}</div>`).join('') + `<div class="dc-result">${name(board.owner)} (hint): +${result.bonus}</div>`
        : `<h2 class="dc-result">+${result.pts} points</h2>`;
      body += `<p class="dc-intermission" id="intermission-clock" role="status">${S.paused ? 'Paused' : (S.index + 1 < S.total ? 'Next hint' : 'Final score') + ' in'} ${intermissionClock()}s</p>`;
      body += me.host ? `<div class="intermission-actions"><button class="go" data-d="next">${S.index + 1 < S.total ? 'Next hint now' : 'See final score now'}</button><button class="timer-toggle" data-d="pause" aria-pressed="${!!S.paused}">${S.paused ? 'Resume timer' : 'Pause timer'}</button></div>` : '<p>Moving on automatically…</p>'; 
    } else {
      body += writer ? '<p>Your hint. Stay quiet while the others guess.</p>'
        : canMove ? '<p>Drag the red dial.</p><button class="go" data-d="lock">Lock in guess</button>' : '<p>Locked. Waiting for the others.</p>';
      if (me.host) body += '<button data-a="tally">Reveal now</button>';
    }
  } else return gauge();
  return `<h1>Dead Center</h1>${body}<button class="leave-link" data-a="leave">Leave game</button>`;
}

// Tutorial art: a small animated dial.
const tutDial = (inner, extra = '') => `<div style="position:relative">
  <svg viewBox="0 0 200 110" style="width:16rem;overflow:visible" aria-hidden="true"><path d="M6 100A94 94 0 0 1 194 100Z" fill="var(--ink)"/><path d="M14 100A86 86 0 0 1 186 100Z" fill="#2f4f86"/>${inner}<circle cx="100" cy="100" r="10" fill="#ff3b4e" stroke="#14213d" stroke-width="2"/></svg>${extra}</div>`;
const sweep = (deg, delay = 0) => `<g class="tn" style="--to:${deg}deg;animation-delay:${delay}s"><line x1="100" y1="100" x2="34" y2="100" stroke="#14213d" stroke-width="5.5" stroke-linecap="round"/><line x1="100" y1="100" x2="34" y2="100" stroke="#ff3b4e" stroke-width="3.2" stroke-linecap="round"/></g>`;
const tag = (deg, text, r = 64) => { const p = xy(deg / 1.8, r), w = text.length * 3.8 + 9; return `<g transform="translate(${p})"><g class="tt"><rect x="${-w / 2}" y="-6" width="${w}" height="12" rx="6" fill="#1d2540" stroke="#ffb74d"/><text y="2.3" font-size="6.5" font-weight="700" text-anchor="middle" fill="#fff">${text}</text></g></g>`; };
const bubble = t => `<div class="tbubble">${t}</div>`;
const tends = (l, r) => `<div style="display:flex;justify-content:space-between;width:16rem;font-weight:700;margin-top:.3rem"><span>← ${l}</span><span>${r} →</span></div>`;
const phases = `<div class="ph"><div><b>1</b>Write hints</div><span>&rarr;</span><div><b>2</b>Guess</div></div>`;
const SCORING = 'Land in the middle for 4 points, the next bands for 3, the outer bands for 2. Miss the colors and you score 0.';
function dialScenes(solo, n) {
  const one = n === 1;
  return [
    [phases, 'This game has 2 phases. Phase 1: everyone secretly writes hints. Phase 2: everyone guesses where each hint points. We will go through each one.', 'How the game works'],
    [tutDial(bandsAt(50), tends('Hot', 'Cold')), 'Every board is a half-circle dial between two opposite words, like Hot and Cold. Somewhere on it is a hidden target, shown by the colored zone. Only the person who owns the board can see the target.', 'The board'],
    [tutDial(bandsAt(50), bubble('“Cozy”') + tends('Hot', 'Cold')), `You get ${n} ${one ? 'board. Type' : 'boards. For each one, type'} a short clue that points at the middle of the colored zone. If the target is halfway between Hot and Cold, a clue like “Cozy” works. ${one ? 'When your box is filled' : 'Use Back and Next prompt to reach your other boards. When every box is filled'}, tap Submit all answers.`, 'Phase 1 of 2 · Write hints'],
    [`<div class="ph"><div><b>5:00</b>to write</div><div><b>${n} of ${n}</b>${one ? 'box' : 'boxes'} filled</div></div>`, 'Everyone writes at the same time. After you submit, you wait on a loading screen until everyone else has submitted. Then, or when the 5 minutes run out, Phase 2 starts by itself.', 'Phase 1 of 2 · Write hints'],
    solo
      ? [tutDial(sweep(70) + sweep(112, .3) + tag(70, 'Ann', 56) + tag(112, 'Ben', 44), tends('Hot', 'Cold')), 'Now the hints come up one at a time. You will see the hint, but not the target. Drag your own red needle to where you think the hint points, then tap Lock in guess. The person who wrote the hint stays quiet and watches.', 'Phase 2 of 2 · Guess']
      : [tutDial(sweep(90), tends('Hot', 'Cold')), 'Now the hints come up one at a time. You will see the hint, but not the target. Everyone except the writer shares one dial. Talk it over, drag the red needle to where the hint points, then tap Lock in guess. The writer stays quiet.', 'Phase 2 of 2 · Guess'],
    solo
      ? [tutDial(bandsAt(50) + sweep(88) + sweep(110, .3) + tag(88, 'Ann +4', 60) + tag(110, 'Ben +2', 44), tends('Hot', 'Cold')), SCORING + ' The writer gets 1 point for each guesser in the colors, and 2 for each guesser in the 4.', 'Phase 2 of 2 · Scoring']
      : [tutDial(bandsAt(50) + sweep(88), bubble('+4') + tends('Hot', 'Cold')), SCORING + ' All points go into one team score.', 'Phase 2 of 2 · Scoring'],
    [tutDial(zones() + sweep(solo ? 130 : 144) + (solo ? sweep(104, .3) + tag(130, 'Ann', 56) + tag(104, 'Ben', 44) : '')), 'After everyone locks in, the target is revealed and points are added. The host taps Next hint. At the end, a gauge from Poor to Amazing shows how you did' + (solo ? ', and the most points wins.' : '.'), 'The end']
  ];
}
const scenes = () => dialScenes(!!S.settings.solo, S.settings.prompts || 3);

function onTurn(phase) {
  endTutorial();
  endCut();
  local = null; dragging = false;
  if (phase === 'write') Object.keys(drafts).forEach(k => delete drafts[k]);
  Object.keys(cur).forEach(k => delete cur[k]);
  lastDialIndex = null;
  autoSent = false;
  if (phase === 'write' && S.settings.tutorial) tutorial(scenes(), () => {});
  ended = false;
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
  // Share the position while dragging so others can watch it move. At most twice a second,
  // and the last position is still sent if the finger stops moving.
  clearTimeout(shareTimer);
  const wait = 500 - (Date.now() - sentAt);
  if (wait <= 0) share(); else shareTimer = setTimeout(share, wait);
}
let shareTimer;
function share() {
  if (!dragging || local === null) return;
  sentAt = Date.now(); api('move', { at: local, n: S.index });
}
document.addEventListener('pointerdown', e => { if (e.target.closest?.('#dial[data-interactive="true"]')) { dragging = true; turn(e); } });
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
document.addEventListener('input', e => {
  if (!e.target.dataset.draft) return;
  drafts[e.target.dataset.draft] = e.target.value;
  // The submit button turns from gray to color as soon as every box has an answer.
  const filled = S.boards.filter(b => (drafts[b.id] ?? b.hint ?? '').trim()).length, ready = filled === S.boards.length;
  const btn = $('#submit');
  if (btn) { btn.disabled = !ready; btn.classList.toggle('ready', ready); }
  const note = $('#filled');
  if (note) note.textContent = `${filled} of ${S.boards.length} boxes filled`;
});
document.addEventListener('click', e => {
  if (S?.game !== 'dial') return;
  const page = e.target.closest('[data-page]');
  if (page) {
    // What you typed is kept on this phone while you move between prompts.
    chosen = page.dataset.page; render();
    return;
  }
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const { d, id } = b.dataset;
  if (d === 'submit') {
    if (sending || S.submitted) return;
    const hints = S.boards.map(x => ({ id: x.id, text: (drafts[x.id] ?? x.hint ?? '').trim() }));
    sending = true; last = ''; render();            // waiting screen appears right away
    api('submit', { hints }).finally(() => { sending = false; last = ''; render(); });
    return;
  }
  else api(d, { n: S.index, at: local ?? S.dial ?? 50 });
});
// The app's shared state is declared after game modules load. The observer
// starts the loop after the first render, when that state is initialized.
setInterval(() => {
  if (S?.game !== 'dial') return;
  // Refresh faster while a dial is moving.
  if (S.phase === 'guess' && !S.result && !dragging && !document.hidden && Date.now() - polled > 900) { polled = Date.now(); api('state'); }
  if (S.phase === 'guess' && S.result) {
    const el = $('#intermission-clock');
    if (el) el.textContent = `${S.paused ? 'Paused' : (S.index + 1 < S.total ? 'Next hint' : 'Final score') + ' in'} ${intermissionClock()}s`;
    return;
  }
  if (S.phase !== 'write') return;
  const el = $('#clock');
  if (el) { const left = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)); el.textContent = clock(); el.classList.toggle('urgent', left <= 3); el.classList.toggle('warning', left > 3 && left <= 10); }
  if (Date.now() >= S.deadline) {
    // Time is up: hand in whatever has been typed, then let the server move on.
    if (!S.submitted && !sending && !autoSent) { autoSent = true; api('submit', { hints: S.boards.map(x => ({ id: x.id, text: (drafts[x.id] ?? x.hint ?? '').trim() })) }); }
    if (Date.now() >= S.deadline + 8500 && Date.now() - ticked > 3000) { ticked = Date.now(); api('tick'); }
  }
}, 500);

const art = tutDial(bandsAt(42) + `<g transform="rotate(${52 * 1.8} 100 100)"><line x1="100" y1="100" x2="34" y2="100" stroke="#14213d" stroke-width="5.500" stroke-linecap="round"/><line x1="100" y1="100" x2="34" y2="100" stroke="#ff3b4e" stroke-width="3.200" stroke-linecap="round"/></g>`).replace(/style="width:16rem;overflow:visible"/, 'style="overflow:visible"').replace(/^<div[^>]*>/, '').replace(/<\/div>$/, '');
return { art, name: 'Dead Center', min: 2, blurb: 'Write clues that point to a hidden spot between two opposites, then guess where it is on the dial.', rules, howto: scenes, play, onTurn, busy: () => dragging };
})();
