import test from 'node:test';
import assert from 'node:assert/strict';
import { boardLayout, hostInsets, portraitFrame } from '../src/rug-wash/viewport.js';

test('TT safe edges are scaled to CSS pixels and the lowest top obstruction wins', () => {
  const windowApi = {
    getWindowInfo: () => ({
      windowWidth: 786, windowHeight: 1704, statusBarHeight: 92,
      safeArea: { top: 118, bottom: 1636, left: 0, right: 786 }
    })
  };
  const menuApi = { getMenuButtonBoundingClientRect: () => ({top: 126, height: 64}) };
  assert.deepEqual(hostInsets(393, 852, [windowApi, menuApi, windowApi]),
    { top: 95, bottom: 34, left: 0, right: 0 });
});

test('exclude the status bar when the host already offset the window', () => {
  const api = {
    getSystemInfoSync: () => ({
      windowWidth: 390, windowHeight: 780, screenTop: 44, screenHeight: 844,
      safeArea: { top: 44, left: 0, width: 390, height: 766 }
    }),
    getDeviceInfo: () => ({topHeight: 44, bottomHeight: 34}),
    getWindowInfo: () => { throw Error('unsupported'); }
  };
  assert.deepEqual(hostInsets(390, 780, [api]), { top: 0, bottom: 14, left: 0, right: 0 });
});

test('landscape cutouts, home indicator, and an unavailable bridge', () => {
  assert.deepEqual(hostInsets(852, 393, [undefined, {
    getWindowInfo: () => ({ safeArea: { left: 59, top: 0, right: 793, bottom: 372 } })
  }]), { top: 0, bottom: 21, left: 59, right: 59 });
  assert.deepEqual(hostInsets(390, 844, []), { top: 0, bottom: 0, left: 0, right: 0 });
});

test('wide windows centre a portrait game and absorb side cutouts in the bars', () => {
  const safe = {left: 59, right: 59, top: 12, bottom: 21};
  for (const [width,height] of [[852,393],[320,320],[1920,1080],[1280,720]]) {
    const frame = portraitFrame(width,height,safe);
    assert.equal(frame.width / frame.height, 9 / 16);
    assert.ok(Math.abs(frame.height * frame.scale - height) < .001);
    assert.ok(Math.abs(frame.width * frame.scale + 2 * frame.x - width) < .001);
    assert.equal(frame.insets.left + frame.insets.right, 0);
    assert.ok(Math.abs(frame.insets.bottom * frame.scale - 21) < .001);
  }
  assert.deepEqual(portraitFrame(390,844,safe), {width:390,height:844,x:0,scale:1,insets:safe});
});

test('rug and tray fit the playable surface at different aspect ratios and pixel densities', () => {
  for (const [w, h] of [[280,280], [320,366], [393,580], [428,760], [330,299],
    [556,372], [768,741], [1044,768], [1600,1200], [3440,1440]]) {
    const b = boardLayout(w, h, 3);
    assert.equal(b.cell * 8, b.rugSize);
    assert.ok(b.rugX >= 0 && b.rugY >= 36 && b.rugX + b.rugSize <= w && b.rugY + b.rugSize <= h);
    assert.ok(b.dockX >= 0 && b.dockY >= 0 && b.dockX + b.dockW <= w && b.dockY + b.dockH <= h);
    assert.ok(b.rugY + b.rugSize < b.dockY);
    assert.ok(b.slots.every(slot => slot.cy === b.slots[0].cy));
    assert.equal(b.slots.length, 3);
    assert.deepEqual(b.slots, boardLayout(w, h, 1).slots);
    assert.ok(b.dpr * w * b.dpr * h <= 2500001);
    for (const slot of b.slots) {
      assert.ok(slot.w >= 44 && slot.h >= 44);
      assert.ok(slot.cx >= 0 && slot.cx < w && slot.cy >= 0 && slot.cy < h);
    }
  }
});

test('portrait spacing and tray proportions remain stable on high-resolution screens', () => {
  for (const scale of [1, 2, 3]) {
    const w = 360 * scale;
    const h = 502 * scale;
    const b = boardLayout(w, h, 1);
    assert.ok(b.rugSize >= .84 * w);
    assert.ok(b.dockH >= .26 * w);
    assert.ok(b.rugY <= .12 * w);
    assert.ok(h - b.dockH - b.dockY <= .055 * w);
    assert.ok(b.dockY - b.rugY - b.rugSize >= 26);
  }
});

test('final rinse reclaims the tray area in both orientations', () => {
  for (const [w, h] of [[320,480], [390,768], [1080,1735], [628,372], [768,905]]) {
    const rinse = boardLayout(w, h, 2, true);
    assert.equal(rinse.slots.length, 0);
    assert.ok(rinse.rugSize >= boardLayout(w, h - 60, 2).rugSize);
    assert.ok(Math.abs(rinse.rugX + rinse.rugSize / 2 - w / 2) <= 1);
    assert.ok(Math.abs((h - rinse.rugSize) * .4 - rinse.rugY) <= 1);
    assert.ok(rinse.rugY + rinse.rugSize < h);
  }
});
