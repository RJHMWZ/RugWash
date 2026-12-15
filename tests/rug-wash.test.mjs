import test from 'node:test';
import assert from 'node:assert/strict';
import Engine from '../src/rug-wash/engine.js';
import { GIFTS, dayNumber, claimGift, readProfile, saveProfile, nextOrder, unlocked, finishOrder } from '../src/rug-wash/profile.js';

function storage() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}

test('one gift per local day, no reset on a gap, no double claim after restart or rollback', () => {
  const disk = storage();
  const today = dayNumber(new Date(2026, 11, 31, 23, 59));
  assert.equal(dayNumber(new Date(2027, 0, 1)), today + 1);
  for (let i = 0; i <= GIFTS.length; i++) {
    const profile = readProfile(disk);
    const day = today + i * 2;
    const before = profile.boosts;
    assert.equal(claimGift(profile, day), GIFTS[i % GIFTS.length]);
    assert.equal(claimGift(profile, day - 1), 0);
    assert.equal(saveProfile(disk, profile), true);
    const loaded = readProfile(disk);
    assert.equal(claimGift(loaded, day), 0);
    assert.equal(loaded.boosts, before + GIFTS[i % GIFTS.length]);
  }
});

test('old clears survive migration, corrupt saves and blocked storage are recoverable', () => {
  const disk = storage();
  disk.setItem('rugwash_done_v2', '["persian","wine","unknown"]');
  const profile = readProfile(disk);
  assert.equal(nextOrder(profile), 'moss');
  assert.equal(unlocked(profile, 'wine'), true);
  assert.equal(unlocked(profile, 'canal'), false);
  profile.muted = true;
  saveProfile(disk, profile);
  assert.equal(readProfile(disk).muted, true);
  disk.setItem('rugwash_profile_v3', '!');
  assert.equal(nextOrder(readProfile(disk)), 'persian');
  assert.equal(saveProfile(undefined, readProfile(undefined)), false);
});

test('stars and fastest run persist separately, first-clear stock is granted once', () => {
  const p = readProfile(storage());
  const s = Engine.createGameState('persian');
  s.moveCount = 9;
  assert.deepEqual(finishOrder(p, s), {stars:3, first:true});
  s.boostsUsed = 1;
  s.moveCount = 6;
  assert.deepEqual(finishOrder(p, s), {stars:2, first:false});
  assert.deepEqual(p.records.persian, {stars:3, best:6});
  assert.equal(p.boosts, 3);
  assert.equal(nextOrder(p), 'moss');
});

test('tutorial, invalid drop, row + column booster, no actions while rinsing', () => {
  const s = Engine.createGameState('persian');
  assert.equal(Engine.applyPlacement(s, 0, 2, 0).valid, false);
  assert.equal(Engine.crossWash(s, -1, 0).valid, false);
  assert.equal(s.moveCount, 0);
  assert.equal(Engine.applyPlacement(s, 0, 2, 2).clearCount, 1);
  const tray = structuredClone(s.tray);
  const result = Engine.crossWash(s, 1, 1);
  assert.equal(result.isCross, true);
  assert.ok(s.dirt[1].every(v => !v) && s.dirt.every(row => !row[1]));
  assert.deepEqual(s.tray, tray);
  assert.equal(s.boostsUsed, 1);
  assert.equal(s.finalRinseReady, true);
  assert.equal(Engine.crossWash(s, 0, 0).valid, false);
  assert.equal(Engine.applyPlacement(s, 1, 0, 0).valid, false);
  assert.equal(Engine.triggerFinalRinse(s).phase, 'level_complete');
});

test('debris counts the first hit, independent of the clean percentage', () => {
  const s = Engine.createGameState('moss');
  Engine.applyPlacement(s, 0, 2, 0);
  Engine.applyPlacement(s, 2, 2, 4);
  assert.deepEqual(Engine.progress(s), {value:4, target:8, unit:'debris'});
  assert.equal(s.cleanCells, 4);
  assert.equal(Engine.crossWash(s, 5, 0).finalRinseReady, true);
});

test('rotation preserves empty slots and only spends a charge on playable changes', () => {
  const s = Engine.createGameState('persian');
  s.tray[1] = null;
  assert.ok(Engine.rotateTray(s));
  assert.equal(s.tray[0].cols, 1);
  assert.equal(s.tray[0].rows, 3);
  assert.equal(s.tray[1], null);
  assert.equal(s.rotations, 2);
  s.board.forEach(row => row.fill({}));
  for (let i = 0; i < 3; i++) s.board[i][0] = null;
  assert.ok(Engine.hasAnyValidMove(s));
  assert.equal(Engine.rotateTray(s), false);
  assert.equal(s.rotations, 2);
  assert.ok(Engine.hasAnyValidMove(s));
});

test('refresh charges run out but rescue remains free', () => {
  const s = Engine.createGameState('persian', {seed:42});
  for (const remaining of [1,0]) {
    assert.ok(Engine.refreshTray(s));
    assert.equal(s.refreshes, remaining);
    assert.ok(Engine.hasAnyValidMove(s));
  }
  assert.equal(Engine.refreshTray(s), false);
  s.board.forEach(row => row.fill({}));
  s.board[0][0] = null;
  s.tray.fill(null);
  s.needsRescue = true;
  assert.ok(Engine.refreshTray(s));
  assert.equal(s.refreshes, 0);
  assert.ok(Engine.hasAnyValidMove(s));
});

test('a blocked tray can always be rescued even with only isolated cells', () => {
  const s = Engine.createGameState('moss');
  s.board = s.board.map((row, r) => row.map((_, c) => r === c ? null : {}));
  assert.equal(Engine.hasAnyValidMove(s), false);
  assert.equal(Engine.rescueTray(s), true);
  assert.ok(s.tray.every(piece => piece.shapeId === 'dot1'));
});

test('all orders are solvable without consumables using valid hints over 20 seeds each', () => {
  const profile = readProfile(storage());
  assert.equal(Engine.PRESET_ORDER.length, 12);
  for (const id of Engine.PRESET_ORDER) {
    const preset = Engine.PRESETS[id];
    assert.equal(nextOrder(profile), id);
    assert.equal(new Set(preset.thickMud.map(String)).size, preset.thickMud.length);
    let fastest = Infinity;
    for (let seed = 1; seed <= 20; seed++) {
      const s = Engine.createGameState(id, {seed});
      while (!s.completed) {
        assert.ok(s.moveCount < 200, id + ' seed ' + seed);
        if (s.needsRescue) assert.equal(Engine.rescueTray(s), true);
        const h = Engine.hint(s);
        assert.ok(h);
        assert.ok(Engine.applyPlacement(s, h.slot, h.r, h.c).valid);
        const goal = Engine.progress(s);
        assert.equal(s.finalRinseReady, goal.value >= goal.target);
        if (s.finalRinseReady && Engine.triggerFinalRinse(s).phase === 'flip_to_back') {
          Engine.flipToBackSide(s);
          assert.equal(Engine.progress(s).value, 0);
        }
      }
      assert.equal(s.side, preset.double ? 'back' : 'front');
      fastest = Math.min(fastest, s.moveCount);
      finishOrder(profile, s);
    }
    assert.ok(fastest <= preset.par, id);
  }
  assert.equal(nextOrder(profile), undefined);
});
