(window.Games ||= {}).mafia = (() => {
function rules(s, off) {
  const box = (k, t) => `<label>${t}<input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''} ${off}></label>`;
  return `<label>Mafia members<input type="number" min="1" max="5" data-s="mafia" value="${s.mafia}" ${off}></label>
  ${box('detective', 'Detective')}${box('doctor', 'Doctor')}${box('selfSave', 'Doctor can save themselves')}${box('reveal', 'Reveal roles on death')}`;
}
// Players sit around a table, with you at the bottom.
function circle(sel) {
  const { players, me, phase } = S, n = players.length, mine = players.findIndex(p => p.id === me.id);
  const night = phase === 'night';
  return `<div class="circle ${n > 10 ? 'many' : ''}">${players.map((p, i) => {
    const a = Math.PI / 2 + (i - mine) * 2 * Math.PI / n;
    const open = phase !== 'over' && me.alive && !me.pick && p.alive && !(night && me.role === 'mafia' && p.role === 'mafia') && !(night && me.role === 'doctor' && p.id === me.id && !S.settings.selfSave);
    const note = !p.alive || phase === 'over' ? p.role || 'out' : p.id === me.id ? 'you' : '';
    const voted = phase === 'day' && p.alive && !S.waiting.includes(p.name);
    return `<button class="seat ${p.alive ? '' : 'dead'} ${voted ? 'voted' : ''}" style="left:${50 + (n > 10 ? 42 : 32) * Math.cos(a)}%;top:${50 + (n > 10 ? 43 : 33) * Math.sin(a)}%" data-pick="${p.id}" aria-pressed="${sel === p.id}" ${open ? '' : 'disabled'}><span>${voted ? '✓ ' : ''}${esc(p.name)}</span><i></i><span>${note || '&nbsp;'}</span></button>`;
  }).join('')}</div>`;
}
function game() {
  const { me, phase, players } = S, night = phase === 'night';
  const news = S.log.slice(-2).map(l => `<p class="news">${esc(l)}</p>`).join('');
  if (phase === 'over') return `<h1>${S.winner === 'town' ? 'The villagers win' : 'The Mafia win'}</h1>${news}
    ${circle()}
    ${me.host ? '<button class="go" data-a="lobby">Play again</button>' : ''}<button data-a="leave">Leave room</button>`;
  const prompt = !night ? 'Talk it out, then vote' : { mafia: 'Choose who to kill', doctor: 'Choose who to save', detective: 'Choose who to investigate', villager: 'Who do you suspect?' }[me.role];
  const sel = me.pick || chosen;
  return `<h1>${night ? 'Night' : 'Day'} ${S.round}</h1>${news}
  <button id="card">Hold to see your role</button>
  <h2>${me.alive ? prompt : 'You are out. Watch quietly.'}</h2>
  ${circle(sel)}
  ${me.alive ? `${night ? '' : `<button data-pick="skip" aria-pressed="${sel === 'skip'}" ${me.pick ? 'disabled' : ''}>Vote for nobody</button>`}
    <button class="go" data-a="pick" ${me.pick || !chosen ? 'disabled' : ''}>${me.pick ? 'Choice locked' : 'Lock in choice'}</button>` : ''}
  ${night ? `<p>Waiting on ${S.waiting} player(s).</p>` : ''}
  ${me.host ? '<button data-a="force">End this phase now (if someone is away)</button>' : ''}<button data-a="leave">Leave game</button>`;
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
function sky(phase) {
  document.querySelector('.sky')?.remove();
  const el = document.createElement('div');
  el.className = 'sky ' + phase;
  el.innerHTML = `<div class="orbit" aria-hidden="true"><div class="orb"></div></div><p role="status">${phase === 'night' ? 'Night falls' : 'Morning comes'}</p>`;
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}
document.addEventListener('pointerdown', e => { if (e.target.id === 'card') { e.target.style.whiteSpace = 'pre-line'; e.target.textContent = secret(); } });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { const c = $('#card'); if (c) c.textContent = 'Hold to see your role'; }));
document.addEventListener('keydown', e => { if (e.target.id === 'card' && (e.key === ' ' || e.key === 'Enter')) e.target.textContent = secret(); });
document.addEventListener('keyup', e => { if (e.target.id === 'card') e.target.textContent = 'Hold to see your role'; });

// Short how-to-play shown on every phone when a game starts.
const SCENES = [
  ['deal', 'Everyone gets a secret role. Hold the card to peek at yours.'],
  ['dark', 'At night, everyone taps a dot and locks in, so nobody stands out. The Mafia choose a victim.'],
  ['vote', 'By day, talk it out and vote someone off.'],
  ['win', 'The villagers win by removing all the Mafia. The Mafia win when they equal everyone else.']
];
let timer;
function endTutorial() { clearTimeout(timer); document.querySelector('.tutorial')?.remove(); }
function tutorial(done) {
  const el = document.createElement('div');
  el.className = 'tutorial';
  const finish = () => { endTutorial(); done(); };
  const show = i => {
    if (i === SCENES.length) return finish();
    const [kind, text] = SCENES[i];
    el.innerHTML = `<div class="scene ${kind}" aria-hidden="true">${'<b></b>'.repeat(5)}</div><p role="status">${text}</p><small>${i + 1} of ${SCENES.length}</small><button>Skip</button>`;
    el.querySelector('button').onclick = () => { clearTimeout(timer); show(i + 1); };
    // Longer text stays up longer.
    timer = setTimeout(() => show(i + 1), 1500 + text.split(' ').length * 400);
  };
  document.body.append(el);
  show(0);
}
// Vote count, elimination and night death scenes.
let seen = null, waits = [];
const later = (ms, fn) => waits.push(setTimeout(fn, ms));
function endCut() { waits.forEach(clearTimeout); waits = []; document.querySelector('.cut')?.remove(); }
function overlay(cls, html) {
  const el = document.createElement('div');
  el.className = 'cut ' + cls;
  el.innerHTML = html;
  document.body.append(el);
  return el;
}
function death(done) {
  overlay('death', '<i aria-hidden="true"></i><h2 role="status">You were killed in the night</h2>');
  later(3800, () => { endCut(); done(); });
}
function voteScene(ev, done) {
  const { players, me } = S, n = players.length, mine = players.findIndex(p => p.id === me.id);
  // Show everyone who was alive for this vote.
  const list = players.map((p, i) => ({ p, i })).filter(({ p }) => p.alive || p.id === ev.out);
  const seats = list.map(({ p, i }) => {
    const a = Math.PI / 2 + (i - mine) * 2 * Math.PI / n;
    return `<div class="voter" data-id="${p.id}" style="left:${50 + 42 * Math.cos(a)}%;top:${50 + 42 * Math.sin(a)}%">${esc(p.name)}<i></i><strong>0</strong><span></span></div>`;
  }).join('');
  const el = overlay('', `<h1>The votes are in</h1><div class="stage">${seats}</div><p>Votes for nobody: ${ev.votes.skip || 0}</p><h2 role="status"></h2>`);
  const voters = [...el.querySelectorAll('.voter')], max = Math.max(0, ...Object.values(ev.votes));
  for (let k = 1; k <= max; k++) later(k * 600, () => voters.forEach(v => { v.querySelector('strong').textContent = Math.min(k, ev.votes[v.dataset.id] || 0); }));
  let t = max * 600 + 1200;
  const out = voters.find(v => v.dataset.id === ev.out), title = el.querySelector('h2');
  if (out) {
    later(t, () => voters.forEach(v => v.classList.add(v === out ? 'chosen' : 'dim')));
    later(t += 1500, () => { out.classList.add('red'); title.textContent = `${players.find(p => p.id === ev.out).name} was voted out`; });
    if (ev.role) later(t += 2000, () => { out.querySelector('span').textContent = ev.role === 'mafia' ? 'They were Mafia' : `They were the ${ev.role}`; });
  } else later(t, () => { title.textContent = 'Nobody was voted out'; });
  later(t + 3000, () => { endCut(); done(); });
}
// The winning team gathers in the middle.
function winScene() {
  const { players, me, winner } = S, n = players.length, mine = players.findIndex(p => p.id === me.id);
  const won = p => (p.role === 'mafia') === (winner === 'mafia');
  const spot = (a, r) => [`${50 + r * Math.cos(a)}%`, `${50 + r * Math.sin(a)}%`];
  const seats = players.map((p, i) => {
    const [x, y] = spot(Math.PI / 2 + (i - mine) * 2 * Math.PI / n, 42);
    return `<div class="voter" data-id="${p.id}" style="left:${x};top:${y}">${esc(p.name)}<i></i></div>`;
  }).join('');
  const el = overlay('win', `<h1></h1><div class="stage">${seats}</div><button>Continue</button>`);
  const voters = [...el.querySelectorAll('.voter')], team = players.filter(won);
  el.querySelector('button').onclick = endCut;
  later(1000, () => voters.forEach(v => {
    const k = team.findIndex(p => p.id === v.dataset.id);
    if (k < 0) return v.classList.add('dim');
    const [x, y] = spot(2 * Math.PI * k / team.length, team.length > 1 ? Math.min(30, 12 + team.length * 2) : 0);
    Object.assign(v.style, { left: x, top: y });
  }));
  later(2400, () => {
    voters.forEach(v => { if (team.some(p => p.id === v.dataset.id)) v.classList.add(winner === 'mafia' ? 'red' : 'gold'); });
    el.querySelector('h1').textContent = winner === 'mafia' ? 'The Mafia win' : 'The villagers win';
  });
  later(8000, endCut);
}
function onTurn(phase) {
  endTutorial();
  endCut();
  const ev = S.event, fresh = ev && ev.id !== seen;
  seen = ev?.id || null;
  const next = () => { if (phase === 'over') winScene(); else if (phase === 'night' || phase === 'day') sky(phase); };
  if (fresh && ev.type === 'vote') return voteScene(ev, next);
  if (fresh && ev.type === 'night' && ev.out === S.me.id) return death(next);
  if (phase === 'night' && S.round === 1) tutorial(() => sky(phase));
  else next();
}

return { name: 'Mafia', rules, play: game, onTurn };
})();
