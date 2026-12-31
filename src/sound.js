// Synthesised audio only. No samples or external assets.
(() => {
let context, musicNodes=[], musicMuted=false;
function audio(){context ||= new (window.AudioContext||window.webkitAudioContext)();if(context.state==='suspended')context.resume();return context;}

// Each voice: [startHz, endHz, delaySeconds, durationSeconds, waveform, peakGain]
const cues={
  move:[[430,520,0,.06,'sine',.045]],
  wait:[[300,300,0,.09,'sine',.035],[300,300,.11,.07,'sine',.018]],
  bump:[[120,70,0,.11,'triangle',.09]],
  collision:[[220,55,0,.34,'sawtooth',.05],[233,58,0,.34,'sawtooth',.05]],
  loop:[[520,70,0,.34,'sawtooth',.035],[70,420,.1,.3,'sine',.05]],
  echo1:[[330,330,.035,.07,'triangle',.022]],
  echo2:[[392,392,.06,.07,'triangle',.022]],
  echo3:[[494,494,.085,.07,'triangle',.022]],
  undo:[[520,300,0,.11,'sine',.04]],
  switch:[[660,660,0,.07,'square',.022],[990,990,.06,.12,'sine',.045]],
  door:[[140,280,0,.2,'triangle',.07],[560,840,.05,.18,'sine',.03]],
  shut:[[280,110,0,.16,'triangle',.07]],
  win:[[523,523,0,.18,'sine',.055],[659,659,.09,.18,'sine',.05],[784,784,.18,.34,'sine',.055]],
  victory:[[392,392,0,.3,'sine',.05],[523,523,.14,.3,'sine',.05],[659,659,.28,.3,'sine',.05],[784,784,.42,.7,'sine',.055],[1047,1047,.56,.9,'sine',.035]]
};

function play(kind, muted) {
  if(muted||musicMuted)return;
  try {
    const c=audio(),now=c.currentTime;
    for(const [from,to,delay,duration,type,peak] of cues[kind]||cues.move){
      const osc=c.createOscillator(),gain=c.createGain(),t=now+delay;
      osc.type=type;osc.frequency.setValueAtTime(from,t);if(to!==from)osc.frequency.exponentialRampToValueAtTime(to,t+duration);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(peak,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(gain);gain.connect(c.destination);osc.start(t);osc.stop(t+duration+.01);
    }
  } catch (_) { /* Audio is optional when unavailable or blocked by the browser. */ }
}
function startMusic(muted){
  if(muted||musicNodes.length)return;
  if(!sequencer)sequencer=setInterval(tick,420);
  try {const c=audio();musicMuted=false;for(const [hz,volume] of [[55,.014],[82.41,.009],[110,.005]]){const osc=c.createOscillator(),gain=c.createGain();osc.type='sine';osc.frequency.value=hz;gain.gain.value=volume;osc.connect(gain);gain.connect(c.destination);osc.start();musicNodes.push({osc,gain});}}
  catch (_) { /* Audio is optional when unavailable or blocked by the browser. */ }
}
// A quiet sequence over the drone. Every echo adds one more voice, so the music remembers with you.
const scale=[220,261.63,293.66,329.63,392,440,523.25,587.33];
const lines=[[0,-1,-1,-1,2,-1,-1,-1],[-1,-1,4,-1,-1,-1,3,-1],[-1,5,-1,-1,-1,6,-1,4],[7,-1,-1,6,-1,-1,5,-1]];
let layers=0,key=0,beat=0,sequencer=0;
function tick(){
  if(musicMuted||document.hidden||!context||context.state!=='running')return;
  const now=context.currentTime,shift=Math.pow(2,[0,2,-3,4,-1][key%5]/12);
  for(let voice=0;voice<=layers&&voice<lines.length;voice++){
    const note=lines[voice][beat%8];if(note<0)continue;
    const osc=context.createOscillator(),gain=context.createGain();
    osc.type=voice?'triangle':'sine';osc.frequency.value=scale[note]*shift;
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(voice?.012:.02,now+.03);gain.gain.exponentialRampToValueAtTime(.0001,now+.9);
    osc.connect(gain);gain.connect(context.destination);osc.start(now);osc.stop(now+.95);
  }
  beat++;
}
function setLayers(count,level){layers=count;key=level;}
function setMuted(value){musicMuted=value;if(value){musicNodes.forEach(({osc,gain})=>{try{gain.gain.setTargetAtTime(.0001,context.currentTime,.04);osc.stop(context.currentTime+.2);}catch(_){}});musicNodes=[];}else if(!musicNodes.length)startMusic(false);}
window.AfterimageSound=Object.freeze({play,startMusic,setMuted,setLayers});
})();
