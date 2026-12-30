const { LEVEL, createGame, step } = window.AfterimageLogic;

const board = document.querySelector('#board');
const moveCount = document.querySelector('#move-count');
const status = document.querySelector('#status');
const godLine = document.querySelector('#god-line');
let game = createGame();

const quips = {
  bump: ['The wall says hello. It is not very interesting.', 'A bold move. The wall remains unmoved.', 'Excellent. You found the wall.'],
  move: ['Aha. A person with a plan. Suspicious.', 'Keep going. I have all the time in the world.', 'Look at you, making progress.'],
  win: ['You found the exit. I had that exactly where I left it.', 'Out already? I was just getting smug.', 'Well played. I will pretend that was my idea.'],
  wait: ['Taking a moment? Relatable. Annoying, but relatable.', 'Time passes. I remain magnificent.', 'A pause. For dramatic effect, I assume.']
};
let lastQuip = '';

function say(category) {
  const choices = quips[category].filter(line => line !== lastQuip);
  lastQuip = choices[Math.floor(Math.random() * choices.length)];
  godLine.textContent = lastQuip;
}

function render() {
  board.replaceChildren();
  for (let y = 0; y < LEVEL.height; y++) {
    for (let x = 0; x < LEVEL.width; x++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.setAttribute('role', 'gridcell');
      const isWall = LEVEL.walls[y][x] === '#';
      const isStart = x === LEVEL.start.x && y === LEVEL.start.y;
      const isExit = x === LEVEL.exit.x && y === LEVEL.exit.y;
      const isPlayer = x === game.player.x && y === game.player.y;
      if (isWall) cell.classList.add('wall');
      if (isStart) cell.classList.add('start-tile');
      if (isExit) cell.classList.add('exit-tile');
      if (isPlayer) {
        const token = document.createElement('span');
        token.className = 'player-token';
        token.setAttribute('aria-label', 'You');
        cell.append(token);
      } else if (isExit) {
        const token = document.createElement('span');
        token.className = 'exit-token';
        token.setAttribute('aria-label', 'Exit');
        cell.append(token);
      }
      board.append(cell);
    }
  }
  moveCount.textContent = String(game.moves).padStart(2, '0');
  status.textContent = game.won ? 'Exit found. Nicely done.' : 'Find the exit.';
  status.classList.toggle('won', game.won);
}

function move(action) {
  if (game.won) return;
  const before = game.player;
  game = step(game, action);
  if (action === 'wait') say('wait');
  else if (before.x === game.player.x && before.y === game.player.y) say('bump');
  else say(game.won ? 'win' : 'move');
  if (game.won) board.classList.add('victory');
  render();
}

const keys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'wait' };
window.addEventListener('keydown', event => {
  const action = keys[event.key];
  if (action) { event.preventDefault(); move(action); }
});
document.querySelectorAll('[data-move]').forEach(button => {
  button.addEventListener('click', () => move(button.dataset.move));
});
document.querySelector('#restart').addEventListener('click', () => {
  game = createGame();
  board.classList.remove('victory');
  godLine.textContent = 'Fresh start. How very optimistic.';
  render();
});
render();
