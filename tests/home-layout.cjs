// Run with Chrome and playwright-core: node tests/home-layout.cjs [web build folder]
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { PRESET_ORDER } = require('../src/rug-wash/engine.js');
const root = path.resolve(process.argv[2] || 'release/rug-wash-preview');

async function checkHome(page, width, height, top = 0, bottom = 0, left = 0, right = 0) {
  await page.setViewportSize({ width, height });
  await page.evaluate(area => {
    window.tt = { getWindowInfo: () => ({ safeArea: area }) };
    window.dispatchEvent(new Event('resize'));
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }, { top, bottom: height - bottom, left, right: width - right });

  await page.waitForFunction(([w,h]) => {
    const host = document.querySelector('#rug-wash');
    return host.style.width === w + 'px' && host.style.height === h + 'px';
  }, [width,height], {timeout:3500});
  await page.waitForTimeout(200);
  const data = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
    const buttons = ['#play', '#daily', '#orders', '#settings'].map(box);
    const wrapped = ['#play-label', '#orders span'].filter(selector => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector(selector).firstChild);
      return range.getClientRects().length > 1;
    });
    return { buttons, wrapped, icons:document.querySelector('#settings').textContent + document.querySelector('#daily').textContent, logo:box('.logo'), rug:box('.hero-rug') };
  });
  const [play, daily, orders, settings] = data.buttons;
  const label = width + 'x' + height;
  assert.deepEqual(data.wrapped, [], label);
  for (const b of data.buttons) {
    assert.ok(b.left >= left && b.right <= width - right, label + JSON.stringify(data.buttons));
    assert.ok(b.top >= top && b.bottom <= height - bottom && b.height >= 44, label + JSON.stringify(b));
  }
  assert.equal(data.icons.trim(), '');
  assert.equal(play.width,orders.width,label);
  assert.equal(play.height,orders.height,label);
  assert.match(await page.textContent('#play-label'), /^Level \d+$/);
  assert.ok(Math.abs(play.left + play.right - orders.left - orders.right) < 2, label);
  assert.ok(play.bottom < orders.top && data.logo.bottom < data.rug.top, label);
  assert.ok(settings.right < data.rug.left && daily.left > data.rug.right, label);
  assert.ok(settings.top === daily.top && daily.top > data.rug.top && daily.bottom < data.rug.bottom, label);
  if (height > width) {
    assert.ok(data.rug.bottom < play.top && play.width <= width * .55, label);
    assert.ok(data.logo.top >= top, label);
  } else {
    assert.ok(data.rug.right < play.left, label);
  }
  console.log(label, 'OK');
}

