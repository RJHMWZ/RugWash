/* Procedural ASMR Web Audio Engine for Rug Wash v2
   Supports foam squish, rubber squeegee glide, 2A rotary scrubber, 2B high-pressure washer jet, and rug flip! */

export default (function () {

  let ctx = null;
  let noiseBuf = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    if (!noiseBuf && ctx) {
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 0.45;
      }
    }
    return ctx;
  }

  function unlock() { ensureContext(); }
  function dispose() {
    if (ctx) ctx.close().catch(function () {});
    ctx = null;
    noiseBuf = null;
    muted = false;
  }

  function setMuted(val) { muted = !!val; return muted; }
  function isMuted() { return muted; }

  function playPickup() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.065);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function playPlace() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(950, now);
    filt.frequency.exponentialRampToValueAtTime(1750, now + 0.11);
    filt.Q.value = 1.8;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + 0.14);

    // Soft plush landing thump so every drop has warm tactile weight
    const thump = c.createOscillator();
    const tg = c.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(195 + Math.random() * 18, now);
    thump.frequency.exponentialRampToValueAtTime(86, now + 0.08);
    tg.gain.setValueAtTime(0.14, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thump.connect(tg);
    tg.connect(c.destination);
    thump.start(now);
    thump.stop(now + 0.105);

    [0.025, 0.06, 0.095].forEach(function (offset, idx) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      const f0 = 560 + idx * 155 + Math.random() * 40;
      osc.frequency.setValueAtTime(f0, now + offset);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + offset + 0.038);
      g.gain.setValueAtTime(0.052, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  function playClearChime(combo, clearCount) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.min(scale.length - 1, Math.max(0, (combo || 1) - 1));
    const notes = [scale[idx], scale[Math.min(scale.length - 1, idx + 2)]];
    if ((clearCount || 1) >= 2 || (combo || 0) >= 3) {
      notes.push(scale[Math.min(scale.length - 1, idx + 4)]);
    }
    notes.forEach(function (freq, n) {
      const t = now + 0.05 + n * 0.052;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.095, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  function playSqueegee(durationMs) {
    const c = ensureContext();
    if (!c) return;
    const dur = (durationMs || 560) / 1000;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(580, now);
    filt.frequency.exponentialRampToValueAtTime(1950, now + dur * 0.72);
    filt.frequency.exponentialRampToValueAtTime(1050, now + dur);
    filt.Q.value = 2.6;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.06);
    gain.gain.setValueAtTime(0.22, now + dur * 0.75);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filt);
    filt.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + dur + 0.02);

    [784, 1046.5].forEach(function (freq, idx) {
      const t = now + dur * 0.68 + idx * 0.07;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.068, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // 2026-12-04：橡胶接触、沿途泥层阻力和离毯泼水分别发声，与单行刮板同步。
  function playRubberStroke(segments) {
    const c = ensureContext();
    if (!c) return;
    const start = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const rubber = c.createBiquadFilter();
    rubber.type = 'bandpass';
    rubber.Q.value = 0.85;
    const volume = c.createGain();
    const contact = start + segments[0].start;
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.linearRampToValueAtTime(0.34, contact - 0.025);
    volume.gain.linearRampToValueAtTime(0.15, contact);
    rubber.frequency.setValueAtTime(340, start);
    for (const segment of segments) {
      rubber.frequency.linearRampToValueAtTime(1180 - segment.depth * 250, start + segment.start + 0.03);
      volume.gain.linearRampToValueAtTime(0.31 + segment.depth * 0.12, start + segment.start + 0.04);
    }
    const end = start + segments[segments.length - 1].end + 0.035;
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    src.connect(rubber).connect(volume).connect(c.destination);
    src.start(start);
    src.stop(end);
  }

  function playRunoff(load) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const water = c.createBiquadFilter();
    water.type = 'lowpass';
    water.frequency.setValueAtTime(2600, now);
    water.frequency.exponentialRampToValueAtTime(390, now + 0.24);
    const volume = c.createGain();
    volume.gain.setValueAtTime(0.01, now);
    volume.gain.linearRampToValueAtTime(0.48 + load * 0.26, now + 0.024);
    volume.gain.exponentialRampToValueAtTime(0.002, now + 0.31);
    src.connect(water).connect(volume).connect(c.destination);
    src.start(now, 0.6);
    src.stop(now + 0.32);
  }

  function playScrubber(durationMs) {
    const c = ensureContext();
    if (!c) return;
    const dur = (durationMs || 720) / 1000;
    const now = c.currentTime;

    const hum = c.createOscillator();
    const humG = c.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(112, now);
    hum.frequency.linearRampToValueAtTime(144, now + dur * 0.45);
    hum.frequency.linearRampToValueAtTime(106, now + dur);

    const lowpass = c.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 340;

    humG.gain.setValueAtTime(0.005, now);
    humG.gain.linearRampToValueAtTime(0.095, now + 0.08);
    humG.gain.exponentialRampToValueAtTime(0.001, now + dur);

    hum.connect(lowpass);
    lowpass.connect(humG);
    humG.connect(c.destination);
    hum.start(now);
    hum.stop(now + dur + 0.02);

    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1350, now);
    bp.Q.value = 1.4;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.02, now);
    ng.gain.linearRampToValueAtTime(0.22, now + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(c.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function playPowerWasher(durationMs) {
    const c = ensureContext();
    if (!c) return;
    const dur = (durationMs || 680) / 1000;
    const now = c.currentTime;

    // Crisp pressurized sizzling high-frequency water spray
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400, now);
    hp.frequency.linearRampToValueAtTime(3600, now + dur * 0.5);
    hp.frequency.linearRampToValueAtTime(2100, now + dur);
    hp.Q.value = 0.85;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.06);
    gain.gain.setValueAtTime(0.28, now + dur * 0.78);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + dur + 0.02);

    [659.25, 880, 1174.66].forEach(function (freq, idx) {
      const t = now + dur * 0.55 + idx * 0.06;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  function playRugFlip() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    // Heavy soft textile whoosh + thump
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(980, now + 0.28);
    lp.frequency.exponentialRampToValueAtTime(280, now + 0.65);

    const g = c.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    src.connect(lp);
    lp.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + 0.7);

    // Soft landing thump onto stone patio
    const thump = c.createOscillator();
    const tg = c.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(125, now + 0.55);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.74);
    tg.gain.setValueAtTime(0.18, now + 0.55);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    thump.connect(tg);
    tg.connect(c.destination);
    thump.start(now + 0.55);
    thump.stop(now + 0.78);
  }

  function playFinalRinse() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(520, now);
    filt.frequency.exponentialRampToValueAtTime(2200, now + 0.78);
    filt.frequency.exponentialRampToValueAtTime(860, now + 1.15);
    filt.Q.value = 1.5;

    const g = c.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    src.connect(filt);
    filt.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + 1.2);

    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach(function (freq, idx) {
      const t = now + 0.38 + idx * 0.095;
      const osc = c.createOscillator();
      const og = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      og.gain.setValueAtTime(0.085, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(og);
      og.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  function playDebrisPop() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Crisp wet suction pop when stubborn debris breaks loose from mud
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 + Math.random() * 55, now);
    osc.frequency.exponentialRampToValueAtTime(590 + Math.random() * 90, now + 0.065);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.105);
  }

  function playScrubTick() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Short motor hum + foamy swirl pulse for continuous hands-on rotary scrubbing
    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(102 + Math.random() * 14, now);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(310, now);
    og.gain.setValueAtTime(0.008, now);
    og.gain.linearRampToValueAtTime(0.055, now + 0.025);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(lp); lp.connect(og); og.connect(c.destination);
    osc.start(now); osc.stop(now + 0.13);

    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1250 + Math.random() * 420, now);
    bp.Q.value = 1.1;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.01, now);
    ng.gain.linearRampToValueAtTime(0.11, now + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(bp); bp.connect(ng); ng.connect(c.destination);
    src.start(now); src.stop(now + 0.13);
  }

  function playSprayTick() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Layered organic pressurized water spray: crisp high-freq mist + warm low-freq water rush on wool
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 + Math.random() * 650, now);
    bp.Q.value = 0.75;
    const g = c.createGain();
    g.gain.setValueAtTime(0.015, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.022);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(now); src.stop(now + 0.13);

    const lowSrc = c.createBufferSource();
    lowSrc.buffer = noiseBuf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(580 + Math.random() * 140, now);
    const lg = c.createGain();
    lg.gain.setValueAtTime(0.015, now);
    lg.gain.linearRampToValueAtTime(0.11, now + 0.025);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    lowSrc.connect(lp); lp.connect(lg); lg.connect(c.destination);
    lowSrc.start(now); lowSrc.stop(now + 0.135);
  }

  function playSqueegeeDragTick(speed01) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const sp = Math.max(0.15, Math.min(1, speed01 || 0.5));
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 + sp * 920, now);
    bp.Q.value = 1.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.09 + sp * 0.11, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(now); src.stop(now + 0.115);
  }

  return {
    unlock: unlock,
    dispose: dispose,
    setMuted: setMuted,
    isMuted: isMuted,
    playPickup: playPickup,
    playPlace: playPlace,
    playClearChime: playClearChime,
    playDebrisPop: playDebrisPop,
    playScrubTick: playScrubTick,
    playSprayTick: playSprayTick,
    playSqueegeeDragTick: playSqueegeeDragTick,
    playSqueegee: playSqueegee,
    playRubberStroke: playRubberStroke,
    playRunoff: playRunoff,
    playScrubber: playScrubber,
    playPowerWasher: playPowerWasher,
    playRugFlip: playRugFlip,
    playFinalRinse: playFinalRinse
  };
})();
