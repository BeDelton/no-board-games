(window.Games ||= {}).countup = (() => {
let seen = null, polled = 0;

const heart = on => `<svg viewBox="0 0 24 22" width="26" height="24" aria-hidden="true"><path d="M12 21C5 15 1 11.500 1 7a5.500 5.500 0 0 1 11-1 5.500 5.500 0 0 1 11 1c0 4.500-4 8-11 14z" fill="${on ? 'var(--accent)' : 'none'}" stroke="var(--ink)" stroke-width="2"/></svg>`;
const hearts = (n, max) => `<div class="cu-hearts" aria-label="${n} lives left">${Array.from({ length: max }, (_, i) => heart(i < n)).join('')}</div>`;
const card = (n, cls = '', style = '') => `<div class="cu-card ${cls}" style="${style}">${cls.includes('back') ? '' : n}</div>`;

function rules(s, off) {
  const box = (k, t) => `<label>${t}<input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''} ${off}></label>`;
  return `<label>Lives<select data-s="lives" ${off}><option value="0">Automatic</option>${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${s.lives === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <label>Levels<input type="number" min="1" max="12" data-s="levels" value="${s.levels}" ${off}></label>${box('tutorial', 'Show tutorial')}`;
}

function play() {
  const { me, players, pile, phase, level, levels, lives, maxLives } = S;
  const name = id => esc(players.find(p => p.id === id)?.name || 'Someone');
  if (phase === 'over') {
    const cleared = S.won ? level : Math.max(0, level - 1);
    const next = S.canMore && me.host ? `<button class="go" data-a="more">Keep going to level ${level + 1}</button>` : '';
    const stats = `<div class="end-stats">
      <div class="end-stat"><b>${S.played || 0}</b><span>Cards played this level</span></div>
      <div class="end-stat"><b>${cleared}</b><span>Levels cleared</span></div>
      <div class="end-stat"><b>${lives}/${maxLives}</b><span>Lives left</span></div>
    </div>`;
    return `<section class="end-board cu-end"><p class="eyebrow">Count Em' Up · Game complete</p><h1>${S.won ? 'You made it!' : 'Out of lives'}</h1><h2>${S.won ? 'The whole stack is cleared.' : 'The team ran out of lives.'}</h2>${hearts(lives, maxLives)}${stats}
    ${next}${me.host ? `<button ${next ? '' : 'class="go" '}data-a="lobby">Play again</button>` : `<p class="wait">${S.canMore ? 'The host can keep going or start over.' : 'Waiting for the host.'}</p>`}<button class="leave-link" data-a="leave">Leave game</button></section>`;
  }
  const others = players.filter(p => p.id !== me.id).map(p => `<div class="cu-player">${esc(p.name)}<br>${p.count ? '<i></i>'.repeat(p.count) : 'done'}</div>`).join('');
  const top = pile[pile.length - 1];
  const stack = pile.slice(0, -1).map((c, i, a) => card(c.card, '', `transform:translateX(${(i - a.length) * 1.1}rem) rotate(${(i - a.length) * 3}deg)`)).join('');
  const n = me.hand.length, step = Math.min(3.8, (21 - 3.6) / Math.max(1, n - 1));
  const up = chosen && me.hand.includes(Number(chosen)) ? chosen : null;
  const hand = me.hand.map((c, i) => `<button class="cu-card ${String(c) === up ? 'up' : ''}" style="margin-left:${i ? step - 3.6 : 0}rem;z-index:${i}" data-card="${c}" aria-pressed="${String(c) === up}" ${i ? 'disabled' : ''}>${c}</button>`).join('');
  const totalCards = players.length * level;
  const remainingCards = n + players.filter(p => p.id !== me.id).reduce((sum, p) => sum + p.count, 0);
  const clearedCards = Math.max(0, totalCards - remainingCards);
  const progress = Math.min(100, Math.round(clearedCards / Math.max(1, totalCards) * 100));
  const action = n ? (up ? 'Tap the raised card again to play it.' : 'Your lowest card is ready. Raise it, then tap again to play.') : 'Your hand is empty. Stay quiet and wait for the others.';
  return `<div class="cu-heading"><h1>Level ${level}${S.bonus ? ' · bonus' : ` of ${levels}`}</h1><span>${clearedCards} / ${totalCards} cards cleared</span></div>
  <div class="cu-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><i style="width:${progress}%"></i></div>
  ${hearts(lives, maxLives)}<div class="cu-players">${others}</div>
  <div class="cu-pile">${top ? stack + card(top.card, 'top') : '<div class="cu-card top cu-empty">Play cards here</div>'}</div>
  <p style="text-align:center">${top ? `${name(top.by)} played ${top.card}` : 'Nobody has played yet'}</p>
  ${n ? `<div class="cu-hand">${hand}</div><p class="cu-action" role="status">${action}</p>` : '<p class="cu-action" role="status"><b>Your cards are all played.</b> Wait for the others.</p>'}
  ${me.host && players.some(p => p.away && p.count) ? '<button data-a="force">Discard cards of disconnected players</button>' : ''}
  <button class="leave-link" data-a="leave">Leave game</button>`;
}

const lvl = n => `<div style="text-align:center;font-weight:700">Level ${n}<div class="cu-row small" style="margin-top:.3rem">${Array.from({ length: n }, () => card('', 'back')).join('')}</div></div>`;
const SCENES = [
  [`<div class="cu-vis"><div class="cu-row">${[0, 1, 2, 3, 4].map(i => card('', 'back cu-deal', `animation-delay:${i * .15}s`)).join('')}</div></div>`,
    'This game is played in silence. Everyone holds secret number cards from 1 to 100. Together, you must play every card into the middle, from lowest to highest, without saying or showing your numbers.', 'The big idea'],
  [`<div class="cu-vis"><div class="cu-players"><div class="cu-player">Dev<br><i></i><i></i></div><div class="cu-player">Ana<br><i></i><i></i></div></div><div class="cu-row">${[18, 44, 61].map((n, i) => card(n, 'cu-deal', `animation-delay:${i * .2}s`)).join('')}</div></div>`,
    'Your cards are at the bottom of your screen. Only you can see them. At the top, you only see how many cards the other players still hold, as little bars.', 'Your cards'],
  [`<div class="cu-vis"><div style="width:12.1rem"><div class="cu-row" style="justify-content:flex-start">${card('', 'cu-empty')}</div></div><div class="cu-row">${[12, 30, 77].map((n, i) => card(n, i ? '' : 'cu-lift')).join('')}</div></div>`,
    'There are no turns. When you think nobody has a lower card than yours, tap your lowest card once to lift it, then tap it again to play it. If your number is high, wait a while first.', 'How to play a card'],
  [`<div class="cu-vis"><div class="cu-row">${[7, 23, 58].map((n, i) => card(n, 'cu-pop', `animation-delay:${i * .9}s`)).join('')}</div></div>`,
    'Played cards pile up face up in the middle, where everyone can see them. The numbers must go up each time: 7, then 23, then 58.', 'The middle pile'],
  [`<div class="cu-vis">${hearts(2, 3)}<div class="cu-row">${card(52, 'cu-fly')}${card(25, 'cu-hold')}</div></div>`,
    'Mistake! If you play a card but someone still holds a lower one, the team loses a life (the hearts at the top). Every lower card is thrown away, and the game goes on.', 'Mistakes'],
  [`<div class="cu-vis"><div style="display:flex;gap:1rem">${lvl(1)}${lvl(2)}${lvl(3)}</div></div>`,
    'Level 1 gives each player 1 card. Each new level gives one more card each. Lose all your hearts and the game is over. Clear the last level to win, then you can choose to keep going.', 'Levels and winning']
];


function mistake(m, done) {
  const name = id => esc(S.players.find(p => p.id === id)?.name || 'Someone');
  const el = overlay('', `<h1>Out of order!</h1><p>${name(m.by)} played ${m.card}, but some players still held lower cards. Those cards are discarded.</p>
    <div class="cu-row">${m.lost.map(l => `<div style="text-align:center">${name(l.id)}<div class="cu-row" style="margin-top:.3rem">${l.cards.map(c => card(c, 'lost')).join('')}</div></div>`).join('')}</div>
    ${hearts(Math.max(0, m.lives), S.maxLives)}<button>Continue</button>`);
  const go = () => { endCut(); done(); };
  el.querySelector('button').onclick = go;
  later(6000, go);
}
function levelCard(n) {
  overlay('', `<h1>Level ${n}</h1><p>Look at your new cards.</p>`);
  later(2200, endCut);
}

function onTurn(phase) {
  endTutorial(); endCut();
  const ev = S.event, fresh = ev && ev.id !== seen;
  seen = ev?.id || null;
  const after = () => {
    if (phase === 'over' && S.won) winScene({ won: () => true, cls: 'gold', title: 'You made it!' });
    else if (fresh && ev.level && phase === 'play') levelCard(ev.level);
  };
  if (fresh && ev.mistake) return mistake(ev.mistake, after);
  if (fresh) return after();
  if (!ev && phase === 'play' && S.level === 1 && S.settings.tutorial) tutorial(SCENES, () => {});
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-card]');
  if (!b) return;
  if (chosen === b.dataset.card) { chosen = null; api('play', { card: Number(b.dataset.card) }); }
  else { chosen = b.dataset.card; render(); }
});
// Cards go down quickly, so check for new plays every second.
setInterval(() => {
  if (S?.game === 'countup' && S.phase === 'play' && !document.hidden && Date.now() - polled > 900) { polled = Date.now(); api('state'); }
}, 1000);

const art = `<svg viewBox="0 0 160 100" aria-hidden="true">${[[-16, 7, 36], [0, 23, 62], [16, 58, 88]].map(([r, n, x]) => `<g transform="rotate(${r} ${x + 20} 95)"><rect x="${x}" y="12" width="40" height="64" rx="6" fill="#fffaf0" stroke="#26201b" stroke-width="3"/><text x="${x + 20}" y="53" font-size="22" text-anchor="middle" font-family="Alfa Slab One,Georgia,serif" fill="#26201b">${n}</text></g>`).join('')}</svg>`;
return { art, name: "Count Em' Up", min: 2, blurb: 'Everyone holds secret number cards. Play them into the middle in ascending order without a word.', rules, howto: () => SCENES, play, onTurn };
})();
