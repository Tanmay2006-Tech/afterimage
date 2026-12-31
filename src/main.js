// UI controller. All rules live in logic.js; this file only reads state and presents it.
(() => {
const Logic = window.AfterimageLogic, Fx = window.AfterimageFx;
const { LEVELS, MAX_ECHOES, createGame, step, loop, undo, restart, nextLevel, switchOpenIds } = Logic;
const $ = selector => document.querySelector(selector);

const app = $('#app'), board = $('#board'), cellLayer = $('#cells'), wires = $('#wires'), actorLayer = $('#actors'), fxLayer = $('#fx'), loadingScreen = $('#loading-screen');
const moveCount = $('#move-count'), echoCount = $('#echo-count'), statusLine = $('#status'), godBox = $('#god'), godLine = $('#god-line');
const loopButton = $('#loop'), undoButton = $('#undo'), muteButton = $('#mute');
const advancePanel = $('#level-advance'), advanceButton = $('#advance'), intro = $('#intro');
const startScreen = $('#start-screen'), victoryScreen = $('#victory-screen');
const titleFx = Fx.ambient(startScreen), victoryFx = Fx.ambient(victoryScreen);
const COLORS = ['#fffdf7', '#24d8ec', '#ff3d8b', '#9a78ff'];

let game = createGame(LEVELS[0]), muted = false;
let records = [];            // winning run per level: the game's own move and echo counts
let cells = [], echoEls = [], playerEl = null, builtLevel = -1;
let routes = [];             // tiles each echo walked when it was recorded (display only)
let hintsUsed = 0;           // hints given on the current level
const hinted = new Set();    // positions already answered, so asking again is free
const SAVE_KEY = 'afterimage.v1';
// Progress lives in this browser only. Storage can be unavailable, so every access is guarded.
let save = { level: 0, unlocked: 0, records: [], best: [] };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE_KEY)) }; } catch (_) {}
// Anything out of range or of the wrong type (an edited or damaged save) is discarded.
const levelNumber = n => Number.isInteger(n) && n >= 0 && n < LEVELS.length ? n : 0;
save.unlocked = levelNumber(save.unlocked);
save.level = Math.min(levelNumber(save.level), save.unlocked);
const list = value => Array.isArray(value) ? value.slice(0, LEVELS.length) : [];
save.records = list(save.records).map(r => r && Number.isFinite(r.moves) && Number.isFinite(r.echoes) ? r : undefined);
save.best = list(save.best).map(n => Number.isFinite(n) && n > 0 ? n : undefined);
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) {} };
let started = false;
let winTimer = 0, introTimer = 0, quietTurns = 0;

/* ---------- The god ---------- */
const quips = {
  bump: ['The wall says hello. It is not very interesting.', 'A bold move. The wall remains unmoved.', 'Excellent. You found the wall.'],
  move: ['Aha. A person with a plan. Suspicious.', 'Keep going. I have all the time in the world.', 'Look at you, making progress.'],
  win: ['You found the exit. I had that exactly where I left it.', 'Out already? I was just getting smug.', 'Well played. I will pretend that was my idea.'],
  wait: ['Taking a moment? Relatable. Annoying, but relatable.', 'Time passes. I remain magnificent.', 'A pause. For dramatic effect, I assume.'],
  loop: ['Again? I admire the commitment to repetition.', 'A fresh timeline. Try not to make the same you again.', 'Another you. The room was getting lonely.'],
  collision: ['You have met your past. It is awkward, yes?', 'Timeline traffic. Happens to the best paradoxes.', 'That was you. You should have seen it coming.'],
  full: ['Three echoes. The room is quite crowded already.', 'No more copies. Even I have limits.', 'Three is the maximum. I counted; it was thrilling.'],
  switch: ['A switch. Finally, something here listens to me.', 'Well, the floor has a job now.'],
  door: ['The door opened. I was about to do that.'],
  shut: ['And it shuts. Doors are so fickle.', 'Closed again. Did someone step off something?'],
  undo: ['Taking it back? I saw that.', 'Undone. My memory, sadly, is not.'],
  restart: ['Fresh start. How very optimistic.'],
  level: ['A new room. Same excellent god.'],
  victory: ['You escaped. How inconveniently impressive.']
};
const moods = { bump: 'bored', wait: 'bored', win: 'sour', victory: 'sour', collision: 'shock', switch: 'shock', door: 'shock', loop: 'smug', full: 'smug', shut: 'smug' };
const bigMoments = new Set(['collision', 'full', 'win', 'victory']);
const hints = ['Leave an echo on the switch while you take the other route.', 'Keep the switch held as you line up with the door.', 'Leave one echo on the first switch, then loop a route to the second.', 'The walls leave a narrow opening. Plan the timing first.', 'Hold the switch with your past, then make your final run.'];
let lastQuip = '';

