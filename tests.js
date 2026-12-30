const { LEVEL, createGame, step } = window.AfterimageLogic;

const results = document.querySelector('#results');
let passed = 0;
function test(name, fn) {
  const item = document.createElement('li');
  try { fn(); item.textContent = `PASS — ${name}`; item.className = 'pass'; passed++; }
  catch (error) { item.textContent = `FAIL — ${name}: ${error.message}`; item.className = 'fail'; }
  results.append(item);
}
function equal(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(message || `${JSON.stringify(actual)} !== ${JSON.stringify(expected)}`);
}

test('starts at the configured start tile with zero moves', () => {
  const game = createGame(); equal(game.player, LEVEL.start); equal(game.moves, 0); equal(game.won, false);
});
test('moves one tile for a valid direction', () => {
  const game = step(createGame(), 'up'); equal(game.player, { x: 1, y: 4 }); equal(game.moves, 1);
});
test('wall and boundary collisions keep position but count a turn', () => {
  const walls = [...LEVEL.walls]; walls[5] = '#......';
  const wallLevel = { ...LEVEL, walls };
  let game = step(createGame(wallLevel), 'left', wallLevel); equal(game.player, LEVEL.start); equal(game.moves, 1);
  const edgeLevel = { ...LEVEL, start: { x: 0, y: 0 } };
  game = step(createGame(edgeLevel), 'up', edgeLevel); equal(game.player, { x: 0, y: 0 }); equal(game.moves, 1);
});
test('Wait counts a turn and does not move', () => {
  const game = step(createGame(), 'wait'); equal(game.player, LEVEL.start); equal(game.moves, 1);
});
test('unknown actions do not change state', () => {
  equal(step(createGame(), 'teleport'), createGame());
});
test('reaching exit wins and further input cannot change the won state', () => {
  let game = createGame();
  for (const action of ['up', 'up', 'up', 'up', 'right', 'right', 'right', 'right']) game = step(game, action);
  if (!game.won) throw new Error('solution route should reach exit');
  const done = step(game, 'left'); equal(done.player, game.player); equal(done.moves, game.moves); equal(done.won, true);
});

const summary = document.createElement('p');
summary.textContent = `${passed} / ${results.children.length} tests passed.`;
summary.className = passed === results.children.length ? 'pass' : 'fail';
results.after(summary);
