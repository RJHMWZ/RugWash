import test from 'node:test';
import assert from 'node:assert/strict';
import { reviveUnit, showToolAd } from '../src/rug-wash/rewarded.js';
import { PLAYER_COUNT, createClimb, rankFor, rivalScore, rivalSlot } from '../src/rug-wash/leaderboard.js';
import Engine from '../src/rug-wash/engine.js';
import { RUN_VERSION, WASH_GRID, GIFTS, dayNumber, claimGift, readProfile, resetProfile, saveProfile, nextOrder, unlocked, finishOrder, jumpToOrder } from '../src/rug-wash/profile.js';

function storage() {
  const map = new Map();
  return { removeItem: key => map.delete(key), getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}

test('reset clears current and legacy data, leaving other storage untouched', () => {
  const disk = storage();
  disk.setItem('other','keep');
  disk.setItem('rugwash_done_v2','["persian"]');
  const profile = readProfile(disk);
  jumpToOrder(profile,'canal');
  profile.muted = true;
  profile.vibration = false;
  profile.hints = 9;
  claimGift(profile,1234);
  profile.run = {version:RUN_VERSION,seed:21,state:Engine.createGameState('canal')};
  saveProfile(disk,profile);
  const old = structuredClone(profile);
  assert.equal(resetProfile({removeItem(){throw Error('blocked');}},profile),false);
  assert.deepEqual(profile,old);
  assert.ok(resetProfile(disk,profile));
  assert.deepEqual(profile,readProfile(storage()));
  assert.deepEqual(readProfile(disk),profile);
  assert.equal(disk.getItem('other'),'keep');
});

test('local ladder has 999 stable rivals, ranks ties consistently and caps at first', () => {
  assert.equal(PLAYER_COUNT,1000);
  assert.equal(rankFor(0),1000);
  assert.equal(rankFor(270),950);
  assert.equal(rankFor(50000),1);
  for (let rank=1;rank<PLAYER_COUNT;rank++) {
    assert.equal(rankFor(rivalScore(rank)),rank);
    assert.equal(rankFor(rivalScore(rank)-1),rank+1);
  }
});

test('rank flight accelerates, lands once and opens the correct slot on both layouts', () => {
  for (const count of [3,5]) {
    const cues = [];
    const climb = createClimb(0,270,false,(event,tick)=>cues.push(event==='pass'?tick:event));
    const frames = Array.from({length:91},(_,i)=>climb.frame(i*33,count));
    assert.equal(frames[0].y,count-1);
    assert.ok(frames.some(f=>f.scaleY<1));
    assert.ok(frames.some(f=>f.lift===1 && f.scaleY>1));
    assert.ok(frames.some(f=>f.y<Math.floor(count/2)*.6 && f.boost>0));
    assert.ok(frames.some(f=>f.impact>0 && f.scaleY<.9));
    assert.ok(frames.some(f=>f.impact>0 && f.dy<0 && f.scaleY>1));
    assert.ok(frames[54].up-frames[42].up > frames[30].up-frames[18].up);
    for (let i=1;i<frames.length;i++) {
      assert.ok(frames[i].pos<=frames[i-1].pos);
      assert.equal(frames[i].rank,rankFor(frames[i].score));
    }
    const final = frames.at(-1);
    assert.equal(final.rank,950);
    assert.equal(final.y,Math.floor(count/2));
    assert.equal(final.scaleY,1);
    assert.equal(rivalSlot(949,final.pos,final.offset),final.y-1);
    assert.equal(rivalSlot(950,final.pos,final.offset),final.y+1);
    assert.equal(cues.shift(),'launch');
    assert.equal(cues.pop(),'land');
    assert.ok(cues.length>1 && cues.every(n=>n>=0 && n<=7));
  }
});

test('the promotion flight connects the last scrolling row to the podium before impact', () => {
  const cues = [];
  const climb = createClimb(10716,10966,false,event=>cues.push(event));
  const flight = climb.frame(1780,5);
  assert.equal(flight.rank,4);
  assert.equal(flight.y,0);
  assert.ok(flight.jump>0 && flight.jump<1);
  assert.ok(!cues.includes('land'));
  assert.equal(climb.frame(2000,5).rank,2);
  assert.equal(climb.frame(3000,5).impact,1);
  assert.deepEqual(cues.filter(e=>e==='land'),['land']);
  assert.equal(createClimb(10716,10966,true,()=>{}).frame(0,5).jump,0);
});

test('rank flight handles instant results, single places and promotion to the podium', () => {
  const skip = createClimb(0,270,true,()=>assert.fail('reduced motion should be silent'));
  assert.equal(skip.frame(0,5).up,50);
  assert.equal(createClimb(0,4,false,()=>{}).frame(0,5).impact,1);
  for (const [before,after] of [[4,5],[10716,10966],[10966,11000]]) {
    let hits = 0;
    const climb = createClimb(before,after,false,event=>{if (event==='land') hits++});
    assert.equal(climb.frame(0,5).rank,rankFor(before));
    const end = climb.frame(3000,5);
    assert.equal(end.rank,rankFor(after));
    assert.equal(end.points,after-before);
    assert.equal(end.up,rankFor(before)-rankFor(after));
    assert.equal(hits,1);
  }
});

test('victory score persists, imports old records once and ignores level jumps', () => {
  const disk=storage();
  disk.setItem('rugwash_profile_v3',JSON.stringify({records:{persian:{stars:3,best:2}}}));
  const profile=readProfile(disk);
  assert.equal(profile.totalScore,270);
  assert.equal(profile.lastAward,0);
  jumpToOrder(profile,'moss');
  assert.equal(profile.totalScore,270);
  finishOrder(profile,{presetId:'moss',moveCount:4,boostsUsed:1});
  saveProfile(disk,profile);
  const recovered = readProfile(disk);
  assert.equal(recovered.totalScore,470);
  assert.equal(recovered.lastAward,200);
  saveProfile(disk,recovered);
  assert.equal(readProfile(disk).totalScore,470);
});

test('cross wash targets the most remaining debris on both lanes, counting the center once', () => {
  const state = Engine.createGameState('canal');
  state.dirt.forEach(row=>row.fill(1));
  for (const [r,c] of [[0,0],[0,2],[0,3],[2,6],[6,6],[7,6],[4,4]]) state.dirt[r][c]=2;
  const first=Engine.crossTarget(state);
  assert.deepEqual(first,{r:0,c:6});
  assert.ok(Engine.crossWash(state,first.r,first.c).valid);
  const next=Engine.crossTarget(state,first);
  assert.ok(next.r===4 || next.c===4);
  for (const id of Engine.PRESET_ORDER) {
    const s=Engine.createGameState(id);
    const hits=(r,c)=>s.dirt.flat().filter((d,i)=>d===2 && (Math.floor(i/8)===r || i%8===c)).length;
    const target=Engine.crossTarget(s);
    const all=s.dirt.flat().map((_,i)=>hits(Math.floor(i/8),i%8));
    assert.equal(hits(target.r,target.c),Math.max(...all),id);
  }
});

test('empty tool stock, saved stock and consumption across restarts', () => {
  const disk = storage();
  const profile = readProfile(disk);
  const counts = p => [p.hints, p.rotations, p.refreshes, p.undos, p.boosts];
  assert.deepEqual(counts(profile), [0,0,0,0,0]);
  profile.hints = profile.rotations = profile.refreshes = profile.undos = profile.boosts = 1;
  assert.ok(Engine.rotateTray(Engine.createGameState('persian'),profile));
  assert.ok(Engine.refreshTray(Engine.createGameState('moss'),profile));
  saveProfile(disk,profile);
  assert.deepEqual(counts(readProfile(disk)), [1,0,0,1,1]);
});

test('unconfigured and aborted ads never award inventory and remove callbacks', async () => {
  const ac = new AbortController();
  const callbacks = new Set();
  const platform = {createRewardedVideoAd: () => ({
    onClose:fn => callbacks.add(fn), onError:fn => callbacks.add(fn),
    offClose:fn => callbacks.delete(fn), offError:fn => callbacks.delete(fn),
    show:() => Promise.resolve()
  })};
  assert.equal(await showToolAd(ac.signal,platform,{}),'unavailable');
  const settings = {tt:{rewardedAds:[{tag:'booster_refill',adUnitId:'test'}]}};
  const result = showToolAd(ac.signal,platform,settings);
  assert.equal(callbacks.size,2);
  ac.abort();
  assert.equal(await result,'cancelled');
  assert.equal(callbacks.size,0);
});

test('revival uses a separate opt-in TT unit', () => {
  const settings = {tt:{rewardedAds:[{tag:'booster_refill',adUnitId:'tool'}]}};
  assert.equal(reviveUnit(settings),'');
  settings.tt.rewardedAds.push({tag:'revive',adUnitId:' revive-id '});
  assert.equal(reviveUnit(settings),'revive-id');
  settings.features = {ads:false};
  assert.equal(reviveUnit(settings),'');
});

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

test('debug jumps persist past level 12 and keep real scores separate from unlocks', () => {
  const disk = storage();
  const ids = Engine.PRESET_ORDER;
  const records = Object.fromEntries(ids.slice(0,11).map(id => [id,{stars:3,best:8}]));
  disk.setItem('rugwash_profile_v3',JSON.stringify({records}));
  let p = readProfile(disk);
  assert.equal(nextOrder(p),ids[11]);
  jumpToOrder(p,ids[19]);
  saveProfile(disk,p);
  p = readProfile(disk);
  assert.equal(nextOrder(p),ids[19]);
  assert.ok(unlocked(p,ids[18]) && unlocked(p,ids[19]) && !unlocked(p,ids[20]));
  assert.deepEqual(p.records,records);
  finishOrder(p,{presetId:ids[19],moveCount:9,boostsUsed:0});
  saveProfile(disk,p);
  p = readProfile(disk);
  assert.equal(nextOrder(p),ids[20]);
  assert.equal(p.records[ids[19]].best,9);
  jumpToOrder(p,ids[2]);
  assert.ok(unlocked(p,ids[20]));
  assert.equal(nextOrder(p),ids[2]);
  jumpToOrder(p,ids[39]);
  finishOrder(p,{presetId:ids[39],moveCount:20,boostsUsed:0});
  assert.equal(nextOrder(p),undefined);
  assert.equal(p.currentOrder,ids[39]);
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

test('in-progress boards survive relaunch, including the reverse side and spent inventory', () => {
  const disk = storage();
  const p = readProfile(disk);
  for (const id of Engine.PRESET_ORDER) {
    jumpToOrder(p,id);
    const state = Engine.createGameState(id,{seed:81});
    if (Engine.PRESETS[id].double) Engine.flipToBackSide(state);
    const snapshot = structuredClone(state);
    const {slot:slotIdx,r,c} = Engine.hint(state);
    Engine.applyPlacement(state,slotIdx,r,c);
    p.run = {version:RUN_VERSION, seed:81, state, undo:{snapshot,slotIdx,r,c}};
    saveProfile(disk,p);
    assert.deepEqual(readProfile(disk).run,p.run,id);
  }
  const s = p.run.state;
  s.completed = true;
  p.run.wash = {stage:'front',mask:'01'.repeat(WASH_GRID**2 / 2)};
  saveProfile(disk,p);
  assert.deepEqual(readProfile(disk).run.wash,p.run.wash);
  finishOrder(p,s);
  saveProfile(disk,p);
  assert.equal(readProfile(disk).run,null);
});

test('an older run keeps its remaining moves until a new attempt starts', () => {
  const disk = storage();
  const profile = readProfile(disk);
  jumpToOrder(profile,'canal');
  const state = Engine.createGameState('canal',{seed:81});
  state.moveLimit = 30;
  const {slot,r,c} = Engine.hint(state);
  Engine.applyPlacement(state,slot,r,c);
  profile.run = {version:RUN_VERSION,seed:81,state};
  saveProfile(disk,profile);
  assert.equal(Engine.movesLeft(readProfile(disk).run.state),29);
  assert.equal(Engine.movesLeft(Engine.createGameState('canal')),10);
});

test('a level 38 checkpoint past the new target goes straight to the rinse', () => {
  const disk = storage();
  const profile = readProfile(disk);
  jumpToOrder(profile,'lab38');
  const state = Engine.createGameState('lab38',{seed:438});
  state.moveLimit = 58;
  state.moveCount = 26;
  state.dirt.slice(0,4).forEach(row => row.fill(0));
  state.cleanRatio = .5;
  profile.run = {version:RUN_VERSION,seed:438,state};
  saveProfile(disk,profile);
  const restored = readProfile(disk).run.state;
  assert.equal(Engine.movesLeft(restored),32);
  assert.ok(restored.finalRinseReady);
  assert.equal(Engine.triggerFinalRinse(restored).phase,'flip_to_back');
});

test('bad checkpoints are discarded without losing settings, tools or scores', () => {
  const disk = storage();
  const p = readProfile(disk);
  p.muted = true;
  p.undos = 3;
  p.records.persian = {stars:2,best:4};
  p.run = {version:RUN_VERSION,seed:23,state:Engine.createGameState('persian')};
  p.run.state.tray[0].cells = [[-1,0]];
  saveProfile(disk,p);
  const loaded = readProfile(disk);
  assert.equal(loaded.run,null);
  assert.equal(loaded.undos,3);
  assert.equal(loaded.muted,true);
  assert.deepEqual(loaded.records,p.records);
});

test('stars and fastest run persist separately, no automatic tool grants', () => {
  const p = readProfile(storage());
  const s = Engine.createGameState('persian');
  s.moveCount = 3;
  assert.deepEqual(finishOrder(p, s), {stars:3, first:true});
  s.boostsUsed = 1;
  s.moveCount = 2;
  assert.deepEqual(finishOrder(p, s), {stars:2, first:false});
  assert.deepEqual(p.records.persian, {stars:3, best:2});
  assert.equal(p.boosts, 0);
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
  Engine.applyPlacement(s, 0, 1, 3);
  assert.deepEqual(Engine.progress(s), {value:4, target:8, unit:'debris'});
  assert.ok(s.cleanCells >= 12);
  assert.equal(Engine.crossWash(s, 5, 0).finalRinseReady, true);
});

test('rotation preserves empty slots and only spends a charge on playable changes', () => {
  const s = Engine.createGameState('persian');
  s.rotations = 3;
  s.tray[1] = s.tray[2] = null;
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

test('refresh requires a charge', () => {
  const s = Engine.createGameState('persian', {seed:42});
  s.refreshes = 2;
  for (const remaining of [1,0]) {
    assert.ok(Engine.refreshTray(s));
    assert.equal(s.refreshes, remaining);
    assert.ok(Engine.hasAnyValidMove(s));
  }
  assert.equal(Engine.refreshTray(s), false);
});

test('placing the only fitting piece can end the game with moves left', () => {
  const s = Engine.createGameState('moss');
  s.board = s.board.map((row,r) => row.map((_,c) => r === c || (r === 0 && c === 3) ? null : {}));
  s.tray[0] = {shapeId:'dot1',uid:'dot',seed:0,cells:[[0,0]],rows:1,cols:1};
  assert.ok(Engine.canPlay(s));
  assert.ok(Engine.applyPlacement(s,0,0,3).valid);
  assert.ok(Engine.movesLeft(s) > 0);
  assert.equal(s.tray.filter(Boolean).length,2);
  assert.ok(Engine.outOfMoves(s));
  assert.equal(Engine.canPlay(s),false);
  assert.equal(Engine.hint(s),null);
  const stock = {refreshes:2,rotations:2};
  const before = JSON.stringify(s);
  assert.equal(Engine.refreshTray(s,stock),false);
  assert.equal(Engine.rotateTray(s,stock),false);
  assert.equal(JSON.stringify(s),before);
  assert.deepEqual(stock,{refreshes:2,rotations:2});
  const remaining = Engine.movesLeft(s);
  assert.ok(Engine.revive(s));
  assert.equal(Engine.movesLeft(s),remaining);
  assert.ok(s.tray.every(piece => piece.shapeId === 'dot1'));
  assert.ok(Engine.canPlay(s));
  assert.ok(Engine.hint(s));
});

test('line effects match the visible tools without changing two-hit mud damage', () => {
  for (const rows of [1,2,3]) {
    const s = Engine.createGameState('persian');
    s.board.forEach(row => row.fill(null));
    for (let r=0;r<rows;r++) s.board[r].fill({pieceId:'start'},1);
    s.dirt[0][7] = 2;
    s.tray[0] = {uid:'test',rows,cols:1,cells:Array.from({length:rows},(_,r)=>[r,0])};
    const res = Engine.applyPlacement(s,0,0,0);
    assert.equal(res.clearEffect,['squeegee','dual','washer'][rows-1]);
    assert.equal(s.washerCount,Number(rows===3));
    assert.equal(s.scrubberCount,Number(rows===2));
    assert.equal(s.dirt[0][7],1);
  }
});

test('tutorial gestures finish in two placements and teach distinct clears', () => {
  for (const [id, clears] of [['persian',[1,1]], ['moss',[2,1]], ['wine',[4,2]]]) {
    const s = Engine.createGameState(id);
    for (const expected of clears) {
      const h = Engine.hint(s);
      assert.equal(Engine.applyPlacement(s,h.slot,h.r,h.c).clearCount,expected);
      if (s.finalRinseReady && Engine.triggerFinalRinse(s).phase === 'flip_to_back') Engine.flipToBackSide(s);
    }
    assert.ok(s.completed);
  }
});

test('only valid moves spend the budget, and revival preserves the failed board', () => {
  const s = Engine.createGameState('canal');
  s.moveLimit = 1;
  assert.equal(Engine.revive(s), false);
  assert.ok(Engine.hint(s));
  assert.equal(Engine.applyPlacement(s, 0, -1, 0).valid, false);
  assert.equal(Engine.movesLeft(s), 1);
  assert.equal(Engine.applyPlacement(s, 0, 0, 0).valid, true);
  assert.equal(Engine.movesLeft(s), 0);
  assert.equal(Engine.outOfMoves(s), true);
  const before = structuredClone(s);
  const stock = { rotations: 1, refreshes: 1 };
  assert.equal(Engine.hint(s), null);
  assert.equal(Engine.applyPlacement(s, 1, 2, 2).valid, false);
  assert.equal(Engine.crossWash(s, 0, 0).valid, false);
  assert.equal(Engine.rotateTray(s, stock), false);
  assert.equal(Engine.refreshTray(s, stock), false);
  assert.deepEqual(stock, { rotations: 1, refreshes: 1 });
  assert.deepEqual(s, before);
  assert.equal(Engine.revive(s), true);
  assert.equal(Engine.revive(s), false);
  assert.deepEqual(s, { ...before, moveLimit: before.moveLimit + 5 });
  assert.equal(Engine.canPlay(s), true);
  assert.equal(Engine.movesLeft(s), 5);
  assert.equal(Engine.movesLeft(Engine.createGameState('canal')), Engine.PRESETS.canal.moveLimit);
});

test('a cross wash costs one move and can exhaust the budget', () => {
  const s = Engine.createGameState('moss');
  s.moveLimit = 1;
  assert.equal(Engine.crossWash(s, 0, 0).valid, true);
  assert.equal(Engine.outOfMoves(s), true);
  assert.equal(s.moveCount, 1);
  assert.equal(s.boostsUsed, 1);
});

test('a last-move success proceeds to the final rinse instead of failing', () => {
  const s = Engine.createGameState('persian');
  s.moveLimit = 2;
  for (let i=0; i<2; i++) {
    const h = Engine.hint(s);
    assert.ok(Engine.applyPlacement(s, h.slot, h.r, h.c).valid);
  }
  assert.equal(Engine.movesLeft(s), 0);
  assert.ok(s.finalRinseReady);
  assert.equal(Engine.outOfMoves(s), false);
  assert.equal(Engine.revive(s), false);
  assert.equal(Engine.triggerFinalRinse(s).phase, 'level_complete');
  assert.equal(Engine.outOfMoves(s), false);
});

test('a double-sided rug shares its budget and a revive resumes on the back', () => {
  const s = Engine.createGameState('wine');
  s.moveLimit = 1;
  const front = Engine.hint(s);
  Engine.applyPlacement(s, front.slot, front.r, front.c);
  assert.ok(s.finalRinseReady);
  assert.equal(Engine.outOfMoves(s), false);
  assert.equal(Engine.triggerFinalRinse(s).phase, 'flip_to_back');
  assert.equal(Engine.outOfMoves(s), false);
  Engine.flipToBackSide(s);
  assert.equal(Engine.outOfMoves(s), true);
  assert.equal(Engine.revive(s), true);
  assert.equal(s.side, 'back');
  const back = Engine.hint(s);
  Engine.applyPlacement(s, back.slot, back.r, back.c);
  assert.equal(Engine.movesLeft(s), 4);
  assert.ok(s.finalRinseReady);
  assert.equal(Engine.triggerFinalRinse(s).phase, 'level_complete');
});

test('new attempts keep a gradual pace, especially across the final double-sided rugs', () => {
  const budgets = Engine.PRESET_ORDER.map(id => Engine.PRESETS[id].moveLimit);
  assert.deepEqual(budgets.slice(0,3),[4,4,5]);
  assert.deepEqual(budgets.slice(-4),[31,32,33,35]);
  assert.ok(Math.max(...budgets) <= 35);
  for (let i=4;i<budgets.length;i++) {
    assert.ok(Math.abs(budgets[i]-budgets[i-1]) <= 4,'level '+(i+1));
  }
});

test('every shipped deal can be completed without tools or revival within 2–3 moves of the fastest verified route', () => {
  const profile = readProfile(storage());
  assert.equal(Engine.PRESET_ORDER.length, 40);
  for (const id of Engine.PRESET_ORDER) {
    const preset = Engine.PRESETS[id];
    assert.equal(nextOrder(profile), id);
    assert.equal(new Set(preset.thickMud.map(String)).size, preset.thickMud.length);
    const tutorial = preset.levelNum <= 3;
    const seeds = tutorial ? [1,2,3] : preset.dealSeeds;
    assert.ok(seeds.length > 0, id);
    assert.equal(new Set(seeds).size, seeds.length);
    let fastest = Infinity;
    for (const seed of seeds) {
      let solved = false;
      for (const reverse of [false,true]) {
        const s = Engine.createGameState(id,{seed});
        while (Engine.canPlay(s)) {
          const h = Engine.hint(s,reverse);
          assert.ok(h);
          assert.ok(Engine.applyPlacement(s, h.slot, h.r, h.c).valid);
          const goal = Engine.progress(s);
          assert.equal(s.finalRinseReady, goal.value >= goal.target);
          if (s.finalRinseReady && Engine.triggerFinalRinse(s).phase === 'flip_to_back') {
            Engine.flipToBackSide(s);
            assert.equal(Engine.progress(s).value, 0);
          }
        }
        if (!s.completed) continue;
        solved = true;
        assert.equal(s.side, preset.double ? 'back' : 'front');
        fastest = Math.min(fastest, s.moveCount);
        finishOrder(profile, s);
      }
      assert.ok(solved, id + ' seed ' + seed);
    }
    assert.equal(fastest,preset.fastest,id);
    assert.equal(preset.moveLimit-fastest, preset.levelNum <= 2 || preset.levelNum > 20 ? 2 : 3,id);
    assert.ok(fastest <= preset.par && preset.par <= preset.moveLimit, id);
  }
  assert.equal(nextOrder(profile), undefined);
});