function speak(text, mood = 'smug', big = false) {
  godBox.dataset.mood = mood;
  godBox.classList.toggle('big', big);
  godLine.textContent = text;
  godLine.classList.remove('enter'); void godLine.offsetWidth; godLine.classList.add('enter');
  quietTurns = 0;
}
function say(type) {
  const fresh = quips[type].filter(x => x !== lastQuip), pool = fresh.length ? fresh : quips[type];
  lastQuip = pool[Math.floor(Math.random() * pool.length)];
  speak(lastQuip, moods[type] || 'smug', bigMoments.has(type));
}
function setStatus(text, tone = '') {
  statusLine.textContent = text;
  statusLine.className = `status ${tone}`.trim();
}
const sound = kind => window.AfterimageSound?.play(kind, muted);
const currentLevel = () => LEVELS[game.levelIndex] || LEVELS[0];
const isFinalWin = () => game.won && game.levelIndex === LEVELS.length - 1;
const at = (a, b) => a.x === b.x && a.y === b.y;
function pulse(el, name) { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); }

/* ---------- Board construction (once per level) ---------- */
function tile(cell, className, id) {
  const mark = document.createElement('i');
  mark.className = className;
  if (id) mark.dataset.id = id;
  cell.append(mark);
  return mark;
}
function buildBoard() {
  const level = currentLevel();
  cells = []; echoEls = [];
  cellLayer.replaceChildren(); actorLayer.replaceChildren(); fxLayer.replaceChildren();
  for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
    const p = { x, y }, cell = document.createElement('div'), entry = {};
    cell.className = level.walls[y][x] === '#' ? 'cell wall' : 'cell';
    if (at(p, level.start)) tile(cell, 'origin');
    if (at(p, level.exit)) tile(cell, 'exit-mark');
    const sw = level.switches.find(s => at(s, p));
    if (sw) { entry.plate = tile(cell, 'plate', sw.id); entry.plate.textContent = sw.id; entry.switchId = sw.id; }
    const door = level.doors.find(d => at(d, p));
    if (door) {
      entry.door = tile(cell, 'door', door.id); entry.doorId = door.id;
      entry.door.append(document.createElement('b'), document.createElement('s'), Object.assign(document.createElement('em'), { textContent: door.id }));
    }
    cellLayer.append(cell); cells.push(entry);
  }
  // Circuit from each switch to its door, so the pairing is visible.
  routes = [];
  wires.replaceChildren(...level.switches.flatMap(sw => level.doors.filter(d => d.id === sw.id).map(door => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const bend = door.y === sw.y ? '' : ` L${sw.x + .5} ${door.y + .5}`;
    path.setAttribute('d', `M${sw.x + .5} ${sw.y + .5}${bend} L${door.x + .5} ${door.y + .5}`);
    path.dataset.id = sw.id;
    return path;
  })));
  playerEl = makeActor('actor-you', '');
  builtLevel = game.levelIndex;
}
function makeActor(className, label) {
  const el = document.createElement('div');
  el.className = `actor snap ${className}`;
  const body = document.createElement('span');
  body.className = 'body'; body.textContent = label;
  el.append(body);
  actorLayer.append(el);
  return el;
}
function place(el, p, snap) {
  if (snap) el.classList.add('snap');
  el.style.setProperty('--x', p.x); el.style.setProperty('--y', p.y);
  if (snap || el.classList.contains('snap')) { void el.offsetWidth; el.classList.remove('snap'); }
}

