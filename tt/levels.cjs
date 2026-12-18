// Offline only. Target the loudest 120 ms, so delayed chimes and long release
// tails don't make a clip look quieter than the impact the player hears.
const targets = {
  ui:-24, back:-24, pause:-24, start:-22,
  Pickup:-23, Snap:-26, Return:-23, Refill:-24, warning:-23, last:-22,
  place:-22, heavy:-21.5, single:-22, double:-21.5, multi:-21, cross:-20.5,
  debrisCan:-25, debrisLeaves:-25, debrisTwigs:-25, lostEye:-25,
  rubber:-23, runoff:-23, blade:-23, brush:-23, dual:-22, washer:-21.5,
  jet:-21, FinalRinse:-22, BubbleBlast:-21, RankLanding:-21, Reveal:-24,
  Clean:-21.5, Revive:-21.5, CrossJet:-21.5
};

function measure(samples,rate) {
  // Lightly de-emphasize bass and emphasize the hiss/attack band for phone
  // speakers. Filter the meter only, never the source waveform.
  const bass=1-Math.exp(-2*Math.PI*155/rate);
  const treble=1-Math.exp(-2*Math.PI*1700/rate);
  const window=new Float64Array(Math.round(rate*.12));
  let low=0,mid=0,sum=0,max=0,peak=0,index=0;
  for(const x of samples) {
    low+=bass*(x-low);
    const body=x-low;
    mid+=treble*(body-mid);
    const weighted=body+.65*(body-mid);
    const power=weighted*weighted;
    sum+=power-window[index];
    window[index]=power;
    index=(index+1)%window.length;
    max=Math.max(max,sum);
    peak=Math.max(peak,Math.abs(x));
  }
  return {level:10*Math.log10(max/window.length),peak};
}

function balance(id,samples,rate) {
  const target=targets[id]??(id.startsWith('rank')?-25:id.startsWith('star')?-23:-22.5);
  const {level,peak}=measure(samples,rate);
  if(!Number.isFinite(level))throw Error('Invalid sound: '+id);
  // One fixed gain per clip preserves its attack, decay and timbre. Reserve
  // peak headroom for MP3 encoding and concurrent native audio contexts.
  const gain=Math.min(10**((target-level)/20),.36/peak);
  return Int16Array.from(samples,x=>Math.round(x*gain*32767));
}

module.exports={measure,balance};
