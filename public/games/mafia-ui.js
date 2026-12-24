(window.Games ||= {}).mafia = (() => {
function rules(s, off) {
  const box = (k, t) => `<label>${t}<input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''} ${off}></label>`;
  return `<label>Mafia members<input type="number" min="1" max="5" data-s="mafia" value="${s.mafia}" ${off}></label>
  ${box('detective', 'Detective')}${box('doctor', 'Doctor')}${box('selfSave', 'Doctor can save themselves')}${box('reveal', 'Reveal roles on death')}${box('tutorial', 'Show tutorial')}<label>Break between day and night<select data-s="wait" ${off}>${[10, 15, 30, 60].map(v => `<option value="${v}" ${(s.wait || 15) === v ? 'selected' : ''}>${v} seconds</option>`).join('')}</select></label>`;
}
// Players sit around a table, with you at the bottom.
function circle(sel) {
  const { players, me, phase } = S, n = players.length, mine = players.findIndex(p => p.id === me.id);
  const night = phase === 'night';
  return `<div class="circle ${n > 10 ? 'many' : ''}">${players.map((p, i) => {
    const a = Math.PI / 2 + (i - mine) * 2 * Math.PI / n;
    const open = phase !== 'over' && !S.advanceAt && !S.paused && me.alive && !me.pick && p.alive && !(night && me.role === 'mafia' && p.role === 'mafia') && !(night && me.role === 'doctor' && p.id === me.id && !S.settings.selfSave);
    const note = !p.alive || phase === 'over' || S.spectator ? p.role || 'out' : p.id === me.id ? 'you' : '';
    const voted = phase === 'day' && p.alive && !S.waiting.includes(p.name);
    return `<button class="seat ${p.alive ? '' : 'dead'} ${voted ? 'voted' : ''}" style="left:${50 + (n > 10 ? 42 : 32) * Math.cos(a)}%;top:${50 + (n > 10 ? 43 : 33) * Math.sin(a)}%" data-pick="${p.id}" aria-pressed="${sel === p.id}" ${open ? '' : 'disabled'}><span>${voted ? '✓ ' : ''}${esc(p.name)}</span><i></i><span>${note || '&nbsp;'}</span></button>`;
  }).join('')}</div>`;
}
function game() {
  const { me, phase, players } = S, night = phase === 'night';
  const news = S.log.slice(-1).map(l => `<p class="news">${esc(l)}</p>`).join('');
  if (phase === 'over') {
    const mafia = players.filter(p => p.role === 'mafia'), town = players.filter(p => p.role !== 'mafia');
    const alive = players.filter(p => p.alive), dead = players.filter(p => !p.alive);
    const winners = S.winner === 'town' ? town : mafia;
    const roles = [...players].sort((a,b) => Number(b.alive)-Number(a.alive)).map(p => `<li class="${p.alive ? 'mp-leader' : ''}"><span class="name">${esc(p.name)} <small>${esc(p.role || 'player')}</small></span><b>${p.alive ? 'Survived' : 'Out'}</b></li>`).join('');
    return `<section class="end-board"><p class="eyebrow">Mafia · ${S.round} rounds</p><h1>${S.winner === 'town' ? 'The villagers win' : 'The Mafia win'}</h1><div class="end-champion">${winners.length} winning ${S.winner === 'town' ? 'villagers' : 'Mafia'}<small>${alive.length} survived · ${dead.length} eliminated</small></div>
      <div class="end-stats"><div class="end-stat"><b>${S.round}</b><span>Rounds played</span></div><div class="end-stat"><b>${mafia.length}</b><span>Mafia revealed</span></div><div class="end-stat"><b>${alive.length}</b><span>Survivors</span></div></div>
      <h2>Final roles</h2><ul class="roster">${roles}</ul>${news}
      ${me.host ? '<button class="go" data-a="lobby">Play again</button>' : '<p class="wait">Waiting for the host.</p>'}<button class="leave-link" data-a="leave">Leave game</button></section>`;
  }
  const prompt = !night ? 'Discuss, then vote to eliminate a player' : { mafia: 'Choose a player for the Mafia to target', doctor: 'Choose a player to protect tonight', detective: 'Choose a player to investigate', villager: 'Choose a player you suspect' }[me.role];
  const sel = me.pick || chosen;
  const waitingCount = night ? Number(S.waiting) || 0 : S.waiting.length;
  const submitted = players.filter(p => p.alive).length - waitingCount;
  const waitingNames = night ? '' : S.waiting.map(esc).join(' · ');
  const statusTitle = (S.advanceAt || S.paused) ? (S.paused ? 'Timer paused' : 'Next phase is starting') : !me.alive ? 'You are out — watch the round' : me.pick ? 'Your choice is locked' : 'Your move';
  const statusDetail = (S.advanceAt || S.paused) ? (S.paused ? 'The host paused the transition. Take your time.' : 'The countdown will start the next phase automatically.') : !me.alive ? 'You no longer need to choose.' : me.pick ? 'Keep your choice private. The phase advances when everyone has locked in.' : prompt;
  const progress = (S.advanceAt || S.paused)
    ? `<b>${S.paused ? 'Round transition paused' : 'Round transition'}</b><span>${S.paused ? 'Waiting for the host to resume.' : 'Everyone gets a short breather before the next phase.'}</span>`
    : waitingCount
      ? `<b>Waiting for ${waitingCount} ${waitingCount === 1 ? 'player' : 'players'}</b>${waitingNames ? `<span>${waitingNames}</span>` : ''}`
      : '<b>Everyone is ready</b><span>Moving to the next phase…</span>';
  const intermission = S.paused ? Math.max(0, Math.ceil((S.advanceRemaining || 0) / 1000)) : S.advanceAt ? Math.max(0, Math.ceil((S.advanceAt - Date.now()) / 1000)) : 0;
  return `<div class="mafia-phase"><span class="mafia-phase-kicker">${night ? 'NIGHT PHASE' : 'DAY PHASE'} · ROUND ${S.round}</span><h1>${night ? 'Night' : 'Day'} ${S.round}</h1></div>${news}
  ${S.advanceAt || S.paused ? `<div class="mafia-intermission" id="intermission-clock" role="status"><b>${S.paused ? 'Paused' : (night ? 'Night begins' : 'Day begins') + ' in'} ${intermission}s</b><span>${S.paused ? 'The next phase is waiting for the host.' : 'Get ready for the next phase.'}</span>${me.host ? `<div class="intermission-actions"><button data-a="next">Start now</button><button class="timer-toggle" data-a="pause" aria-pressed="${!!S.paused}">${S.paused ? 'Resume timer' : 'Pause timer'}</button></div>` : ''}</div>` : ''}
  ${S.spectator ? '<div class="mafia-action" role="status"><b>You are spectating</b><span>You can see everything. Stay quiet.</span></div>' : `<button id="card">Hold to see your role</button>
  <div class="mafia-action" role="status"><b>${statusTitle}</b><span>${statusDetail}</span></div>`}
  ${circle(sel)}
  ${S.moves?.length ? `<ul class="roster">${S.moves.map(m => `<li><span class="name">${esc(m.from)}${m.role ? ` <small>${esc(m.role)}</small>` : ''}</span><b>→ ${esc(m.to)}</b></li>`).join('')}</ul>` : ''}
  ${!S.advanceAt && !S.paused ? (me.alive ? `${night ? '' : `<button data-pick="skip" aria-pressed="${sel === 'skip'}" ${me.pick ? 'disabled' : ''}>Vote for nobody</button>`}
    <button class="go" data-a="pick" ${me.pick || !chosen ? 'disabled' : ''}>${me.pick ? 'Choice locked' : 'Lock in choice'}</button>` : '') : ''}
  <div class="mafia-progress" role="status">${progress}<small>${submitted} of ${players.filter(p => p.alive).length} players locked in</small></div>
  ${me.host && !S.advanceAt && !S.paused ? '<button data-a="force">End this phase early</button>' : ''}<button class="leave-link" data-a="leave">Leave game</button>`;
}
function secret() {
  const { me, players } = S;
  const team = me.role === 'mafia' ? players.filter(p => p.role === 'mafia' && p.id !== me.id).map(p => {
    const w = players.find(x => x.id === p.wants);
    return `Partner: ${p.name}${w ? ', wants ' + w.name : ''}`;
  }) : [];
  return ['You are ' + (me.role === 'mafia' ? 'Mafia' : 'the ' + me.role), ...team, ...me.notes].join('\n');
}
// The moon or sun crosses the screen whenever the phase changes.
// Night and day each get their own screen. The page is swapped out, not tinted, and the page
// background and theme color change with it so the iPhone status bar matches.
let cycleTimer;
const CYCLE = { night: { color: '#0b0a24', title: 'Night falls' }, day: { color: '#ffd98a', title: 'Morning comes' } };
function endCycle() {
  clearTimeout(cycleTimer);
  document.querySelector('.cycle')?.remove();
  document.documentElement.classList.remove('cycle-night', 'cycle-day');
  document.querySelector('meta[name=theme-color]').content = '#f3ead9';
}
function sky(phase) {
  endCycle();
  const el = document.createElement('section');
  el.className = 'cycle ' + phase;
  el.innerHTML = `<div class="orbit" aria-hidden="true"><div class="orb"></div></div><h1 role="status">${CYCLE[phase].title}</h1><p>${phase === 'night' ? 'Night' : 'Day'} ${S.round}</p>`;
  document.documentElement.classList.add('cycle-' + phase);
  document.querySelector('meta[name=theme-color]').content = CYCLE[phase].color;
  document.body.append(el);
  window.scrollTo(0, 0);
  cycleTimer = setTimeout(endCycle, 3000);
}
// While the card is held the page is not redrawn, so another player locking in cannot close it.
// When you let go, it catches up on anything that happened in the meantime.
let held = false, holdTimer;
const peek = el => { held = true; el.style.whiteSpace = 'pre-line'; el.textContent = secret(); clearTimeout(holdTimer); holdTimer = setTimeout(release, 60000); };
function release() {
  if (!held) return;
  held = false; clearTimeout(holdTimer);
  const c = $('#card');
  if (c) c.textContent = 'Hold to see your role';
  last = ''; render();
}
document.addEventListener('pointerdown', e => { if (e.target.id === 'card') peek(e.target); });
['pointerup', 'pointercancel', 'blur'].forEach(t => (t === 'blur' ? window : document).addEventListener(t, release));
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
document.addEventListener('contextmenu', e => { if (e.target.id === 'card') e.preventDefault(); });
document.addEventListener('keydown', e => { if (e.target.id === 'card' && !e.repeat && (e.key === ' ' || e.key === 'Enter')) peek(e.target); });
document.addEventListener('keyup', e => { if (e.target.id === 'card') release(); });

setInterval(() => {
  if (S?.game !== 'mafia' || (!S.advanceAt && !S.paused)) return;
  const el = $('#intermission-clock');
  if (el) { const left = S.paused ? Math.max(0, Math.ceil((S.advanceRemaining || 0) / 1000)) : Math.max(0, Math.ceil((S.advanceAt - Date.now()) / 1000)); const label = S.paused ? 'Paused' : (S.phase === 'night' ? 'Night begins' : 'Day begins') + ' in'; el.querySelector('b').textContent = `${label} ${left}s`; }
}, 250);

// Short how-to-play shown on every phone when a game starts.
const roleBox = (a, b) => `<div class="tbox"><span>${a}</span><span style="color:var(--blood)">${b}</span></div>`;
const SCENES = [
  ['deal', 'Mafia is a game of secret roles. A few players are secretly the Mafia. Everyone else is a villager. The villagers must find the Mafia. The Mafia must stay hidden and take over.', 'The big idea'],
  [roleBox('Hold to see your role', 'You are Mafia'), 'At the start, press and hold the "Hold to see your role" button to peek at your role. Let go to hide it again. Never show your screen to anyone.', 'Step 1 · Your secret role'],
  ['dark', 'The game repeats two parts: Night, then Day. At night, you will see a circle of dots, one for each player. Tap a dot to choose that player, then tap "Lock in choice".', 'Step 2 · Night'],
  ['dark', 'What you pick depends on your role. Mafia: choose someone to kill. Doctor: choose someone to save. Detective: choose someone to check, and the app privately tells you if they are Mafia. Villager: your pick does nothing.', 'Step 2 · Night'],
  ['dark', 'Everyone taps a dot every night, even villagers, so nobody can tell who has a special job. Night ends when everyone has locked in.', 'Step 2 · Night'],
  ['vote', 'In the morning, a dot is crossed out if someone was killed and not saved. Now everyone talks, out loud or on a call, about who seems suspicious. Then everyone taps a dot to vote and locks in. The player with the most votes is out. A tie means nobody is out.', 'Step 3 · Day'],
  ['win', 'The villagers win when every Mafia member is out. The Mafia win when they are as many as everyone else left. If nobody has won yet, night begins again.', 'How to win']
];

// Vote count, elimination and night death scenes.
let seen = null;
function death(done) {
  overlay('death', '<i aria-hidden="true"></i><h2 role="status">You were killed in the night</h2>');
  later(3800, () => { endCut(); done(); });
}
function onTurn(phase) {
  endTutorial();
  endCut();
  endCycle();
  const ev = S.event, fresh = ev && ev.id !== seen;
  seen = ev?.id || null;
  const mafiaWon = S.winner === 'mafia';
  const next = () => { if (phase === 'over') winScene({ won: p => (p.role === 'mafia') === mafiaWon, cls: mafiaWon ? 'red' : 'gold', title: mafiaWon ? 'The Mafia win' : 'The villagers win' }); else if (phase === 'night' || phase === 'day') sky(phase); };
  if (fresh && ev.type === 'vote') return voteScene(ev, { nobody: true, none: 'Nobody was voted out', role: ev.role && (ev.role === 'mafia' ? 'They were Mafia' : `They were the ${ev.role}`) }, next);
  if (fresh && ev.type === 'night' && ev.out === S.me.id) return death(next);
  if (phase === 'night' && S.round === 1 && S.settings.tutorial) tutorial(SCENES, () => sky(phase));
  else next();
}

const art = `<svg viewBox="0 0 160 100" aria-hidden="true"><rect x="22" y="28" width="108" height="24" rx="6" fill="#d2461f" stroke="#26201b" stroke-width="3"/><rect x="12" y="34" width="14" height="12" rx="3" fill="#26201b"/><rect x="40" y="21" width="12" height="7" rx="2" fill="#26201b"/><path d="M98 52h30l-8 38a6 6 0 0 1-6 5h-10a6 6 0 0 1-6-7z" fill="#f2c14e" stroke="#26201b" stroke-width="3" stroke-linejoin="round"/><path d="M60 52c0 14 6 18 17 18h7" fill="none" stroke="#26201b" stroke-width="3" stroke-linecap="round"/><path d="M78 52v10" stroke="#26201b" stroke-width="3" stroke-linecap="round"/></svg>`;
return { art, leave: endCycle, name: 'Mafia', min: 4, blurb: 'Hidden roles. The Mafia secretly kill at night and the town votes out suspects by day. The app runs the whole game.', rules, howto: () => SCENES, play: game, onTurn, busy: () => held };
})();