/* ---------- Render ---------- */
function renderActors(snap) {
  while (echoEls.length > game.echoes.length) echoEls.pop().remove();
  while (echoEls.length < game.echoes.length) echoEls.push(makeActor(`actor-echo e${echoEls.length + 1}`, String(echoEls.length + 1)));
  place(playerEl, game.player, snap);
  const corners = [[-46, -46], [46, -46], [46, 46]];
  game.echoes.forEach((echo, i) => {
    const el = echoEls[i];
    place(el, echo.position, snap);
    el.classList.toggle('held', echo.index >= echo.actions.length);
    // Echoes sharing a tile fan out to the corners so every one stays countable.
    const shared = at(echo.position, game.player) || game.echoes.some((other, j) => j !== i && at(other.position, echo.position));
    const [dx, dy] = shared ? corners[i] : [0, 0];
    el.style.zIndex = shared ? 6 : 3;
    el.classList.toggle('mini', shared);
    el.firstChild.style.setProperty('--dx', `${dx}%`);
    el.firstChild.style.setProperty('--dy', `${dy}%`);
    el.firstChild.style.setProperty('--s', shared ? .5 : 1);
  });
}
function renderTape() {
  const longest = Math.max(12, game.actions.length, ...game.echoes.map(e => e.actions.length));
  const rows = [{ name: 'You', length: game.actions.length, done: game.actions.length, meta: `turn ${game.actions.length}` }];
  for (let i = 0; i < MAX_ECHOES; i++) {
    const e = game.echoes[i];
    rows.push(e ? { name: `Echo ${i + 1}`, length: e.actions.length, done: e.index, meta: e.index >= e.actions.length ? 'holding' : `${e.index} / ${e.actions.length}` }
      : { name: `Echo ${i + 1}`, free: true, length: 0, done: 0, meta: 'empty' });
  }
  const tracks = $('#tracks');
  if (!tracks.children.length) tracks.innerHTML = rows.map((_, i) => `<li class="track t${i}"><span class="track-name"></span><span class="track-lane" aria-hidden="true"><i class="track-len"></i><i class="track-done"></i></span><span class="track-meta"></span></li>`).join('');
  rows.forEach((row, i) => {
    const li = tracks.children[i];
    li.classList.toggle('free', !!row.free);
    li.children[0].textContent = row.name;
    li.children[1].style.setProperty('--tick', `${100 / longest}%`);
    li.children[1].children[0].style.width = `${row.length / longest * 100}%`;
    li.children[1].children[1].style.width = `${row.done / longest * 100}%`;
    li.children[2].textContent = row.meta;
  });
}
function svg(name, attributes) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  return el;
}
function renderRoutes() {
  $('#routes').replaceChildren(...game.echoes.flatMap((echo, i) => {
    const route = routes[i];
    if (!route) return [];
    const offset = (i - 1) * .09, style = `--c:${COLORS[i + 1]}`, end = route[route.length - 1];
    return [svg('path', { d: route.map((p, k) => `${k ? 'L' : 'M'}${p.x + .5 + offset} ${p.y + .5 + offset}`).join(' '), style }),
      svg('rect', { x: end.x + .76, y: end.y + .08 + i * .2, width: .14, height: .14, style })];
  }));
}
/* The first level teaches the loop one step at a time. */
function coaching() {
  if (game.levelIndex !== 0 || game.won || game.echoes.length > 1) return null;
  const sw = currentLevel().switches[0], echo = game.echoes[0];
  if (!echo) return at(game.player, sw)
    ? { text: 'Now press Loop. You go back to the start, and an echo walks this route again.', loop: true }
    : { text: 'First, walk onto switch A and watch the door.' };
  if (at(echo.position, sw)) return { text: 'Your echo is holding A, so the door is open. Go to the exit.' };
  if (echo.index < echo.actions.length) return { text: 'Echoes move only when you do. Move or wait until yours reaches A.' };
  return { text: 'This echo stopped short of A. Undo or restart, then loop while standing on A.' };
}
function showHint() {
  const step = coaching();
  loopButton.classList.toggle('coach', !!step?.loop);
  setStatus(step ? step.text : hints[game.levelIndex], step ? 'coach' : '');
}
/* Hints follow one verified route; a state is "on the route" if it matches any point of it. */
const signature = s => JSON.stringify([s.player, s.actions, s.echoes.map(e => [e.actions, e.index, e.position])]);
function nextHint() {
  const level = currentLevel(), route = window.AfterimageHints[game.levelIndex];
  const here = signature(game);
  let state = createGame(level), found = null;
  for (const token of route) {
    if (signature(state) === here) found = token;
    state = token === 'loop' ? loop(state, level) : step(state, token, level);
  }
  return found;
}
function clearCoach() { document.querySelectorAll('.coach.btn').forEach(el => el.classList.remove('coach')); }
function doHint() {
  if (game.won || overlayOpen()) return;
  hideIntro(); clearCoach();
  const token = nextHint();
  if (!token) {
    speak('You have wandered off my route. Restart, then ask nicely.', 'sour');
    $('#restart').classList.add('coach');
    setStatus('No hint from here. Restart the level and ask again.', 'alert');
    return;
  }
  if (!hinted.has(signature(game))) { hinted.add(signature(game)); hintsUsed++; }
  const names = { up: 'move up', down: 'move down', left: 'move left', right: 'move right', wait: 'wait one turn', loop: 'press Loop' };
  speak('Fine. Just this once. I am writing it down, though.', 'bored');
  setStatus(`Hint: ${names[token]}.`, 'coach');
  (token === 'loop' ? loopButton : document.querySelector(`[data-move="${token}"]`)).classList.add('coach');
}
function describeBoard(level, openIds) {
  const where = p => `column ${p.x + 1} row ${p.y + 1}`;
  return [`${level.width} by ${level.height} board`, `You at ${where(game.player)}`,
    ...game.echoes.map((e, i) => `Echo ${i + 1} at ${where(e.position)}`),
    ...level.switches.map(s => `Switch ${s.id} at ${where(s)}${openIds.includes(s.id) ? ', pressed' : ''}`),
    ...level.doors.map(d => `Door ${d.id} at ${where(d)}, ${game.doorsOpen.includes(d.id) ? 'open' : 'closed'}`),
    `Exit at ${where(level.exit)}`].join('. ');
}
function render({ snap = false } = {}) {
  const level = currentLevel();
  if (builtLevel !== game.levelIndex) { buildBoard(); snap = true; }
  const openIds = switchOpenIds(game, level);
  for (const entry of cells) {
    entry.plate?.classList.toggle('on', openIds.includes(entry.switchId));
    if (entry.plate) {
      const covered = openIds.includes(entry.switchId);
      if (covered && !entry.tag) { entry.tag = tile(entry.plate.parentElement, 'tag'); entry.tag.textContent = entry.switchId; }
      if (!covered && entry.tag) { entry.tag.remove(); entry.tag = null; }
    }
    entry.door?.classList.toggle('open', game.doorsOpen.includes(entry.doorId));
  }
  wires.querySelectorAll('path').forEach(path => path.classList.toggle('live', openIds.includes(path.dataset.id)));
  renderActors(snap);
  renderTape();
  renderRoutes();
  if (!coaching()?.loop) loopButton.classList.remove('coach');
  window.AfterimageSound?.setLayers?.(game.echoes.length, game.levelIndex);
  board.setAttribute('aria-label', describeBoard(level, openIds));
  $('#level-name').textContent = level.name;
  $('#level-number').textContent = `Level ${game.levelIndex + 1} of ${LEVELS.length}`;
  $('#progress').replaceChildren(...LEVELS.map((_, i) => {
    const li = document.createElement('li');
    li.className = i < game.levelIndex || (i === game.levelIndex && game.won) ? 'done' : i === game.levelIndex ? 'now' : '';
    li.setAttribute('aria-label', `Level ${i + 1}${li.className === 'done' ? ', complete' : li.className === 'now' ? ', current' : ''}`);
    return li;
  }));
  moveCount.textContent = String(game.moves).padStart(2, '0');
  echoCount.textContent = `${game.echoes.length} / ${MAX_ECHOES} echoes`;
  // aria-disabled (not disabled) so a press can still explain why nothing happened.
  loopButton.setAttribute('aria-disabled', String(game.won || game.echoes.length >= MAX_ECHOES || !game.actions.length));
  undoButton.disabled = !game.history.length;
  if (!game.won) { clearTimeout(winTimer); advancePanel.hidden = true; }
}

