import Engine from './engine.js';

export const GIFTS = [1, 1, 2, 1, 2, 2, 4];
export const KEY = 'rugwash_profile_v3';
const LEGACY_KEY = 'rugwash_done_v2';
const levels = Engine.PRESET_ORDER;

// Keep a damaged or outdated board from invalidating the rest of the profile.
export const RUN_VERSION = 1;
export const WASH_GRID = 20;
const uint = n => Number.isSafeInteger(n) && n >= 0;
const cell = n => uint(n) && n < Engine.GRID;
const grid = (rows, valid) => Array.isArray(rows) && rows.length === Engine.GRID &&
  rows.every(row => Array.isArray(row) && row.length === Engine.GRID && row.every(valid));

function validBoard(s, preset) {
  if (!s || s.presetId !== preset.id || s.levelNum !== preset.levelNum ||
      !(s.side === 'front' || (s.side === 'back' && preset.double)) ||
      s.frontCompleted !== (s.side === 'back') ||
      typeof s.completed !== 'boolean' || typeof s.finalRinseReady !== 'boolean' ||
      ![s.moveLimit,s.moveCount,s.rngSeed,s.pieceCounter,s.combo,s.boostsUsed,s.clearsTotal,
        s.scrubberCount,s.washerCount].every(uint) || s.moveCount > s.moveLimit ||
      s.moveLimit < preset.moveLimit || !Number.isFinite(s.cleanRatio)) return false;
  return grid(s.dirt, n => n === 0 || n === 1 || n === 2) &&
    grid(s.board, p => p === null || (typeof p?.pieceId === 'string' && uint(p.seed))) &&
    Array.isArray(s.tray) && s.tray.length === 3 && s.tray.every(p => p === null ||
      (typeof p?.uid === 'string' && uint(p.seed) && cell(p.rows-1) && cell(p.cols-1) &&
        Array.isArray(p.cells) && p.cells.length > 0 && p.cells.length <= Engine.GRID**2 &&
        p.cells.every(pt => Array.isArray(pt) && cell(pt[0]) && cell(pt[1]) && pt[0]<p.rows && pt[1]<p.cols)));
}

function validRun(run, profile) {
  const s = run?.state;
  if (run?.version !== RUN_VERSION || !uint(run.seed) || !levels.includes(s?.presetId) ||
      !unlocked(profile,s.presetId)) return false;
  const preset = Engine.PRESETS[s.presetId];
  if (!validBoard(s,preset)) return false;
  if (s.completed) {
    const wash = run.wash;
    return (wash?.stage === 'front' || (wash?.stage === 'back' && preset.double)) &&
      typeof wash.mask === 'string' && wash.mask.length === WASH_GRID**2 && !/[^01]/.test(wash.mask);
  }
  if (run.wash || (!s.finalRinseReady && !s.tray.some(Boolean))) return false;
  const undo = run.undo;
  return !undo || (validBoard(undo.snapshot,preset) && undo.snapshot.side === s.side &&
    undo.snapshot.moveCount + 1 === s.moveCount && cell(undo.r) && cell(undo.c) &&
    uint(undo.slotIdx) && !!undo.snapshot.tray[undo.slotIdx]);
}

// Local calendar days, including across daylight saving changes.
export function dayNumber(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
}

function defaultProfile() {
  return { totalScore:0, lastAward:0, run:null, currentOrder:null, unlockedThrough:0, records: {}, boosts: 0, hints: 0, rotations: 0, refreshes: 0, undos: 0, muted: false, vibration: true, day: -1, gift: -1 };
}

export function resetProfile(storage, profile) {
  try {
    // Remove the old clears first so the migration cannot unlock levels on restart.
    storage?.removeItem(LEGACY_KEY);
    storage?.removeItem(KEY);
  } catch {
    return false;
  }
  Object.assign(profile, defaultProfile());
  return true;
}

