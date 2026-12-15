import Engine from './engine.js';

export const GIFTS = [1, 1, 2, 1, 2, 2, 4];
export const KEY = 'rugwash_profile_v3';
const levels = Engine.PRESET_ORDER;

// Local calendar days, including across daylight saving changes.
export function dayNumber(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
}

export function readProfile(storage) {
  const profile = { records: {}, boosts: 2, muted: false, vibration: true, day: -1, gift: -1 };
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (!saved) {
      const old = JSON.parse(storage.getItem('rugwash_done_v2'));
      if (Array.isArray(old)) {
        for (const id of levels.slice(0, 3)) if (old.includes(id)) profile.records[id] = { stars: 1 };
      }
      return profile;
    }
    for (const id of levels) {
      const rec = saved.records?.[id];
      if ([1, 2, 3].includes(rec?.stars)) {
        profile.records[id] = { stars: rec.stars, best: Number.isSafeInteger(rec.best) && rec.best > 0 ? rec.best : undefined };
      }
    }
    profile.muted = saved.muted === true;
    profile.vibration = saved.vibration !== false;
    if (Number.isSafeInteger(saved.boosts) && saved.boosts >= 0) profile.boosts = saved.boosts;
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

export function nextOrder(profile) {
  return levels.find(id => !profile.records[id]);
}

export function unlocked(profile, id) {
  return !!profile.records[id] || id === nextOrder(profile);
}

export function finishOrder(profile, state) {
  const id = state.presetId;
  const previous = profile.records[id];
  const stars = 1 + Number(state.boostsUsed === 0) + Number(state.moveCount <= Engine.PRESETS[id].par);
  profile.records[id] = {
    stars: Math.max(previous?.stars || 0, stars),
    best: Math.min(previous?.best || Infinity, state.moveCount)
  };
  if (!previous) profile.boosts++;
  return { stars, first: !previous };
}