/* ---------- Transitions ---------- */
function showIntro() {
  clearTimeout(introTimer);
  intro.hidden = true; void intro.offsetWidth;
  intro.children[0].textContent = `Level ${game.levelIndex + 1}`;
  intro.children[1].textContent = currentLevel().name;
  intro.hidden = false;
  introTimer = setTimeout(hideIntro, 1500);
}
function hideIntro() { clearTimeout(introTimer); intro.hidden = true; }
function enterLevel() {
  hideIntro(); clearCoach();
  hintsUsed = 0; hinted.clear();
  render({ snap: true });
  showHint();
  showIntro();
}
function onWin() {
  const i = game.levelIndex, previous = save.best[i];
  records[i] = { name: currentLevel().name, moves: game.moves, echoes: game.echoes.length, hints: hintsUsed };
  // Personal bests only count runs made without hints.
  const newBest = !hintsUsed && (!previous || game.moves < previous);
  if (newBest) save.best[i] = game.moves;
  save.records = records;
  save.unlocked = Math.max(save.unlocked, Math.min(i + 1, LEVELS.length - 1));
  save.level = (i + 1) % LEVELS.length;
  persist();
  setStatus(isFinalWin() ? 'All five loops broken. You made it.' : 'Exit found. Nicely done.', 'good');
  Fx.board.ripple(fxLayer, game.player, '#ffc247', 6);
  Fx.board.burst(fxLayer, game.player, '#ffc247', 18);
  const delay = Fx.reduced.matches ? 150 : isFinalWin() ? 1100 : 520;
  clearTimeout(winTimer);
  winTimer = setTimeout(() => {
    if (!game.won) return;
    if (isFinalWin()) return showVictory();
    $('#clear-title').textContent = `Level ${game.levelIndex + 1} clear`;
    const n = game.echoes.length;
    const note = hintsUsed ? ` and ${hintsUsed} ${hintsUsed === 1 ? 'hint' : 'hints'}` : newBest && previous ? '. New best' : previous ? `. Your best is ${save.best[i]}` : '';
    $('#advance-copy').textContent = `${game.moves} moves with ${n} ${n === 1 ? 'echo' : 'echoes'}${note}`;
    advancePanel.hidden = false;
    advanceButton.focus({ preventScroll: true });
  }, delay);
}
function showVictory() {
  const played = records.filter(Boolean);
  $('#stats-body').replaceChildren(...played.map((r, i) => {
    const tr = document.createElement('tr');
    tr.style.setProperty('--i', i);
    tr.style.setProperty('--n', r.moves / Math.max(...played.map(p => p.moves)));
    tr.append(...[r.name, r.moves, r.echoes, r.hints || 0].map((value, column) => {
      const cell = document.createElement(column ? 'td' : 'th');
      if (!column) cell.scope = 'row';
      cell.textContent = value;
      return cell;
    }));
    return tr;
  }));
  $('#total-moves').textContent = played.reduce((sum, r) => sum + r.moves, 0);
  $('#total-echoes').textContent = played.reduce((sum, r) => sum + r.echoes, 0);
  $('#total-hints').textContent = played.reduce((sum, r) => sum + (r.hints || 0), 0);
  $('#share-text').textContent = '';
  victoryScreen.hidden = false;
  victoryScreen.scrollTop = 0;
  app.inert = true;
  victoryFx.start();
  $('#replay').focus({ preventScroll: true });
}
const tutorialScreen = $('#tutorial-screen');
const demoSteps = [
  ['Move one tile', 'Use the arrow keys or WASD to move one tile at a time. Space waits for one turn. Walls stop you, and Wait still advances every echo.'],
  ['Stand on a switch', 'A switch opens its matching door only while someone is on it. In Level 1, walk onto switch A and look for the door to glow.'],
  ['Record your route', 'Press L (Loop) after reaching the switch. You return to the start, and the route you just walked becomes Echo 1.'],
  ['Move with your echo', 'Your echo repeats one action whenever you take a turn. It stays on the switch after its route ends, so you can cross the open door.'],
  ['Undo or restart', 'If your plan goes wrong, press Z to Undo one turn. Press R to restart the level and clear every echo. H gives the next hint.']
];
let demoIndex = 0;
function renderDemo(){const [title,copy]=demoSteps[demoIndex];$('#tutorial-count').textContent=`DEMO ${demoIndex+1} / ${demoSteps.length}`;$('#tutorial-title').textContent=title;$('#tutorial-copy').textContent=copy;$('#tutorial-next').textContent=demoIndex===demoSteps.length-1?'Finish · Enter':'Next · Enter';$('#tutorial-screen').dataset.step=String(demoIndex);}
function openDemo(){demoIndex=0;renderDemo();tutorialScreen.hidden=false;$('#tutorial-next').focus({preventScroll:true});}
function closeDemo(){tutorialScreen.hidden=true;$('#tutorial-open').focus({preventScroll:true});}
const overlayOpen = () => !startScreen.classList.contains('dismissed') || !victoryScreen.hidden || !tutorialScreen.hidden;
let loadingDismissed = false;
function dismissLoading(){if(loadingDismissed)return;loadingDismissed=true;loadingScreen.classList.add('finished');setTimeout(()=>loadingScreen.remove(),520);}
const loadingLogo = loadingScreen.querySelector('.loading-logo');
Promise.all([document.fonts?.ready, Promise.resolve(loadingLogo.decode?.()).catch(()=>undefined)]).then(()=>setTimeout(dismissLoading,380));
setTimeout(dismissLoading,2200);

