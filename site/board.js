// The famous puzzles at the top of the page: choose a piece, then a square.
const games = JSON.parse(document.getElementById('games').textContent);
const board = document.getElementById('board');
const task = document.getElementById('task');
const squares = new Map([...board.querySelectorAll('button')].map((b) => [b.dataset.sq, b]));
const names = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
let game = 0;
let step = 0;
let pieces = { ...games[0].pieces };
let from = '';
let busy = false;

const say = (bold, text) => task.replaceChildren(Object.assign(document.createElement('strong'), { textContent: bold }), ` ${text}`);
function draw(last = []) {
  for (const [sq, b] of squares) {
    const p = pieces[sq];
    const old = b.firstChild?.className;
    if (old !== p) b.replaceChildren(...(p ? [Object.assign(document.createElement('i'), { className: p })] : []));
    b.setAttribute('aria-label', `${sq}${p ? `, ${p[0] === 'w' ? 'white' : 'black'} ${names[p[1]]}` : ''}`);
    b.classList.toggle('on', sq === from);
    b.classList.toggle('last', last.includes(sq));
    b.classList.remove('hint');
  }
}
function move([a, b]) {
  pieces[b] = pieces[a];
  delete pieces[a];
  from = '';
  draw([a, b]);
}
function load(n) {
  [game, step, from, busy] = [n, 0, '', false];
  pieces = { ...games[n].pieces };
  draw();
  const left = Math.ceil(games[n].moves.length / 2);
  say('Your move.', `White wins in ${['', 'one', 'two', 'three'][left]}. ${games[n].players}.`);
}
board.addEventListener('click', (e) => {
  const sq = e.target.closest('button')?.dataset.sq;
  const g = games[game];
  if (!sq || busy || step >= g.moves.length) return;
  if (pieces[sq]?.[0] === 'w') {
    from = from === sq ? '' : sq;
    return draw();
  }
  if (!from) return say('White to move.', 'Choose a white piece first.');
  const want = g.moves[step];
  if (from !== want[0] || sq !== want[1]) {
    from = '';
    draw();
    return say('Not that one.', 'Think about checks first, even the ones that look crazy.');
  }
  move(want);
  step++;
  if (step === g.moves.length) return say(`${want[2]} Checkmate!`, g.story);
  say(`${want[2]} Yes!`, 'Now finish it.');
  busy = true;
  setTimeout(() => {
    if (games[game] !== g || !busy) return; // another game was chosen meanwhile
    move(g.moves[step++]);
    busy = false;
  }, 650);
});
document.getElementById('hint').onclick = () => {
  const m = games[game].moves[step];
  if (!m || busy) return;
  squares.get(m[0]).classList.add('hint');
  say('Hint:', `use the ${names[pieces[m[0]][1]]} on ${m[0]}.`);
};
document.getElementById('next').onclick = () => load((game + 1) % games.length);
