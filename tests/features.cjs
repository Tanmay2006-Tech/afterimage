// Optional browser checks for the features around the engine. Needs Playwright with Chromium:
//   node tests/features.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const sandbox=vm.createContext({window:{},JSON});
for(const f of ['src/logic.js','src/hints.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),sandbox);
const G=sandbox.window.AfterimageLogic,routes=sandbox.window.AfterimageHints;
const KEY='afterimage.v1';
let failed=0;
const check=(name,ok,detail='')=>{if(!ok)failed++;console.log(`${ok?'PASS':'FAIL'} — ${name}${ok||!detail?'':': '+detail}`);};
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0].replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'text/plain'});r.end(d);});});

(async()=>{
  await new Promise(r=>server.listen(0,r));
  const url=`http://localhost:${server.address().port}/`;
  const browser=await chromium.launch();
  const errors=[];
  async function open(options={},seed){
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,...options});
    // Count the oscillators the game starts, to observe the music.
    await context.addInitScript(()=>{window.__osc=[];const make=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){const o=make.call(this);const start=o.start.bind(o);o.start=(...a)=>{window.__osc.push({type:o.type,hz:o.frequency.value,at:performance.now()});start(...a);};return o;};});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    if(seed!==undefined){await page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,seed]);await page.reload();}
    return page;
  }
  const text=(p,s)=>p.textContent(s);
  const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
  const act=(p,a)=>p.tap(a==='loop'?'#loop':`[data-move=${a}]`,{force:true});
  async function follow(p,level){for(const a of routes[level])await act(p,a);await p.waitForSelector('#level-advance:not([hidden]),#victory-screen:not([hidden])');}
  const unlocked=p=>p.locator('#level-select button:not([disabled])').count();

  // 1. Saved progress
  let p=await open();
  await p.tap('#play');await follow(p,0);await p.tap('#advance');await follow(p,1);
  await p.reload();
  check('progress survives a refresh',await text(p,'#play')==='Continue at level 3'&&await unlocked(p)===3);
  await p.tap('#play');
  check('Continue opens the saved level',await text(p,'#level-name')===G.LEVELS[2].name);
  const s=await saved(p);check('bests survive a refresh',s.best[0]>0&&s.best[1]>0,JSON.stringify(s.best));

  // 2. Level select
  p=await open({},JSON.stringify({level:1,unlocked:1,records:[],best:[]}));
  check('only unlocked levels can be chosen',await unlocked(p)===2&&await p.locator('#level-select button[disabled]').count()===3);
  await p.locator('#level-select button').nth(4).click({force:true});
  check('a locked level does nothing when pressed',await p.isVisible('#start-screen'));
  for(const bad of ['{broken','null','{"level":99,"unlocked":99}','{"level":-1,"records":"x","best":{}}','{"level":"2","unlocked":1.5}']){
    p=await open({},bad);await p.tap('#play');
    const name=await text(p,'#level-name');await act(p,'up');
    await p.waitForTimeout(900);
    check(`damaged save is ignored safely (${bad})`,G.LEVELS.some(l=>l.name===name)&&await text(p,'#move-count')==='01',name);
  }

  // 3. Hints: every suggestion on every route must change something when followed
  for(let i=0;i<G.LEVELS.length;i++){
    const level=G.LEVELS[i];let state=G.createGame(level),ok=true,where='';
    routes[i].forEach((a,n)=>{const next=a==='loop'?G.loop(state,level):G.step(state,a,level);
      const blocked=a!=='wait'&&a!=='loop'&&next.player.x===state.player.x&&next.player.y===state.player.y&&!next.won;
      if(blocked||next.collision||(a==='loop'&&next.echoes.length!==state.echoes.length+1)){ok=false;where=`step ${n} ${a}`;}state=next;});
    check(`hint route for ${level.name} has no blocked or impossible step`,ok&&state.won,where);
  }
  p=await open();await p.tap('#play');
  const suggestion=async()=>{await p.tap('#hint');return text(p,'#status');};
  check('hint on a fresh level',await suggestion()==='Hint: move up.');
  await act(p,'up');check('hint follows your progress',await suggestion()==='Hint: move up.');
  await act(p,'up');check('hint suggests Loop when due',await suggestion()==='Hint: press Loop.');
  await p.tap('#undo');check('hint follows Undo',await suggestion()==='Hint: move up.');
  await act(p,'left');check('off the route, no move is suggested',(await suggestion()).startsWith('No hint'));
  await p.tap('#restart');check('hint works again after Restart',await suggestion()==='Hint: move up.');

  // 4. Hints and personal bests
  const seeded=JSON.stringify({level:0,unlocked:0,records:[],best:[99]});
  p=await open({},seeded);await p.tap('#play');await p.tap('#hint');await follow(p,0);
  check('a hinted run does not overwrite the best',(await saved(p)).best[0]===99);
  p=await open({},seeded);await p.tap('#play');await p.tap('#hint');await p.tap('#restart');await follow(p,0);
  check('Restart does not wipe the hint count',(await saved(p)).best[0]===99);
  p=await open({},seeded);await p.tap('#play');await act(p,'left');await p.tap('#hint');await p.tap('#restart');await follow(p,0);
  check('a request that gave no hint is not counted',(await saved(p)).best[0]===11,String((await saved(p)).best[0]));
  p=await open();await p.tap('#play');await p.tap('#hint');await p.tap('#hint');await p.tap('#hint');await follow(p,0);
  check('asking twice about the same position counts once',(await text(p,'#advance-copy')).endsWith('and 1 hint'),await text(p,'#advance-copy'));
  p=await open({},JSON.stringify({level:0,unlocked:0,records:[],best:[5]}));await p.tap('#play');await follow(p,0);
  check('a slower run keeps the old best',(await saved(p)).best[0]===5);

  // 5. Swipe and scrolling (a viewport short enough that the page can scroll)
  p=await open({viewport:{width:360,height:480}});await p.tap('#play');await p.waitForTimeout(500);
  const cdp=await p.context().newCDPSession(p);
  // Raw touch events: the browser scrolls or not exactly as it would for a finger.
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y===undefined?[]:[{x,y}]});
  const drag=async(x,y,dy)=>{await touch('touchStart',x,y);for(let i=1;i<=8;i++){await touch('touchMove',x,y+dy*i/8);await p.waitForTimeout(16);}await touch('touchEnd');await p.waitForTimeout(400);};
  const box=await p.locator('#board').boundingBox();
  await drag(box.x+box.width/2,box.y+box.height/2,-90);
  check('swiping the board moves one tile',await text(p,'#move-count')==='01',await text(p,'#move-count'));
  check('swiping the board does not scroll the page',await p.evaluate(()=>scrollY)===0);
  await drag(6,400,-200);
  check('swiping beside the board still scrolls a short screen',await p.evaluate(()=>scrollY)>0);
  check('swiping beside the board makes no move',await text(p,'#move-count')==='01');

  // 6. Music
  p=await open();await p.tap('#play');
  const voices=async()=>{await p.evaluate(()=>window.__osc=[]);await p.waitForTimeout(3600);
    // Melody notes are sine or triangle above 180 Hz; effects are excluded because no input happens while listening.
    return p.evaluate(()=>window.__osc.filter(o=>o.hz>180).length);};
  const counts=[await voices()];
  for(let i=0;i<3;i++){await act(p,'wait');await act(p,'loop');await p.waitForTimeout(600);counts.push(await voices());}
  check('each echo adds notes to the music',counts.every((n,i)=>!i||n>counts[i-1]),counts.join(' < '));
  await p.tap('#mute');await p.waitForTimeout(500);await p.evaluate(()=>window.__osc=[]);await p.tap('[data-move=wait]');await p.waitForTimeout(2000);
  check('mute silences music and effects',await p.evaluate(()=>window.__osc.length)===0);
  await p.tap('#mute');check('unmuting brings the music back',await voices()>0);
  await p.tap('#restart');await p.waitForTimeout(600);const after=await voices();
  check('Restart drops the echo voices',after<counts[1],`${after} vs ${counts.join(', ')}`);

  // 7. Copy result (localhost counts as a secure context, like HTTPS)
  for(const allow of [true,false]){
    p=await open({permissions:['clipboard-read','clipboard-write']});
    if(!allow)await p.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error('denied'));});
    await p.tap('#play');
    for(let i=0;i<5;i++){await follow(p,i);if(i<4)await p.tap('#advance');}
    await p.tap('#share');await p.waitForTimeout(200);
    const shown=await text(p,'#share-text');
    if(allow)check('Copy result puts the score on the clipboard',(await p.evaluate(()=>navigator.clipboard.readText())).includes('5 of 5 levels'));
    else check('if copying is refused, the score is shown instead',shown.includes('5 of 5 levels'),shown);
  }

  check('no page errors',!errors.length,errors.join(' | '));
  console.log(failed?`${failed} failed`:'all feature checks passed');
  await browser.close();server.close();process.exitCode=failed?1:0;
})();
