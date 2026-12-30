(() => {
const LEVEL = Object.freeze({
  width: 7,
  height: 7,
  start: Object.freeze({ x: 1, y: 5 }),
  exit: Object.freeze({ x: 5, y: 1 }),
  walls: Object.freeze([
    '.......',
    '.......',
    '..#....',
    '..#.#..',
    '....#..',
    '.......',
    '.......'
  ])
});

function createGame(level = LEVEL) {
  return { player: { ...level.start }, moves: 0, won: false };
}

function step(state, action, level = LEVEL) {
  if (state.won) return { ...state, player: { ...state.player } };
  const directions = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], wait: [0, 0]
  };
  const delta = directions[action];
  if (!delta) return { ...state, player: { ...state.player } };

  const next = { x: state.player.x + delta[0], y: state.player.y + delta[1] };
  const inside = next.x >= 0 && next.x < level.width && next.y >= 0 && next.y < level.height;
  const blocked = !inside || level.walls[next.y][next.x] === '#';
  const player = blocked ? { ...state.player } : next;
  return {
    player,
    moves: state.moves + 1,
    won: player.x === level.exit.x && player.y === level.exit.y
  };
}

window.AfterimageLogic = Object.freeze({ LEVEL, createGame, step });
})();
