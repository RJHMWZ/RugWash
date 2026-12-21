/* Interactive Single-Canvas Stage v2:
   - Real-time blade foam clipping + growing mud-foam slurry wave + patio runoff puddles + wet wool sheen
   - 2A Front Multi-Clear: Long-Handle Rotary Scrubber off-screen slide-in -> spin foam -> slide-out -> Squeegee relay
   - 2B Back Multi-Clear: High-Pressure Power Washer fan-jet sweep + giant foam blocks frenzy
   - 3D Rug Flip transition (Front -> Back -> Front Before/After modal) */
import { boardLayout } from './viewport';
import Assets from './assets';
import Engine from './engine';
import Tex from './textures';
import Audio from './audio';
import { showToolAd, reviveUnit, showRewardedAd } from './rewarded';
import { createLobby, displayScore } from './lobby';
import { createLeaderboard } from './leaderboard';
import { createDialogs } from './dialogs';
import { finishOrder, nextOrder, jumpToOrder, RUN_VERSION, WASH_GRID } from './profile';

export function startRugWash(hud, surface, publish, signal) {
  const TEX_SIZE = hud.textureSize || 1024;
  const GRID = Engine.GRID;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const find = (id) => hud.querySelector('#' + id);
  const listen = (target, event, handler) => target.addEventListener(event, handler, { signal });

  const home = find('home');
  const pause = find('pause-modal');
  const gallery = find('gallery-modal');
  const boost = find('boost');
  const hint = find('hint');
  const rotate = find('rotate');
  let aiming = false;
  let jetTarget;
  let suggestion = null;
  let delayed = null;
  const btnRestart = find('btn-restart');
  const btnRescue = find('btn-rescue');
  const undo = find('undo');
  let beforePlacement = null;
  const tools = hud.querySelector('.tool-row');
  const debrisIcon = find('debris-icon');
  debrisIcon.src = Laya.URL.formatURL(Assets.MANIFEST.debrisLeaves);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let foamClock = 0;
  let guideTime = 0;
  let trayEffect = null;
  const trayDuration = .82;
  const rewindDuration = .76;
  let rinseTransition = null;
  const playStatus = find('play-status');
  const levelLabel = find('level-label');
  let moveWarning;
  const movesBadge = find('moves');
  const movesLeftEl = find('moves-left');
  const meterFillEl = find('meter-fill');


  const modalEl = find('complete-modal');
  const ranks = find('rank-modal');
  const rankAction = find('rank-continue');
  const board = (hud.createLeaderboard || createLeaderboard)(find,listen,signal,(event,tick) => {
    if (previewMode) return;
    if (event === 'launch') Audio.playRankLaunch();
    else if (event === 'land') {
      lobby.vibrate('heavy');
      Audio.playRankLanding();
    } else Audio.playRankTick(tick);
  });
  const failModal = find('fail-modal');
  let failDelay = 0;
  const btnNextRug = find('btn-next-rug');

  let state = null;
  let boardFoamSeed = 1001;
  let currentPreset = 'persian';
  let rugFrontCanvas = null;
  let rugBackCanvas = null;
  let rugCanvas = null;
  let workingSoakFilm = null;  // Wet murky soap-water film remaining until final Power-Wash rinse!
  let workingLightMud = null;
  let workingThickMud = null;
  let deckCanvas = null;

  const previewParam = window.location?.search ? new URLSearchParams(window.location.search).get('preview') : null;
  const previewMode = ['sweep', 'moss-sweep', 'wine-sweep', 'runoff', 'rotary', 'flip', 'flip2', 'rinse',
    'washer', 'gallery', 'swap', 'finale', 'complete', 'rank', 'fail', 'moss', 'wine'].includes(previewParam) ? previewParam : null;

  let layout = {
    w: 400, h: 700, dpr: 1,
    rugX: 20, rugY: 20, rugSize: 320, cell: 40,
    dockX: 20, dockY: 500, dockW: 360, dockH: 120,
    slots: []
  };

  let drag = null;
  let returning = null;
  let activeWipes = [];
  let queuedWipes = [];
  let activeRotaryRelays = []; // 2A: slide-in -> spin -> slide-out -> trigger squeegee relay
  let activeWashers = [];      // 2B: back-side Power Washer fan-jet sweep
  let pendingRinseDelay = null;
  let activeFinalRinse = null;
  let activeFinaleWash = null; // Bonus Finale: hands-on High-Pressure Clear-Water Rinse after both sides are cleared!
  let activeShineSweep = null; // Silky diagonal sunlight sheen when a side hits 100% spotless!
  let activeFlip = null;       // 3D horizontal rug flip
  let activeRugSwap = null;    // Carpet roll-up exit -> new dirty carpet unroll entrance!
  const dialogs = hud.dialogs || createDialogs(signal);
  const lobby = createLobby(find, listen, previewMode, dialogs, (id, resume) => {
    if (!resume) startNewGame(id, profile.run?.state.presetId === id ? profile.run : null);
    else updateHud();
    lastTs = performance.now();
    playing = true;
  });
  let profile = lobby.profile;
  const simulating = () => profile !== lobby.profile;
  function saveGame() {
    if (!simulating()) lobby.save();
  }
  const debugModal = find('debug-modal');
  const debugGame = find('debug-game');
  const levels = Engine.PRESET_ORDER;
  let selected = 0;
  const autoPlaySpeed = 1.15;
  let pilot = null;
  let adPending = false;
  let reviveAd = '';
  // Only the native TT build supplies Ivy. Leave preview, standalone and simulated games local.
  const ivy = previewMode ? null : hud.ivy;
  let trackingRound = false;
  function roundEvent(name) {
    if (ivy && trackingRound && !simulating() && !pilot) ivy.track(name,state.levelNum);
  }
  let lesson = null;
  // Called after finishOrder advances the saved cursor, including replays of 39 → 40.
  const nextLevel = () => profile.currentOrder
    ? (profile.currentOrder === currentPreset ? undefined : profile.currentOrder)
    : nextOrder(profile);

  function stopPilot() {
    if (!pilot) return;
    pilot = null;
    if (drag?.pointerId === -1) drag = null;
    if (activeFinaleWash?.pointerId === -1) releaseSpray();
    debugGame.classList.remove('running');
    debugGame.setAttribute('aria-label', 'Debug');
  }

  function returnHome(resume) {
    stopPilot();
    if (simulating()) {
      setSimulation(false);
      resetMoveEffects();
      playing = false;
      state = null;
      resume = undefined;
    }
    lobby.show(resume);
  }

  function selectDebugLevel(index) {
    selected = (index + levels.length) % levels.length;
    find('debug-level').textContent = 'Level ' + (selected + 1);
    find('debug-start').textContent = home.hidden && currentPreset === levels[selected] ? 'Restart' : 'Play level';
  }

  function openDebug() {
    if (adPending || (home.hidden && state && Engine.outOfMoves(state))) return;
    Audio.silence();
    Audio.playUI();
    if (pilot) return stopPilot();
    drag = suggestion = null;
    aiming = false;
    releaseSpray();
    if (state) updateHud();
    selectDebugLevel(home.hidden ? state.levelNum - 1 : levels.indexOf(lobby.selectedLevel()));
    confirmReset(false);
    dialogs.open(debugModal);
  }

  function confirmReset(confirming) {
    find('debug-title').textContent = confirming ? 'Reset data?' : 'Debug';
    find('debug-options').hidden = confirming;
    find('debug-confirm').hidden = !confirming;
    find('debug-reset-error').hidden = true;
    debugModal.querySelector('.modal-card').scrollTop = 0;
  }

  listen(find('debug-reset'), 'click', () => {
    confirmReset(true);
    find('debug-cancel').focus();
  });
  listen(find('debug-cancel'), 'click', () => {
    confirmReset(false);
    find('debug-reset').focus();
  });
  listen(find('debug-erase'), 'click', () => {
    if (debugModal.hasAttribute('data-closing')) return;
    if (!lobby.reset()) {
      find('debug-reset-error').hidden = false;
      return;
    }
    // Discard the live board before pagehide or a pending wash can save it again.
    playing = false;
    resetMoveEffects();
    delayed = rinseTransition = beforePlacement = returning = trayEffect = null;
    state = null;
    find('debug-continue').checked = false;
    returnHome();
    dialogs.close(debugModal);
  });

  function setSimulation(enabled) {
    // Keep the real run and records intact, including when testing Next or Revive.
    profile = enabled ? {...lobby.profile, records:{...lobby.profile.records}, run:null} : lobby.profile;
    debugGame.classList.toggle('testing',enabled);
    debugGame.setAttribute('aria-label',enabled ? 'Back to debug' : 'Debug');
  }

  function backToDebug() {
    const index = levels.indexOf(currentPreset);
    returnHome();
    openDebug();
    selectDebugLevel(index);
  }

  function simulate(scenario, stars) {
    Audio.unlock();
    dialogs.close(debugModal, () => {
      setSimulation(true);
      const id = levels[selected];
      jumpToOrder(profile,id);
      home.hidden = true;
      startNewGame(id);
      playing = true;
      lastTs = performance.now();
      if (scenario === 'win') {
        state.moveCount = preset().par + Number(stars < 3);
        state.boostsUsed = Number(stars === 1);
        if (Engine.triggerFinalRinse(state).phase === 'flip_to_back') {
          Engine.flipToBackSide(state);
          Engine.triggerFinalRinse(state);
        }
        for (const layer of [workingLightMud,workingThickMud,workingSoakFilm]) {
          layer.getContext('2d').clearRect(0,0,TEX_SIZE,TEX_SIZE);
        }
        debrisMap.clear();
        tools.hidden = true;
        computeLayout();
        updateHud();
        render(lastTs / 1000);
        showCompletionModal();
        return;
      }
      if (scenario === 'blocked') {
        // Isolated gaps leave room for revival, but no adjacent cells fit a domino.
        state.board = state.board.map((row,r) => row.map((_,c) =>
          r === c ? null : {pieceId:'test-'+r, seed:r+1, placedAt:0}));
        state.tray = state.tray.map(piece => piece.cells.length > 1 ? piece :
          {...piece,shapeId:'domH',cells:[[0,0],[0,1]],rows:1,cols:2});
        state.moveCount = 1;
      } else {
        state.moveCount = state.moveLimit - Number(scenario === 'last');
      }
      // Let the normal game loop detect defeat and run the revive/replay flow.
      updateHud();
    });
  }

  function runDebug(mode) {
    Audio.unlock();
    dialogs.close(debugModal, () => {
      jumpToOrder(profile, levels[selected]);
      const fresh = !home.hidden || currentPreset !== levels[selected] || mode === 'restart';
      home.hidden = true;
      if (fresh) {
        const saved = mode !== 'restart' && profile.run?.state.presetId === levels[selected] ? profile.run : null;
        startNewGame(levels[selected], saved);
      }
      playing = true;
      lastTs = performance.now();
      if (mode === 'refill') {
        profile.hints = profile.rotations = profile.refreshes = profile.undos = profile.boosts = 9;
        updateHud();
      }
      saveGame();
      if (mode === 'auto') {
        pilot = { chain:find('debug-continue').checked, wait:1.25, rinse:0, result:0,
          reverseTies:state.levelNum > 3 && Math.random() < .5 };
        debugGame.classList.add('running');
        debugGame.setAttribute('aria-label', 'Stop auto play');
      }
    });
  }

  listen(find('debug-toggle'), 'click', openDebug);
  listen(debugGame, 'click', () => simulating() ? backToDebug() : openDebug());
  for (const scenario of ['empty','blocked','last']) {
    listen(find('debug-' + scenario),'click',() => simulate(scenario));
  }
  for (const stars of [1,2,3]) {
    listen(find('debug-win' + stars),'click',() => simulate('win',stars));
  }
  listen(find('debug-close'), 'click', () => dialogs.close(debugModal));
  listen(find('debug-prev'), 'click', () => selectDebugLevel(selected - 1));
  listen(find('debug-next'), 'click', () => selectDebugLevel(selected + 1));
  listen(find('debug-start'), 'click', () => runDebug('restart'));
  listen(find('debug-refill'), 'click', () => runDebug('refill'));
  listen(find('debug-auto'), 'click', () => runDebug('auto'));
  listen(modalEl, 'pointerdown', stopPilot);
  for (const button of [boost, hint, rotate, btnRescue, undo, btnNextRug]) {
    listen(button, 'click', stopPilot);
  }

  function playStep(dt) {
    if (activeFlip || activeRugSwap || activeFinalRinse || delayed || rinseTransition ||
        activeWipes.length || queuedWipes.length || activeRotaryRelays.length ||
        activeWashers.length || pendingRinseDelay !== null || trayEffect) return;

    const fw = activeFinaleWash;
    if (fw) {
      if (fw.finishing || (pilot.wait -= dt) > 0) return;
      // Sweep across six overlapping lanes. Slow down at the edges to turn.
      const t = pilot.rinse;
      pilot.rinse += dt / 1.3;
      const lane = Math.floor(t) % 6;
      const turn = Math.min(1, (t % 1) / .82);
      const x = .5 - .46 * Math.cos((lane + turn) * Math.PI);
      const y = (lane + .5 + Math.max(0, (t % 1 - .82) / .18)) / 6;
      fw.targetX = layout.rugX + x * layout.rugSize;
      fw.targetY = layout.rugY + Math.min(.96,y) * layout.rugSize;
      if (!fw.holding) {
        beginSpray(fw);
        fw.pointerId = -1;
        fw.x = fw.targetX;
        fw.y = fw.targetY;
      }
      return;
    }
    pilot.rinse = 0;
    if (!drag) {
      if (!canAssist() || (pilot.wait -= dt) > 0) return;
      const move = Engine.hint(state,pilot.reverseTies);
      if (!move) return stopPilot();
      drag = { pointerId:-1, slotIdx:move.slot, piece:state.tray[move.slot],
        move, age:0, duration:.85 + Math.random() * .45, liftY:0 };
      Audio.playPickup();
    }
    const d = drag;
    const slot = layout.slots[d.slotIdx];
    const t = Math.min(1, (d.age += dt) / d.duration);
    const u = t * t * (3 - 2 * t);
    const arc = Math.sin(t * Math.PI) * layout.cell;
    const x = layout.rugX + (d.move.c + d.piece.cols / 2) * layout.cell;
    const y = layout.rugY + (d.move.r + d.piece.rows / 2) * layout.cell;
    const pickup = Math.min(.72, slot.w * .72 / (d.piece.cols * layout.cell),
      slot.h * .66 / (d.piece.rows * layout.cell));
    d.scale = pickup + (1 - pickup) * u;
    d.pieceCx = slot.cx + (x - slot.cx) * u + (1 - d.slotIdx) * arc * .28;
    d.pieceCy = slot.cy + (y - slot.cy) * u - arc * .54;
    computeDragSnap(d);
    if (d.age >= d.duration + .24) {
      finishDrag(d);
      pilot.wait = .95 + Math.random() * .75;
    }
  }


  listen(window, 'storage', event => {
    if (!lobby.sync(event)) return;
    if (state && !state.completed) {
      if (!profile.boosts) aiming = false;
      updateHud();
    }
  });
  const preset = () => Engine.PRESETS[currentPreset];
  let placeAnims = new Map();  // pieceId -> { life, duration } squash & stretch
  let placeRipples = [];       // Expanding soft soapy wet rings on every foam drop
  let clearBurst = null;
  let impact = null;
  let revealFlashes = [];      // Luminous freshly-uncovered carpet cell flashes trailing the blade!
  let wetSheens = [];          // freshly cleaned wet highlight strips fading over 0.9s
  let patioPuddles = [];       // muddy runoff puddles splashed off rug edges onto stone patio
  let debrisMap = new Map();   // "r,c" -> { kind, rot, scale, removed } for dirt===2 stubborn cells
  let flyingDebris = [];       // physical flung cans/leaves/twigs flying off the rug!
  let particles = [];
  let screenShake = 0;
  let lastTs = 0;
  let playing = false;

  function currentMudTint() {
    const pal = Tex.RUG_PALETTES[preset().rug] || Tex.RUG_PALETTES.persian;
    return state && state.side === 'back' ? 'rgba(122, 113, 98, 0.77)' : pal.mudTint;
  }

  function currentFluidTheme() {
    if (!state) return 'swamp';
    return state.side === 'back' ? 'back' : (state.dirtTheme || 'swamp');
  }

  function currentSoapTint() {
    if (!state) return 'mint';
    if (state.side === 'back') return 'gold';
    return state.dirtTheme === 'moss' ? 'lemon' : state.dirtTheme === 'wine' ? 'rose' : 'mint';
  }

  function updateHud() {
    const goal = Engine.progress(state);
    displayScore(find('score-total'),profile.totalScore);
    const busy = !Engine.canPlay(state);
    tools.classList.toggle('inactive', busy);
    const locked = busy || adPending;
    boost.disabled = btnRescue.disabled = locked;
    undo.disabled = locked || (profile.undos > 0 && !beforePlacement);
    hint.disabled = locked;
    rotate.disabled = locked || (profile.rotations > 0 && !Engine.rotatedTray(state));
    boost.setAttribute('aria-pressed', String(aiming));
    function badge(button, count, label) {
      const tag = button.querySelector('b');
      tag.classList.toggle('ad-badge', count === 0);
      tag.textContent = count || '';
      button.setAttribute('aria-label', count ? label : label + ' · Watch ad for one use');
    }
    badge(hint, profile.hints, 'Show a move');
    badge(rotate, profile.rotations, 'Rotate foam clockwise');
    badge(btnRescue, profile.refreshes, 'Refresh foam');
    badge(undo, profile.undos, 'Undo last placement');
    badge(boost, profile.boosts, aiming ? 'Cancel' : 'Cross wash');
    lesson = !busy && state.levelNum <= 3 ? Engine.hint(state) : null;
    const debris = !activeFinaleWash && goal.unit === 'debris';
    const ratio = activeFinaleWash ? activeFinaleWash.ratio : goal.value / goal.target;
    const percent = Math.min(100, Math.floor(ratio * 100));
    debrisIcon.hidden = !debris;
    find('water').toggleAttribute('hidden', debris || !!activeFinaleWash);
    find('spray').toggleAttribute('hidden', !activeFinaleWash);
    if (state.moveCount > 0) playStatus.classList.add('started');
    debugGame.hidden = aiming || !!activeFinaleWash;
    const left = Engine.movesLeft(state);
    const low = left <= 5 && !state.completed && !state.finalRinseReady;
    playStatus.classList.toggle('low', low);
    if (movesLeftEl.textContent !== String(left)) {
      const previous = Number(movesLeftEl.textContent);
      moveWarning?.cancel();
      movesLeftEl.textContent = String(left);
      if (low && (left < previous || previous === 0) && playStatus.classList.contains('started') && !reduceMotion.matches) {
        moveWarning = movesBadge.animate?.([
          { scale:'1', color:'#fff' },
          { scale:'1.28', color:'#ff374d', offset:.36 },
          { scale:'1', color:'#ff9199' }
        ], { duration:440, delay:state.moveCount === 1 ? 360 : 0, easing:'ease-out' });
      }
    }
    meterFillEl.parentElement.setAttribute('aria-valuetext',
      debris ? goal.value + ' of ' + goal.target + ' debris removed' : percent + '%');
    meterFillEl.style.width = percent + '%';
    meterFillEl.parentElement.setAttribute('aria-valuenow', String(percent));
  }

  function buildMudForCurrentSide() {
    Tex.prepareSqueegee(currentFluidTheme());
    const mud = Tex.createMudLayers(state.dirt, TEX_SIZE, state.rngSeed, state.dirtTheme, state.side, state.levelNum);
    workingSoakFilm = Tex.createSoakFilmCanvas(TEX_SIZE, boardFoamSeed + (state.side === 'back' ? 77 : 0), state.side === 'back' ? 'back' : state.dirtTheme);
    workingLightMud = mud.lightMudCanvas;
    workingThickMud = mud.thickMudCanvas;

    // Populate unmistakable physical debris on every stubborn (dirt === 2) cell
    debrisMap.clear();
    const kinds = ['debrisLeaves', 'debrisTwigs', 'debrisCan'];
    let idx = 0;
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (state.dirt[r][c] >= 2) {
          // Some slime pockets hide a loose eye or a small beetle colony.
          const kind = idx % 7 === 1 ? 'lostEye' : kinds[(idx + r * 2 + c) % kinds.length];
          const rot = ((r * 1.7 + c * 2.3 + idx * 0.9) % (Math.PI * 2)) - Math.PI;
          const scale = kind === 'debrisCan' ? 0.88 : (kind === 'debrisLeaves' ? 0.98 : 0.96);
          debrisMap.set(r + ',' + c, { r,c,kind,rot,scale,bugs:idx % 4 === 2,removed:false });
          idx++;
        }
      }
    }
  }

  // Keep the original front before any moves, rinse masks or flips modify its layers.
  function captureResultRug() {
    const clean = find('result-clean');
    const dirty = find('result-dirty');
    const size = dirty.width;
    const g = dirty.getContext('2d');
    clean.getContext('2d').drawImage(rugFrontCanvas,0,0,size,size);
    for (const layer of [clean,workingSoakFilm,workingLightMud,workingThickMud]) {
      g.drawImage(layer,0,0,size,size);
    }
    drawDebrisLayer(g,0,0,size/GRID,0);
  }

  function drawDebrisLayer(g,left,top,cell,time) {
    for (const item of debrisMap.values()) {
      if (item.removed) continue;
      const x = left+(item.c+.5)*cell, y = top+(item.r+.5)*cell;
      Tex.drawLivingDirt(g,item,x,y,cell,time,currentFluidTheme());
      Tex.drawDebrisItem(g,item.kind,x,y,cell*item.scale*.82,item.rot,1,0,time);
    }
  }

  function flingDebrisAt(r, c, pushAngle, speed) {
    const key = r + ',' + c;
    const item = debrisMap.get(key);
    if (!item || item.removed) return;
    item.removed = true;

    const cx = layout.rugX + (c + 0.5) * layout.cell;
    const cy = layout.rugY + (r + 0.5) * layout.cell;
    const ang = (pushAngle !== undefined ? pushAngle : (Math.random() * Math.PI * 2)) + (Math.random() - 0.5) * 0.55;
    const sp = (speed || 260) * (0.85 + Math.random() * 0.35);
    Audio.playDebrisPop(item.kind);
    spawnSpray(cx, cy, 5, 115, 0.85, ang, 1.35);

    // Gently thin the remaining 1-hit mud coat so clean rug colors subtly peek through after breaking the stubborn crust!
    if (workingLightMud && state && state.dirt[r][c] === 1) {
      const lctx = workingLightMud.getContext('2d');
      const texCell = TEX_SIZE / GRID;
      lctx.save();
      lctx.globalCompositeOperation = 'destination-out';
      const gx = (c + 0.5) * texCell;
      const gy = (r + 0.5) * texCell;
      const rad = texCell * 0.62;
      const gr = lctx.createRadialGradient(gx, gy, rad * 0.15, gx, gy, rad);
      gr.addColorStop(0, 'rgba(0,0,0,0.34)');
      gr.addColorStop(0.65, 'rgba(0,0,0,0.20)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = gr;
      lctx.beginPath();
      lctx.arc(gx, gy, rad, 0, Math.PI * 2);
      lctx.fill();
      lctx.restore();
    }

    flyingDebris.push({
      kind: item.kind,
      x: cx,
      y: cy,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      rot: item.rot,
      vrot: (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 6),
      size: layout.cell * item.scale,
      life: 0,
      maxLife: 0.68
    });
  }

  function resetMoveEffects() {
    activeWipes = [];
    queuedWipes = [];
    activeRotaryRelays = [];
    activeWashers = [];
    pendingRinseDelay = null;
    activeFinalRinse = null;
    Audio.stopSpray();
    activeFinaleWash = null;
    activeShineSweep = null;
    activeFlip = null;
    activeRugSwap = null;
    placeAnims.clear();
    placeRipples = [];
    impact = clearBurst = null;
    revealFlashes = [];
    wetSheens = [];
    patioPuddles = [];
    flyingDebris = [];
    particles = [];
    screenShake = 0;
  }

  // Keep the board and spent tools in the same storage write. Never serialize
  // a half-flipped rug, a pointer, or a canvas. The preceding move can replay
  // the transition if the host terminates the game in the middle of it.
  function checkpoint() {
    if (previewMode || simulating() || !state) return;
    const wash = activeFinaleWash;
    if (wash) {
      const mask = wash.mask.join('');
      if (profile.run?.wash?.stage === wash.stage && profile.run.wash.mask === mask) return;
      profile.run = {
        version:RUN_VERSION, seed:boardFoamSeed, state,
        wash:{ stage:wash.stage, mask }
      };
    } else {
      if (state.completed || (state.frontCompleted && state.side === 'front')) return;
      profile.run = {
        version:RUN_VERSION, seed:boardFoamSeed, state,
        undo:beforePlacement, hint:!!suggestion, started:playStatus.classList.contains('started')
      };
    }
    saveGame();
  }

  function startNewGame(presetId, saved = null) {
    currentPreset = presetId || currentPreset;
    delayed = suggestion = rinseTransition = trayEffect = null;
    tools.hidden = false;
    aiming = false;
    pause.hidden = true;
    board.cancel();
    ranks.hidden = modalEl.hidden = failModal.hidden = true;
    jetTarget = null;
    failDelay = 0;
    beforePlacement = null;
    returning = drag = null;
    resetMoveEffects();

    state = Engine.createGameState(currentPreset);
    moveWarning?.cancel();
    playStatus.classList.remove('started');
    levelLabel.textContent = 'Level ' + state.levelNum;
    boardFoamSeed = saved?.seed ?? state.rngSeed;
    rugFrontCanvas = Tex.createRugCanvas(preset().rug, TEX_SIZE, state.levelNum, true);
    rugBackCanvas = preset().double || previewMode ? Tex.createRugBackCanvas(preset().rug, TEX_SIZE) : null;
    state.rngSeed = boardFoamSeed;
    buildMudForCurrentSide();
    captureResultRug();
    if (saved?.state.side === 'back') {
      Engine.flipToBackSide(state);
      state.rngSeed = saved.seed;
      buildMudForCurrentSide();
    }
    rugCanvas = state.side === 'back' ? rugBackCanvas : rugFrontCanvas;
    guideTime = 0;
    if (pilot) pilot.reverseTies = state.levelNum > 3 && Math.random() < .5;
    if (saved) {
      movesLeftEl.textContent = String(Engine.movesLeft(saved.state));
      const initialDirt = state.dirt;
      state = saved.state;
      beforePlacement = saved.undo ?? null;
      if (saved.started) playStatus.classList.add('started');
      if (saved.hint) suggestion = Engine.hint(state);
      if (saved.wash) {
        tools.hidden = true;
        rugCanvas = saved.wash.stage === 'front' ? rugFrontCanvas : rugBackCanvas;
        for (const layer of [workingLightMud,workingThickMud]) layer.getContext('2d').clearRect(0,0,TEX_SIZE,TEX_SIZE);
        debrisMap.clear();
      } else {
        const cleaned = [];
        state.dirt.forEach((row,r) => row.forEach((value,c) => {
          if (value !== initialDirt[r][c]) cleaned.push([r,c]);
        }));
        reconcileMudWithState(cleaned);
        if (state.finalRinseReady) pendingRinseDelay = 0;
      }
    }
    computeLayout();
    trackingRound = !!ivy && !simulating() && !pilot;
    roundEvent('round_start');
    if (saved?.wash) startFinalePowerWash(saved.wash.stage, saved.wash.mask);
    else {
      updateHud();
      checkpoint();
    }
  }

  function computeLayout() {
    const rect = surface.getBoundingClientRect();
    // DOM transforms resize the display and touch bounds, not the logical board.
    const w = surface.clientWidth || Math.round(rect.width);
    const h = surface.clientHeight || Math.round(rect.height);
    if (w < 2 || h < 2) return;
    const next = boardLayout(w, h, window.devicePixelRatio, tools.hidden);
    if (layout.w === w && layout.h === h && layout.dpr === next.dpr &&
        layout.rinsing === next.rinsing && deckCanvas) return;
    if (next.rinsing && !layout.rinsing && !reduceMotion.matches) {
      rinseTransition = { from: layout, to: next, elapsed: 0 };
    } else {
      rinseTransition = null;
    }
    if (activeFinaleWash) {
      const fw = activeFinaleWash;
      fw.x = fw.targetX = next.rugX + (fw.x - layout.rugX) / layout.rugSize * next.rugSize;
      fw.y = fw.targetY = next.rugY + (fw.y - layout.rugY) / layout.rugSize * next.rugSize;
      endSpray(fw);
    }
    returning = drag = null;
    layout = { ...next };
    if (rinseTransition) moveToRinse(0);
    canvas.width = Math.round(w * layout.dpr);
    canvas.height = Math.round(h * layout.dpr);
    deckCanvas = Tex.createDeckCanvas(w, h);
  }

  // 2026-12-04：用每格原始泥量计算行程和受力，擦除、音效和水脊共用刃口位置。
  const strokeTiming = { press: 0.16, push: 0.88, lift: 0.16, recovery: 0.46, dragPerLayer: 0.016 };

  function prepareStroke(w, result) {
    const speed = comboSpeed(result.combo);
    const original = w.dirtSnapshot.slice();
    for (const change of result.dirtChanges) {
      original[w.type === 'row' ? change.c : change.r] = change.before;
    }
    let end = strokeTiming.press;
    let mud = 0;
    w.segments = original.map(function (depth) {
      const start = end;
      const collected = mud;
      end += (strokeTiming.push / GRID + depth * strokeTiming.dragPerLayer) / speed;
      mud += depth;
      return { start, end, depth, collected };
    });
    w.pushEnd = end;
    w.duration = (end + strokeTiming.lift + strokeTiming.recovery) * 1000;
    w.load = 0;
    w.lift = 1;
    Audio.playRubberStroke(w.segments);
  }

  function updateStroke(w) {
    const time = w.rawProgress * w.duration / 1000;
    if (time < strokeTiming.press) {
      const p = time / strokeTiming.press;
      w.lift = (1 - p) * (1 - p);
      w.progress = -0.045 * w.lift;
      return;
    }
    const k = w.segments.findIndex(segment => time < segment.end);
    if (k >= 0) {
      const segment = w.segments[k];
      const p = (time - segment.start) / (segment.end - segment.start);
      const distance = k === 0 ? p * p * (2 - p) : p;
      w.progress = (k + distance) / GRID;
      w.load = 1 - Math.exp(-(segment.collected + distance * segment.depth) / 5.5);
      w.lift = 0;
      return;
    }
    const exit = Math.min(1, (time - w.pushEnd) / strokeTiming.lift);
    w.lift = exit * exit;
    w.progress = 1 + 0.038 * exit * (2 - exit);
    // 2026-12-04：抬刃后向站位回收，清洁边界留在毯边，不跟随工具倒退。
    const back = Math.max(0, Math.min(1, (time - w.pushEnd - strokeTiming.lift) / strokeTiming.recovery));
    const easedBack = back * back * (3 - 2 * back);
    w.toolProgress = w.progress - 1.10 * easedBack;
  }

  // Heavy press-in -> weighted steady glide -> whip-off flick curve
  function squeegeeEase(t) {
    if (t < 0.14) {
      const k = t / 0.14;
      return 0.08 * k * k;
    }
    if (t < 0.86) {
      const k = (t - 0.14) / 0.72;
      return 0.08 + k * 0.78;
    }
    const k = (t - 0.86) / 0.14;
    return 0.86 + (1 - Math.pow(1 - k, 2)) * 0.18; // slightly whips past 1.0 off rug edge
  }

  function featherEraseRect(mudCtx, x, y, w, h, feather) {
    mudCtx.save();
    mudCtx.globalCompositeOperation = 'destination-out';
    const f = feather || 10;
    for (let s = 0; s < 3; s++) {
      const expand = (s / 3) * f;
      mudCtx.globalAlpha = s === 0 ? 1 : 0.45;
      mudCtx.fillStyle = '#000';
      Tex.roundRect(mudCtx, x - expand, y - expand, w + expand * 2, h + expand * 2, f * 0.8 + expand);
      mudCtx.fill();
    }
    mudCtx.restore();
  }

  function featherEraseCircle(mudCtx, cx, cy, radius) {
    mudCtx.save();
    mudCtx.globalCompositeOperation = 'destination-out';
    const g = mudCtx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius * 1.14);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.94)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mudCtx.fillStyle = g;
    mudCtx.beginPath();
    mudCtx.arc(cx, cy, radius * 1.14, 0, Math.PI * 2);
    mudCtx.fill();
    mudCtx.restore();
  }

  function reconcileMudWithState(cells) {
    const texCell = TEX_SIZE / GRID;
    const lctx = workingLightMud.getContext('2d');
    const tctx = workingThickMud.getContext('2d');
    for (let i = 0; i < cells.length; i++) {
      const r = cells[i][0];
      const c = cells[i][1];
      const x = c * texCell;
      const y = r * texCell;
      if (state.dirt[r][c] === 0) {
        featherEraseRect(lctx, x + 2, y + 2, texCell - 4, texCell - 4, 14);
        featherEraseRect(tctx, x - 4, y - 4, texCell + 8, texCell + 8, 16);
      } else if (state.dirt[r][c] === 1) {
        featherEraseRect(tctx, x + 2, y + 2, texCell - 4, texCell - 4, 14);
      }
      if (state.dirt[r][c] < 2) {
        const dItem = debrisMap.get(r + ',' + c);
        if (dItem) dItem.removed = true;
      }
    }
  }

  function spawnSparkles(cx, cy, count, radius) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius;
      particles.push({
        kind: 'sparkle', x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d,
        vx: (Math.random() - 0.5) * 14, vy: -8 - Math.random() * 18,
        size: 4 + Math.random() * 6, life: 0, maxLife: 0.45 + Math.random() * 0.45
      });
    }
  }

  function spawnSpray(cx, cy, count, speed, mudChance, dirAngle, spread) {
    for (let i = 0; i < count; i++) {
      const a = dirAngle !== undefined
        ? dirAngle + (Math.random() - 0.5) * (spread || 1.2)
        : Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        kind: Math.random() < (mudChance || 0.25) ? 'muddrop' : 'foam',
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 3 + Math.random() * 6.5,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.44
      });
    }
  }

  function spawnPatioPuddle(x, y, rx, ry) {
    patioPuddles.push({
      x: x, y: y, rx: rx, ry: ry,
      color: currentMudTint(),
      life: 0, maxLife: 3.2
    });
  }

  function pumpWipeQueue() {
    if (activeWipes.length > 0 || queuedWipes.length === 0) return;
    const next = queuedWipes.shift();
    activeWipes.push(next);
    addWipeTrail(next, next.singleResult);
    if (!next.singleResult) Audio.playSqueegee(next.duration);
  }

  // Launch squeegee wipe(s) sequentially (ALWAYS 1 person / 1 squeegee sweeping line-by-line!)
  function launchSqueegeeWipes(clearedRows, clearedCols, foamSnapshot, singleResult, originalFoam) {
    const total = clearedRows.length + clearedCols.length;
    const dur = total > 1 ? 460 : 580;
    const batch = [];

    for (let i = 0; i < clearedRows.length; i++) {
      const r = clearedRows[i];
      batch.push({
        type: 'row', index: r, rawProgress: 0, progress: 0, lastErasedFrac: -0.05,
        duration: dur, splashedOff: false,
        singleResult: singleResult || null,
        originalFoam: originalFoam ? originalFoam.filter(function (g) {
          return g.cells.some(function (pt) { return pt[0] === r; });
        }) : null,
        affectedCells: Array.from({ length: GRID }, function (_, c) { return [r, c]; }),
        dirtSnapshot: Array.from({ length: GRID }, function (_, c) { return state.dirt[r][c]; }),
        foamCells: foamSnapshot ? foamSnapshot.filter(function (f) { return f[0] === r; }) : []
      });
    }

    for (let i = 0; i < clearedCols.length; i++) {
      const c = clearedCols[i];
      batch.push({
        type: 'col', index: c, rawProgress: 0, progress: 0, lastErasedFrac: -0.05,
        duration: dur, splashedOff: false,
        singleResult: singleResult || null,
        originalFoam: originalFoam ? originalFoam.filter(function (g) {
          return g.cells.some(function (pt) { return pt[1] === c; });
        }) : null,
        affectedCells: Array.from({ length: GRID }, function (_, r) { return [r, c]; }),
        dirtSnapshot: Array.from({ length: GRID }, function (_, r) { return state.dirt[r][c]; }),
        foamCells: foamSnapshot ? foamSnapshot.filter(function (f) { return f[1] === c; }) : []
      });
    }

    for (let i = 0; i < batch.length; i++) queuedWipes.push(batch[i]);
    pumpWipeQueue();
  }

  function addWipeTrail(wipe, singleResult) {
    if (singleResult) prepareStroke(wipe, singleResult);
    wetSheens.push({ type: wipe.type, index: wipe.index, life: 0,
      maxLife: singleResult ? wipe.duration / 1000 + 0.85 : 1.05,
      stroke: singleResult ? wipe : null });
  }

  function comboSpeed(combo) {
    return 1 + .13 * Math.min(4, Math.max(0, combo - 1));
  }

  function triggerMoveAnimations(res, pieceUid, originalFoam, gain) {
    const cell = layout.cell;
    placeAnims.set(pieceUid, { life: 0, duration: 0.30 });

    for (let i = 0; i < res.placedCells.length; i++) {
      const r = res.placedCells[i][0];
      const c = res.placedCells[i][1];
      const px = layout.rugX + (c + 0.5) * cell;
      const py = layout.rugY + (r + 0.5) * cell;
      placeRipples.push({ x: px, y: py, life: 0, maxLife: 0.38, maxR: cell * 0.72 });
      spawnSpray(px, py, 7, 54, 0.04);
    }

    // The tool animation is independent of the engine's dirt damage rules.
    const dual = res.clearEffect === 'dual';
    const usesWasher = res.clearEffect === 'washer';
    const crossJet = pieceUid === 'jet';
    const speed = comboSpeed(res.combo);
    if (res.finalRinseReady) pendingRinseDelay = usesWasher ? 360 : 220;
    if (!res.finalRinseReady && Engine.canPlay(state)) {
      const left = Engine.movesLeft(state);
      if (state.levelNum > 3 && [5,3,1].includes(left)) Audio.playWarning(left);
      else if (res.refilled && !res.clearCount) Audio.playRefill();
    }
    if (res.clearCount === 0) return;

    if (!reduceMotion.matches) {
      if (!crossJet && (res.isCross || res.clearCount >= 3 || res.dirtChanges.length >= 20)) {
        const centers = res.specialCenters;
        const mid = key => centers.reduce((sum,p) => sum + p[key] + .5, 0) / centers.length;
        impact = { x:mid('c'), y:mid('r'), age:0, cross:res.isCross, lines:res.clearCount,
          delay:res.clearCount >= 3 || res.dirtChanges.length >= 20 ? .21 : .06 };
      }
      // Place the reward on the quieter side of the board, away from the blade.
      const row = res.clearedRows[0];
      const col = res.clearedCols[0];
      clearBurst = {
        age: 0, combo: state.combo, lines: res.clearCount,
        x: col == null ? 4 : col < GRID/2 ? 6 : 2,
        y: row == null ? 3 : row < GRID/2 ? 5.7 : 2.3
      };
    }
    lobby.vibrate(res.clearCount >= 2 || state.combo >= 3 ? 'medium' : 'light');
    Audio.playClearChime(state.combo, res.clearCount, res.isCross);
    if (!reduceMotion.matches) {
      screenShake = Math.max(screenShake, (res.clearCount >= 2 ? 3.2 : 2) * speed);
      if (res.combo > 1) {
        for (const [r,c] of res.placedCells) {
          spawnSparkles(layout.rugX + (c+.5)*cell, layout.rugY + (r+.5)*cell, Math.min(res.combo+1,7), cell*.8);
        }
      }
    }

    // Pulse the meter without covering the rug.
    if (gain > 0) {
      meterFillEl.classList.remove('is-surge');
      void meterFillEl.offsetWidth;
      meterFillEl.classList.add('is-surge');
      setTimeout(function () {
        meterFillEl.classList.remove('is-surge');
      }, 340);

    }

    if (crossJet) {
      const {r,c} = res.specialCenters[0];
      const lengths = [GRID-c-.5, GRID-r-.5, c+.5, r+.5];
      activeWashers.push({
        jet: {r,c,lengths,reach:Math.max(...lengths),front:0},
        rawProgress:0, duration:1080/speed, foam:originalFoam,
        debris:res.dirtChanges.filter(p=>p.before===2)
      });
      return;
    }

    // Collect foam snapshot on cleared lines so squeegee physically shovels it off
    const clearedFoam = [];
    for (let i = 0; i < res.clearedRows.length; i++) {
      for (let c = 0; c < GRID; c++) clearedFoam.push([res.clearedRows[i], c]);
    }
    for (let i = 0; i < res.clearedCols.length; i++) {
      for (let r = 0; r < GRID; r++) clearedFoam.push([r, res.clearedCols[i]]);
    }

    if (res.clearEffect === 'rotary' && res.specialCenters.length > 0) {
      // 2A: Long-Handle Rotary Scrubber glides smoothly in -> spins 3x3 foam -> glides out -> seamless straight-pole Squeegee relay!
      const ctr = res.specialCenters[0];
      const blastCells = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = ctr.r + dr;
          const cc = ctr.c + dc;
          if (rr >= 0 && rr < GRID && cc >= 0 && cc < GRID) blastCells.push([rr, cc]);
        }
      }
      activeRotaryRelays.push({
        r: ctr.r, c: ctr.c,
        time: 0,
        slideInEnd: 0.34 / speed,
        spinEnd: 0.88 / speed,
        totalDur: 1.18 / speed,
        erasedRadius: 0,
        relayFired: false,
        clearedRows: res.clearedRows.slice(),
        clearedCols: res.clearedCols.slice(),
        foamSnapshot: clearedFoam,
        originalFoam: originalFoam || null,
        res: res,
        blastCells: blastCells
      });
      return;
    }

    if (dual || usesWasher) {
      const dur = (dual ? 1420 : 1080) / speed;
      const affected = clearedFoam.slice();
      for (let s = 0; s < res.specialCenters.length; s++) {
        const ctr = res.specialCenters[s];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = ctr.r + dr;
            const cc = ctr.c + dc;
            if (rr >= 0 && rr < GRID && cc >= 0 && cc < GRID) affected.push([rr, cc]);
          }
        }
      }
      const axis = res.clearedCols.length > res.clearedRows.length ? 'col' : 'row';
      activeWashers.push({
        axis, dual,
        holdLight: new Set(res.dirtChanges.filter(p => p.after > 0).map(p => p.r * GRID + p.c)),
        clearedRows: res.clearedRows.slice(),
        clearedCols: res.clearedCols.slice(),
        centers: res.specialCenters.slice(),
        affectedCells: affected,
        originalFoam: originalFoam || null,
        foamSnapshot: clearedFoam,
        rawProgress: 0,
        sweepFrac: 0,
        lastErasedFrac: -0.05,
        duration: dur
      });
      return;
    }

    // Standard single-line Squeegee Sweep
    launchSqueegeeWipes(res.clearedRows, res.clearedCols, clearedFoam, res, originalFoam);
  }

  // 2026-12-04：玩家可在刮洗、终冲或翻面时重开，上一张毯子的延时回调随之作废。
  function afterCurrentGame(callback, delay) {
    // Advance on the game clock so home and pause also freeze transitions.
    delayed = { callback, delay };
  }

  function startFinalRinse() {
    if (!state || state.completed || activeFinalRinse || activeFlip) return;
    // Snapshot any remaining foam on the board so the grand squeegee physically sweeps it off!
    const remainingFoam = Array.from(getPlacedFoamGroups().values());
    // Detach the last stable state before the engine mutates it for the transition.
    if (!previewMode && profile.run?.state === state) profile.run.state = JSON.parse(JSON.stringify(state));
    const outcome = Engine.triggerFinalRinse(state);
    updateHud();
    Audio.playFinalRinse();
    const finaleFilm = outcome.phase === 'level_complete' && state.side === 'back'
      ? Tex.createSoakFilmCanvas(TEX_SIZE, boardFoamSeed + 77, 'back', true)
      : null;
    if (finaleFilm) finaleFilm._isFinale = true;
    activeFinalRinse = {
      rawProgress: 0,
      progress: 0,
      lastErasedFrac: -0.05,
      duration: 1180,
      splashedOff: false,
      remainingFoam: remainingFoam,
      nextPhase: outcome.phase,
      finaleFilm: finaleFilm
    };
  }

  function startRugFlip(toSide) {
    Audio.playRugFlip();

    // Bake BOTH the rug face AND its top/bottom fringes onto offscreen canvases so the ENTIRE carpet + fringes flip together as ONE 3D physical object!
    const fringePad = Math.round(TEX_SIZE * 0.06);
    const fullH = TEX_SIZE + fringePad * 2;

    const fromCanvas = document.createElement('canvas');
    fromCanvas.width = TEX_SIZE;
    fromCanvas.height = fullH;
    const fctx = fromCanvas.getContext('2d');
    Tex.drawRugFringe(fctx, 0, fringePad, TEX_SIZE, TEX_SIZE, preset().rug, state.dirt, currentFluidTheme());
    fctx.drawImage(rugCanvas, 0, fringePad, TEX_SIZE, TEX_SIZE);
    if (workingSoakFilm) fctx.drawImage(workingSoakFilm, 0, fringePad, TEX_SIZE, TEX_SIZE);
    fctx.drawImage(workingLightMud, 0, fringePad, TEX_SIZE, TEX_SIZE);
    fctx.drawImage(workingThickMud, 0, fringePad, TEX_SIZE, TEX_SIZE);

    if (toSide === 'back') {
      guideTime = 0;
      beforePlacement = null;
      Engine.flipToBackSide(state);
      checkpoint();
      rugCanvas = rugBackCanvas;
      buildMudForCurrentSide();
      updateHud();
    } else {
      rugCanvas = rugFrontCanvas;
      workingSoakFilm = Tex.createSoakFilmCanvas(TEX_SIZE, boardFoamSeed, state.dirtTheme, true);
      workingSoakFilm._isFinale = true;
      workingLightMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      workingThickMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    }

    const toCanvas = document.createElement('canvas');
    toCanvas.width = TEX_SIZE;
    toCanvas.height = fullH;
    const tctx = toCanvas.getContext('2d');
    Tex.drawRugFringe(tctx, 0, fringePad, TEX_SIZE, TEX_SIZE, preset().rug, toSide === 'back' ? state.dirt : null, currentFluidTheme());
    tctx.drawImage(rugCanvas, 0, fringePad, TEX_SIZE, TEX_SIZE);
    if (workingSoakFilm) tctx.drawImage(workingSoakFilm, 0, fringePad, TEX_SIZE, TEX_SIZE);
    tctx.drawImage(workingLightMud, 0, fringePad, TEX_SIZE, TEX_SIZE);
    tctx.drawImage(workingThickMud, 0, fringePad, TEX_SIZE, TEX_SIZE);
    if (toSide === 'back') drawDebrisLayer(tctx,0,fringePad,TEX_SIZE/GRID,0);

    activeFlip = {
      toSide: toSide,
      progress: 0,
      duration: 1120,
      fringePad: fringePad,
      fromCanvas: fromCanvas,
      toCanvas: toCanvas,
    };
  }

  function bakeCurrentRugWithFringes(includeDebris) {
    const fringePad = Math.round(TEX_SIZE * 0.06);
    const fullH = TEX_SIZE + fringePad * 2;
    const c = document.createElement('canvas');
    c.width = TEX_SIZE;
    c.height = fullH;
    const g = c.getContext('2d');
    Tex.drawRugFringe(g, 0, fringePad, TEX_SIZE, TEX_SIZE, preset().rug, state.dirt, currentFluidTheme());
    g.drawImage(rugCanvas, 0, fringePad, TEX_SIZE, TEX_SIZE);
    if (workingSoakFilm) g.drawImage(workingSoakFilm, 0, fringePad, TEX_SIZE, TEX_SIZE);
    g.drawImage(workingLightMud, 0, fringePad, TEX_SIZE, TEX_SIZE);
    g.drawImage(workingThickMud, 0, fringePad, TEX_SIZE, TEX_SIZE);
    if (includeDebris) drawDebrisLayer(g,0,fringePad,TEX_SIZE/GRID,0);
    return { canvas: c, fringePad: fringePad };
  }

  function transitionToLevel(nextPresetId) {
    modalEl.hidden = true;
    gallery.hidden = true;
    const outBaked = bakeCurrentRugWithFringes(true);
    startNewGame(nextPresetId);
    const inBaked = bakeCurrentRugWithFringes(true);
    Audio.playRugFlip();
    activeRugSwap = {
      progress: 0,
      duration: 1120,
      fringePad: inBaked.fringePad,
      outCanvas: outBaked.canvas,
      inCanvas: inBaked.canvas,
      unrollSoundFired: false
    };
  }

  function startFinalePowerWash(stage, savedMask) {
    if (!state || activeFinaleWash) return;
    const rinseStage = stage || 'back';
    if (!workingSoakFilm || !workingSoakFilm._isFinale) {
      workingSoakFilm = Tex.createSoakFilmCanvas(
        TEX_SIZE,
        boardFoamSeed + (rinseStage === 'back' ? 77 : 0),
        rinseStage === 'back' ? 'back' : state.dirtTheme,
        true
      );
      workingSoakFilm._isFinale = true;
    }
    const cx = layout.rugX + layout.rugSize * .68;
    const cy = layout.rugY + layout.rugSize * .63;
    guideTime = 0;
    activeFinaleWash = {
      stage: rinseStage,
      x: cx,
      y: cy,
      targetX: cx,
      targetY: cy,
      holding: false,
      pointerId: null,
      started: false,
      gridN: WASH_GRID,
      mask: new Uint8Array(WASH_GRID * WASH_GRID),
      cleaned: 0,
      ratio: 0,
      finishing: false,
      lastSprayTime: 0,
      sprayDistance: 0,
      lastSprayX: null,
      lastSprayY: null
    };
    if (savedMask) {
      const fw = activeFinaleWash;
      const film = workingSoakFilm.getContext('2d');
      const step = TEX_SIZE / fw.gridN;
      for (let i=0; i<savedMask.length; i++) {
        if (savedMask[i] !== '1') continue;
        fw.mask[i] = 1;
        fw.cleaned++;
        const x = (i % fw.gridN + .5) * step;
        const y = (Math.floor(i / fw.gridN) + .5) * step;
        featherEraseCircle(film,x,y,step*.82);
      }
      fw.ratio = fw.cleaned / fw.mask.length;
    }
    const fw = activeFinaleWash;
    fw.bubbles = new Set(rinseBubbles.filter(b=>!fw.mask[b.index]));
    fw.reach = state.levelNum <= 3 ? 1.42 : .96;
    updateHud();
    checkpoint();
    if (savedMask) checkWashComplete(fw);
  }

  function stampFinalePoint(fw, px, py, radTex, radPx, filmCtx) {
    if (filmCtx) {
      const tx = ((px - layout.rugX) / layout.rugSize) * TEX_SIZE;
      const ty = ((py - layout.rugY) / layout.rugSize) * TEX_SIZE;
      featherEraseCircle(filmCtx, tx, ty, radTex);
    }

    const N = fw.gridN;
    const subCell = layout.rugSize / N;
    const cMin = Math.max(0, Math.floor((px - radPx - layout.rugX) / subCell));
    const cMax = Math.min(N - 1, Math.floor((px + radPx - layout.rugX) / subCell));
    const rMin = Math.max(0, Math.floor((py - radPx - layout.rugY) / subCell));
    const rMax = Math.min(N - 1, Math.floor((py + radPx - layout.rugY) / subCell));
    let delta = 0;
    for (let r = rMin; r <= rMax; r++) {
      const cy = layout.rugY + (r + 0.5) * subCell;
      for (let c = cMin; c <= cMax; c++) {
        const idx = r * N + c;
        if (fw.mask[idx]) continue;
        const cx = layout.rugX + (c + 0.5) * subCell;
        if (Math.hypot(cx - px, cy - py) <= radPx) {
          fw.mask[idx] = 1;
          fw.cleaned++;
          delta++;
        }
      }
    }
    return delta;
  }

  // The center of each lightning bubble is a cell in the saved wash mask.
  // Clearing it also records the whole splash, so a restored rug never pays twice.
  const rinseBubbles = [[4,5],[15,5],[9,15]].map(([col,row]) => ({
    index:row*WASH_GRID+col, u:(col+.5)/WASH_GRID, v:(row+.5)/WASH_GRID
  }));

  function burstRinse(x,y,radius) {
    if (reduceMotion.matches) return;
    particles.push({kind:'ring',x,y,vx:0,vy:0,size:radius,life:0,maxLife:.52});
    spawnSparkles(x,y,10,radius);
    for (let i=0;i<16;i++) {
      const a = (i+Math.random()*.7)*Math.PI/8;
      const speed = radius*(3.6+Math.random()*3);
      particles.push({kind:'soapy',x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,
        size:layout.cell*(.13+Math.random()*.23),life:0,maxLife:.4+Math.random()*.25});
    }
  }

  function popRinseBubbles(fw,filmCtx) {
    let popped = false;
    const {rugX,rugY,rugSize} = layout;
    for (const b of rinseBubbles) {
      if (!fw.bubbles.has(b) || !fw.mask[b.index]) continue;
      fw.bubbles.delete(b);
      const x = rugX+b.u*rugSize, y = rugY+b.v*rugSize;
      const radius = rugSize*.22;
      stampFinalePoint(fw,x,y,TEX_SIZE*.225,radius,filmCtx);
      burstRinse(x,y,radius);
      popped = true;
    }
    if (popped) {
      if (previewMode) return;
      Audio.playBubbleBlast();
      lobby.vibrate('medium');
      if (!reduceMotion.matches) screenShake = Math.max(screenShake,3);
    }
  }

  function beginSpray(fw) {
    fw.started = fw.holding = true;
    fw.lastSprayTime = fw.sprayDistance = 0;
    Audio.startSpray();
  }

  function endSpray(fw) {
    Audio.stopSpray();
    fw.holding = false;
    fw.pointerId = fw.lastSprayX = fw.lastSprayY = null;
  }

  function applyFinaleSpray(fw, nowSec) {
    const texCell = TEX_SIZE / GRID;
    const reach = fw.reach;
    const radTex = texCell * reach;
    const radPx = layout.cell * (reach - 0.08);
    const filmCtx = workingSoakFilm ? workingSoakFilm.getContext('2d') : null;

    let delta = 0;
    if (fw.lastSprayX !== null && fw.lastSprayY !== null) {
      const dx = fw.x - fw.lastSprayX;
      const dy = fw.y - fw.lastSprayY;
      const dist = Math.hypot(dx, dy);
      fw.sprayDistance += dist;
      const stepPx = Math.max(4, radPx * 0.42);
      const steps = Math.max(1, Math.min(24, Math.ceil(dist / stepPx)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        delta += stampFinalePoint(fw, fw.lastSprayX + dx * t, fw.lastSprayY + dy * t, radTex, radPx, filmCtx);
      }
    } else {
      delta += stampFinalePoint(fw, fw.x, fw.y, radTex, radPx, filmCtx);
    }
    fw.lastSprayX = fw.x;
    fw.lastSprayY = fw.y;

    const N = fw.gridN;

    if (delta > 0) {
      popRinseBubbles(fw,filmCtx);
      fw.ratio = Math.min(1, fw.cleaned / (N * N));
      updateHud();
      // Limit synchronous storage writes during a continuous spray.
      if (!fw.lastSave || nowSec - fw.lastSave >= .25) {
        fw.lastSave = nowSec;
        checkpoint();
      }
      if (!reduceMotion.matches) spawnSparkles(fw.x,fw.y,Math.min(2,delta),radPx*.84);
    }

    const elapsed = nowSec - fw.lastSprayTime;
    if (elapsed >= 0.08) {
      if (fw.lastSprayTime) Audio.moveSpray(fw.sprayDistance / (elapsed * layout.rugSize * 1.5));
      fw.lastSprayTime = nowSec;
      fw.sprayDistance = 0;
      const activeFinaleRunoffs = patioPuddles.filter(function (p) { return p.kind === 'finale'; }).length;
      if (Math.random() < 0.42 && activeFinaleRunoffs < 10) {
        const nx = Math.max(0.06, Math.min(0.94, (fw.x - layout.rugX) / layout.rugSize));
        const ny = Math.max(0.06, Math.min(0.94, (fw.y - layout.rugY) / layout.rugSize));
        const edgeCandidates = [
          { edge: 'left', dist: nx, pos: ny },
          { edge: 'right', dist: 1 - nx, pos: ny },
          { edge: 'top', dist: ny, pos: nx },
          { edge: 'bottom', dist: 1 - ny, pos: nx }
        ];
        edgeCandidates.sort(function (a, b) { return a.dist - b.dist; });
        // Always seep from the nearest edge, and occasionally from the 2nd nearest edge when spraying near corners or center
        const pick = (edgeCandidates[1].dist < 0.55 && Math.random() < 0.36) ? edgeCandidates[1] : edgeCandidates[0];
        const strength = Math.max(0.28, 1 - pick.dist * 1.15);
        patioPuddles.push({
          kind: 'finale',
          edge: pick.edge,
          pos: Math.max(0.08, Math.min(0.92, pick.pos + (Math.random() - 0.5) * 0.08)),
          strength: strength,
          clarity: Math.min(1, fw.ratio * 1.12),
          seed: Math.floor(Math.random() * 100000) + 1,
          life: 0,
          maxLife: 1.55 + Math.random() * 0.45
        });
      }
    }
    if (delta && !reduceMotion.matches) {
      // Throw little clumps off the wet edge, not out of the nozzle.
      const count = Math.min(6,delta);
      for (let i=0;i<count;i++) {
        const a = Math.random()*Math.PI*2;
        const dx = Math.cos(a), dy = Math.sin(a);
        const speed = layout.cell*(2+Math.random()*3);
        particles.push({kind:'soapy', x:fw.x+dx*radPx*.82, y:fw.y+dy*radPx*.82,
          vx:dx*speed,vy:dy*speed-layout.cell,size:layout.cell*(.12+Math.random()*.19),
          life:0,maxLife:.26+Math.random()*.26});
      }
    }

    checkWashComplete(fw);
  }

  function checkWashComplete(fw) {
    // Allow a little more edge tolerance on the introductory orders.
    if (!fw.finishing && fw.ratio >= (state.levelNum <= 3 ? 0.88 : 0.96)) {
      checkpoint();
      fw.finishing = true;
      endSpray(fw);
      fw.ratio = 1;
      burstRinse(fw.x,fw.y,layout.rugSize*.36);
      const doneStage = fw.stage;
      if (workingSoakFilm) workingSoakFilm.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      Audio.playClean();
      updateHud();
      activeFinaleWash = null;
      if (doneStage === 'back') {
        afterCurrentGame(function () { startRugFlip('front_complete'); }, 360);
      } else {
        activeShineSweep = { progress: 0, duration: 760 };
        spawnSparkles(layout.rugX + layout.rugSize * 0.5, layout.rugY + layout.rugSize * 0.5, 22, layout.rugSize * 0.46);
        afterCurrentGame(showCompletionModal, 780);
      }
    }
  }

  function showCompletionModal() {
    roundEvent('round_pass');
    trackingRound = false;
    const before = profile.totalScore;
    const { stars } = finishOrder(profile, state);
    saveGame();
    if (pilot && (!pilot.chain || !nextLevel())) stopPilot();
    const badge = find('result-stars');
    badge.replaceChildren();
    badge.setAttribute('aria-label', stars + ' of 3 stars');
    for (let i=0; i<3; i++) {
      const star = document.createElement('span');
      star.textContent = '★';
      star.classList.toggle('earned', i < stars);
      if (i < stars) star.style.animationDelay = (240 + i*140) + 'ms';
      badge.append(star);
    }
    btnNextRug.textContent = nextLevel() ? 'Next Level' : 'All orders';
    updateHud();
    if (previewMode === 'complete') return dialogs.open(modalEl);
    rankAction.textContent = 'Continue';
    dialogs.open(ranks);
    board.show(before,profile.totalScore,reduceMotion.matches);
    if (!previewMode) {
      lobby.vibrate('medium');
      Audio.playRefill();
    }
  }

  listen(find('home-rank'),'click',() => {
    if (home.hidden || !ranks.hidden) return;
    Audio.playUI();
    hud.querySelector('.shell').inert = true;
    rankAction.textContent = 'Close';
    dialogs.open(ranks);
    // Show the settled standings without replaying the reward or its effects.
    board.show(profile.totalScore - profile.lastAward,profile.totalScore,true);
    rankAction.focus({preventScroll:true});
  });

  function closeLeaderboard() {
    if (!home.hidden) {
      dialogs.close(ranks,() => {
        board.cancel();
        hud.querySelector('.shell').inert = false;
        find('home-rank').focus({preventScroll:true});
      });
      return;
    }
    board.cancel();
    dialogs.close(ranks,() => {
      dialogs.open(modalEl);
      if (reduceMotion.matches && !previewMode) Audio.playClean();
    });
  }
  listen(rankAction,'click',closeLeaderboard);
  listen(ranks,'pointerdown',stopPilot);

  // Follow the actual star delays and reveal, including interrupted transitions.
  function victorySound(e) {
    if (previewMode || modalEl.hidden || modalEl.hasAttribute('data-closing')) return;
    if (e.animationName === 'earn-star' && e.type === 'animationstart') {
      const index = Array.from(find('result-stars').children).indexOf(e.target);
      if (index >= 0) Audio.playStar(index);
    } else if (e.animationName === 'rug-reveal') {
      if (e.type === 'animationstart') Audio.playReveal();
      else Audio.playClean();
    }
  }
  listen(modalEl,'animationstart',victorySound);
  listen(modalEl,'animationend',victorySound);

  function showFailureModal() {
    roundEvent('round_fail');
    trackingRound = false;
    const noSpace = Engine.movesLeft(state) > 0;
    reviveAd = simulating() || previewMode ? '' : ivy ? ivy.tagFor('revive') : reviveUnit();
    find('revive-ad').textContent = 'Watch ad';
    find('revive-ad').hidden = !reviveAd;
    find('revive').classList.toggle('rewarded',!!reviveAd);
    find('fail-heading').textContent = noSpace ? 'No space' : 'Out of moves';
    find('revive-bonus').textContent = noSpace ? 'New pieces' : '+' + Engine.REVIVE_MOVES + ' moves';
    stopPilot();
    aiming = false;
    suggestion = null;
    dialogs.open(failModal);
    if (!previewMode) Audio.playFailure(noSpace);
    lobby.vibrate('medium');
  }

  function getPlacedFoamGroups() {
    const groups = new Map();
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const cellObj = state.board[r][c];
        if (!cellObj) continue;
        let entry = groups.get(cellObj.pieceId);
        if (!entry) {
          entry = { pieceId: cellObj.pieceId, seed: cellObj.seed, cells: [] };
          groups.set(cellObj.pieceId, entry);
        }
        entry.cells.push([r, c]);
      }
    }
    return groups;
  }

  function getCanvasPos(e) {
    const rect = surface.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * layout.w / rect.width,
      y: (e.clientY - rect.top) * layout.h / rect.height
    };
  }

  function findHitTraySlot(px, py) {
    if (!state || !Engine.canPlay(state) || activeFinalRinse || activeFinaleWash || activeFlip || activeRugSwap) return -1;
    for (let i = 0; i < 3; i++) {
      const p = state.tray[i];
      if (!p) continue;
      const slot = layout.slots[i];
      if (Math.abs(px - slot.cx) <= slot.w * 0.48 && Math.abs(py - slot.cy) <= slot.h * 0.5) return i;
    }
    return -1;
  }

  // A side tray leaves little space below the rug. Keep the last row reachable.
  function touchLift(cells) {
    return Math.min(layout.cell * cells, Math.max(0, layout.h - layout.rugY - layout.rugSize - 5));
  }

  function computeDragSnap(d) {
    const piece = d.piece;
    const cell = layout.cell;
    // The lesson hand points at the actual destination. Accept either the
    // fingertip or the lifted piece over it, including the space between.
    if (lesson && d.pointerId !== -1) {
      const x = layout.rugX + (lesson.c + piece.cols / 2) * cell;
      const y = layout.rugY + (lesson.r + piece.rows / 2) * cell;
      const dy = Math.max(0, d.pieceCy - y, y - (d.pieceCy - d.liftY));
      const dx = Math.max(0, Math.abs(d.pieceCx - x) - (piece.cols - 1) * cell / 2);
      if (d.slotIdx !== lesson.slot || Math.hypot(dx, Math.max(0,dy - (piece.rows - 1) * cell / 2)) > cell * .82) {
        d.eval = {valid:false};
        return;
      }
      d.pieceCx = x;
      d.pieceCy = y;
    }
    const topLeftX = d.pieceCx - (piece.cols * cell) * 0.5;
    const topLeftY = d.pieceCy - (piece.rows * cell) * 0.5;
    const anchorC = Math.round((topLeftX - layout.rugX) / cell);
    const anchorR = Math.round((topLeftY - layout.rugY) / cell);
    d.snapR = anchorR;
    d.snapC = anchorC;
    d.eval = Engine.evaluatePlacement(state, piece, anchorR, anchorC);
  }

  listen(surface, 'pointerdown', function (e) {
    if (blocked()) return;
    stopPilot();
    if (drag || activeFinaleWash?.holding) return;
    Audio.unlock();
    const pos = getCanvasPos(e);
    if (aiming) {
      const r = Math.floor((pos.y - layout.rugY) / layout.cell);
      const c = Math.floor((pos.x - layout.rugX) / layout.cell);
      if (profile.boosts <= 0 || !canAssist()) return;
      const prev = Engine.progress(state).value;
      const foam = Array.from(getPlacedFoamGroups().values()).flatMap(group =>
        group.cells.filter(([y,x]) => y===r || x===c || (Math.abs(y-r)<=1 && Math.abs(x-c)<=1)));
      const res = Engine.crossWash(state, r, c);
      if (res.valid) {
        aiming = false;
        beforePlacement = null;
        profile.boosts--;
        Audio.playCrossJet();
        checkpoint();
        updateHud();
        triggerMoveAnimations(res, 'jet', foam, Engine.progress(state).value - prev);
      }
      return;
    }

    // Bonus Finale: Hands-on High-Pressure Clear-Water Rinse after both puzzle sides are done!
    if (activeFinaleWash && !activeFinaleWash.finishing) {
      // Keep the fingertip inside the footprint even on the narrower late-game jet.
      const liftY = e.pointerType === 'touch' ? -touchLift(.65) : 0;
      beginSpray(activeFinaleWash);
      activeFinaleWash.pointerId = e.pointerId;
      activeFinaleWash.liftY = liftY;
      activeFinaleWash.lastSprayX = null;
      activeFinaleWash.lastSprayY = null;
      activeFinaleWash.targetX = Math.max(layout.rugX, Math.min(layout.rugX + layout.rugSize, pos.x));
      activeFinaleWash.targetY = Math.max(layout.rugY, Math.min(layout.rugY + layout.rugSize, pos.y + liftY));
      activeFinaleWash.x = activeFinaleWash.targetX;
      activeFinaleWash.y = activeFinaleWash.targetY;
      surface.setPointerCapture(e.pointerId);
      return;
    }

    const slotIdx = findHitTraySlot(pos.x, pos.y);
    if (slotIdx === -1) return;

    returning = trayEffect = null;
    const piece = state.tray[slotIdx];
    const slot = layout.slots[slotIdx];
    const isTouch = e.pointerType === 'touch';
    const liftY = isTouch ? -touchLift(1.45) : -touchLift(.25);

    drag = {
      pointerId: e.pointerId, slotIdx: slotIdx, piece: piece,
      pieceCx: slot.cx, pieceCy: slot.cy + liftY * 0.35, liftY: liftY,
      snapR: -1, snapC: -1, eval: { valid: false }
    };
    computeDragSnap(drag);
    surface.setPointerCapture(e.pointerId);
    Audio.playPickup();
  });

  listen(surface, 'pointermove', function (e) {
    const pos = getCanvasPos(e);
    if (activeFinaleWash && activeFinaleWash.holding && e.pointerId === activeFinaleWash.pointerId) {
      const liftY = activeFinaleWash.liftY || 0;
      activeFinaleWash.targetX = Math.max(layout.rugX, Math.min(layout.rugX + layout.rugSize, pos.x));
      activeFinaleWash.targetY = Math.max(layout.rugY, Math.min(layout.rugY + layout.rugSize, pos.y + liftY));
      return;
    }
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.pieceCx = pos.x;
    drag.pieceCy = pos.y + drag.liftY;
    computeDragSnap(drag);
    if (drag.eval.valid && (lesson || drag.eval.clearCount) && !drag.didSnap) {
      drag.didSnap = true;
      Audio.playSnap();
    }
  });

  function finishDrag(e) {
    if (activeFinaleWash && activeFinaleWash.holding && e.pointerId === activeFinaleWash.pointerId) {
      const fw = activeFinaleWash;
      fw.x = fw.targetX;
      fw.y = fw.targetY;
      applyFinaleSpray(fw, performance.now() / 1000);
      releaseSpray();
      guideTime = 0;
      return;
    }
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    if (lesson && d.pointerId !== -1) {
      const pos = getCanvasPos(e);
      d.pieceCx = pos.x;
      d.pieceCy = pos.y + d.liftY;
      computeDragSnap(d);
      if (!d.eval.valid && !reduceMotion.matches) returning = { ...d, age:0 };
    }
    drag = null;
    guideTime = 0;

    if (!d.eval?.valid) Audio.playReturn();
    if (d.eval && d.eval.valid) {
      const uid = d.piece.uid;
      // 2026-12-04：结算前保留原泡块轮廓，单消推子、2A圆盘接力与2B高压水枪均保持连续不闪现。
      let originalFoam;
      if (d.eval.specialTool === 'squeegee' || d.eval.specialTool === 'rotary' || d.eval.specialTool === 'washer') {
        const rowSet = new Set(d.eval.clearedRows);
        const colSet = new Set(d.eval.clearedCols);
        originalFoam = Array.from(getPlacedFoamGroups().values()).filter(group =>
          group.cells.some(([r, c]) => rowSet.has(r) || colSet.has(c)));
        originalFoam.push({ cells: d.eval.cells, seed: d.piece.seed });
      }
      const prevProgress = Engine.progress(state).value;
      // Board cells and tray pieces are replaced, never mutated by placement.
      const snapshot = { ...state, board:state.board.map(row => row.slice()),
        dirt:state.dirt.map(row => row.slice()), tray:state.tray.slice() };
      const res = Engine.applyPlacement(state, d.slotIdx, d.snapR, d.snapC);
      if (res.valid) {
        beforePlacement = { snapshot, slotIdx:d.slotIdx, r:d.snapR, c:d.snapC };
        suggestion = null;
        Audio.playPlace(d.piece.cells.length);
        const gain = Engine.progress(state).value - prevProgress;
        updateHud();
        checkpoint();
        triggerMoveAnimations(res, uid, originalFoam, gain);
      }
    }
  }

  listen(surface, 'pointerup', finishDrag);
  listen(surface, 'pointercancel', function () {
    drag = null;
    releaseSpray();
  });

  listen(surface, 'lostpointercapture', e => {
    if (activeFinaleWash?.pointerId === e.pointerId) releaseSpray();
  });
  listen(window, 'blur', releaseSpray);

  function releaseSpray() {
    if (activeFinaleWash) {
      endSpray(activeFinaleWash);
      checkpoint();
    }
  }

  function blocked() {
    return adPending || !debugModal.hidden || !home.hidden || !pause.hidden || !ranks.hidden || !modalEl.hidden || !failModal.hidden || !gallery.hidden;
  }

  function canAssist() {
    return !blocked() && !drag && !activeFlip && !activeRugSwap && !activeFinalRinse && Engine.canPlay(state);
  }

  function toolFeedback(button) {
    Audio.playTool(button.id);
    lobby.vibrate('light');
    if (reduceMotion.matches) return;
    if (hud.flashTool) return hud.flashTool(button.id);
    const direction = button === undo ? -1 : 1;
    const color = button===undo ? '#ff4ca3' : button===boost ? '#35ceff' : button===rotate ? '#20eaff' :
      button===btnRescue ? '#b6ff28' : '#ffdb17';
    button.animate?.([
      { boxShadow:'0 0 0 0 '+color, filter:'brightness(1)' },
      { boxShadow:'0 0 .9em .32em '+color, filter:'brightness(1.23)', offset:.32 },
      { boxShadow:'0 0 1.45em .55em '+color+'00', filter:'brightness(1)' }
    ], {duration:590});
    for (let i=0;i<8;i++) {
      const drop = document.createElement('i');
      drop.className = 'tool-drop';
      drop.style.backgroundColor = color;
      const angle = (i+.5)*Math.PI/8;
      button.append(drop);
      const burst = drop.animate([
        {transform:'scale(.2)',opacity:0},
        {opacity:1,offset:.22},
        {transform:'translate('+ (Math.cos(angle)*2.6) +'em,'+ (-Math.sin(angle)*(2.2+i%3)) +'em) scale(1.3)',opacity:0}
      ], {duration:490+i%3*70,easing:'ease-out'});
      burst.oncancel = burst.onfinish = () => drop.remove();
    }
    button.querySelector('.tool-art').animate?.([
      { transform:'scale(1)' },
      { transform:'scale(1.12,.74) translateY(12%)', offset:.18 },
      { transform:'translateY(-42%) scale(1.39) rotate(' + 14*direction + 'deg)', offset:.48 },
      { transform:'scale(.96,1.06) rotate(' + -6*direction + 'deg)', offset:.8 },
      { transform:'scale(1)' }
    ], { duration:540, easing:'ease-out' });
  }

  function bindTool(button, key, use) {
    listen(button, 'click', async () => {
      if (!canAssist()) return;
      if (profile[key]) {
        use();
        return;
      }
      adPending = true;
      button.classList.add('loading-ad');
      updateHud();
      let status;
      try {
        const placement = button===btnRescue ? 'refresh' : button===boost ? 'cross_wash' : button.id;
        if (simulating()) status = 'completed';
        else if (ivy) status = await ivy.watch(placement,signal);
        else status = await showToolAd(signal,window.TTMinis?.game || window.tt);
      }
      catch { status = 'failed'; }
      finally {
        adPending = false;
        button.classList.remove('loading-ad');
      }
      if (signal.aborted) return;
      if (status === 'completed') {
        profile[key]++;
        Audio.playRefill();
        saveGame();
        lobby.vibrate('light');
      } else if (status !== 'skipped') {
        Audio.playReturn();
        button.animate?.([{background:'#ff9d99'}, {background:'#fff'}], {duration:650});
      }
      updateHud();
      if (document.hidden) pauseGame();
    });
  }

  bindTool(undo, 'undos', () => {
    if (!beforePlacement) return;
    // Only restore this side's last placement. Keep paid inventory and revival bonuses.
    const {snapshot,slotIdx,r,c} = beforePlacement;
    snapshot.moveLimit = state.moveLimit;
    state = snapshot;
    beforePlacement = null;
    profile.undos--;
    aiming = false;
    suggestion = returning = trayEffect = null;
    resetMoveEffects();
    Audio.silence();
    const mud = Tex.createMudLayers(state.dirt, TEX_SIZE, state.rngSeed, state.dirtTheme, state.side, state.levelNum);
    workingLightMud = mud.lightMudCanvas;
    workingThickMud = mud.thickMudCanvas;
    for (const item of debrisMap.values()) item.removed = state.dirt[item.r][item.c] < 2;
    const clean = [];
    state.dirt.forEach((row,r) => row.forEach((value,c) => {
      if (!value) clean.push([r,c]);
    }));
    reconcileMudWithState(clean);
    guideTime = 0;
    updateHud();
    const piece = state.tray[slotIdx];
    if (!reduceMotion.matches) returning = {
      piece,slotIdx,age:0,rewind:true,
      pieceCx:layout.rugX + (c + piece.cols/2)*layout.cell,
      pieceCy:layout.rugY + (r + piece.rows/2)*layout.cell
    };
    checkpoint();
    toolFeedback(undo);
  });

  bindTool(boost, 'boosts', () => {
    suggestion = null;
    guideTime = 0;
    aiming = !aiming;
    if (aiming) {
      jetTarget = Engine.crossTarget(state,jetTarget);
      toolFeedback(boost);
    } else Audio.playUI('back');
    updateHud();
  });
  bindTool(hint, 'hints', () => {
    if (!suggestion) {
      suggestion = Engine.hint(state);
      if (!suggestion) return;
      profile.hints--;
      checkpoint();
    }
    aiming = false;
    guideTime = 0;
    toolFeedback(hint);
    updateHud();
  });

  function pauseGame() {
    stopPilot();
    if (!playing || blocked() || Engine.outOfMoves(state)) return;
    drag = null;
    aiming = false;
    releaseSpray();
    updateHud();
    dialogs.open(pause);
  }

  listen(find('pause'), 'click', () => {
    Audio.silence();
    Audio.playUI('pause');
    pauseGame();
  });
  function background() {
    Audio.silence();
    if (activeFinaleWash) checkpoint();
    pauseGame();
  }
  listen(document, 'visibilitychange', () => { if (document.hidden) background(); });
  listen(window, 'pagehide', background);
  for (const host of new Set([window.tt,window.TTMinis?.game,window.TTMinis])) {
    if (!host?.onHide) continue;
    try {
      host.onHide(background);
      signal.addEventListener('abort', () => host.offHide?.(background), {once:true});
    } catch { /* DOM visibility and pagehide still cover web builds. */ }
  }
  for (const id of ['go-home','result-home','btn-restart','retry','rank-continue','resume']) {
    listen(find(id), 'click', () => {
      Audio.silence();
      Audio.playUI(id === 'go-home' || id === 'result-home' ? 'back' : 'tap');
    });
  }
  listen(find('resume'), 'click', () => dialogs.close(pause));
  listen(btnRestart, 'click', () => dialogs.close(pause, () => {
    roundEvent('ingame_restart');
    startNewGame(currentPreset);
  }));
  listen(find('go-home'), 'click', () => dialogs.close(pause, () => returnHome(currentPreset)));
  listen(find('result-home'), 'click', () => dialogs.close(modalEl, () => returnHome()));

  function changeTray(action) {
    if (!canAssist()) return;
    const previous = state.tray.slice();
    if (!action(state, profile)) return;
    beforePlacement = null;
    trayEffect = reduceMotion.matches ? null : { previous, rotate:action === Engine.rotateTray, age:0 };
    suggestion = null;
    aiming = false;
    guideTime = 0;
    checkpoint();
    toolFeedback(action === Engine.rotateTray ? rotate : btnRescue);
    updateHud();
  }
  bindTool(rotate, 'rotations', () => changeTray(Engine.rotateTray));
  bindTool(btnRescue, 'refreshes', () => changeTray(Engine.refreshTray));

  const reviveButton = find('revive');
  listen(reviveButton, 'click', async () => {
    if (adPending || failModal.hidden || failModal.hasAttribute('data-closing')) return;
    if (reviveAd) {
      adPending = true;
      const retry = find('retry');
      reviveButton.disabled = retry.disabled = true;
      const label = find('revive-ad');
      label.textContent = 'Loading…';
      let status;
      try {
        status = ivy ? await ivy.watch('revive',signal)
          : await showRewardedAd(reviveAd,signal,window.TTMinis?.game || window.tt);
      }
      catch { status = 'failed'; }
      finally {
        adPending = false;
        reviveButton.disabled = retry.disabled = false;
        label.textContent = 'Watch ad';
      }
      if (signal.aborted || status !== 'completed') {
        if (!signal.aborted && status !== 'skipped') label.textContent = 'Retry ad';
        return;
      }
    }
    dialogs.close(failModal, () => {
      if (!Engine.revive(state)) return;
      trackingRound = !!ivy && !simulating();
      failDelay = guideTime = 0;
      checkpoint();
      updateHud();
      Audio.playRevive();
      if (document.hidden) pauseGame();
    });
  });
  listen(find('retry'), 'click', () => dialogs.close(failModal, () => startNewGame(currentPreset)));

  listen(btnNextRug, 'click', function () {
    Audio.silence();
    Audio.playUI('start');
    dialogs.close(modalEl, () => {
      const next = nextLevel();
      if (next) transitionToLevel(next);
      else {
        returnHome();
        lobby.orders();
      }
    });
  });

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(function () {
    if (!state) return;
    computeLayout();
    if (previewMode && !playing) render(1);
    else if (home.hidden && blocked()) render(lastTs / 1000);
  });
  observer?.observe(surface);
  listen(window, 'resize', () => { if (state) computeLayout(); });

  function moveToRinse(dt) {
    const slide = rinseTransition;
    slide.elapsed += dt;
    const t = Math.min(1, slide.elapsed / .3);
    const eased = t * t * (3 - 2 * t);
    for (const key of ['rugX', 'rugY', 'rugSize', 'cell']) {
      layout[key] = slide.from[key] + (slide.to[key] - slide.from[key]) * eased;
    }
    if (t === 1) rinseTransition = null;
  }

  function step(dt, nowSec) {
    if (impact) {
      const before = impact.age;
      impact.age += dt;
      if (before < impact.delay && impact.delay > .1) dt *= .2;
      if (before < impact.delay && impact.age >= impact.delay) {
        const x = layout.rugX + impact.x * layout.cell;
        const y = layout.rugY + impact.y * layout.cell;
        spawnSpray(x, y, 26, layout.cell * 7, .12);
        spawnSparkles(x, y, 14, layout.cell * 1.8);
        screenShake = Math.max(screenShake, 4.8);
        Audio.playRunoff(.9);
      }
      if (impact.age > impact.delay + .72) impact = null;
    }
    foamClock += dt;
    if (clearBurst && (clearBurst.age += dt) >= .88) clearBurst = null;
    if (rinseTransition) moveToRinse(dt);
    if (returning && (returning.piece !== state.tray[returning.slotIdx] || (returning.age += dt) >= (returning.rewind ? rewindDuration : .32))) returning = null;
    if (trayEffect && (trayEffect.age += dt) >= trayDuration) trayEffect = null;
    if (delayed && (delayed.delay -= dt * 1000) <= 0) {
      const { callback } = delayed;
      delayed = null;
      callback();
    }
    if (lesson && (activeWipes.length || queuedWipes.length || activeRotaryRelays.length || activeWashers.length)) guideTime = 0;
    else if (!activeFlip && !activeRugSwap && !drag) guideTime += dt;
    const texCell = TEX_SIZE / GRID;
    const cell = layout.cell;
    screenShake *= 0.84;

    // Elastic placement squash & stretch
    placeAnims.forEach(function (anim, key) {
      anim.life += dt;
      if (anim.life >= anim.duration) placeAnims.delete(key);
    });

    // 1. Live Squeegee Wipes (damped curve + growing slurry wave + patio splash-off!)
    for (let i = activeWipes.length - 1; i >= 0; i--) {
      const w = activeWipes[i];
      w.rawProgress = Math.min(1, w.rawProgress + (dt * 1000) / w.duration);
      if (w.segments) updateStroke(w);
      else w.progress = squeegeeEase(w.rawProgress);
      const frac = Math.max(0, Math.min(1, w.progress));
      const fromPx = Math.max(0, w.lastErasedFrac * TEX_SIZE);
      const toPx = Math.min(TEX_SIZE, frac * TEX_SIZE);

      if (toPx > fromPx) {
        const lctx = workingLightMud.getContext('2d');
        const tctx = workingThickMud.getContext('2d');
        const startIdx = Math.max(0, Math.floor(fromPx / texCell));
        const endIdx = Math.min(GRID - 1, Math.floor((toPx - 0.1) / texCell));

        for (let k = startIdx; k <= endIdx; k++) {
          const segStart = Math.max(fromPx, k * texCell);
          const segEnd = Math.min(toPx, (k + 1) * texCell);
          if (segEnd <= segStart) continue;

          if (w.type === 'row') {
            const ry = w.index * texCell;
            featherEraseRect(tctx, segStart, ry + 3, segEnd - segStart, texCell - 6, 12);
            flingDebrisAt(w.index, k, 0, 270);
            if (w.dirtSnapshot[k] === 0) {
              featherEraseRect(lctx, segStart, ry + 3, segEnd - segStart, texCell - 6, 12);
              if (!w.flashedCells) w.flashedCells = new Set();
              if (!w.flashedCells.has(k)) {
                w.flashedCells.add(k);
                revealFlashes.push({ r: w.index, c: k, life: 0, maxLife: 0.44 });
                spawnSparkles(layout.rugX + (k + 0.5) * cell, layout.rugY + (w.index + 0.5) * cell, 3, cell * 0.36);
              }
            }
          } else {
            const cx = w.index * texCell;
            featherEraseRect(tctx, cx + 3, segStart, texCell - 6, segEnd - segStart, 12);
            flingDebrisAt(k, w.index, Math.PI * 0.5, 270);
            if (w.dirtSnapshot[k] === 0) {
              featherEraseRect(lctx, cx + 3, segStart, texCell - 6, segEnd - segStart, 12);
              if (!w.flashedCells) w.flashedCells = new Set();
              if (!w.flashedCells.has(k)) {
                w.flashedCells.add(k);
                revealFlashes.push({ r: k, c: w.index, life: 0, maxLife: 0.44 });
                spawnSparkles(layout.rugX + (w.index + 0.5) * cell, layout.rugY + (k + 0.5) * cell, 3, cell * 0.36);
              }
            }
          }
        }

        if (w.segments && !reduceMotion.matches && frac > .12 && frac < .98) {
          const row = w.type === 'row';
          const edge = w.index + .5 + (Math.random() < .5 ? -.44 : .44);
          const pos = frac * GRID + .22;
          spawnSpray(layout.rugX + (row ? pos : edge)*cell, layout.rugY + (row ? edge : pos)*cell,
            1, cell * (1.4 + w.load), .8, row ? 0 : Math.PI/2, 2.5);
        }
        if (!w.segments && Math.random() < 0.78) {
          const bx = w.type === 'row'
            ? layout.rugX + frac * layout.rugSize
            : layout.rugX + (w.index + 0.5) * cell + (Math.random() - 0.5) * cell * 0.7;
          const by = w.type === 'row'
            ? layout.rugY + (w.index + 0.5) * cell + (Math.random() - 0.5) * cell * 0.7
            : layout.rugY + frac * layout.rugSize;
          spawnSparkles(bx - (w.type === 'row' ? 12 : 0), by - (w.type === 'col' ? 12 : 0), 1, 10);
          spawnSpray(bx + (w.type === 'row' ? 12 : 0), by + (w.type === 'col' ? 12 : 0), 1, 34, 0.45, w.type === 'row' ? 0 : Math.PI * 0.5, 1.1);
        }
        w.lastErasedFrac = frac;
      }

      // Splash muddy runoff puddle off the edge onto the patio!
      if (w.segments && !w.splashedOff && w.progress >= 0.98) {
        w.splashedOff = true;
        screenShake = Math.max(screenShake, 2.4 + w.load * 1.4);
        patioPuddles.push({ type: w.type, index: w.index, load: w.load, color: currentMudTint(), life: 0, maxLife: 2.3 });
        Audio.playRunoff(w.load);
        if (!reduceMotion.matches) {
          const row = w.type === 'row';
          const x = layout.rugX + (row ? GRID - .58 : w.index + .5) * cell;
          const y = layout.rugY + (row ? w.index + .5 : GRID - .58) * cell;
          spawnSpray(x, y, 23, cell * 5.4, .82, row ? 0 : Math.PI/2, 2.85);
        }
      } else if (!w.segments && !w.splashedOff && w.rawProgress >= 0.88) {
        w.splashedOff = true;
        if (w.type === 'row') {
          const sx = layout.rugX + layout.rugSize + 8;
          const sy = layout.rugY + (w.index + 0.5) * cell;
          spawnPatioPuddle(sx, sy, 22, cell * 0.58);
          spawnSpray(sx, sy, 10, 82, 0.65, 0, 1.0);
        } else {
          const sx = layout.rugX + (w.index + 0.5) * cell;
          const sy = layout.rugY + layout.rugSize + 10;
          spawnPatioPuddle(sx, sy, cell * 0.58, 22);
          spawnSpray(sx, sy, 10, 82, 0.65, Math.PI * 0.5, 1.0);
        }
      }

      if (w.rawProgress >= 1) {
        reconcileMudWithState(w.affectedCells);
        activeWipes.splice(i, 1);
        pumpWipeQueue();
      }
    }

    // 2. 2A Front Long-Handle Rotary Scrubber Relay (slide-in -> spin -> slide-out -> trigger Squeegee!)
    for (let i = activeRotaryRelays.length - 1; i >= 0; i--) {
      const rr = activeRotaryRelays[i];
      if (rr.time < rr.slideInEnd && rr.time + dt >= rr.slideInEnd) {
        Audio.playScrubber((rr.spinEnd - rr.slideInEnd) * 1000);
      }
      rr.time += dt;

      if (rr.time >= rr.slideInEnd && rr.time <= rr.spinEnd) {
        const spinT = (rr.time - rr.slideInEnd) / (rr.spinEnd - rr.slideInEnd);
        const ease = 1 - Math.pow(1 - spinT, 2.2);
        const targetR = texCell * (0.12 + ease * 1.65);
        screenShake = Math.max(screenShake, 1.5);

        if (targetR > rr.erasedRadius) {
          const cx = (rr.c + 0.5) * texCell;
          const cy = (rr.r + 0.5) * texCell;
          featherEraseCircle(workingThickMud.getContext('2d'), cx, cy, targetR * 1.08);
          featherEraseCircle(workingLightMud.getContext('2d'), cx, cy, targetR);
          rr.erasedRadius = targetR;

          const sx = layout.rugX + (rr.c + 0.5) * cell;
          const sy = layout.rugY + (rr.r + 0.5) * cell;
          // Fling any embedded debris inside the expanding rotary brush radius!
          for (let b = 0; b < rr.blastCells.length; b++) {
            const br = rr.blastCells[b][0];
            const bc = rr.blastCells[b][1];
            const distCells = Math.hypot(br - rr.r, bc - rr.c);
            if (distCells * texCell <= targetR * 0.95) {
              const outAng = Math.atan2(br - rr.r, bc - rr.c) + 0.55;
              flingDebrisAt(br, bc, outAng, 310);
            }
          }
          spawnSpray(sx, sy, 3, 125, 0.25);
          spawnSparkles(sx, sy, 1, cell * 1.35);
        }
      }

      if (!rr.relayFired && rr.time >= rr.spinEnd) {
        rr.relayFired = true;
        reconcileMudWithState(rr.blastCells);
        launchSqueegeeWipes(rr.clearedRows, rr.clearedCols, rr.foamSnapshot, rr.res, rr.originalFoam);
      }

      if (rr.time >= rr.totalDur) {
        activeRotaryRelays.splice(i, 1);
      }
    }

    // Parallel brushes and fan jets share a sweep front and damage mask.
    for (let i = activeWashers.length - 1; i >= 0; i--) {
      const pw = activeWashers[i];
      const entering = pw.rawProgress < .14;
      pw.rawProgress = Math.min(1, pw.rawProgress + (dt * 1000) / pw.duration);
      if (pw.jet) {
        advanceCrossJet(pw,texCell);
        if (pw.rawProgress >= 1) activeWashers.splice(i,1);
        continue;
      }
      if (entering && pw.rawProgress >= .14) {
        if (pw.dual) Audio.playScrubber(pw.duration * .74, true);
        else Audio.playPowerWasher(pw.duration * .74);
      }
      // 0..0.14: wand extends in; 0.14..0.86: full-power sweep; 0.86..1.0: wand retracts cleanly
      const sweepT = Math.max(0, Math.min(1, (pw.rawProgress - 0.14) / 0.72));
      pw.sweepFrac = sweepT;

      if (pw.rawProgress >= 0.14 && pw.rawProgress <= 0.88) {
        screenShake = Math.max(screenShake, 1.5);
      }

      const frac = sweepT;
      const fromPx = Math.max(0, pw.lastErasedFrac * TEX_SIZE);
      const toPx = Math.min(TEX_SIZE, frac * TEX_SIZE);

      if (toPx > fromPx) {
        const lctx = workingLightMud.getContext('2d');
        const tctx = workingThickMud.getContext('2d');

        const startIdx = Math.max(0, Math.floor(fromPx / texCell));
        const endIdx = Math.min(GRID - 1, Math.floor((toPx - 0.1) / texCell));
        for (let rIdx = 0; rIdx < pw.clearedRows.length; rIdx++) {
          const ry = pw.clearedRows[rIdx] * texCell;
          for (let k = startIdx; k <= endIdx; k++) {
            if (!pw.holdLight.has(pw.clearedRows[rIdx]*GRID + k)) {
              const start = Math.max(fromPx,k*texCell);
              featherEraseRect(lctx, start, ry - 4, Math.min(toPx,(k+1)*texCell) - start + 10, texCell + 8, 16);
            }
          }
          featherEraseRect(tctx, fromPx, ry - 6, toPx - fromPx + 12, texCell + 12, 16);
          for (let k = startIdx; k <= endIdx; k++) flingDebrisAt(pw.clearedRows[rIdx], k, 0, 320);
        }
        for (let cIdx = 0; cIdx < pw.clearedCols.length; cIdx++) {
          const cx = pw.clearedCols[cIdx] * texCell;
          for (let k = startIdx; k <= endIdx; k++) {
            if (!pw.holdLight.has(k*GRID + pw.clearedCols[cIdx])) {
              const start = Math.max(fromPx,k*texCell);
              featherEraseRect(lctx, cx - 4, start, texCell + 8, Math.min(toPx,(k+1)*texCell) - start + 10, 16);
            }
          }
          featherEraseRect(tctx, cx - 6, fromPx, texCell + 12, toPx - fromPx + 12, 16);
          for (let k = startIdx; k <= endIdx; k++) flingDebrisAt(k, pw.clearedCols[cIdx], Math.PI * 0.5, 320);
        }
        // Only expand 3x3 center blast smoothly as the water jet passes over the center!
        for (let s = 0; s < pw.centers.length; s++) {
          const ctr = pw.centers[s];
          const ctrFrac = (pw.axis === 'col' ? (ctr.r + 0.5) : (ctr.c + 0.5)) / GRID;
          const localT = Math.max(0, Math.min(1, (frac - (ctrFrac - 0.18)) / 0.36));
          if (localT > 0) {
            const rad = texCell * (0.25 + localT * 1.45);
            featherEraseCircle(lctx, (ctr.c + 0.5) * texCell, (ctr.r + 0.5) * texCell, rad);
            featherEraseCircle(tctx, (ctr.c + 0.5) * texCell, (ctr.r + 0.5) * texCell, rad);
          }
        }

        let hitX, hitY;
        if (pw.axis === 'col') {
          const avgC = pw.clearedCols.reduce(function (a, b) { return a + b; }, 0) / pw.clearedCols.length;
          hitX = layout.rugX + (avgC + 0.5) * cell;
          hitY = layout.rugY + frac * layout.rugSize;
        } else {
          const avgR = pw.clearedRows.length > 0
            ? pw.clearedRows.reduce(function (a, b) { return a + b; }, 0) / pw.clearedRows.length
            : pw.centers[0].r;
          hitX = layout.rugX + frac * layout.rugSize;
          hitY = layout.rugY + (avgR + 0.5) * cell;
        }
        if (pw.dual) {
          const row = pw.axis === 'row';
          for (const lane of row ? pw.clearedRows : pw.clearedCols) {
            spawnSpray(row ? hitX-cell*.42 : layout.rugX+(lane+.5)*cell,
              row ? layout.rugY+(lane+.5)*cell : hitY-cell*.42,
              1, cell*2, .25, row ? Math.PI : -Math.PI/2);
          }
        } else spawnSpray(hitX, hitY, 3, 130, 0.35);
        spawnSparkles(hitX, hitY, 1, 18);
        pw.lastErasedFrac = frac;
      }

      if (pw.rawProgress >= 1) {
        reconcileMudWithState(pw.affectedCells);
        activeWashers.splice(i, 1);
      }
    }

    // An earlier rotary scrub can enqueue wipes after the move that reaches the rinse threshold.
    if (pendingRinseDelay !== null && !activeWipes.length && !queuedWipes.length &&
        !activeRotaryRelays.length && !activeWashers.length) {
      afterCurrentGame(startFinalRinse, pendingRinseDelay);
      pendingRinseDelay = null;
    }

    // 4. Grand Final Rinse Squeegee (smooth press -> steady sweep -> bottom runoff splash -> lift-out)
    if (activeFinalRinse) {
      activeFinalRinse.rawProgress = Math.min(1, activeFinalRinse.rawProgress + (dt * 1000) / activeFinalRinse.duration);
      const rp = activeFinalRinse.rawProgress;
      const sweepT = Math.max(0, Math.min(1, (rp - 0.10) / 0.78));
      activeFinalRinse.progress = sweepT;
      const frac = sweepT;
      const fromY = Math.max(0, activeFinalRinse.lastErasedFrac * TEX_SIZE);
      const toY = Math.min(TEX_SIZE, frac * TEX_SIZE);
      if (toY > fromY) {
        featherEraseRect(workingLightMud.getContext('2d'), -16, fromY, TEX_SIZE + 32, toY - fromY, 18);
        featherEraseRect(workingThickMud.getContext('2d'), -16, fromY, TEX_SIZE + 32, toY - fromY, 18);
        if (activeFinalRinse.finaleFilm && workingSoakFilm) {
          const sctx = workingSoakFilm.getContext('2d');
          const stripH = Math.ceil(toY - fromY) + 2;
          const sy0 = Math.max(0, Math.floor(fromY) - 1);
          sctx.clearRect(0, sy0, TEX_SIZE, stripH);
          sctx.drawImage(activeFinalRinse.finaleFilm, 0, sy0, TEX_SIZE, stripH, 0, sy0, TEX_SIZE, stripH);
          if (toY >= TEX_SIZE - 2) workingSoakFilm._isFinale = true;
        }
        const rStart = Math.max(0, Math.floor(fromY / texCell));
        const rEnd = Math.min(GRID - 1, Math.floor((toY - 0.1) / texCell));
        for (let r = rStart; r <= rEnd; r++) {
          for (let c = 0; c < GRID; c++) {
            flingDebrisAt(r, c, Math.PI * 0.5, 290);
            if (!activeFinalRinse.flashedRows) activeFinalRinse.flashedRows = new Set();
            if (!activeFinalRinse.flashedRows.has(r)) {
              revealFlashes.push({ r: r, c: c, life: 0, maxLife: 0.42 });
            }
          }
          if (activeFinalRinse.flashedRows) activeFinalRinse.flashedRows.add(r);
        }
        activeFinalRinse.lastErasedFrac = frac;
        if (Math.random() < 0.85) {
          spawnSparkles(layout.rugX + Math.random() * layout.rugSize, layout.rugY + frac * layout.rugSize, 2, 16);
        }
      }
      if (!activeFinalRinse.splashedOff && sweepT >= 0.94) {
        activeFinalRinse.splashedOff = true;
        screenShake = Math.max(screenShake, 3.2);
        spawnPatioPuddle(layout.rugX + layout.rugSize * 0.5, layout.rugY + layout.rugSize + 12, layout.rugSize * 0.44, 24);
        spawnSpray(layout.rugX + layout.rugSize * 0.5, layout.rugY + layout.rugSize + 8, 14, 90, 0.5, Math.PI * 0.5, 1.4);
      }
      if (activeFinalRinse.rawProgress >= 1) {
        workingLightMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
        workingThickMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
        const nextPhase = activeFinalRinse.nextPhase;
        activeFinalRinse = null;
        // Rug is still soaked in murky rinse water until Finale Clear-Water Power Wash — flip cleanly without premature spotless shine!
        if (nextPhase === 'flip_to_back') {
          afterCurrentGame(function () { startRugFlip('back'); }, 320);
        } else {
          tools.hidden = true;
          computeLayout();
          afterCurrentGame(function () { startFinalePowerWash(state.side); }, 320);
        }
      }
    }

    // 4b. Silky diagonal sunlight sheen sweep over a spotless rug
    if (activeShineSweep) {
      activeShineSweep.progress += (dt * 1000) / activeShineSweep.duration;
      if (activeShineSweep.progress >= 1) activeShineSweep = null;
    }

    // 5. Realistic 3D Rug Flip Transition
    if (activeFlip) {
      activeFlip.progress = Math.min(1, activeFlip.progress + (dt * 1000) / activeFlip.duration);
      if (activeFlip.progress >= 1) {
        const doneMode = activeFlip.toSide;
        activeFlip = null;
        if (doneMode === 'front_complete') {
          afterCurrentGame(function () { startFinalePowerWash('front'); }, 240);
        }
      }
    }

    // 5a. Bonus Finale Hands-on High-Pressure Clear-Water Rinse
    if (activeFinaleWash) {
      const fw = activeFinaleWash;
      if (!fw.holding) {
        fw.targetX = layout.rugX + layout.rugSize*.68;
        fw.targetY = layout.rugY + layout.rugSize*.63;
      }
      const follow = !fw.holding && reduceMotion.matches ? 1 : 1 - Math.exp(-dt * (fw.holding ? 24 : 9));
      fw.x += (fw.targetX - fw.x) * follow;
      fw.y += (fw.targetY - fw.y) * follow;
      if (fw.holding) {
        applyFinaleSpray(fw, nowSec);
      }
    }

    // 5b. Carpet Roll-Up Exit -> New Dirty Carpet Unroll Entrance
    if (activeRugSwap) {
      activeRugSwap.progress = Math.min(1, activeRugSwap.progress + (dt * 1000) / activeRugSwap.duration);
      if (!activeRugSwap.unrollSoundFired && activeRugSwap.progress >= 0.52) {
        activeRugSwap.unrollSoundFired = true;
        Audio.playRugFlip();
      }
      if (activeRugSwap.progress >= 1) {
        activeRugSwap = null;
        screenShake = Math.max(screenShake, 1.8);
        spawnSpray(layout.rugX + layout.rugSize * 0.5, layout.rugY + layout.rugSize * 0.5, 8, 65, 0.55);
      }
    }

    // 6. Placement ripples, reveal flashes, wet sheens, patio puddles, particles, floating texts
    for (let i = placeRipples.length - 1; i >= 0; i--) {
      placeRipples[i].life += dt;
      if (placeRipples[i].life >= placeRipples[i].maxLife) placeRipples.splice(i, 1);
    }
    for (let i = revealFlashes.length - 1; i >= 0; i--) {
      revealFlashes[i].life += dt;
      if (revealFlashes[i].life >= revealFlashes[i].maxLife) revealFlashes.splice(i, 1);
    }
    for (let i = wetSheens.length - 1; i >= 0; i--) {
      wetSheens[i].life += dt;
      if (wetSheens[i].life >= wetSheens[i].maxLife) wetSheens.splice(i, 1);
    }
    for (let i = patioPuddles.length - 1; i >= 0; i--) {
      patioPuddles[i].life += dt;
      if (patioPuddles[i].life >= patioPuddles[i].maxLife) patioPuddles.splice(i, 1);
    }
    for (let i = flyingDebris.length - 1; i >= 0; i--) {
      const fd = flyingDebris[i];
      fd.life += dt;
      if (fd.life >= fd.maxLife) { flyingDebris.splice(i, 1); continue; }
      fd.x += fd.vx * dt;
      fd.y += fd.vy * dt;
      fd.vx *= 0.96;
      fd.vy *= 0.96;
      fd.rot += fd.vrot * dt;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.93;
      p.vy *= 0.93;
    }
  }

  // A brief comic-style burst follows the game clock, including pause and resume.
  function rewardStar() {
    ctx.beginPath();
    ctx.moveTo(0,-1);
    ctx.lineTo(.3,-.41); ctx.lineTo(.96,-.31); ctx.lineTo(.49,.16);
    ctx.lineTo(.59,.81); ctx.lineTo(0,.51); ctx.lineTo(-.59,.81);
    ctx.lineTo(-.49,.16); ctx.lineTo(-.96,-.31); ctx.lineTo(-.3,-.41);
    ctx.closePath();
  }
  function drawClearBurst(burst) {
    const {cell,rugX,rugY} = layout;
    const t = burst.age / .88;
    const combo = burst.combo >= 2;
    const big = combo || burst.lines > 1;
    const k = (big ? .67 : .44) * cell;
    ctx.save();
    ctx.translate(rugX+burst.x*cell, rugY+(burst.y-.85*t)*cell);
    ctx.scale(k,k);
    ctx.globalAlpha = Math.min(1,(1-t)*4);
    const colors = ['#ff5cb3','#d5ff3e','#58fff8','#ffe055'];
    for (let i=0; i<(big ? 18 : 10); i++) {
      const a = i*2.4, radius = (1.3 + (i%4)*.36) * (1-(1-t)**4);
      ctx.save();
      ctx.translate(Math.cos(a)*radius, Math.sin(a)*radius+1.7*t*t);
      ctx.rotate(a+t*6);
      ctx.fillStyle = colors[i%4];
      ctx.fillRect(-.08,-.19,.16,.38);
      ctx.restore();
    }
    const pop = Math.min(1,t*7) + .24*Math.sin(Math.PI*Math.min(1,t*3));
    ctx.scale(pop,pop);
    ctx.rotate(-.13);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#28103f';
    ctx.lineWidth = .24;
    ctx.fillStyle = '#ffdf38';
    if (!combo && burst.lines === 1) {
      rewardStar();
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-.2,-.23,.13,0,Math.PI*2); ctx.fill();
    } else {
      // Count actual consecutive clears or lines, not a score bonus.
      const text = combo ? 'COMBO ' + burst.combo : burst.lines + ' LINES';
      ctx.scale(.01,.01);
      ctx.font = '1000 82px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 20;
      ctx.strokeText(text,0,0,365);
      ctx.fillStyle = combo ? '#dcff42' : '#ffdf38';
      ctx.fillText(text,0,0,365);
    }
    ctx.restore();
  }

  // Demonstrations are visual only. Never place a piece or spray on the player's behalf.
  function drawHand() {
    ctx.beginPath();
    ctx.moveTo(0,24); ctx.lineTo(0,3); ctx.arc(5,3,5,Math.PI,Math.PI*2);
    ctx.lineTo(10,16); ctx.quadraticCurveTo(15,11,20,17);
    ctx.quadraticCurveTo(26,14,30,19); ctx.quadraticCurveTo(39,18,39,27);
    ctx.lineTo(39,37); ctx.quadraticCurveTo(39,46,33,52);
    ctx.lineTo(9,52); ctx.lineTo(-9,31); ctx.quadraticCurveTo(-13,25,-7,23);
    ctx.quadraticCurveTo(-4,22,0,27); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  // Draw in board coordinates so effects stay attached through a resize.
  function bubble(x,y,r,color) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(.8,r*.17);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x-r*.28,y-r*.33,r*.23,0,Math.PI*2);
    ctx.fillStyle = 'white';
    ctx.fill();
  }

  // A soft core, elastic rim and radial jets form one burst at the actual hit
  // point. The same drawing works in a tray well or over a board cell.
  function splashRing(x,y,radius,t,ink,light) {
    if (t <= 0 || t >= 1) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(radius,radius);
    const reach = 1-(1-t)**3;
    ctx.globalAlpha = Math.min(1,t*8,(1-t)*2.1);
    const glow = ctx.createRadialGradient(0,0,0,0,0,1.18);
    glow.addColorStop(0,light+'aa');
    glow.addColorStop(.59,ink+'99');
    glow.addColorStop(1,ink+'00');
    ctx.fillStyle=glow;
    ctx.fillRect(-1.2,-1.2,2.4,2.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0,0,.18+reach*.61,0,Math.PI*2);
    ctx.lineWidth = .17*(1-t)+.025;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.lineWidth = .044;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    for (let i=0;i<16;i++) {
      ctx.rotate(Math.PI/8);
      const d = (.84+(i*7%5)*.09)*reach;
      const s = (i%3 === 0 ? .13 : .066)*(1-t*.7);
      ctx.beginPath();
      ctx.moveTo(0,-d+.23*(1-t));
      ctx.lineTo(0,-d);
      ctx.lineWidth = s*1.8;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = s;
      ctx.stroke();
      if (i%4 === 1) {
        ctx.save();
        ctx.translate(0,-d);
        ctx.scale(s*2,s*2);
        ctx.fillStyle='#fff';
        rewardStar(); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function aimCross(r,c,phase) {
    const {cell,rugX,rugY,rugSize} = layout;
    const x = rugX+(c+.5)*cell, y = rugY+(r+.5)*cell;
    const pulse = .5+.5*Math.cos(phase*Math.PI*2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rugX,rugY,rugSize,rugSize);
    ctx.clip();
    ctx.fillStyle = '#1d003d77';
    for (let i=0;i<GRID;i++) for (let j=0;j<GRID;j++) {
      if (i!==r && j!==c && (Math.abs(i-r)>1 || Math.abs(j-c)>1))
        ctx.fillRect(rugX+j*cell,rugY+i*cell,cell+.5,cell+.5);
    }
    ctx.lineJoin='round';
    for (const rect of [[rugX,y-cell/2,rugSize,cell],[x-cell/2,rugY,cell,rugSize]]) {
      ctx.fillStyle='#00ceff54';
      ctx.fillRect(...rect);
      ctx.lineWidth=cell*.08;
      ctx.strokeStyle='#007eda';
      ctx.strokeRect(...rect);
      ctx.lineWidth=cell*.04;
      ctx.strokeStyle='#b2ffff';
      ctx.strokeRect(...rect);
    }
    ctx.setLineDash([cell*.14,cell*.1]);
    ctx.lineDashOffset=-phase*cell*.96;
    ctx.strokeRect(x-cell*1.5,y-cell*1.5,cell*3,cell*3);
    ctx.setLineDash([]);
    for (const item of debrisMap.values()) {
      if (state.dirt[item.r][item.c]!==2 || (item.r!==r && item.c!==c)) continue;
      ctx.beginPath();
      ctx.arc(rugX+(item.c+.5)*cell,rugY+(item.r+.5)*cell,cell*(.4+.06*pulse),0,Math.PI*2);
      ctx.lineWidth=cell*.09;
      ctx.strokeStyle='#551050';
      ctx.stroke();
      ctx.lineWidth=cell*.055;
      ctx.strokeStyle='#74fff5';
      ctx.stroke();
    }
    ctx.translate(x,y);
    ctx.scale(cell,cell);
    ctx.fillStyle='#aaffff';
    ctx.strokeStyle='#004e9b';
    ctx.lineWidth=.065;
    for (let i=0;i<4;i++) {
      ctx.rotate(Math.PI/2);
      const d=.38+.13*pulse;
      ctx.beginPath();
      ctx.moveTo(0,d+.22);
      ctx.lineTo(.16,d);
      ctx.lineTo(-.16,d);
      ctx.closePath();
      ctx.stroke(); ctx.fill();
    }
    ctx.restore();
  }

  function drawTraySplash(slot,t,turn) {
    const radius = Math.min(slot.w,slot.h)*.39;
    splashRing(slot.cx,slot.cy,radius*1.26,turn ? t : (t-.24)/.76,
      turn ? '#007bff' : '#21c341',turn ? '#6bffff' : '#eaff27');
    ctx.save();
    ctx.translate(slot.cx,slot.cy);
    ctx.globalAlpha = Math.sin(t*Math.PI);
    ctx.lineCap = 'round';
    if (turn) {
      ctx.rotate(t*Math.PI*2.25);
      for (let i=0;i<2;i++) {
        ctx.rotate(Math.PI);
        ctx.beginPath();
        ctx.arc(0,0,radius,-1.85,0);
        ctx.lineWidth = radius*.27;
        ctx.strokeStyle = '#0576be';
        ctx.stroke();
        ctx.lineWidth = radius*.14;
        ctx.strokeStyle = '#80ffff';
        ctx.stroke();
        ctx.fillStyle = '#04b5ff';
        ctx.beginPath();
        ctx.moveTo(radius*.74,-1);
        ctx.lineTo(radius,radius*.33);
        ctx.lineTo(radius*1.26,-1);
        ctx.fill();
      }
    }
    for (let i=0;i<17;i++) {
      const angle = i*2.4 + t*1.7;
      const d = radius*(turn ? 1.1 : .1+t*(1.18+i%4*.14));
      bubble(Math.cos(angle)*d, Math.sin(angle)*d, radius*(.065+i%4*(turn ? .032 : .074)),
        turn ? '#22dfff' : (i%2 ? '#8ee811' : '#cdfc46'));
    }
    ctx.restore();
  }

  // Travel is measured in cells, so all four fronts keep pace even after a resize.
  function advanceCrossJet(pw,texCell) {
    const jet = pw.jet;
    const {r,c,front:before,reach} = jet;
    const t = Math.max(0, Math.min(1,(pw.rawProgress-.08)/.64));
    const front = jet.front = reach*t*(1+.32*(1-t));
    if (front <= before) return;

    // The booster removes both layers on the cross and in its central 3x3 splash.
    const x = (c+.5)*texCell, y = (r+.5)*texCell;
    const d = front*texCell;
    for (const layer of [workingLightMud,workingThickMud]) {
      const g = layer.getContext('2d');
      g.clearRect(x-d,r*texCell,d*2,texCell);
      g.clearRect(c*texCell,y-d,texCell,d*2);
      if (before < 1 && front >= 1) g.clearRect((c-1)*texCell,(r-1)*texCell,3*texCell,3*texCell);
    }
    for (const item of pw.debris) {
      const dx = item.c-c, dy = item.r-r;
      const distance = Math.max(.12,Math.abs(dx),Math.abs(dy));
      if (before < distance && front >= distance)
        flingDebrisAt(item.r,item.c,Math.atan2(dy,dx),layout.cell*7);
    }
    if (!reduceMotion.matches && !before) {
      spawnSpray(layout.rugX+(c+.5)*layout.cell,layout.rugY+(r+.5)*layout.cell,12,layout.cell*5,.04);
      screenShake = Math.max(screenShake,3);
    }
  }

  function drawCrossFoam({jet,foam}) {
    if (!foam.length || jet.front >= jet.reach) return;
    const {rugX,rugY,cell,rugSize} = layout;
    const x = rugX+(jet.c+.5)*cell, y = rugY+(jet.r+.5)*cell;
    const d = jet.front*cell;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rugX,y-cell/2,Math.max(0,x-d-rugX),cell);
    ctx.rect(x+d,y-cell/2,Math.max(0,rugX+rugSize-x-d),cell);
    ctx.rect(x-cell/2,rugY,cell,Math.max(0,y-d-rugY));
    ctx.rect(x-cell/2,y+d,cell,Math.max(0,rugY+rugSize-y-d));
    if (jet.front < 1) {
      for (const dx of [-1.5,.5]) for (const dy of [-1.5,.5])
        ctx.rect(x+dx*cell,y+dy*cell,cell,cell);
    }
    ctx.clip();
    Tex.drawFoamPiece(ctx,foam,cell,rugX,rugY,{seed:boardFoamSeed,boardLocked:true,foamTime:foamClock,tint:currentSoapTint()});
    ctx.restore();
  }

  function drawCrossJet({r,c,front,lengths},t) {
    const {rugX,rugY,cell,rugSize} = layout;
    const x = rugX+(c+.5)*cell, y = rugY+(r+.5)*cell;
    const still = reduceMotion.matches;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rugX-cell*.38,rugY-cell*.38,rugSize+cell*.76,rugSize+cell*.76);
    ctx.clip();
    ctx.translate(x,y);
    ctx.scale(cell,cell);
    const fade = Math.min(1,(1-t)*3.6);
    const foam = Tex.bubbleSprite();
    const stream = ctx.createLinearGradient(0,-.5,0,.5);
    stream.addColorStop(0,'#0077f8aa');
    stream.addColorStop(.14,'#00eaffef');
    stream.addColorStop(.46,'#aafffff5');
    stream.addColorStop(.78,'#18d8ffe5');
    stream.addColorStop(1,'#035beab3');
    ctx.lineCap='round';
    for (let i=0;i<4;i++) {
      const length = lengths[i], head = Math.min(front,length);
      ctx.save();
      ctx.rotate(i*Math.PI/2);
      ctx.globalAlpha = fade*(still ? .46 : .92);
      ctx.fillStyle = stream;
      if (still) ctx.fillRect(0,-.5,head,1);
      if (!still && head > .12) {
        // Taper the stream behind the front as the pressure drops.
        const width = .41*fade+.05;
        ctx.beginPath();
        for (const sign of [-1,1]) {
          for (let j=0;j<=12;j++) {
            const u = sign===1 ? 1-j/12 : j/12;
            const swell = .055*Math.sin(11*u-34*t+i+sign)+.036*Math.sin(27*u-55*t);
            const v = sign*(width*(.72+.34*u)+swell);
            ctx.lineTo(u*head,v);
          }
        }
        ctx.closePath();
        ctx.fill();
        // Long, offset highlights race under a rolling lip of white water.
        ctx.beginPath();
        for (let j=0;j<9;j++) {
          const v = (j-4)*width*.22;
          const end = ((t*2.8+j*.381+i*.17)%1)*head;
          const start = Math.max(0,end-.38-(j%3)*.46);
          ctx.moveTo(start,v*.74);
          ctx.quadraticCurveTo((start+end)/2,v+.09*Math.sin(j*18+t*23),end,v);
        }
        ctx.lineWidth=.04;
        ctx.strokeStyle='#ffffffd9';
        ctx.stroke();
        for (let j=0;j<7;j++) {
          const u = (j*.618+t*1.9)%1;
          const v = (j%2 ? 1 : -1)*width*(.74+.3*u);
          const size = .10+.09*Math.sin(19*t+j*11);
          ctx.drawImage(foam,head*u-size/2,v-size/2,size,size);
        }
        const spill = Math.min(1,Math.max(0,(front-length)*1.1+(t-.72)*5));
        ctx.globalAlpha = fade*(1-spill);
        for (let j=0;j<10;j++) {
          const v = j/9-.5;
          const size = .32+.105*Math.sin(38*t+j*7);
          const u = head+.13-v*v*.6+.06*Math.sin(43*t+j*5)+spill*.22;
          ctx.drawImage(foam,u-size/2,v-size/2,size,size);
        }
        for (let j=0;j<6;j++) {
          const f = (t*6+j*.387)%1, v = (j/5-.5)*(.8+f*.86);
          const size = .16*(1-f)+.05;
          ctx.drawImage(foam,head+.63*f,v-size/2,size*1.5,size);
        }
      }
      ctx.restore();
    }
    if (!still && front > 0) {
      const burst = Math.min(1,(t-.08)/.43);
      ctx.globalAlpha = fade;
      for (let j=0;j<24;j++) {
        const angle = j*2.4;
        const radius = j%3 ? .35+.09*Math.sin(31*t+j) : .28+1.4*burst;
        const size = j%3 ? .26+.08*Math.cos(41*t+j) : .52*(1-burst);
        if (size>0) ctx.drawImage(foam,radius*Math.cos(angle)-size/2,radius*Math.sin(angle)-size/2,size,size);
      }
    }
    ctx.restore();
    if (!still && t<.1) bubble(x,y-cell*.74*(1-t*10),cell*(.23+2.2*t),'#00dfff');
  }

  function drawToolTrail(x,y,endX,endY,t,rewind) {
    const cell = layout.cell;
    ctx.save();
    ctx.globalAlpha = Math.min(1,t*9,(1-t)*6);
    for (let i=10;i>=0;i--) {
      const u = Math.max(0,t-i*.034);
      const px = x+(endX-x)*u;
      const py = y+(endY-y)*u - (rewind ? .65 : .4)*cell*Math.sin(Math.PI*u);
      const radius = cell*(.27-i*.021);
      if (i===0) splashRing(px,py,cell*.95,.53,rewind?'#ff1b8c':'#ff9900','#fff79b');
      bubble(px,py,radius,rewind ? '#ff56ad' : '#ffbb09');
      if (!i && !rewind) {
        ctx.translate(px,py);
        ctx.rotate(Math.PI*t);
        ctx.fillStyle = '#fff599';
        ctx.beginPath();
        for (let j=0;j<8;j++) {
          const d = cell*(j%2 ? .115 : .42);
          ctx.lineTo(Math.cos(j*Math.PI/4)*d,Math.sin(j*Math.PI/4)*d);
        }
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGesture(guide) {
    const {cell, rugX, rugY, rugSize, slots} = layout;
    const rinse = activeFinaleWash && !activeFinaleWash.finishing && !activeFinaleWash.holding &&
      !activeFinaleWash.cleaned && !activeFinaleWash.started;
    if (!aiming && !rinse && (!guide || state.completed || state.finalRinseReady ||
        !state.tray[guide.slot] || (state.levelNum > 3 && guideTime >= 5.2) || reduceMotion.matches)) return;
    const t = guideTime % 2.6;
    const repeat = !reduceMotion.matches && (state.levelNum <= 3 || guideTime < 5.2);
    const f = Math.min(1, Math.max(0, (t - .45) / 1.35));
    const u = f * f * (3 - 2 * f);
    let x, y;
    ctx.save();
    if (aiming) {
      const {r,c} = jetTarget;
      x = rugX + (c + .5) * cell;
      y = rugY + (r + .5) * cell;
      aimCross(r,c,repeat ? (t%1.3)/1.3 : 0);
    } else if (rinse) {
      const sweep = repeat ? u : .5;
      const start = rinseBubbles[0], end = rinseBubbles[1];
      x = rugX + rugSize * (start.u + (end.u-start.u)*sweep);
      y = rugY + rugSize * (start.v + .88*sweep*(1-sweep));
      ctx.beginPath();
      ctx.moveTo(rugX + rugSize * start.u, rugY + rugSize * start.v);
      ctx.quadraticCurveTo(rugX + rugSize*.5,rugY + rugSize*(start.v+.44),
        rugX + rugSize*end.u,rugY + rugSize*end.v);
      ctx.strokeStyle = '#ffffffdf';
      ctx.lineWidth = 3;
      ctx.setLineDash([4,7]);
      if (repeat || state.levelNum <= 3) ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const slot = slots[guide.slot];
      const p = state.tray[guide.slot];
      const r = Math.min(...guide.cells.map(pt => pt[0]));
      const c = Math.min(...guide.cells.map(pt => pt[1]));
      const targetX = rugX + (c + p.cols / 2) * cell;
      const targetY = rugY + (r + p.rows / 2) * cell;
      if (suggestion && repeat && t < .82) {
        drawToolTrail(slot.cx,slot.cy,targetX,targetY,t/.82,false);
      }
      if (suggestion && repeat) {
        splashRing(targetX,targetY,cell*1.45,(t-.73)/.62,'#ff9000','#fff473');
      }
      x = slot.cx + (targetX - slot.cx) * u;
      y = slot.cy + (targetY - slot.cy) * u;
      if (repeat && u > 0) {
        ctx.globalAlpha = .6 * Math.min(1, u * 5, Math.max(0, (2.3 - t) * 3));
        Tex.drawFoamPiece(ctx, p.cells, cell, x - p.cols * cell / 2, y - p.rows * cell / 2,
          { seed:p.seed, tint:currentSoapTint() });
      }
    }
    if (repeat && t < 2.3) {
      ctx.globalAlpha = Math.min(1, t * 6, (2.3 - t) * 4);
      ctx.translate(x,y);
      const scale = cell / 48;
      ctx.scale(scale,scale);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0,0,10 + 10 * (t % .6),0,Math.PI*2);
      ctx.stroke();
      ctx.rotate(-.32);
      ctx.shadowColor = '#12384d77';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#fffdf5';
      ctx.strokeStyle = '#194657';
      ctx.lineJoin = 'round';
      drawHand();
    }
    ctx.restore();
  }

  function render(nowSec) {
    const foamTime = reduceMotion.matches || previewMode ? null : foamClock;
    const { w, h, dpr, rugX, rugY, rugSize, cell, dockX, dockY, dockW, dockH, slots } = layout;

    ctx.save();

    // Keep the board and rectangular tool clip on physical pixels during a shake.
    const shakeX = screenShake > .2 ? Math.round((Math.random()*2-1)*screenShake*dpr) : 0;
    const shakeY = screenShake > .2 ? Math.round((Math.random()*2-1)*screenShake*dpr) : 0;
    ctx.setTransform(dpr,0,0,dpr,shakeX,shakeY);

    // 1. Sunlit stone wash patio background
    if (deckCanvas) ctx.drawImage(deckCanvas, 0, 0, w, h);

    // Subtle breezy dappled courtyard leaf shadows swaying gently in upper-left afternoon sun
    ctx.save();
    const sway = Math.sin(nowSec * 0.48) * 6;
    ctx.fillStyle = 'rgba(38, 28, 16, 0.048)';
    ctx.beginPath();
    ctx.ellipse(w * 0.14 + sway, rugY * 0.42 + sway * 0.4, 52, 18, -0.45, 0, Math.PI * 2);
    ctx.ellipse(w * 0.28 + sway * 0.8, rugY * 0.25 - sway * 0.3, 44, 14, -0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dynamic damp patio floor reflection around rug (grows subtly glossier as washing progresses!)
    const wetFloorAlpha = 0.16 + state.cleanRatio * 0.16 + (patioPuddles.length > 0 ? 0.08 : 0);
    const halo = ctx.createRadialGradient(
      rugX + rugSize * 0.5, rugY + rugSize * 0.5, rugSize * 0.38,
      rugX + rugSize * 0.5, rugY + rugSize * 0.5, rugSize * 0.74
    );
    halo.addColorStop(0, 'rgba(68, 118, 130, ' + wetFloorAlpha.toFixed(3) + ')');
    halo.addColorStop(0.68, 'rgba(92, 138, 150, ' + (wetFloorAlpha * 0.42).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(92, 138, 150, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(rugX - 44, rugY - 44, rugSize + 88, rugSize + 88);

    // Recessed brushed stainless-steel wash-bay drainage grates along right & bottom edges
    Tex.drawWashBayDrain(ctx, rugX, rugY, rugSize, rugSize, state.cleanRatio, currentFluidTheme(), patioPuddles.length > 0);

    // Patio muddy runoff puddles & Finale 4-edge under-rug water seepage (rendered UNDER rug & fringes!)
    for (let i = 0; i < patioPuddles.length; i++) {
      const pd = patioPuddles[i];
      if (pd.kind === 'finale') {
        ctx.save();
        if (pd.edge === 'right') {
          ctx.translate(rugX + rugSize, rugY + pd.pos * rugSize);
        } else if (pd.edge === 'left') {
          ctx.translate(rugX, rugY + pd.pos * rugSize);
          ctx.rotate(Math.PI);
        } else if (pd.edge === 'bottom') {
          ctx.translate(rugX + pd.pos * rugSize, rugY + rugSize);
          ctx.rotate(Math.PI * 0.5);
        } else {
          ctx.translate(rugX + pd.pos * rugSize, rugY);
          ctx.rotate(-Math.PI * 0.5);
        }
        Tex.drawFinaleRunoff(ctx, cell, pd, currentFluidTheme(), pd.clarity);
        ctx.restore();
        continue;
      }
      if (pd.type) continue;
      const t = pd.life / pd.maxLife;
      const spread = 0.75 + Math.min(1, pd.life * 2.5) * 0.45;
      const alpha = (1 - t) * 0.62;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pd.color;
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.rx * spread, pd.ry * spread, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (activeRugSwap) {
      // Phase 1 (0..0.46): Outgoing carpet rolls up right->left and exits off left edge!
      // Phase 3 (0.52..1.0): Incoming new dirty carpet unrolls cleanly from left->right onto the wash bay!
      const p = activeRugSwap.progress;
      const padScreen = (activeRugSwap.fringePad / TEX_SIZE) * rugSize;
      const fullH = rugSize + padScreen * 2;
      const topY = rugY - padScreen;

      const drawCarpetRollCylinder = function (rollCenterX, rollW, srcCanvas, flipMirror) {
        // Drop shadow cast by the heavy rolled carpet tube
        ctx.save();
        ctx.fillStyle = 'rgba(26, 18, 10, 0.34)';
        Tex.roundRect(ctx, rollCenterX - rollW * 0.35 + 6, rugY + 6, rollW * 1.15, rugSize, rollW * 0.4);
        ctx.fill();

        // Cylindrical rolled carpet tube (sample directly from roll strip so texture NEVER goes blank off-edge!)
        ctx.beginPath();
        Tex.roundRect(ctx, rollCenterX - rollW * 0.5, topY, rollW, fullH, rollW * 0.42);
        ctx.clip();
        const uFrac = Math.max(0.05, Math.min(0.85, (rollCenterX - rugX) / rugSize));
        const sx = Math.round(uFrac * (srcCanvas.width - 96));
        ctx.drawImage(srcCanvas, sx, 0, 96, srcCanvas.height, rollCenterX - rollW * 0.5, topY, rollW, fullH);

        // 3D cylindrical sunlit highlight + bottom crease shadow
        const cyl = ctx.createLinearGradient(rollCenterX - rollW * 0.5, 0, rollCenterX + rollW * 0.5, 0);
        cyl.addColorStop(0, 'rgba(22, 14, 8, 0.56)');
        cyl.addColorStop(0.28, 'rgba(255, 250, 238, 0.42)');
        cyl.addColorStop(0.55, 'rgba(255, 252, 244, 0.14)');
        cyl.addColorStop(0.84, 'rgba(22, 14, 8, 0.42)');
        cyl.addColorStop(1, 'rgba(18, 10, 5, 0.62)');
        ctx.fillStyle = cyl;
        ctx.fillRect(rollCenterX - rollW * 0.5, rugY, rollW, rugSize);
        ctx.restore();
      };

      if (p < 0.46) {
        const t = p / 0.46;
        const ease = t * t * (3 - 2 * t);
        const rollX = rugX + rugSize * (1 - ease * 1.18);
        const flatW = Math.max(0, rollX - rugX);
        const rollW = 14 + Math.min(1, ease * 1.3) * 32;
        if (flatW > 1) {
          ctx.save();
          ctx.fillStyle = 'rgba(42, 28, 16, 0.24)';
          Tex.roundRect(ctx, rugX + 4, rugY + 7, flatW, rugSize, 4);
          ctx.fill();
          ctx.beginPath();
          ctx.rect(rugX - 2, topY, flatW + 2, fullH);
          ctx.clip();
          ctx.drawImage(activeRugSwap.outCanvas, rugX, topY, rugSize, fullH);
          ctx.restore();
        }
        drawCarpetRollCylinder(rollX, rollW, activeRugSwap.outCanvas, true);
      } else if (p >= 0.52) {
        const t = (p - 0.52) / 0.48;
        const ease = 1 - Math.pow(1 - t, 2.6);
        const rollX = rugX + rugSize * ease;
        const flatW = Math.max(0, rollX - rugX);
        const rollW = 12 + (1 - ease) * 34;
        if (flatW > 1) {
          ctx.save();
          ctx.fillStyle = 'rgba(42, 28, 16, 0.26)';
          Tex.roundRect(ctx, rugX + 4, rugY + 7, flatW, rugSize, 4);
          ctx.fill();
          ctx.beginPath();
          ctx.rect(rugX - 2, topY, flatW + 2, fullH);
          ctx.clip();
          ctx.drawImage(activeRugSwap.inCanvas, rugX, topY, rugSize, fullH);
          ctx.restore();
        }
        if (ease < 0.985) {
          drawCarpetRollCylinder(rollX, rollW, activeRugSwap.inCanvas, false);
        }
      }
    } else if (activeFlip) {
      // True 3D perspective 180° heavy-carpet flip WITH top & bottom fringes moving together as ONE physical object!
      const p = activeFlip.progress;
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const theta = ease * Math.PI;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const showBack = cosT < 0;
      const srcCanvas = showBack ? activeFlip.toCanvas : activeFlip.fromCanvas;
      const scaleX = Math.max(0.018, Math.abs(cosT));
      const padScreen = (activeFlip.fringePad / TEX_SIZE) * rugSize;
      const fullH = rugSize + padScreen * 2;
      const centerX = rugX + rugSize * 0.5;
      const centerY = rugY + rugSize * 0.5;

      // 1. Dynamic separated ground shadow on patio stone (shrinks & shifts as rug lifts off floor!)
      ctx.save();
      const shW = rugSize * Math.max(0.14, scaleX);
      const shH = rugSize * (1 + sinT * 0.04);
      const shX = centerX - shW * 0.5 + 5 + sinT * 26;
      const shY = centerY - shH * 0.5 + 8 + sinT * 22;
      ctx.fillStyle = 'rgba(32, 20, 10, ' + (0.28 - sinT * 0.11).toFixed(3) + ')';
      Tex.roundRect(ctx, shX, shY, shW, shH, 6);
      ctx.fill();
      ctx.restore();

      // 2. 28-slice 3D perspective trapezoid + subtle heavy-wool fabric arch (includes top & bottom fringes!)
      const slices = 28;
      const srcSliceW = srcCanvas.width / slices;
      const liftY = -sinT * 16;

      ctx.save();
      for (let s = 0; s < slices; s++) {
        // u in [-0.5, +0.5] across the unflipped rug width
        const u0 = s / slices - 0.5;
        const u1 = (s + 1) / slices - 0.5;
        const uMid = (u0 + u1) * 0.5;

        // Horizontal projection along the 180° rotation
        const x0 = centerX + (showBack ? -u1 : u0) * rugSize * scaleX;
        const x1 = centerX + (showBack ? -u0 : u1) * rugSize * scaleX;
        const drawX = Math.min(x0, x1);
        const drawW = Math.max(1.2, Math.abs(x1 - x0) + 0.75);

        // True 3D foreshortening: edge lifting toward camera is closer (larger), opposite edge is farther (smaller)
        const depth = (showBack ? -uMid : uMid) * sinT;
        const persp = 1 + depth * 0.24;
        const sliceH = fullH * persp;
        const arch = (1 - 4 * uMid * uMid) * sinT * 10;
        const drawY = centerY + liftY - arch - sliceH * 0.5;

        const srcX = showBack ? (slices - 1 - s) * srcSliceW : s * srcSliceW;
        ctx.drawImage(srcCanvas, srcX, 0, srcSliceW + 0.5, srcCanvas.height, drawX, drawY, drawW, sliceH);

        // Directional sunlit 3D shading strictly over the solid rug body (keeps transparent fringe gaps 100% clean!)
        const bodyY = drawY + padScreen * persp;
        const bodyH = rugSize * persp;
        const shadeA = sinT * (0.28 - depth * 0.42);
        if (shadeA > 0.01) {
          ctx.fillStyle = 'rgba(24, 16, 8, ' + Math.min(0.45, shadeA).toFixed(3) + ')';
          ctx.fillRect(drawX, bodyY, drawW, bodyH);
        } else if (shadeA < -0.01) {
          ctx.fillStyle = 'rgba(255, 250, 236, ' + Math.min(0.24, -shadeA * 0.75).toFixed(3) + ')';
          ctx.fillRect(drawX, bodyY, drawW, bodyH);
        }
      }

      // Crisp woven carpet edge thickness when passing near 90° edge-on
      if (Math.abs(cosT) < 0.14) {
        const edgeA = 1 - Math.abs(cosT) / 0.14;
        const edgeH = rugSize * (1 + sinT * 0.04);
        ctx.fillStyle = 'rgba(214, 198, 174, ' + (edgeA * 0.92).toFixed(3) + ')';
        Tex.roundRect(ctx, centerX - 4, centerY + liftY - edgeH * 0.5, 8, edgeH, 3);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Rug physical drop shadow & dynamic fringes (hidden during 3D flip because they're baked into the flipping carpet!)
      ctx.fillStyle = 'rgba(42, 28, 16, 0.26)';
      Tex.roundRect(ctx, rugX + 4, rugY + 7, rugSize, rugSize, 4);
      ctx.fill();

      Tex.drawRugFringe(ctx, rugX, rugY, rugSize, rugSize, preset().rug, state.dirt, currentFluidTheme());

      // 2. Seamless heirloom rug + continuous extreme filth masks
      ctx.save();
      Tex.roundRect(ctx, rugX, rugY, rugSize, rugSize, 4);
      ctx.clip();

      ctx.drawImage(rugCanvas, rugX, rugY, rugSize, rugSize);
      if (workingSoakFilm) ctx.drawImage(workingSoakFilm, rugX, rugY, rugSize, rugSize);
      // Endgame Finale Rinse helper (>=85%): gentle pulsing aqua shimmer over remaining un-rinsed patches so corners are effortless to spot
      if (activeFinaleWash && !activeFinaleWash.finishing && activeFinaleWash.ratio >= 0.85) {
        const fw = activeFinaleWash;
        const N = fw.gridN;
        const subCell = rugSize / N;
        const hintStrength = Math.min(1, (fw.ratio - 0.85) / 0.08);
        const shimmer = 0.5 + 0.5 * Math.sin(nowSec * 5.2);
        const outerA = hintStrength * (0.14 + shimmer * 0.16);
        const innerA = hintStrength * (0.16 + shimmer * 0.20);
        ctx.save();
        ctx.fillStyle = 'rgba(38, 178, 198, ' + outerA.toFixed(3) + ')';
        ctx.beginPath();
        for (let r = 0; r < N; r++) {
          const cy = rugY + (r + 0.5) * subCell;
          for (let c = 0; c < N; c++) {
            if (fw.mask[r * N + c]) continue;
            const cx = rugX + (c + 0.5) * subCell;
            ctx.moveTo(cx + subCell * 0.78, cy);
            ctx.arc(cx, cy, subCell * 0.78, 0, Math.PI * 2);
          }
        }
        ctx.fill();
        ctx.fillStyle = 'rgba(225, 252, 255, ' + innerA.toFixed(3) + ')';
        ctx.beginPath();
        for (let r = 0; r < N; r++) {
          const cy = rugY + (r + 0.5) * subCell;
          for (let c = 0; c < N; c++) {
            if (fw.mask[r * N + c]) continue;
            const cx = rugX + (c + 0.5) * subCell;
            ctx.moveTo(cx + subCell * 0.42, cy);
            ctx.arc(cx, cy, subCell * 0.42, 0, Math.PI * 2);
          }
        }
        ctx.fill();
        ctx.restore();
      }
      ctx.drawImage(workingLightMud, rugX, rugY, rugSize, rugSize);
      ctx.drawImage(workingThickMud, rugX, rugY, rugSize, rugSize);

      drawDebrisLayer(ctx,rugX,rugY,cell,foamTime ?? 0);
      if (preset().goal === 'debris' && guideTime < 1.8 && !drag && !aiming &&
          !activeRugSwap && !activeFlip && !suggestion && !reduceMotion.matches) {
        for (const item of debrisMap.values()) {
          if (item.removed) continue;
          const cx = rugX + (item.c + .5) * cell;
          const cy = rugY + (item.r + .5) * cell;
          const pulse = Math.sin(guideTime * Math.PI / .9) ** 2;
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.strokeStyle = '#ffea85';
          ctx.shadowColor = '#ffc333';
          ctx.shadowBlur = 8;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * (.4 + pulse * .09), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Progressive warm sunlit radiance lifting the rug from bleak mud -> bright restored colors
      if (state.cleanRatio > 0.04) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(255, 249, 232, ' + (state.cleanRatio * 0.085).toFixed(3) + ')';
        ctx.fillRect(rugX, rugY, rugSize, rugSize);
        ctx.restore();
      }
    }

    // Silky diagonal sunlight sheen when a side finishes 100% spotless
    if (activeShineSweep && !activeFlip) {
      const sp = activeShineSweep.progress;
      const bandX = rugX - rugSize * 0.45 + sp * (rugSize * 1.9);
      ctx.save();
      ctx.beginPath();
      ctx.rect(rugX, rugY, rugSize, rugSize);
      ctx.clip();
      ctx.globalCompositeOperation = 'screen';
      const sg = ctx.createLinearGradient(bandX - rugSize * 0.24, rugY, bandX + rugSize * 0.24, rugY + rugSize * 0.55);
      const peakA = Math.sin(sp * Math.PI) * 0.55;
      sg.addColorStop(0, 'rgba(255, 252, 238, 0)');
      sg.addColorStop(0.45, 'rgba(255, 253, 242, ' + peakA.toFixed(3) + ')');
      sg.addColorStop(0.55, 'rgba(255, 253, 242, ' + peakA.toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(255, 252, 238, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(rugX, rugY, rugSize, rugSize);
      ctx.restore();
    }

    // Freshly uncovered cell reveal flash (makes newly clean rug pattern literally light up behind the blade!)
    if (!activeFlip && revealFlashes.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < revealFlashes.length; i++) {
        const rf = revealFlashes[i];
        const t = rf.life / rf.maxLife;
        const glow = Math.pow(1 - t, 1.5) * 0.62;
        const rx = rugX + rf.c * cell;
        const ry = rugY + rf.r * cell;
        const g = ctx.createRadialGradient(rx + cell * 0.5, ry + cell * 0.5, cell * 0.08, rx + cell * 0.5, ry + cell * 0.5, cell * 0.78);
        g.addColorStop(0, 'rgba(255, 253, 240, ' + glow.toFixed(3) + ')');
        g.addColorStop(0.6, 'rgba(220, 252, 255, ' + (glow * 0.45).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(rx - 4, ry - 4, cell + 8, cell + 8);
      }
      ctx.restore();
    }

    // Wet wool specular sheen fading gently behind freshly squeegeed corridors
    for (let i = 0; i < wetSheens.length; i++) {
      const ws = wetSheens[i];
      if (ws.stroke) {
        const row = ws.type === 'row';
        ctx.save();
        ctx.translate(rugX + (row ? 0 : (ws.index + 0.5) * cell), rugY + (row ? (ws.index + 0.5) * cell : 0));
        if (!row) ctx.rotate(Math.PI / 2);
        Tex.drawWetPile(ctx, cell, rugSize * Math.max(0, Math.min(1, ws.stroke.progress)),
          Math.min(1, (ws.maxLife - ws.life) / 0.85));
        ctx.restore();
        continue;
      }
      const t = ws.life / ws.maxLife;
      const alpha = (1 - t) * 0.32;
      ctx.save();
      ctx.globalAlpha = alpha;
      const grad = ws.type === 'row'
        ? ctx.createLinearGradient(rugX, 0, rugX + rugSize, 0)
        : ctx.createLinearGradient(0, rugY, 0, rugY + rugSize);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(235,252,255,0.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      if (ws.type === 'row') ctx.fillRect(rugX, rugY + ws.index * cell, rugSize, cell);
      else ctx.fillRect(rugX + ws.index * cell, rugY, cell, rugSize);
      ctx.restore();
    }

    // Subtle dual-tone 8x8 woven guide grid + corner crosshairs (hidden during flip, swap, and Finale Clear-Water Rinse!)
    if (!activeFlip && !activeRugSwap && !layout.rinsing && !activeFinaleWash) {
      const lineA = drag ? 0.44 : 0.20;
      ctx.save();
      ctx.lineWidth = 1;
      // Soft dark shadow pass
      ctx.strokeStyle = 'rgba(16, 10, 6, ' + (lineA * 1.15) + ')';
      ctx.beginPath();
      for (let i = 1; i < GRID; i++) {
        const px = Math.round(rugX + i * cell) + 0.5;
        const py = Math.round(rugY + i * cell) + 0.5;
        ctx.moveTo(px + 1, rugY); ctx.lineTo(px + 1, rugY + rugSize);
        ctx.moveTo(rugX, py + 1); ctx.lineTo(rugX + rugSize, py + 1);
      }
      ctx.stroke();

      // Warm cream woven highlight pass
      ctx.strokeStyle = 'rgba(255, 250, 238, ' + lineA + ')';
      ctx.beginPath();
      for (let i = 1; i < GRID; i++) {
        const px = Math.round(rugX + i * cell) + 0.5;
        const py = Math.round(rugY + i * cell) + 0.5;
        ctx.moveTo(px, rugY); ctx.lineTo(px, rugY + rugSize);
        ctx.moveTo(rugX, py); ctx.lineTo(rugX + rugSize, py);
      }
      ctx.stroke();

      // Crisp small corner '+' woven ticks at every interior intersection so 8x8 slots are effortless to judge
      const arm = 4.5;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(255, 252, 242, ' + (drag ? 0.62 : 0.42) + ')';
      ctx.beginPath();
      for (let r = 1; r < GRID; r++) {
        for (let c = 1; c < GRID; c++) {
          const ix = rugX + c * cell;
          const iy = rugY + r * cell;
          ctx.moveTo(ix - arm, iy); ctx.lineTo(ix + arm, iy);
          ctx.moveTo(ix, iy - arm); ctx.lineTo(ix, iy + arm);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    const tutorialBusy = activeWipes.length || queuedWipes.length || activeRotaryRelays.length ||
      activeWashers.length || activeFlip || activeFinalRinse || activeRugSwap || trayEffect;
    const guide = suggestion || (!tutorialBusy && lesson);
    if (!pilot && guide && (!drag || lesson) && !aiming && !activeFlip && !activeRugSwap && !activeFinalRinse && !activeFinaleWash && !state.completed) {
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = suggestion ? '#fff027' : '#fff9b0';
      if (suggestion) {
        ctx.shadowColor = '#ffa900';
        ctx.shadowBlur = cell*.2;
        ctx.lineDashOffset = reduceMotion.matches ? 0 : -guideTime*22;
      }
      ctx.fillStyle = 'rgba(130,250,248,' + (0.30 + Math.sin(nowSec * 4) * 0.10) + ')';
      ctx.setLineDash([6, 4]);
      for (const [r,c] of guide.cells) {
        Tex.roundRect(ctx, rugX + c * cell + 2, rugY + r * cell + 2, cell - 4, cell - 4, 7);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Drag landing preview + Pre-Clear Anticipation shimmer & fizz!
    let previewClearRows = null;
    let previewClearCols = null;
    if (drag && drag.eval && drag.eval.valid) {
      const ev = drag.eval;
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 10);
      if (ev.clearCount > 0) {
        previewClearRows = new Set(ev.clearedRows);
        previewClearCols = new Set(ev.clearedCols);
        const isPower = ev.specialTool === 'rotary' || ev.specialTool === 'washer';
        ctx.save();
        for (let i = 0; i < ev.clearedRows.length; i++) {
          const ry = rugY + ev.clearedRows[i] * cell;
          const shimmerPos = ((nowSec * 1.4 + i * 0.25) % 1);
          const grad = ctx.createLinearGradient(rugX, ry, rugX + rugSize, ry);
          grad.addColorStop(0, isPower ? 'rgba(255, 224, 130, 0.22)' : 'rgba(130, 232, 244, 0.20)');
          grad.addColorStop(Math.max(0.05, Math.min(0.95, shimmerPos)), isPower ? 'rgba(255, 248, 200, 0.62)' : 'rgba(240, 253, 255, 0.58)');
          grad.addColorStop(1, isPower ? 'rgba(255, 224, 130, 0.22)' : 'rgba(130, 232, 244, 0.20)');
          ctx.fillStyle = grad;
          ctx.fillRect(rugX, ry + 2, rugSize, cell - 4);
          ctx.strokeStyle = isPower ? 'rgba(255, 214, 102, ' + (0.65 + pulse * 0.3) + ')' : 'rgba(128, 234, 246, ' + (0.60 + pulse * 0.3) + ')';
          ctx.lineWidth = 2;
          ctx.strokeRect(rugX + 1, ry + 2, rugSize - 2, cell - 4);
        }
        for (let i = 0; i < ev.clearedCols.length; i++) {
          const cx = rugX + ev.clearedCols[i] * cell;
          const shimmerPos = ((nowSec * 1.4 + i * 0.25) % 1);
          const grad = ctx.createLinearGradient(cx, rugY, cx, rugY + rugSize);
          grad.addColorStop(0, isPower ? 'rgba(255, 224, 130, 0.22)' : 'rgba(130, 232, 244, 0.20)');
          grad.addColorStop(Math.max(0.05, Math.min(0.95, shimmerPos)), isPower ? 'rgba(255, 248, 200, 0.62)' : 'rgba(240, 253, 255, 0.58)');
          grad.addColorStop(1, isPower ? 'rgba(255, 224, 130, 0.22)' : 'rgba(130, 232, 244, 0.20)');
          ctx.fillStyle = grad;
          ctx.fillRect(cx + 2, rugY, cell - 4, rugSize);
          ctx.strokeStyle = isPower ? 'rgba(255, 214, 102, ' + (0.65 + pulse * 0.3) + ')' : 'rgba(128, 234, 246, ' + (0.60 + pulse * 0.3) + ')';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx + 2, rugY + 1, cell - 4, rugSize - 2);
        }
        ctx.restore();
      }
      for (let i = 0; i < ev.cells.length; i++) {
        const cx = rugX + (ev.cells[i][1] + 0.5) * cell;
        const cy = rugY + (ev.cells[i][0] + 0.5) * cell;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ev.clearCount > 0 ? 'rgba(255, 244, 186, 0.95)' : 'rgba(130, 224, 236, 0.9)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }

    // Expanding soft soapy wet-ring ripples on every placement
    if (!activeFlip && placeRipples.length > 0) {
      ctx.save();
      for (let i = 0; i < placeRipples.length; i++) {
        const rp = placeRipples[i];
        const t = rp.life / rp.maxLife;
        const r = cell * 0.25 + (1 - Math.pow(1 - t, 2)) * (rp.maxR - cell * 0.25);
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + ((1 - t) * 0.55).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1, (1 - t) * 3.2);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function flattenFoamGroups(groups) {
      const seen = {};
      const list = [];
      for (let g = 0; g < groups.length; g++) {
        const cells = groups[g].cells;
        for (let k = 0; k < cells.length; k++) {
          const key = cells[k][0] + ',' + cells[k][1];
          if (!seen[key]) { seen[key] = true; list.push(cells[k]); }
        }
      }
      return list;
    }

    // Placed foam clouds: merge ALL settled adjacent pieces across the entire board into ONE continuous seamless foam blanket!
    if (!activeFlip && !activeRugSwap) {
      const foamGroups = getPlacedFoamGroups();
      const settledCells = [];
      const bouncingGroups = [];
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 12);

      foamGroups.forEach(function (grp) {
        if (placeAnims.has(grp.pieceId)) {
          bouncingGroups.push(grp);
        } else {
          for (let i = 0; i < grp.cells.length; i++) settledCells.push(grp.cells[i]);
        }
      });

      if (settledCells.length > 0) {
        Tex.drawFoamPiece(ctx, settledCells, cell, rugX, rugY, { seed: boardFoamSeed, boardLocked: true, foamTime, tint: currentSoapTint() });
      }

      // Draw any piece currently in its brief 0.25s landing bounce on top; the instant it settles it fuses seamlessly!
      for (let i = 0; i < bouncingGroups.length; i++) {
        const grp = bouncingGroups[i];
        const anim = placeAnims.get(grp.pieceId);
        const p = anim.life / anim.duration;
        const bounce = Math.sin(p * Math.PI * 2.5) * Math.pow(1 - p, 1.2) * 0.20;
        Tex.drawFoamPiece(ctx, grp.cells, cell, rugX, rugY, {
          seed: boardFoamSeed, boardLocked: true, foamTime, tint: currentSoapTint(), scaleX: 1 + bounce, scaleY: 1 - bounce
        });
      }

      // Subtle pre-clear pulse highlight on foam rows/cols about to clear while hovering
      if (previewClearRows && settledCells.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.08 + pulse * 0.12).toFixed(3) + ')';
        previewClearRows.forEach(function (r) { ctx.fillRect(rugX, rugY + r * cell, rugSize, cell); });
        previewClearCols.forEach(function (c) { ctx.fillRect(rugX + c * cell, rugY, cell, rugSize); });
        ctx.restore();
      }
    }

    // Keep cleared-row foam seamlessly fused while 2A Rotary Scrubber glides in & spins!
    for (let i = 0; i < activeRotaryRelays.length; i++) {
      const rr = activeRotaryRelays[i];
      if (rr.relayFired) continue;
      ctx.save();
      if (rr.erasedRadius > 0) {
        const cx = rugX + (rr.c + 0.5) * cell;
        const cy = rugY + (rr.r + 0.5) * cell;
        const cutR = (rr.erasedRadius / TEX_SIZE) * rugSize * 0.92;
        ctx.beginPath();
        ctx.rect(rugX, rugY, rugSize, rugSize);
        ctx.arc(cx, cy, cutR, 0, Math.PI * 2, true);
        ctx.clip('evenodd');
      }
      const merged = rr.originalFoam ? flattenFoamGroups(rr.originalFoam) : (rr.foamSnapshot || []);
      if (merged.length > 0) Tex.drawFoamPiece(ctx, merged, cell, rugX, rugY, { seed: boardFoamSeed, boardLocked: true, foamTime, tint: currentSoapTint() });
      ctx.restore();
    }

    // Keep queued multi-line wipes' foam seamlessly fused until the single squeegee arrives!
    for (let i = 0; i < queuedWipes.length; i++) {
      const qw = queuedWipes[i];
      if (!qw.foamCells || qw.foamCells.length === 0) continue;
      ctx.save();
      ctx.beginPath();
      if (qw.type === 'row') ctx.rect(rugX, rugY + qw.index * cell - 10, rugSize, cell + 20);
      else ctx.rect(rugX + qw.index * cell - 10, rugY, cell + 20, rugSize);
      ctx.clip();
      const merged = qw.merged ??= qw.originalFoam?.length ? flattenFoamGroups(qw.originalFoam) : qw.foamCells;
      Tex.drawFoamPiece(ctx, merged, cell, rugX, rugY, { seed: boardFoamSeed, boardLocked: true, foamTime, tint: currentSoapTint() });
      ctx.restore();
    }

    // Live blade-clipped foam ahead of active squeegees (ONE unbroken merged foam blanket shoved pixel-by-pixel!)
    for (let i = 0; i < activeWipes.length; i++) {
      const w = activeWipes[i];
      if (!w.foamCells?.length || w.progress*rugSize >= rugSize+10) continue;
      ctx.save();
      ctx.beginPath();
      if (w.type === 'row') {
        const bladeX = rugX + w.progress * rugSize;
        ctx.rect(bladeX, rugY + w.index * cell - 10, Math.max(0, rugX + rugSize - bladeX + 10), cell + 20);
      } else {
        const bladeY = rugY + w.progress * rugSize;
        ctx.rect(rugX + w.index * cell - 10, bladeY, cell + 20, Math.max(0, rugY + rugSize - bladeY + 10));
      }
      ctx.clip();
      const merged = w.merged ??= w.originalFoam?.length ? flattenFoamGroups(w.originalFoam) : w.foamCells;
      Tex.drawFoamPiece(ctx, merged, cell, rugX, rugY, { seed: boardFoamSeed, boardLocked: true, foamTime, tint: currentSoapTint() });
      ctx.restore();
    }

    // Keep Power Washer foam seamlessly fused ahead of sweeping fan jet!
    for (let i = 0; i < activeWashers.length; i++) {
      const pw = activeWashers[i];
      if (pw.jet) {
        drawCrossFoam(pw);
        continue;
      }
      ctx.save();
      ctx.beginPath();
      if (pw.axis === 'col') {
        const cutY = rugY + pw.sweepFrac * rugSize;
        ctx.rect(rugX, cutY, rugSize, Math.max(0, rugY + rugSize - cutY));
      } else {
        const cutX = rugX + pw.sweepFrac * rugSize;
        ctx.rect(cutX, rugY, Math.max(0, rugX + rugSize - cutX), rugSize);
      }
      ctx.clip();
      const merged = (pw.originalFoam && pw.originalFoam.length > 0) ? flattenFoamGroups(pw.originalFoam) : (pw.foamSnapshot || []);
      if (merged.length > 0) Tex.drawFoamPiece(ctx, merged, cell, rugX, rugY, { seed: boardFoamSeed, boardLocked: true, foamTime, tint: currentSoapTint() });
      ctx.restore();
    }

    // Keep remaining foam seamlessly fused ahead of Grand Final Rinse squeegee!
    if (activeFinalRinse && activeFinalRinse.remainingFoam && activeFinalRinse.remainingFoam.length > 0) {
      const bladeY = rugY + activeFinalRinse.progress * rugSize;
      ctx.save();
      ctx.beginPath();
      ctx.rect(rugX, bladeY, rugSize, Math.max(0, rugY + rugSize - bladeY));
      ctx.clip();
      const merged = flattenFoamGroups(activeFinalRinse.remainingFoam);
      if (merged.length > 0) Tex.drawFoamPiece(ctx, merged, cell, rugX, rugY, { seed: boardFoamSeed, boardLocked: true, foamTime, tint: currentSoapTint() });
      ctx.restore();
    }

    if (!activeFlip && !activeRugSwap) ctx.restore(); // unclip rug

    // 2026-12-04：溢水覆盖流苏再流进地砖，先于操作者绘制，保留连续的出水边界。
    for (const pool of patioPuddles) {
      if (!pool.type) continue;
      const row = pool.type === 'row';
      ctx.save();
      ctx.translate(rugX + (row ? rugSize : (pool.index + 0.5) * cell),
        rugY + (row ? (pool.index + 0.5) * cell : rugSize));
      if (!row) ctx.rotate(Math.PI / 2);
      Tex.drawRunoff(ctx, cell, pool, currentFluidTheme(), Math.max(0, Math.min(1, (state.cleanRatio - 0.50) / 0.42)));
      ctx.restore();
    }

    // 3. Human-Anchored 3D Tools (rendered OUTSIDE rug clip so tapered poles & shadows extend naturally off-screen!)
    // Active Squeegees with human standing pivot, drop-in press, whip-off lift & growing slurry wave
    for (let i = 0; i < activeWipes.length; i++) {
      const w = activeWipes[i];
      if (w.segments) {
        const row = w.type === 'row';
        ctx.save();
        // Clip only the tray side. The other three sides are already canvas edges.
        ctx.setTransform(1,0,0,1,0,0);
        ctx.beginPath();
        ctx.rect(0,0,canvas.width,Math.floor(dockY*dpr)+shakeY);
        ctx.clip();
        ctx.setTransform(dpr,0,0,dpr,shakeX,shakeY);
        const toolPosition = (w.toolProgress ?? w.progress) * rugSize;
        ctx.translate(rugX + (row ? toolPosition : (w.index + 0.5) * cell),
          rugY + (row ? (w.index + 0.5) * cell : toolPosition));
        if (!row) ctx.rotate(Math.PI / 2);
        Tex.drawWorkingSqueegee(ctx, cell, w, currentMudTint(), (rugSize * 1.07 + (row ? rugX : rugY)) / cell, currentFluidTheme());
        ctx.restore();
        continue;
      }
      const mudLoad = 0.22 + Math.min(1, w.progress) * 0.95;
      // Drop-in press (0..0.12) & whip-off lift (0.88..1.0)
      let liftZ = 0;
      if (w.rawProgress < 0.12) liftZ = 1 - w.rawProgress / 0.12;
      else if (w.rawProgress > 0.88) liftZ = (w.rawProgress - 0.88) / 0.12;

      if (w.type === 'row') {
        const bx = rugX + w.progress * rugSize;
        const by = rugY + (w.index + 0.5) * cell;
        // Rigid pole translates smoothly with blade + subtle natural arm angle tilt (150° -> 141°)
        const poleAngle = 2.62 - w.progress * 0.15;
        Tex.drawSqueegee(ctx, bx, by, cell * 1.22, 'horizontal', w.progress, mudLoad, currentMudTint(), poleAngle, 0, liftZ);
      } else {
        const bx = rugX + (w.index + 0.5) * cell;
        const by = rugY + w.progress * rugSize;
        // Rigid pole translates downward with subtle natural arm angle tilt
        const poleAngle = -1.26 - w.progress * 0.14;
        Tex.drawSqueegee(ctx, bx, by, cell * 1.22, 'vertical', w.progress, mudLoad, currentMudTint(), poleAngle, 0, liftZ);
      }
    }

    // 2A: Long-Handle Rotary Scrubber (smooth unhurried off-screen glide-in with alpha + descent -> figure-8 spin -> smooth glide-out!)
    for (let i = 0; i < activeRotaryRelays.length; i++) {
      const rr = activeRotaryRelays[i];
      const targetX = rugX + (rr.c + 0.5) * cell;
      const targetY = rugY + (rr.r + 0.5) * cell;
      const offX = w + 150;
      const offY = targetY + 185;
      const handX = w + 90;
      const handY = Math.min(h + 40, targetY + 235);

      let sx = targetX, sy = targetY, liftZ = 0, alpha = 1;
      if (rr.time < rr.slideInEnd) {
        const t = rr.time / rr.slideInEnd;
        const k = 1 - Math.pow(1 - t, 3);
        sx = offX + (targetX - offX) * k;
        sy = offY + (targetY - offY) * k;
        liftZ = (1 - k) * 0.95;
        alpha = Math.min(1, t * 2.2);
      } else if (rr.time > rr.spinEnd) {
        const t = (rr.time - rr.spinEnd) / (rr.totalDur - rr.spinEnd);
        const k = t * t * (3 - 2 * t);
        sx = targetX + (offX - targetX) * k;
        sy = targetY + (offY - targetY) * k;
        liftZ = k * 0.85;
        alpha = Math.max(0, 1 - Math.max(0, t - 0.55) / 0.45);
      } else {
        const st = (rr.time - rr.slideInEnd) * 14;
        sx += Math.sin(st) * cell * 0.22;
        sy += Math.sin(st * 2) * cell * 0.12;
      }
      Tex.drawLongHandleScrubber(ctx, sx, sy, cell * 0.96, rr.time * 28, handX, handY, liftZ, alpha);
    }

    // Draw the tool at the same sweep front used for mud and foam clipping.
    for (let i = 0; i < activeWashers.length; i++) {
      const pw = activeWashers[i];
      const rp = pw.rawProgress;
      if (pw.jet) {
        drawCrossJet(pw.jet,rp);
        continue;
      }
      let enterK = 1, alpha = 1;
      if (rp < 0.14) {
        enterK = 1 - Math.pow(1 - rp / 0.14, 2);
        alpha = Math.min(1, rp / 0.10);
      } else if (rp > 0.86) {
        const outT = (rp - 0.86) / 0.14;
        enterK = 1 - outT * outT;
        alpha = Math.max(0, 1 - outT * 1.15);
      }

      if (pw.dual) {
        const row = pw.axis === 'row';
        const lanes = row ? pw.clearedRows : pw.clearedCols;
        for (let j=0; j<2; j++) {
          const sign = j ? 1 : -1;
          const along = pw.sweepFrac * rugSize + (rp < .5 ? -1 : 1) * (1-enterK) * 2*cell;
          const across = (lanes[j]+.5+sign*.13)*cell;
          const x = rugX + (row ? along : across);
          const y = rugY + (row ? across : along);
          Tex.drawLongHandleScrubber(ctx,x,y,cell*.61,sign*rp*46,
            row ? x - cell*3 : x + sign*cell*5, row ? y + sign*cell*5 : y - cell*3, 1-enterK, alpha);
        }
        continue;
      }
      let targetX, targetY, handX, handY, sweepSpan;
      if (pw.axis === 'col') {
        const avgC = pw.clearedCols.reduce(function (a, b) { return a + b; }, 0) / pw.clearedCols.length;
        sweepSpan = Math.max(cell * 1.8, cell * (pw.clearedCols.length + 0.5));
        targetX = rugX + (avgC + 0.5) * cell;
        targetY = rugY + pw.sweepFrac * rugSize;
        handX = w + 65 + (1 - enterK) * 140;
        handY = targetY + 115;
      } else {
        const avgR = pw.clearedRows.length > 0
          ? pw.clearedRows.reduce(function (a, b) { return a + b; }, 0) / pw.clearedRows.length
          : pw.centers[0].r;
        sweepSpan = Math.max(cell * 1.85, cell * (pw.clearedRows.length + 0.5));
        targetX = rugX + pw.sweepFrac * rugSize;
        targetY = rugY + (avgR + 0.5) * cell;
        handX = rugX + rugSize * 0.22 + pw.sweepFrac * 55;
        handY = h + 65 + (1 - enterK) * 140;
      }
      Tex.drawPowerWasherJet(ctx, handX, handY, targetX, targetY, sweepSpan, nowSec, alpha);
    }

    if (impact) Tex.drawImpact(ctx, rugX + impact.x*cell, rugY + impact.y*cell, cell, impact);

    // Grand Final Rinse Squeegee (clipped cleanly to playfield, smooth press -> sweep -> lift-out!)
    if (activeFinalRinse) {
      const rp = activeFinalRinse.rawProgress;
      let liftZ = 0, alpha = 1;
      if (rp < 0.10) {
        liftZ = 1 - rp / 0.10;
        alpha = Math.min(1, rp / 0.08);
      } else if (rp > 0.88) {
        const outT = (rp - 0.88) / 0.12;
        liftZ = outT;
        alpha = Math.max(0, 1 - outT);
      }
      const sy = rugY + activeFinalRinse.progress * rugSize;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, layout.w, dockY);
      ctx.clip();
      ctx.globalAlpha = alpha;
      Tex.drawSqueegee(ctx, rugX + rugSize * 0.5, sy, rugSize * 1.04, 'grand', activeFinalRinse.progress, 0.35 + activeFinalRinse.progress * 0.7, currentMudTint(), -Math.PI * 0.5, 0, liftZ);
      ctx.restore();
    }

    if (activeFinaleWash) {
      Tex.drawRinse(ctx,layout,activeFinaleWash,reduceMotion.matches ? 0 : nowSec);
    }

    // 4. Frosted ceramic bottom soap tray dock (cleanly hidden during Bonus Finale Clear-Water Rinse!)
    if (!layout.rinsing && !activeFinaleWash) {
      ctx.save();
      ctx.fillStyle = 'rgba(42, 30, 18, 0.14)';
      const trayScale = Math.max(.72, Math.min(slots[0].w, slots[0].h) / 120);
      Tex.roundRect(ctx, dockX + 2 * trayScale, dockY + 5 * trayScale, dockW, dockH, 24 * trayScale);
      ctx.fill();

      const dockGrad = ctx.createLinearGradient(0, dockY, 0, dockY + dockH);
      dockGrad.addColorStop(0, 'rgba(246, 240, 255, 0.98)');
      dockGrad.addColorStop(1, 'rgba(203, 184, 248, 0.98)');
      ctx.fillStyle = dockGrad;
      Tex.roundRect(ctx, dockX, dockY, dockW, dockH, 24 * trayScale);
      ctx.fill();
      ctx.strokeStyle = state.side === 'back' ? 'rgba(222, 178, 96, 0.95)' : 'rgba(218, 200, 174, 0.95)';
      ctx.lineWidth = 2 * trayScale;
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const sl = slots[i];
        ctx.fillStyle = 'rgba(84, 35, 148, 0.18)';
        Tex.roundRect(ctx, sl.cx - sl.w * 0.41, sl.cy - sl.h * 0.38, sl.w * 0.82, sl.h * 0.76, 16 * trayScale);
        ctx.fill();
      }
      ctx.restore();

      // Draw tray foam clouds (auto-scale giant back-side pieces cleanly inside their well!)
      for (let i = 0; i < 3; i++) {
        const t = trayEffect ? Math.min(1, trayEffect.age / trayDuration) : 1;
        if (trayEffect && (!trayEffect.rotate || state.tray[i] !== trayEffect.previous[i])) {
          drawTraySplash(slots[i],t,trayEffect.rotate);
        }
        const swapping = trayEffect && !trayEffect.rotate;
        const piece = swapping && t < .5 ? trayEffect.previous[i] : state.tray[i];
        if (!piece || drag?.slotIdx === i || returning?.slotIdx === i) continue;
        const sl = slots[i];
        if (!pilot && guide && !aiming && guide.slot === i) {
          ctx.save();
          ctx.strokeStyle = suggestion ? '#ffa500' : '#067781';
          ctx.lineWidth = 3 * trayScale;
          Tex.roundRect(ctx, sl.cx - sl.w * .44, sl.cy - sl.h * .41, sl.w * .88, sl.h * .82, 17 * trayScale);
          ctx.stroke();
          ctx.restore();
        }
        const maxWellW = sl.w * 0.72;
        const maxWellH = sl.h * 0.66;
        const trayCell = Math.min(cell * 0.72, maxWellW / piece.cols, maxWellH / piece.rows);
        ctx.save();
        ctx.translate(sl.cx, sl.cy);
        if (trayEffect?.rotate && piece !== trayEffect.previous[i]) {
          const eased = t * t * (3 - 2 * t);
          const oldCell = Math.min(cell * .72, maxWellW / piece.rows, maxWellH / piece.cols);
          const scale = (1 + (oldCell / trayCell - 1) * (1 - eased)) * (1 - .2 * Math.sin(t * Math.PI));
          ctx.rotate((eased - 1) * Math.PI / 2);
          ctx.scale(scale, scale);
        } else if (swapping) {
          const scale = Math.sin(Math.abs(t - .5) * Math.PI);
          ctx.translate(0,(1-scale)*sl.h*(t < .5 ? -.28 : .28));
          ctx.rotate((1-scale)*(t < .5 ? -.65 : .65));
          ctx.globalAlpha = scale;
          ctx.scale(scale, scale);
        }
        Tex.drawFoamPiece(ctx, piece.cells, trayCell, -piece.cols * trayCell / 2,
          -piece.rows * trayCell / 2, { seed:piece.seed, foamTime, tint:currentSoapTint() });
        ctx.restore();
      }
    }

    if (returning) {
      const {piece,slotIdx,pieceCx,pieceCy,age} = returning;
      const slot = slots[slotIdx];
      const t = age / (returning.rewind ? rewindDuration : .32);
      const u = returning.rewind ? t*t*(3-2*t) : 1 - (1-t)**2 * (1 - 1.65*t);
      if (returning.rewind) {
        splashRing(pieceCx,pieceCy,cell*1.56,t*1.8,'#ec1a84','#ffb1ff');
        drawToolTrail(pieceCx,pieceCy,slot.cx,slot.cy,Math.min(1,u),true);
        splashRing(slot.cx,slot.cy,cell*1.51,(t-.46)/.54,'#ef1383','#ffbcf3');
      }
      const x = pieceCx + (slot.cx - pieceCx)*u;
      const y = pieceCy + (slot.cy - pieceCy)*u - cell * .65 * Math.sin(t*Math.PI);
      const scale = Math.min(.72,slot.w*.72/(piece.cols*cell),slot.h*.66/(piece.rows*cell));
      Tex.drawFoamPiece(ctx,piece.cells,cell,x-piece.cols*cell/2,y-piece.rows*cell/2,
        { seed:piece.seed, foamTime, tint:currentSoapTint(), scale:1+(scale-1)*u });
    }

    // Active dragged foam cloud
    if (drag) {
      const p = drag.piece;
      const ox = drag.pieceCx - (p.cols * cell) * 0.5;
      const oy = drag.pieceCy - (p.rows * cell) * 0.5;
      Tex.drawFoamPiece(ctx, p.cells, cell, ox, oy, { seed: p.seed, foamTime, tint: currentSoapTint(), scale: drag.scale ?? 1.06, alpha: 0.96 });
    }

    // Flying stubborn debris flung off the rug in a physical arc!
    for (let i = 0; i < flyingDebris.length; i++) {
      const fd = flyingDebris[i];
      const t = fd.life / fd.maxLife;
      const lift = Math.sin(t * Math.PI);
      const alpha = t < 0.72 ? 1 : (1 - t) / 0.28;
      Tex.drawDebrisItem(ctx, fd.kind, fd.x, fd.y, fd.size, fd.rot, alpha, lift);
    }

    // Particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const t = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      if (p.kind === 'sparkle') {
        ctx.translate(p.x, p.y);
        ctx.fillStyle = '#fff9d6';
        const r = p.size * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.quadraticCurveTo(0, 0, 0, r);
        ctx.quadraticCurveTo(0, 0, -r, 0);
        ctx.quadraticCurveTo(0, 0, 0, -r);
        ctx.fill();
      } else if (p.kind === 'ring') {
        splashRing(p.x,p.y,p.size*1.16,t,'#00c8ff','#9affef');
      } else if (p.kind === 'soapy') {
        const r = p.size*(1-t*.55);
        ctx.drawImage(Tex.bubbleSprite(),p.x-r,p.y-r,r*2,r*2);
      } else if (p.kind === 'muddrop') {
        ctx.fillStyle = currentMudTint();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.78, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f2fbff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (!drag && !activeFlip && !activeRugSwap && !activeFinalRinse) {
      if (clearBurst && !aiming && !reduceMotion.matches) drawClearBurst(clearBurst);
      if (!pilot && !returning) drawGesture(guide);
    }
    if (pilot && drag) {
      ctx.save();
      ctx.translate(drag.pieceCx,drag.pieceCy + cell * .48);
      ctx.scale(cell / 48,cell / 48);
      ctx.rotate(-.32);
      ctx.fillStyle = '#fffdf5';
      ctx.strokeStyle = '#194657';
      ctx.lineWidth = 3;
      drawHand();
      ctx.restore();
    }

    ctx.restore();
    publish(canvas);
  }

  function frame(ts) {
    if (!home.hidden) {
      if (!document.hidden) lobby.animateSuds(ts, reduceMotion.matches);
      return;
    }
    if (!playing) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (blocked()) {
      if (pilot && !ranks.hidden && !ranks.hasAttribute('data-closing') &&
          (pilot.result += dt) >= 2.9) {
        pilot.result = 0;
        closeLeaderboard();
      }
      if (pilot && !modalEl.hidden && !modalEl.hasAttribute('data-closing') &&
          (pilot.result += dt * autoPlaySpeed) >= 2.8) {
        const id = nextLevel();
        if (!id) return stopPilot();
        pilot.result = pilot.rinse = 0;
        pilot.wait = 1.25;
        dialogs.close(modalEl, () => transitionToLevel(id));
      }
      return;
    }
    step(dt, ts / 1000);
    // Resolve the last placement visually before covering the board. A front
    // cleared on the last move still flips first so a revive starts on the back.
    if (Engine.outOfMoves(state) && !activeFlip && !activeRugSwap && !delayed &&
        !activeWipes.length && !queuedWipes.length && !activeRotaryRelays.length && !activeWashers.length) {
      failDelay += dt;
      if (failDelay >= .36) showFailureModal();
    }
    if (pilot && !blocked()) playStep(dt * autoPlaySpeed);
    render(ts / 1000);
  }

  function boot() {
    if (signal.aborted) return;
    if (!previewMode && typeof window.createImageBitmap === 'function') {
      const back = profile.run?.state.side === 'back';
      Tex.warmSqueegee(back ? 'back' : Engine.PRESETS[lobby.selectedLevel()].dirtTheme);
    }
    lobby.loaded();
    find('debug-toggle').disabled = false;
    if (!previewMode) return;
    const initPreset = previewMode === 'washer' ? 'wine' : previewMode && previewMode.startsWith('moss')
      ? 'moss'
      : (previewMode && previewMode.startsWith('wine') ? 'wine' : 'persian');
    startNewGame(initPreset);

    if (previewMode === 'sweep' || previewMode === 'moss-sweep' || previewMode === 'wine-sweep') {
      // Stage the same single-line clear even on levels without the tutorial opening.
      if (initPreset !== 'persian') {
        const opening = Engine.createGameState('persian', {seed:11});
        state.tray[0] = opening.tray[0];
        state.board[2] = opening.board[2];
      }
      const origFoam = Array.from(getPlacedFoamGroups().values());
      origFoam.push({ cells: [[2,2],[2,3],[2,4]], seed: 11 });
      const res = Engine.applyPlacement(state, 0, 2, 2);
      if (res.valid) {
        updateHud();
        triggerMoveAnimations(res, 'p_1', origFoam);
        step(0.74, 1);
        render(1);
      }
    } else if (previewMode === 'runoff') {
      const origFoam = Array.from(getPlacedFoamGroups().values());
      origFoam.push({ cells: [[2,2],[2,3],[2,4]], seed: 11 });
      const res = Engine.applyPlacement(state, 0, 2, 2);
      if (res.valid) {
        updateHud();
        triggerMoveAnimations(res, 'p_1', origFoam);
        const edgeTime = activeWipes[0].pushEnd + .08;
        for (let t = 0; t < edgeTime; t += .05) step(Math.min(.05, edgeTime - t), 1 + t);
        render(2.1);
      }
    } else if (previewMode === 'rotary') {
      for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) state.board[r][c] = null;
      for (let c = 0; c < GRID; c++) if (c !== 3) state.board[4][c] = { pieceId: 'r4', seed: 301, placedAt: 1 };
      for (let r = 0; r < GRID; r++) if (r !== 4) state.board[r][3] = { pieceId: 'c3', seed: 401, placedAt: 1 };
      state.tray[0] = { uid: 'p_prev', shapeId: 'dot1', cells: [[0, 0]], rows: 1, cols: 1, seed: 55 };
      const origFoam = Array.from(getPlacedFoamGroups().values());
      origFoam.push({ cells: [[4, 3]], seed: 55 });
      const res = Engine.applyPlacement(state, 0, 4, 3);
      if (res.valid) {
        updateHud();
        triggerMoveAnimations(res, 'p_prev', origFoam);
        step(0.62, 1); // Long-handle Rotary Scrubber mid-spin with row/col foam preserved!
        render(1);
      }
    } else if (previewMode === 'flip') {
      for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) state.dirt[r][c] = 0;
      workingLightMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      workingThickMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      startRugFlip('back');
      step(0.34, 1); // 3D perspective lift frame (clean front + white fringes lifting toward camera!)
      render(1);
    } else if (previewMode === 'flip2') {
      for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) state.dirt[r][c] = 0;
      workingLightMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      workingThickMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      startRugFlip('back');
      step(0.74, 1); // 3D perspective landing frame (dirty burlap back + muddy fringes unfolding down!)
      render(1);
    } else if (previewMode === 'rinse') {
      startFinalRinse();
      step(0.56, 1); // Mid-sweep Grand Final Rinse squeegee!
      render(1);
    } else if (previewMode === 'washer') {
      Engine.flipToBackSide(state);
      rugCanvas = rugBackCanvas;
      buildMudForCurrentSide();
      updateHud();
      const origFoam = Array.from(getPlacedFoamGroups().values());
      origFoam.push({ cells: [[3,2],[3,3],[3,4],[3,5],[4,2],[4,3],[4,4],[4,5]], seed: 88 });
      const res = Engine.applyPlacement(state, 0, 3, 2);
      if (res.valid) {
        updateHud();
        triggerMoveAnimations(res, 'p_back', origFoam);
        step(0.46, 1); // Back-side Power Washer Fan Jet mid-sweep with foam blasted!
        render(1);
      }
    } else if (previewMode === 'gallery') {
      profile.records.persian = { stars: 3 };
      updateHud();
      render(1);
      lobby.orders();
    } else if (previewMode === 'swap') {
      transitionToLevel('moss');
      step(0.76, 1); // Mid-unroll of Level 2 mossy carpet entering the wash bay!
      render(1);
    } else if (previewMode === 'finale') {
      for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) { state.dirt[r][c] = 0; state.board[r][c] = null; }
      workingLightMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      workingThickMud.getContext('2d').clearRect(0, 0, TEX_SIZE, TEX_SIZE);
      debrisMap.clear();
      startFinalePowerWash('front');
      // Simulate player sweeping top-left half crystal clear while bottom-right still shows murky damp soak film!
      activeFinaleWash.started = true;
      activeFinaleWash.holding = true;
      for (let k = 0; k < 5; k++) {
        activeFinaleWash.x = layout.rugX + layout.rugSize * (0.18 + k * 0.16);
        activeFinaleWash.y = layout.rugY + layout.rugSize * 0.28;
        applyFinaleSpray(activeFinaleWash, 1);
      }
      activeFinaleWash.x = layout.rugX + layout.rugSize * 0.52;
      activeFinaleWash.y = layout.rugY + layout.rugSize * 0.52;
      applyFinaleSpray(activeFinaleWash, 1);
      render(1);
    } else if (previewMode === 'complete' || previewMode === 'rank') {
      state.moveCount = 2;
      state.completed = true;
      render(1);
      showCompletionModal();
    } else if (previewMode === 'fail') {
      state.moveCount = state.moveLimit;
      updateHud();
      render(1);
      showFailureModal();
      playing = true;
    } else if (previewMode === 'moss' || previewMode === 'wine') {
      render(1);
    } else {
      lastTs = performance.now();
      render(lastTs / 1000);
      playing = true;
    }
  }

  Assets.loadAll(boot);

  return {
    frame: frame,
    dispose: function () {
      if (activeFinaleWash) checkpoint();
      playing = false;
      observer?.disconnect();
      Audio.dispose();
    }
  };
}
