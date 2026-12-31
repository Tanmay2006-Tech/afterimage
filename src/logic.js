(() => {
const make = (name, start, exit, walls, switches = [], doors = []) => Object.freeze({
  name, width:7, height:7, start:Object.freeze(start), exit:Object.freeze(exit),
  walls:Object.freeze(walls), switches:Object.freeze(switches.map(Object.freeze)), doors:Object.freeze(doors.map(Object.freeze))
});
const open = ['.......','.......','.......','.......','.......','.......','.......'];
const wallAt = (gap, extras=[]) => Array.from({length:7},(_,y)=>Array.from({length:7},(_,x)=>((x===3&&y!==gap)||extras.some(p=>p.x===x&&p.y===y))?'#':'.').join(''));
const wallAtTwo = (gapA,gapB) => Array.from({length:7},(_,y)=>Array.from({length:7},(_,x)=>((x===3&&y!==gapA)||(x===5&&y!==gapB))?'#':'.').join(''));
const LEVELS = Object.freeze([
  make('The warm-up',{x:1,y:5},{x:5,y:1},wallAt(3),[{x:1,y:3,id:'A'}],[{x:3,y:3,id:'A'}]),
  make('Hold the line',{x:1,y:5},{x:5,y:1},wallAt(2,[{x:5,y:5},{x:5,y:4}]),[{x:1,y:2,id:'A'}],[{x:3,y:2,id:'A'}]),
  make('Two beats',{x:1,y:5},{x:6,y:1},wallAtTwo(3,3),[{x:1,y:3,id:'A'},{x:4,y:2,id:'B'}],[{x:3,y:3,id:'A'},{x:5,y:3,id:'B'}]),
  make('Crossfade',{x:1,y:5},{x:5,y:1},wallAt(3,[{x:5,y:5},{x:5,y:4},{x:5,y:3}]),[{x:1,y:3,id:'A'}],[{x:3,y:3,id:'A'}]),
  make('The last encore',{x:1,y:5},{x:5,y:1},wallAt(1,[{x:5,y:6},{x:5,y:5},{x:5,y:4},{x:5,y:3}]),[{x:1,y:1,id:'A'}],[{x:3,y:1,id:'A'}])
]);
const LEVEL = LEVELS[0], MAX_ECHOES = 3;
const DIRECTIONS = Object.freeze({up:[0,-1],down:[0,1],left:[-1,0],right:[1,0],wait:[0,0]});
const pos = p => ({x:p.x,y:p.y}), same = (a,b) => a.x===b.x && a.y===b.y;
const clone = value => JSON.parse(JSON.stringify(value));
function createGame(level = LEVEL) { return {levelIndex:LEVELS.indexOf(level),player:pos(level.start),actions:[],echoes:[],moves:0,totalMoves:0,won:false,history:[],doorsOpen:[]}; }
function switchOpenIds(state, level) {
  const actors = [state.player,...state.echoes.map(e=>e.position)];
  return level.switches.filter(sw=>actors.some(actor=>same(actor,sw))).map(sw=>sw.id);
}
function canEnter(p, level, openIds, current) {
  if(p.x<0||p.x>=level.width||p.y<0||p.y>=level.height||level.walls[p.y][p.x]==='#') return false;
  const door = level.doors.find(d=>same(d,p));
  return !door || openIds.includes(door.id) || (current && same(current,p));
}
function destination(from, action, level, openIds) {
  const d=DIRECTIONS[action]; if(!d) return pos(from);
  const to={x:from.x+d[0],y:from.y+d[1]}; return canEnter(to,level,openIds,from)?to:pos(from);
}
function remember(state) { const n=clone(state); n.history.push({...clone(state),history:[]}); return n; }
function step(state, action, level = LEVEL) {
  if(state.won||!DIRECTIONS[action]) return clone(state);
  const next=remember(state), openIds=switchOpenIds(state,level), oldPlayer=pos(state.player), oldEchoes=state.echoes.map(e=>pos(e.position));
  const player=destination(oldPlayer,action,level,openIds);
  const echoes=state.echoes.map(e=>{const a=e.actions[e.index];return {...e,position:a?destination(e.position,a,level,openIds):pos(e.position),index:a?Math.min(e.index+1,e.actions.length):e.index};});
  const collision=!same(player,level.start)&&echoes.some((e,i)=>same(player,e.position)||(same(player,oldEchoes[i])&&same(e.position,oldPlayer)));
  next.player=collision?pos(level.start):player; next.echoes=echoes; next.actions=collision?[]:[...state.actions,action]; next.moves=state.moves+1;
  next.doorsOpen=switchOpenIds({...state,player:next.player,echoes},level);
  next.totalMoves=(state.totalMoves||0)+1;next.won=!collision&&same(next.player,level.exit); next.collision=collision; return next;
}
function loop(state, level = LEVEL) {
  if(state.won||state.echoes.length>=MAX_ECHOES||!state.actions.length) return clone(state);
  const next=remember(state); next.echoes.push({actions:[...state.actions],index:0,position:pos(level.start)}); next.player=pos(level.start); next.actions=[]; next.moves++;next.totalMoves=(state.totalMoves||0)+1;
  next.won=false; next.collision=false; next.doorsOpen=switchOpenIds(next,level); return next;
}
function undo(state) { if(!state.history.length)return clone(state);const prior=clone(state.history[state.history.length-1]);prior.history=state.history.slice(0,-1).map(clone);return prior; }
function restart(level = LEVEL, levelIndex = LEVELS.indexOf(level)) { const game=createGame(level);game.levelIndex=levelIndex;return game; }
function nextLevel(state) { const i=state.levelIndex+1;if(i>=LEVELS.length)return null;const next=restart(LEVELS[i],i);next.totalMoves=state.totalMoves||0;return next; }
window.AfterimageLogic=Object.freeze({LEVEL,LEVELS,MAX_ECHOES,createGame,step,loop,undo,restart,nextLevel,switchOpenIds});
})();
