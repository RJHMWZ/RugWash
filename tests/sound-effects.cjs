// Run with Chrome and playwright-core: node tests/sound-effects.cjs
const {chromium} = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');

async function test() {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage();
    const code = fs.readFileSync(path.join(__dirname,'../src/rug-wash/audio.js'),'utf8');
    const result = await page.evaluate(async code => {
      const {createSoundEffects} = await import(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
      const rate = 24000;
      async function render(play,seconds=2) {
        const ctx = new OfflineAudioContext(1,rate*seconds,rate);
        const audio = createSoundEffects(()=>ctx);
        play(audio);
        return (await ctx.startRendering()).getChannelData(0);
      }
      const segments = Array.from({length:8},(_,i)=>({start:.16+i*.12,end:.28+i*.12,depth:i%3}));
      const cases = [
        ['UI'],['UI','start'],['UI','pause'],['UI','back'],['Pickup'],['Snap'],['Place',5],
        ['Return'],['Warning',1],['Refill'],['RubberStroke',segments],['Runoff',.8],
        ['Squeegee',960],['Scrubber',540],['Scrubber',1050,true],['PowerWasher',800],
        ['ClearChime',1,1],['ClearChime',4,2,true],
        ...['debrisCan','debrisTwigs','lostEye','debrisLeaves'].map(kind=>['DebrisPop',kind]),
        ...['hint','rotate','btn-rescue','undo','boost'].map(id=>['Tool',id]),
        ['CrossJet'],['BubbleBlast'],['RugFlip'],['FinalRinse'],['Clean'],['Failure',false],
        ['Failure',true],['Revive'],['RankLaunch'],['RankTick',6],['RankLanding'],['Star',0],['Star',1],['Star',2],['Reveal']
      ];
      for (const [name,...args] of cases) {
        const samples = await render(audio=>audio['play'+name](...args));
        const peak = samples.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
        if (!(peak > .01 && peak < 1)) throw Error(name+' peak '+peak);
      }
      // Hold through both loop boundaries, sweep faster, release, restart and mute.
      const ctx = new OfflineAudioContext(1,rate*5,rate);
      const jet = createSoundEffects(()=>ctx);
      const at = (t,action) => ctx.suspend(t).then(() => {
        action();
        return ctx.resume();
      });
      jet.startSpray();
      at(1,()=>jet.moveSpray(1));
      at(2,()=>jet.moveSpray(0));
      at(3.3,jet.stopSpray);
      at(3.8,jet.startSpray);
      at(4.3,()=>jet.setMuted(true));
      const spray = (await ctx.startRendering()).getChannelData(0);
      const rms = (start,end) => {
        const segment = spray.subarray(start*rate,end*rate);
        return Math.sqrt(segment.reduce((sum,x)=>sum+x*x,0)/segment.length);
      };
      for (let i=1;i<32;i++) {
        if (!(rms(i/10,(i+1)/10)>.07)) throw Error('Weak or interrupted spray at '+i/10);
      }
      if (rms(1.3,1.9) <= rms(.3,.9)) throw Error('No spray movement response');
      if (rms(3.5,3.7) || rms(4.5,5) || !rms(3.9,4.2)) throw Error('Spray release, restart or mute failed');
      if (spray.some(x=>!Number.isFinite(x) || Math.abs(x)>=1)) throw Error('Clipped spray');

      const muted = await render(audio=>{
        audio.setMuted(true);
        audio.startSpray();
        audio.playPickup();
        audio.playReveal();
      });
      if (muted.some(x=>x!==0)) throw Error('Muted sound');
      const stopped = await render(audio=>{
        audio.startSpray();
        audio.playFinalRinse();
        audio.silence();
      });
      if (stopped.subarray(rate*.05).some(x=>Math.abs(x)>.0001)) throw Error('Queued effects leaked');
      const burst = await render(audio=>{
        audio.playPlace(6);
        audio.playClearChime(7,3,true);
        audio.playPowerWasher(650);
        for (let i=0;i<50;i++) audio.playDebrisPop('debrisCan');
      });
      const peak = burst.reduce((max,x)=>Math.max(max,Math.abs(x)),0);
      if (!(peak > .05 && peak < 1)) throw Error('Overlapping effects peak '+peak);
      return {effects:cases.length+1,sprayRms:rms(.3,.9),overlapPeak:peak};
    },code);
    console.log(result);
  } finally {
    await browser.close();
  }
}

test().catch(error=>{console.error(error); process.exitCode=1;});
