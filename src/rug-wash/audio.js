// All offsets are on the audio clock, in seconds.
export function createSoundEffects(open = () => {
  const Context = window.AudioContext || window.webkitAudioContext;
  return Context && new Context({latencyHint:'interactive'});
}) {
  let ctx, noise, mix, splashes, spray;
  let muted = false, fadeEnd = 0;
  const voices = new Set();
  const last = new Map();

  function unlock() {
    if (muted || globalThis.document?.hidden) return false;
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = open();
        if (!ctx) return false;
        mix = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.knee.value = 10;
        limiter.ratio.value = 5;
        limiter.attack.value = .004;
        limiter.release.value = .13;
        mix.connect(limiter).connect(ctx.destination);
        noise = ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
      }
      if (!ctx.startRendering && (ctx.state === 'suspended' || ctx.state === 'interrupted')) ctx.resume().catch(()=>{});
      return true;
    } catch {
      // The host can disable audio or refuse to open a context.
      dispose();
      return false;
    }
  }

  function silence() {
    last.clear();
    spray = null;
    if (!ctx || !mix || !voices.size) return;
    const now = ctx.currentTime;
    mix.gain.cancelScheduledValues(now);
    mix.gain.setTargetAtTime(0,now,.003);
    for (const source of voices) source.stop(now+.014);
    voices.clear();
    fadeEnd = now+.016;
    mix.gain.setValueAtTime(1,fadeEnd);
  }

  function dispose() {
    voices.clear();
    last.clear();
    ctx?.close?.().catch(()=>{});
    ctx = mix = noise = splashes = spray = null;
    fadeEnd = 0;
    muted = false;
  }

  function setMuted(value) {
    muted = !!value;
    if (muted) silence();
    return muted;
  }

  // Rate-limit dense events such as a whole row of slime monsters popping at once.
  function cue(draw, gap = 0) {
    return (...args) => {
      if (!unlock()) return;
      const t = Math.max(fadeEnd,ctx.currentTime);
      if (gap && t - (last.get(draw) ?? -Infinity) < gap) return;
      if (gap) last.set(draw,t);
      draw(t,...args);
    };
  }

  function bend(param, t, duration, values) {
    param.setValueAtTime(values[0],t);
    for (let i=1;i<values.length;i++) {
      param.exponentialRampToValueAtTime(values[i],t+duration*i/(values.length-1));
    }
  }

  function voice(source, output, t, duration, volume, attack, sustain) {
    const amp = ctx.createGain();
    const end = t+duration;
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(volume,t+attack);
    if (sustain) amp.gain.linearRampToValueAtTime(volume*.8,t+duration*sustain);
    amp.gain.exponentialRampToValueAtTime(.0001,end);
    output.connect(amp).connect(mix);
    voices.add(source);
    source.onended = () => voices.delete(source);
    if (source.buffer) source.start(t,Math.random()*.45);
    else source.start(t);
    source.stop(end+.005);
  }

  function tone(t, duration, notes, volume, type='sine', sustain=0) {
    const osc = ctx.createOscillator();
    osc.type = type;
    bend(osc.frequency,t,duration,notes);
    voice(osc,osc,t,duration,volume,.004,sustain);
  }

  function rush(t, duration, frequencies, volume, q=.8, sustain=.55) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    bend(filter.frequency,t,duration,frequencies);
    source.connect(filter);
    // Leave room for the pops and squeaks when multiple tools overlap.
    voice(source,filter,t,duration,volume*.68,Math.min(.035,duration*.16),sustain);
  }

  // A rounded rising water drop, with a short transient on the surface.
  function bubble(t, hz, volume=.13, length=.085) {
    tone(t,length,[hz*.68,hz*1.24,hz*1.49,hz*1.52],volume,'sine',.21);
    tone(t,.026,[hz*2.6,hz*1.4],volume*.19,'triangle');
  }
  function ping(t, hz, volume=.11) {
    tone(t,.33,[hz],volume,'triangle');
    tone(t,.12,[hz*2.01],volume*.34);
  }
  // Two moving resonances give the slime a little cartoon "wah" voice.
  function squeak(t, length, notes, volume=.09) {
    tone(t,length,notes,volume,'triangle',.61);
    tone(t,length,notes.map((n,i)=>n*(i%2 ? 2.03 : 1.98)),volume*.37,'sine',.54);
  }
  const vary = () => .94 + Math.random()*.12;

  const playUI = cue((t,kind) => {
    if (kind === 'start') {
      bubble(t,340,.15);
      squeak(t+.065,.19,[460,730,680,870],.078);
    } else if (kind === 'back') {
      tone(t,.12,[690,330,265],.12,'triangle',.28);
    } else if (kind === 'pause') {
      bubble(t,530,.095);
      bubble(t+.065,340,.11);
    } else {
      bubble(t,540*vary(),.15,.074);
    }
  },.045);

  const playPickup = cue(t => {
    rush(t,.09,[550,1850],.15,1.5);
    tone(t,.075,[165,140,300],.115,'sine',.38);
    bubble(t+.016,330*vary(),.126,.105);
  });
  const playSnap = cue(t => bubble(t,820,.14,.058),.17);
  const playReturn = cue(t => {
    squeak(t,.21,[480,210,165,302,236,246],.082);
    bubble(t+.2,210,.09);
  });
  const playPlace = cue((t,cells=3) => {
    const f = (275 - Math.min(cells,10)*10)*vary();
    tone(t,.14,[f*1.4,f*.57,80],.156,'sine',.13);
    rush(t,.155,[1850,620,400],.24,1.4,.21);
    bubble(t+.035,470*vary(),.102);
    bubble(t+.073,730*vary(),.064);
    if (cells >= 4) bubble(t+.112,960*vary(),.045);
  });
  const playRefill = cue(t => {
    [330,440,550].forEach((hz,i)=>bubble(t+.16+i*.044,hz,.08));
  });
  const playWarning = cue((t,left) => {
    t += .18;
    const n = left === 1 ? 620 : 470;
    tone(t,.085,[n,n*.92],.116,'triangle',.36);
    if (left === 1) tone(t+.12,.085,[n,n*.9],.12,'triangle',.36);
  });
  const playTool = cue((t,id) => {
    switch (id) {
      case 'hint':
        bubble(t,660);
        ping(t+.085,1318,.105);
        break;
      case 'rotate':
        rush(t,.29,[440,3100,580],.2);
        squeak(t+.015,.24,[270,365,540,715,520],.072);
        bubble(t+.255,420);
        break;
      case 'btn-rescue':
        for (let i=0;i<3;i++) {
          rush(t+.074*i,.14,[2400,560],.21);
          bubble(t+.09*i,320+145*i,.115);
        }
        break;
      case 'undo':
        rush(t,.29,[3200,350],.19);
        squeak(t,.31,[1030,780,940,580,660,290,220],.067);
        bubble(t+.3,250,.105);
        break;
      case 'boost':
        rush(t,.22,[550,2100,1450],.13);
        bubble(t,340,.12);
        bubble(t+.09,560,.11);
        bubble(t+.16,810,.08);
        break;
    }
  });
  const playCrossJet = cue(t => {
    bubble(t,285,.15);
    tone(t+.075,.16,[170,85,56],.12);
    rush(t+.065,.68,[520,2350,1720,760],.23,.72,.8);
    rush(t+.11,.51,[3400,4600,1800],.11,.82,.7);
    [420,640,360,850,520,310].forEach((hz,i)=>bubble(t+.18+.092*i,hz,.065));
  });

  const playClearChime = cue((t,combo,lines,cross) => {
    const chain = Math.min(5,Math.max(0,combo-1));
    const base = [440,494,587,659,784,880][chain];
    const chord = cross ? [1,1.25,1.5,2] : lines >= 3 ? [1,1.5,2] : lines === 2 ? [1,1.5] : [1];
    chord.forEach((ratio,i)=>ping(t+.095+i*(.068-.005*chain),base*ratio,.107+chain*.006));
    if (chain >= 2) squeak(t+.26,.16,[base*.6,base,base*.9,base*1.23],.066);
  });
  const playDebrisPop = cue((t,kind) => {
    if (kind === 'debrisCan') {
      rush(t,.075,[3000,1900],.19);
      for (const hz of [835,1310,2215]) tone(t,.145,[hz,hz*.92],.064);
    } else if (kind === 'lostEye') {
      const f = 460*vary();
      squeak(t,.135,[f,f*1.85,f*1.4,f*.9],.088);
      squeak(t+.145,.08,[f*1.32,f*1.67,f*1.28],.061);
    } else if (kind === 'debrisTwigs') {
      rush(t,.055,[2300,610],.42,1.1);
      tone(t,.06,[570,225],.17,'triangle');
    } else {
      rush(t,.14,[1150,2940,580],.12);
      bubble(t+.02,370*vary(),.09);
    }
  },.068);

  const playSqueegee = cue((t,ms) => {
    const dur = ms/1000;
    rush(t,dur,[550,1660,800],.29,1.2,.77);
    squeak(t+dur*.28,dur*.48,[460,600,485,380],.04);
  });
  const playRubberStroke = cue((t,segments) => {
    const contact = t+segments[0].start;
    const end = t+segments[segments.length-1].end;
    tone(t,.13,[265,115,85],.16,'triangle',.16);
    rush(contact-.06,end-contact+.11,[680,1550,850],.26,1.2,.8);
    for (const [i,part] of segments.entries()) {
      if (!part.depth) continue;
      const hz = (600-part.depth*96+i*17)*vary();
      rush(t+part.start,part.end-part.start+.04,[hz*2,hz],.16+.035*part.depth,1.6);
      if (i%3 === 1) squeak(t+part.start,.105,[hz,hz*1.32,hz*.88],.04);
    }
  });
  const playRunoff = cue((t,load) => {
    rush(t,.36,[2200,670,380],.26+load*.19,.8,.2);
    tone(t,.15,[240,95,70],.13);
    [480,320,610].forEach((hz,i)=>bubble(t+.04+.048*i,hz*vary(),.07));
  },.09);
  const playScrubber = cue((t,ms,dual=false) => {
    const dur = ms/1000;
    tone(t,dur,[110,178,171,160,103],dual ? .062 : .085,'triangle',.78);
    if (dual) tone(t+.032,dur,[145,184,180,172,120],.045,'triangle',.75);
    const spins = dual ? 9 : 5;
    for (let i=0;i<spins;i++) {
      const at = t+i*dur/spins;
      rush(at,dur/spins*1.25,[670,1450,860],.17,1.3);
      if (i%2 === 0) bubble(at,250+i*34,.055);
    }
  });
  const playPowerWasher = cue((t,ms) => {
    const dur = ms/1000;
    tone(t,.15,[88,340,170],.14,'triangle',.33);
    rush(t,dur,[760,2030,1550,640],.218,.65,.8);
    rush(t+dur*.08,dur*.9,[2450,4280,2100],.115,.72,.78);
  });

  // Build a seamless bed of overlapping, damped droplet impacts once per session.
  // Keep the wet splatter independent of the steady nozzle hiss.
  function makeSplashes() {
    const rate = 24000;
    const buffer = ctx.createBuffer(1,rate*3,rate);
    const data = buffer.getChannelData(0);
    for (let i=0;i<2600;i++) {
      const start = Math.floor(Math.random()*data.length);
      const hz = 380 * 2**(Math.random()*3.4);
      const length = Math.round(rate*(.009 + Math.random()*.017));
      const gain = .016 + Math.random()**4*.087;
      const step = Math.PI*2*hz/rate;
      for (let j=0;j<length;j++) {
        const u = j/length;
        const wave = Math.sin(step*j*(1+.19*u));
        data[(start+j)%data.length] += gain*wave*(1-u)**4;
      }
    }
    return buffer;
  }

  // Keep the continuous spray below the bubble hits, including on quick swipes.
  const sprayLevel = .66;
  function startSpray() {
    if (spray || !unlock()) return;
    if (!splashes) splashes = makeSplashes();
    const t = Math.max(fadeEnd,ctx.currentTime);
    const pressure = ctx.createGain();
    pressure.gain.setValueAtTime(0,t);
    pressure.gain.setTargetAtTime(sprayLevel,t,.018);
    pressure.connect(mix);

    function loop(buffer) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.onended = () => voices.delete(source);
      voices.add(source);
      source.start(t,Math.random()*buffer.duration);
      return source;
    }
    const water = loop(noise);
    const drops = loop(splashes);
    drops.connect(pressure);
    function jetBand(hz,level) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 1.1;
      band.frequency.setValueAtTime(hz*.55,t);
      band.frequency.setTargetAtTime(hz,t,.028);
      const gain = ctx.createGain();
      gain.gain.value = level;
      water.connect(band).connect(gain).connect(pressure);
      return band;
    }
    const body = jetBand(860,.32);
    jetBand(3650,.145);
    rush(t,.12,[650,3400,1900],.225,.85,.35);
    spray = {water,drops,pressure,body};
  }

  function moveSpray(speed) {
    if (!spray) return;
    const t = ctx.currentTime;
    const sweep = Math.min(1,speed);
    spray.body.frequency.setTargetAtTime(860+460*sweep,t,.065);
    spray.drops.playbackRate.setTargetAtTime(1+.17*sweep,t,.055);
    spray.pressure.gain.setTargetAtTime(sprayLevel*(1+.14*sweep),t,.052);
  }

  function stopSpray() {
    if (!spray) return;
    const t = Math.max(ctx.currentTime,fadeEnd);
    spray.pressure.gain.setTargetAtTime(0,t,.018);
    spray.body.frequency.setTargetAtTime(350,t,.025);
    spray.water.stop(t+.10);
    spray.drops.stop(t+.12);
    spray = null;
  }

  const playBubbleBlast = cue(t => {
    tone(t,.21,[330,92,65],.13,'triangle',.15);
    rush(t,.36,[2550,1650,420],.21,.8,.22);
    [435,650,870,1300].forEach((hz,i)=>bubble(t+.035+i*.044,hz,.087,.115));
  },.12);

  const playRugFlip = cue(t => {
    rush(t,.61,[340,1430,270],.275,1.25,.52);
    tone(t+.54,.22,[190,83,60],.164,'triangle',.13);
    rush(t+.55,.17,[800,360],.2);
  });
  const playFinalRinse = cue(t => {
    rush(t,1.16,[520,1870,2550,820],.24,.9,.81);
    for (let i=0;i<7;i++) bubble(t+.14+i*.12,310+i*94,.078);
  });
  const playClean = cue(t => {
    bubble(t,540,.13);
    ping(t+.07,988);
    ping(t+.16,1480,.087);
  });

  const playRankLaunch = cue(t => {
    tone(t,.135,[205,105,80],.14,'triangle',.1);
    rush(t,.39,[290,780,2600,4100],.19,1.1,.5);
    tone(t+.025,.24,[145,210,560,860],.062,'sine',.35);
  });
  const playRankTick = cue((t,n) => bubble(t,360 * 2**(n/6),.125,.086),.04);
  const playRankLanding = cue(t => {
    // Confetti cannon, then the creature's little whoop.
    tone(t,.19,[310,90,65],.15,'triangle',.12);
    rush(t,.32,[3750,1550,640],.185,.8,.16);
    squeak(t+.07,.3,[310,435,810,870,700],.078);
    for (let i=0;i<6;i++) bubble(t+.115+i*.047,630+Math.random()*630,.059);
  });
  const playStar = cue((t,i) => {
    const hz = [660,831,988][i];
    ping(t,hz,.138);
    bubble(t,hz*.46,.085);
  });
  const playReveal = cue(t => {
    rush(t,1.49,[500,1230,1620,450],.19,1.05,.72);
    for (let i=0;i<5;i++) bubble(t+.31+i*.185,390+i*119,.052);
  });
  const playFailure = cue((t,noSpace) => {
    if (noSpace) {
      // Two soft knocks and a rubber toy squeezing into a tight space.
      for (const dt of [0,.088]) tone(t+dt,.085,[320,155],.155,'triangle',.14);
      squeak(t+.17,.32,[500,585,330,225,191],.086);
    } else {
      // A clock runs down and deflates.
      tone(t,.075,[840,550],.086,'triangle');
      tone(t+.112,.075,[690,510],.076,'triangle');
      squeak(t+.18,.45,[370,330,284,180,155,178,142],.096);
      rush(t+.26,.36,[1040,300],.123,1.7);
    }
  });
  const playRevive = cue(t => {
    squeak(t,.21,[135,210,260,510],.104);
    [587,740,880,1175].forEach((n,i)=>ping(t+.1+i*.064,n,.094));
  });

  return {unlock,dispose,silence,setMuted,isMuted:()=>muted,playUI,playPickup,playSnap,
    playReturn,playPlace,playRefill,playWarning,playTool,playCrossJet,playClearChime,playDebrisPop,
    playRubberStroke,playSqueegee,playRunoff,playScrubber,playPowerWasher,startSpray,moveSpray,stopSpray,playBubbleBlast,
    playRugFlip,playFinalRinse,playClean,playRankLaunch,playRankTick,playRankLanding,playStar,playReveal,
    playFailure,playRevive};
}

export default createSoundEffects();