/* ---------- Player actions ---------- */
function move(action) {
  if (game.won || overlayOpen()) return;
  hideIntro(); clearCoach();
  const level = currentLevel(), before = game;
  const openBefore = switchOpenIds(before, level).join(), doorsBefore = before.doorsOpen.join();
  game = step(game, action, level);
  fxLayer.querySelector('.hit')?.remove();
  const openNow = switchOpenIds(game, level).join(), doorsNow = game.doorsOpen.join();
  const bumped = !game.collision && action !== 'wait' && at(before.player, game.player);
  render({ snap: false });
  board.classList.remove('collide', 'shake', 'nudge', 'rewind');

  if (game.collision) {
    Fx.board.ripple(fxLayer, before.player, '#ff5a4f', 3.5);
    Fx.board.burst(fxLayer, before.player, '#ff5a4f', 14);
    pulse(board, 'collide'); pulse(board, 'shake');
    // Mark the tile where the two of you met; it stays until the next action.
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], wait: [0, 0] }[action];
    const met = { x: before.player.x + dx, y: before.player.y + dy };
    const mark = document.createElement('span');
    mark.className = 'hit'; mark.style.left = `${met.x * 100 / 7}%`; mark.style.top = `${met.y * 100 / 7}%`;
    fxLayer.append(mark);
  } else {
    if (!at(before.player, game.player)) Fx.board.ghost(fxLayer, before.player, COLORS[0]);
    if (bumped) pulse(board, 'nudge');
  }
  before.echoes.forEach((echo, i) => { if (!at(echo.position, game.echoes[i].position)) { Fx.board.ghost(fxLayer, echo.position, COLORS[i + 1], i + 1); sound(`echo${i + 1}`); } });
  const newlyPressed = level.switches.filter(s => openNow.includes(s.id) && !openBefore.includes(s.id));
  newlyPressed.forEach(s => { Fx.board.ripple(fxLayer, s, COLORS[0]); Fx.board.burst(fxLayer, s, COLORS[0]); });

  // One line of dialogue and one sound per turn, most important event first.
  quietTurns++;
  if (game.collision) {
    say('collision'); sound('collision');
    setStatus('Collision. You are back at the start and your echoes stay where they are. Undo or restart to rewind them.', 'alert');
  } else if (game.won) {
    say(isFinalWin() ? 'victory' : 'win'); sound(isFinalWin() ? 'victory' : 'win');
    onWin();
  } else {
    if (doorsNow !== doorsBefore && doorsNow.length > doorsBefore.length) { say('door'); sound('door'); }
    else if (newlyPressed.length) { say('switch'); sound('switch'); }
    else if (doorsNow !== doorsBefore) { say('shut'); sound('shut'); }
    else if (bumped) { say('bump'); sound('bump'); }
    else { if (quietTurns > 4) say(action === 'wait' ? 'wait' : 'move'); sound(action === 'wait' ? 'wait' : 'move'); }
    if (bumped) setStatus('Blocked. You stayed put, and it still used a turn.', 'alert');
    else showHint();
  }
}
function doLoop() {
  if (game.won || overlayOpen()) return;
  hideIntro(); clearCoach();
  if (game.echoes.length >= MAX_ECHOES) { say('full'); sound('bump'); setStatus('All three echoes are in use. Undo or restart to free one.', 'alert'); return; }
  if (!game.actions.length) { setStatus('Move or wait first, then loop to record it.', 'alert'); sound('bump'); return; }
  const from = game.player;
  routes[game.echoes.length] = [...game.history.slice(-game.actions.length).map(s => s.player), from];
  game = loop(game, currentLevel());
  fxLayer.querySelector('.hit')?.remove();
  render({ snap: true });
  board.classList.remove('collide', 'shake', 'nudge');
  pulse(board, 'rewind');
  Fx.board.ghost(fxLayer, from, COLORS[game.echoes.length]);
  Fx.board.ripple(fxLayer, currentLevel().start, COLORS[game.echoes.length], 4);
  say(game.echoes.length === MAX_ECHOES ? 'full' : 'loop'); sound('loop');
  if (coaching()) showHint();
  else setStatus(`Echo ${game.echoes.length} recorded. It replays that run as you move.`, 'good');
}
function doUndo() {
  if (overlayOpen() || !game.history.length) return;
  hideIntro(); clearCoach();
  game = undo(game);
  render();
  say('undo'); sound('undo');
  fxLayer.querySelector('.hit')?.remove();
  showHint();
}
function doRestart() {
  if (overlayOpen()) return;
  clearCoach();
  game = restart(currentLevel(), game.levelIndex);
  render({ snap: true });
  pulse(board, 'rewind');
  say('restart'); sound('undo');
  fxLayer.querySelector('.hit')?.remove();
  showHint();
}
function loadLevel(index) {
  game = restart(LEVELS[index], index);
  enterLevel();
}
function leaveTitle() {
  startScreen.classList.add('dismissed');
  titleFx.stop();
  app.inert = false;
  started = true;
  document.activeElement?.blur();
  window.AfterimageSound?.startMusic(muted);
  window.AfterimageSound?.setLayers?.(game.echoes.length, game.levelIndex);
}
function start(index) {
  leaveTitle();
  if (index !== undefined) loadLevel(index);
  else introTimer = setTimeout(showIntro, 380);
}
function showTitle() {
  if (!victoryScreen.hidden) return;
  hideIntro(); clearTimeout(winTimer);
  renderTitle();
  startScreen.classList.remove('dismissed');
  app.inert = true;
  titleFx.start();
  $('#play').focus({ preventScroll: true });
}
function renderTitle() {
  const resume = started || save.level > 0 || save.unlocked > 0;
  const index = started ? game.levelIndex : save.level;
  $('#play').textContent = !resume || (!started && save.level === 0) ? 'Play' : started ? `Resume level ${index + 1}` : `Continue at level ${index + 1}`;
  $('#new-game').hidden = !resume;
  const select = $('#level-select');
  select.hidden = !save.unlocked;
  select.replaceChildren(...LEVELS.map((level, k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn'; b.textContent = k + 1; b.disabled = k > save.unlocked;
    b.setAttribute('aria-label', `Level ${k + 1}, ${level.name}${k > save.unlocked ? ', locked' : save.best[k] ? `, best ${save.best[k]} moves` : ''}`);
    b.title = b.getAttribute('aria-label');
    if (k === index) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => start(k));
    return b;
  }));
}
function play() {
  if (started) {
    leaveTitle();
    render();
    // A win that was waiting on its panel when the title opened is shown again.
    if (game.won) isFinalWin() ? showVictory() : (advancePanel.hidden = false);
  } else if (save.level !== game.levelIndex) start(save.level);
  else start();
}
function newGame() {
  records = []; save.records = []; save.level = 0; persist();
  start(0);
}
function advance() {
  if (!game.won || isFinalWin()) return;
  game = nextLevel(game);
  say('level');
  enterLevel();
  document.activeElement?.blur();
}
function replay() {
  records = []; save.records = []; persist();
  victoryScreen.hidden = true; victoryFx.stop(); app.inert = false;
  speak('Welcome back. I was enjoying the quiet.');
  loadLevel(0);
  document.activeElement?.blur();
}
async function share() {
  const total = id => $(id).textContent;
  const text = `AFTERIMAGE: loop broken. ${$('#stats-body').children.length} of ${LEVELS.length} levels on record: ${total('#total-moves')} moves, ${total('#total-echoes')} echoes, ${total('#total-hints')} hints.`;
  try { await navigator.clipboard.writeText(text); $('#share-text').textContent = 'Copied. Go and brag.'; }
  catch (_) { $('#share-text').textContent = text; }
}
function toggleMute() {
  muted = !muted;
  window.AfterimageSound?.setMuted(muted);
  muteButton.setAttribute('aria-pressed', String(muted));
  $('#mute-label').textContent = muted ? 'Sound off' : 'Sound on';
}