export function readProfile(storage) {
  const profile = defaultProfile();
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (!saved) {
      const old = JSON.parse(storage.getItem(LEGACY_KEY));
      if (Array.isArray(old)) {
        for (const id of levels.slice(0, 3)) if (old.includes(id)) profile.records[id] = { stars: 1 };
      }
      profile.totalScore = legacyScore(profile.records);
      return profile;
    }
    for (const id of levels) {
      const rec = saved.records?.[id];
      if ([1, 2, 3].includes(rec?.stars)) {
        profile.records[id] = { stars: rec.stars, best: Number.isSafeInteger(rec.best) && rec.best > 0 ? rec.best : undefined };
      }
    }
    if (levels.includes(saved.currentOrder)) {
      profile.currentOrder = saved.currentOrder;
      const highest = Number.isInteger(saved.unlockedThrough) ? saved.unlockedThrough : 0;
      profile.unlockedThrough = Math.max(levels.indexOf(saved.currentOrder)+1, Math.min(levels.length,highest));
    }
    profile.totalScore = uint(saved.totalScore) ? saved.totalScore : legacyScore(profile.records);
    if (uint(saved.lastAward) && saved.lastAward <= profile.totalScore) profile.lastAward = saved.lastAward;
    if (validRun(saved.run, profile)) {
      profile.run = saved.run;
      // A checkpoint from a longer version may already satisfy the shorter goal.
      const s = saved.run.state;
      if (!s.completed && !s.finalRinseReady) {
        const goal = Engine.progress(s);
        if (goal.value >= goal.target) s.finalRinseReady = true;
      }
    }
    profile.muted = saved.muted === true;
    profile.vibration = saved.vibration !== false;
    for (const key of ['hints','rotations','refreshes','undos','boosts']) {
      if (Number.isSafeInteger(saved[key]) && saved[key] >= 0) profile[key] = saved[key];
    }
    if (Number.isSafeInteger(saved.day) && Number.isInteger(saved.gift) && GIFTS[saved.gift]) {
      profile.day = saved.day;
      profile.gift = saved.gift;
    }
  } catch { /* Storage unavailable or corrupt. Keep the game playable. */ }
  return profile;
}

export function saveProfile(storage, profile) {
  try {
    storage.setItem(KEY, JSON.stringify(profile));
    return true;
  } catch { return false; }
}

export function dailyStatus(profile, today = dayNumber()) {
  const ready = today > profile.day;
  return { ready, index: ready ? (profile.gift + 1) % GIFTS.length : profile.gift };
}

export function claimGift(profile, today = dayNumber()) {
  const { ready, index } = dailyStatus(profile, today);
  if (!ready) return 0;
  profile.day = today;
  profile.gift = index;
  profile.boosts += GIFTS[index];
  return GIFTS[index];
}

// Jumping unlocks the path without manufacturing stars or best scores.
export function jumpToOrder(profile, id) {
  const index = levels.indexOf(id);
  if (index < 0) return;
  const current = nextOrder(profile);
  profile.unlockedThrough = Math.max(profile.unlockedThrough, index + 1, levels.indexOf(current) + 1);
  if (profile.run?.state.presetId !== id) profile.run = null;
  profile.currentOrder = id;
}

export function nextOrder(profile) {
  if (profile.currentOrder) {
    if (profile.currentOrder === levels[levels.length-1] && profile.records[profile.currentOrder]) return undefined;
    return profile.currentOrder;
  }
  return levels.find(id => !profile.records[id]);
}

export function unlocked(profile, id) {
  const index = levels.indexOf(id);
  return index >= 0 && (index < profile.unlockedThrough || !!profile.records[id] || id === nextOrder(profile));
}

// One award per completed order, including replays. Imported records have no
// run history, so credit each existing clear once.
export function victoryPoints(id, stars, moves) {
  const spare = Math.min(5,Math.max(0,Engine.PRESETS[id].par - moves));
  return 100 + 50 * stars + 10 * spare;
}

function legacyScore(records) {
  return Object.entries(records).reduce((sum,[id,record]) =>
    sum + victoryPoints(id,record.stars,record.best ?? Infinity),0);
}

export function finishOrder(profile, state) {
  const id = state.presetId;
  profile.run = null;
  const previous = profile.records[id];
  const stars = 1 + Number(state.boostsUsed === 0) + Number(state.moveCount <= Engine.PRESETS[id].par);
  profile.lastAward = victoryPoints(id, stars, state.moveCount);
  profile.totalScore += profile.lastAward;
  profile.records[id] = {
    stars: Math.max(previous?.stars || 0, stars),
    best: Math.min(previous?.best || Infinity, state.moveCount)
  };
  if (profile.currentOrder && levels.indexOf(id) >= levels.indexOf(profile.currentOrder)) {
    const next = Math.min(levels.indexOf(id) + 1, levels.length - 1);
    profile.currentOrder = levels[next];
    profile.unlockedThrough = Math.max(profile.unlockedThrough, next + 1);
  }
  return { stars, first: !previous };
}
