// Vote and win animations shared by every game.
let waits = [];
const later = (ms, fn) => waits.push(setTimeout(fn, ms));
function endCut() { waits.forEach(clearTimeout); waits = []; document.querySelector('.cut')?.remove(); }
function overlay(cls, html) {
  const el = document.createElement('div');
  el.className = 'cut ' + cls;
  el.innerHTML = html;
  document.body.append(el);
  return el;
}
function voteScene(ev, opts, done) {
  const { players, me } = S, n = players.length, mine = players.findIndex(p => p.id === me.id);
  // Show everyone who was alive for this vote.
  const list = players.map((p, i) => ({ p, i })).filter(({ p }) => p.alive || p.id === ev.out);
  const seats = list.map(({ p, i }) => {
    const a = Math.PI / 2 + (i - mine) * 2 * Math.PI / n;
    return `<div class="voter" data-id="${p.id}" style="left:${50 + 42 * Math.cos(a)}%;top:${50 + 42 * Math.sin(a)}%">${esc(p.name)}<i></i><strong>0</strong><span></span></div>`;
  }).join('');
  const el = overlay('', `<h1>The votes are in</h1><div class="stage">${seats}</div>${opts.nobody ? `<p>Votes for nobody: ${ev.votes.skip || 0}</p>` : ''}<h2 role="status"></h2>`);
  const voters = [...el.querySelectorAll('.voter')], max = Math.max(0, ...Object.values(ev.votes));
  for (let k = 1; k <= max; k++) later(k * 600, () => voters.forEach(v => { v.querySelector('strong').textContent = Math.min(k, ev.votes[v.dataset.id] || 0); }));
  let t = max * 600 + 1200;
  const out = voters.find(v => v.dataset.id === ev.out), title = el.querySelector('h2');
  if (out) {
    later(t, () => voters.forEach(v => v.classList.add(v === out ? 'chosen' : 'dim')));
    later(t += 1500, () => { out.classList.add('red'); title.textContent = `${players.find(p => p.id === ev.out).name} was voted out`; });
    if (opts.role) later(t += 2000, () => { out.querySelector('span').textContent = opts.role; });
  } else later(t, () => { title.textContent = opts.none; });
  later(t + 3000, () => { endCut(); done(); });
}
// The winning team gathers in the middle.
function winScene({ won, cls, title }) {
  const { players, me } = S, n = players.length, mine = players.findIndex(p => p.id === me.id);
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
    voters.forEach(v => { if (team.some(p => p.id === v.dataset.id)) v.classList.add(cls); });
    el.querySelector('h1').textContent = title;
  });
  later(8000, endCut);
}

// Slides of [visual, text, label]. A visual is a scene class name, or HTML starting with "<".
let timer, tutorialScrollLock = null;
function endTutorial() {
  clearTimeout(timer);
  document.querySelector('.tutorial')?.remove();
  if (tutorialScrollLock) {
    const { y, styles } = tutorialScrollLock;
    Object.entries(styles).forEach(([key, value]) => { document.body.style[key] = value; });
    tutorialScrollLock = null;
    window.scrollTo(0, y);
  }
}
// Each game's tutorial plays by itself once per phone. "How to play" replays it.
function tutorial(scenes, done, replay) {
  const key = 'tutorial:' + S.game;
  try {
    if (!replay && localStorage.getItem(key)) return done();
    localStorage.setItem(key, '1');
  } catch {}
  const el = document.createElement('div');
  el.className = 'tutorial';
  let manual = false;
  const finish = () => { endTutorial(); done(); };
  const show = i => {
    clearTimeout(timer);
    if (i >= scenes.length) return finish();
    const [kind, text, label] = scenes[i];
    const art = kind.startsWith('<') ? kind : `<div class="scene ${kind}" aria-hidden="true">${'<b></b>'.repeat(5)}</div>`;
    el.innerHTML = `${label ? `<small class="tkick">${label}</small>` : ''}${art}<p role="status">${text}</p><small>${i + 1} of ${scenes.length}</small>
      <div class="trow"><button data-back ${i ? '' : 'disabled'}>Back</button><button data-next class="go">${i + 1 === scenes.length ? 'Done' : 'Next'}</button></div><button class="tskip" data-skip>Skip tutorial</button>`;
    el.querySelector('[data-back]').onclick = () => { manual = true; show(i - 1); };
    el.querySelector('[data-next]').onclick = () => { manual = true; show(i + 1); };
    el.querySelector('[data-skip]').onclick = finish;
    // Auto-advance slowly until the player takes over with the buttons.
    if (!manual) timer = setTimeout(() => show(i + 1), 3000 + text.split(' ').length * 450);
  };
  // iOS Safari can scroll the page behind a fixed overlay. Freeze the body
  // at its current position for the entire tutorial, then restore it on exit.
  const y = window.scrollY;
  const styles = { position: document.body.style.position, top: document.body.style.top, left: document.body.style.left, right: document.body.style.right, width: document.body.style.width, overflow: document.body.style.overflow };
  tutorialScrollLock = { y, styles };
  Object.assign(document.body.style, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' });
  document.body.append(el);
  show(0);
}