/* ---------- Input ---------- */
const keys = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', ' ': 'wait' };
window.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (!tutorialScreen.hidden) {
    if (key === 'escape') { e.preventDefault(); closeDemo(); }
    else if (key === 'arrowright' || key === 'enter') { e.preventDefault(); if (demoIndex === demoSteps.length - 1) closeDemo(); else { demoIndex++; renderDemo(); } }
    else if (key === 'arrowleft') { e.preventDefault(); demoIndex = Math.max(0, demoIndex - 1); renderDemo(); }
    return;
  }
  if (!startScreen.classList.contains('dismissed') && key === 't') { e.preventDefault(); openDemo(); return; }
  if ((e.ctrlKey || e.metaKey) && key === 'z' && !overlayOpen()) { e.preventDefault(); doUndo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || overlayOpen()) return;   // leave browser shortcuts alone
  if (key === 'r') return doRestart();
  if (key === 'm') return toggleMute();
  if (key === 'l') return doLoop();
  if (key === 'z') return doUndo();
  if (key === 'h') return doHint();
  const action = keys[key];
  if (!action) return;
  if (key === ' ' && e.target.closest?.('button,a')) return;          // Space presses the focused control
  e.preventDefault();
  move(action);
});
// A mouse or touch press should not leave focus on a game button, or Space would repeat it.
document.querySelectorAll('.console button, #mute').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
document.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => move(b.dataset.move)));
loopButton.addEventListener('click', doLoop);
undoButton.addEventListener('click', doUndo);
$('#restart').addEventListener('click', doRestart);
muteButton.addEventListener('click', toggleMute);
advanceButton.addEventListener('click', advance);
$('#play').addEventListener('click', play);
$('#tutorial-open').addEventListener('click', openDemo);
$('#tutorial-close').addEventListener('click', closeDemo);
$('#tutorial-next').addEventListener('click', () => { if (demoIndex === demoSteps.length - 1) closeDemo(); else { demoIndex++; renderDemo(); $('#tutorial-next').focus({preventScroll:true}); } });
$('#new-game').addEventListener('click', newGame);
$('#replay').addEventListener('click', replay);
$('#share').addEventListener('click', share);
$('#home').addEventListener('click', showTitle);
$('#hint').addEventListener('click', doHint);

/* Swipe on the board moves one tile. A tap does nothing, so turns are never spent by accident. */
let swipe = null;
board.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && e.isPrimary) { swipe = { x: e.clientX, y: e.clientY, id: e.pointerId }; board.setPointerCapture?.(e.pointerId); } });
board.addEventListener('pointerup', e => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
board.addEventListener('pointercancel', () => { swipe = null; });

app.inert = true;
records = save.records.slice();
render({ snap: true });
showHint();
renderTitle();
titleFx.start();
$('#play').focus({ preventScroll: true });
})();
