// With LayaAir preview running and tt dependencies installed:
// node tests/single-clear.cjs [http://localhost:18090/]
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(require.resolve('playwright-core', {
  paths: [__dirname, path.resolve(__dirname, '../tt')]
}));
const { boardLayout } = require('../src/rug-wash/viewport.js');

async function coldRun(url) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const dpr = 2.5;
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.click('#play:enabled');
    const canvas = page.locator('#stage canvas');
    await canvas.waitFor();
    await page.waitForTimeout(950);
    await canvas.evaluate(board => {
      const ctx = board.getContext('2d');
      const transform = ctx.setTransform;
      const sample = window.clearSample = { frames: [], uploads: 0 };
      // Record the first board draw per display tick, ignoring other canvases and idle ticks.
      let tick;
      ctx.setTransform = function (...args) {
        if (tick !== document.timeline.currentTime) {
          tick = document.timeline.currentTime;
          sample.frames.push(performance.now());
        }
        return transform.apply(this, args);
      };
      const textures = Laya.LayaGL.textureContext;
      const upload = textures.setTextureSubImageData;
      textures.setTextureSubImageData = function (...args) {
        if (args[1] === board) sample.uploads++;
        return upload.apply(this, args);
      };
      window.addEventListener('pointerup', () => { sample.start = performance.now(); },
        { capture: true, once: true });
    });

    const box = await canvas.boundingBox();
    const { slots, rugX, rugY, cell } = boardLayout(Math.round(box.width), Math.round(box.height), dpr, false);
    await page.mouse.move(box.x + slots[0].cx, box.y + slots[0].cy);
    await page.mouse.down();
    await page.mouse.move(box.x + rugX + 3.5 * cell, box.y + rugY + 2.5 * cell, { steps: 5 });
    await page.waitForTimeout(150);
    await page.mouse.up();
    await page.waitForTimeout(2450);
    const { start, frames, uploads, state } = await page.evaluate(() => ({
      ...window.clearSample, state: JSON.parse(localStorage.rugwash_profile_v3).run.state
    }));
    assert.deepEqual(errors, []);
    assert.equal(state.moveCount, 1);
    assert.equal(state.clearsTotal, 1);
    assert.equal(uploads, 0, 'The board was copied into a WebGL texture');
    const gaps = frames.flatMap((time, i) =>
      i && time > start && time < start + 1900 ? [time - frames[i - 1]] : []
    ).sort((a, b) => a - b);
    assert.ok(gaps.length, 'No board frames during the first clear');
    // Frame timings vary with the host. Only functional regressions fail this test.
    return {
      frames: gaps.length, p95ms: gaps[Math.floor((gaps.length - 1) * .95)].toFixed(1),
      maxMs: gaps.at(-1).toFixed(1), over50ms: gaps.filter(gap => gap > 50).length
    };
  } finally {
    await browser.close();
  }
}

(async () => {
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await coldRun(process.argv[2] || 'http://localhost:18090/'));
  console.table(runs);
})().catch(error => { console.error(error); process.exitCode = 1; });
