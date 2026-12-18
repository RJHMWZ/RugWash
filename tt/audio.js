import {api,document,performance} from './platform.js';

// Use native audio decoders for the same effects baked by build.cjs.
const channels=[];
const last=new Map();
let muted=false, jet=null;
function play(id,interval=0,loop=false,rate=1,group=id) {
  if (muted || document.hidden || !api.createInnerAudioContext) return;
  const now=performance.now();
  if (now-(last.get(group)??-Infinity)<interval) return;
  last.set(group,now);
  // Native contexts mix independently. Leave room when several attacks coincide
  // without changing the volume of a sound already ringing out.
  let overlaps=0;
  for (const c of channels) if (c.busy && (c===jet || now-c.time<110)) overlaps++;
  try {
    let channel=channels.find(c=>c.id===id && !c.busy);
    if (!channel && channels.length<7) {
      const sound=api.createInnerAudioContext();
      channel={sound};
      channels.push(channel);
      const done=()=>{channel.busy=false};
      sound.onEnded?.(done); sound.onError?.(done);
    }
    if (!channel) channel=channels.filter(c=>c!==jet).sort((a,b)=>Number(a.busy)-Number(b.busy)||a.time-b.time)[0];
    if (!channel) return;
    const a=channel.sound;
    if (channel.busy) a.stop();
    if (channel.id!==id) a.src='sfx/'+id+'.mp3';
    channel.id=id;channel.busy=true;channel.time=now;
    a.loop=loop;a.volume=loop ? .88 : 1/Math.sqrt(1+.4*overlaps);
    if ('playbackRate' in a) a.playbackRate=rate;
    a.play();
    return channel;
  } catch(e) {console.warn('Audio unavailable',id,e)}
}
function silence() {
  jet=null;
  for(const c of channels) {c.busy=false; c.sound.stop()}
  last.clear();
}
const audio={
  unlock(){},silence,
  dispose(){silence();for(const c of channels)c.sound.destroy();channels.length=0},
  setMuted(value){muted=!!value;if(muted)silence()},
  playUI:id=>play(['back','pause','start'].includes(id)?id:'ui',40),
  playPlace:n=>play(n>=4?'heavy':'place'),playWarning:left=>play(left===1?'last':'warning'),
  playTool:id=>play(id),playDebrisPop:id=>play(id,80,false,1,'debris'),
  playClearChime:(combo,n,cross)=>play(cross?'cross':n>=3?'multi':n===2?'double':'single',0,false,1+Math.min(5,combo-1)*.07),
  playSqueegee:ms=>play('blade',50,false,Math.min(1.5,900/ms)),
  playRubberStroke:()=>play('rubber'),playRunoff:()=>play('runoff',90),
  playScrubber:(ms,dual)=>play(dual?'dual':'brush'),playPowerWasher:()=>play('washer'),
  playSnap:()=>play('Snap',170),playBubbleBlast:()=>play('BubbleBlast',120),
  playStar:i=>play('star'+i),playRankTick:i=>play('rank'+i),playFailure:blocked=>play(blocked?'blocked':'empty'),
  startSpray(){if (!jet) jet=play('jet',0,true)},
  moveSpray(speed){
    if (!jet) return;
    const target=.88+.12*Math.min(1,Math.max(0,speed));
    jet.sound.volume+=.55*(target-jet.sound.volume);
  },
  stopSpray(){if (jet){jet.sound.stop();jet.busy=false;jet=null}}
};
for(const name of ['Pickup','Return','Refill','CrossJet','RugFlip','FinalRinse','Clean','RankLaunch','RankLanding','Reveal','Revive']) {
  audio['play'+name]=()=>play(name,60);
}
export default audio;