// Replays every hint route through the real engine.
const fs=require('node:fs'),vm=require('node:vm');
const window={},context=vm.createContext({window,JSON});
for(const file of ['src/logic.js','src/hints.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
const G=window.AfterimageLogic;let failed=0;
G.LEVELS.forEach((level,i)=>{
  let s=G.createGame(level),collided=false;
  for(const a of window.AfterimageHints[i]){s=a==='loop'?G.loop(s,level):G.step(s,a,level);collided||=!!s.collision;}
  const ok=s.won&&!collided;if(!ok)failed++;
  console.log(`${ok?'PASS':'FAIL'} — hint route wins ${level.name}`);
});
process.exitCode=failed?1:0;