async function checkDialogs(page, [width,height,top=0,bottom=0,left=0,right=0]) {
  await checkHome(page, width,height,top,bottom,left,right);
  let reference;
  async function check(id) {
    const modal = page.locator('#' + id + '-modal');
    await modal.waitFor({state:'visible'});
    await modal.evaluate(layer => Promise.all(layer.getAnimations({subtree:true}).map(a => a.finished)));
    const data = await modal.evaluate(layer => {
      const card = layer.querySelector('.modal-card');
      const style = getComputedStyle(layer);
      return {
        title:card.querySelector('h2').getBoundingClientRect().toJSON(),
        mask:layer.getBoundingClientRect().toJSON(), box:card.getBoundingClientRect().toJSON(),
        color:style.backgroundColor, blur:style.backdropFilter,
        overflow:card.scrollHeight - card.clientHeight, horizontal:card.scrollWidth - card.clientWidth
      };
    });
    const {box,mask,color,blur} = data;
    const label = id + ' ' + width + 'x' + height;
    assert.deepEqual([mask.x,mask.y,mask.width,mask.height], [0,0,width,height],label);
    assert.ok(Math.abs(data.title.x + data.title.width/2 - box.x - box.width/2) < 2, label);
    assert.ok(data.title.y > box.y && data.title.y < box.y + 36 * box.width/390 + 4, label);
    assert.equal(blur,'blur(3px)',label);
    assert.equal(color,'rgba(0, 0, 0, 0.52)', label);
    reference ??= [box.width,blur];
    assert.deepEqual([box.width,blur],reference,label);
    assert.ok(box.width >= Math.min(width * .68, height * .47),label);
    assert.ok(box.left >= left && box.right <= width-right && box.top >= top && box.bottom <= height-bottom,label);
    assert.equal(data.horizontal,0,label);
    assert.equal(data.overflow,0,label);
  }
  for (const [button,id,close] of [['settings','settings','settings-close'],['daily','gift',null],['orders','gallery','btn-close-gallery']]) {
    await page.click('#'+button);
    await check(id);
    if (id === 'gallery') {
      const grid = page.locator('#rug-card-list');
      assert.equal(await grid.locator('button').count(), PRESET_ORDER.length);
      assert.ok(await grid.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
      assert.equal(await grid.locator('.is-current').textContent(), '12');
      assert.equal(await grid.locator('.level-stars').count(), PRESET_ORDER.length - 1);
    }
    if (id === 'gift') {
      assert.equal(await page.locator('#gift-modal button').count(),1);
      assert.equal(await page.locator('#gift-msg').count(),0);
      assert.equal(await page.locator('#gift-title').evaluate(el => getComputedStyle(el).textAlign),'center');
      await page.mouse.click(5, height/2);
      await page.locator('#gift-modal').waitFor({state:'hidden'});
    } else await page.click('#'+close);
  }
  await page.click('#play');
  await page.click('#pause');
  await check('pause');
  assert.equal(await page.locator('#pause-modal').innerText().then(t => t.replace(/\s+/g,' ').trim()), 'Pause Resume Restart Home');
  await page.click('#resume');
  await page.locator('#pause-modal').waitFor({state:'hidden'});
  await page.goto('http://preview.local/?preview=complete');
  await page.evaluate(area => {
    window.tt = { getWindowInfo: () => ({ safeArea: area }) };
    window.dispatchEvent(new Event('resize'));
  }, {top,bottom:height-bottom,left,right:width-right});
  await check('complete');
  await page.goto('http://preview.local/');
  await page.waitForSelector('#play:enabled');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('http://preview.local/**', route => {
      const url = new URL(route.request().url());
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      return route.fulfill({ path: file });
    });
    await page.goto('http://preview.local/');
    await page.waitForSelector('#play:enabled');
    const screens = [[1080,1920], [393,852,95,34], [320,568,40,20], [768,1024,24,20],
      [852,393,0,21,59,59], [568,320,0,21,30,30]];
    for (const screen of screens) await checkHome(page, ...screen);
    assert.equal(await page.locator('#home button').count(), 4);
    assert.equal(await page.locator('#stock,#stars,.home-tray').count(), 0);
    await page.click('#settings');
    const sound = page.locator('#home-sound');
    const before = await sound.getAttribute('aria-pressed');
    await sound.click();
    assert.notEqual(await sound.getAttribute('aria-pressed'), before);
    await sound.click();
    await page.evaluate(() => {
      window.pulses = [];
      window.tt.vibrateShort = ({type}) => window.pulses.push(type);
    });
    const vibration = page.locator('#vibration');
    await vibration.click();
    assert.equal(await vibration.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await page.evaluate(() => window.pulses), []);
    await vibration.click();
    assert.deepEqual(await page.evaluate(() => window.pulses), ['light']);
    await vibration.click();
    await page.click('#settings-close');
    await page.click('#daily.ready');
    await page.click('#claim');
    assert.equal(await page.locator('#daily.ready').count(), 0);
    assert.equal(await page.textContent('#claim'),'Done');
    await page.click('#claim');
    await page.locator('#gift-modal').waitFor({state:'hidden'});
    await page.click('#orders');
    assert.equal(await page.locator('.level-tile:disabled').count(), PRESET_ORDER.length - 1);
    await page.click('.level-tile.is-current');
    await page.locator('#gallery-modal').waitFor({state:'hidden'});
    const toolStyles = await page.locator('.tool-row button').evaluateAll(buttons => buttons.map(button => {
      const style = getComputedStyle(button);
      const badge = getComputedStyle(button.querySelector('b'));
      return [style.backgroundColor, style.borderColor, style.boxShadow, badge.backgroundColor, badge.color];
    }));
    assert.equal(toolStyles.length, 4);
    for (const style of toolStyles) assert.deepEqual(style, toolStyles[0]);
    assert.equal(await page.locator('.tool-row [title]').count(), 0);
    const counts = () => page.locator('.tool-row button b').allTextContents();
    assert.deepEqual(await counts(), ['3','3','2','3']);
    for (const id of ['hint','hint','rotate','btn-rescue','boost','boost']) await page.click('#' + id);
    assert.deepEqual(await counts(), ['2','2','1','3']);
    await page.click('#pause');
    await page.click('#go-home');
    assert.equal(await page.textContent('#play-label'), 'Level 1');
    await page.click('#play');
    assert.deepEqual(await counts(), ['2','2','1','3']);
    await page.click('#pause');
    await page.click('#btn-restart');
    await page.locator('#pause-modal').waitFor({state:'hidden'});
    assert.deepEqual(await counts(), ['3','3','2','3']);
    await page.reload();
    await page.click('#settings');
    assert.equal(await vibration.getAttribute('aria-pressed'), 'false');
    await page.click('#settings-close');
    await page.evaluate(ids => localStorage.setItem('rugwash_profile_v3', JSON.stringify({
      records: Object.fromEntries(ids.map(id => [id, { stars:3 }])), boosts:15
    })), PRESET_ORDER.slice(0, -1));
    await page.reload();
    for (const id of ['play','pause','go-home']) await page.click('#' + id);
    await page.locator('#home').waitFor({state:'visible'});
    assert.equal(await page.textContent('#play-label'), 'Level 12');
    for (const screen of screens) await checkHome(page, ...screen);
    for (const screen of [screens[0],screens[1],screens[2],screens[5]]) await checkDialogs(page,screen);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
