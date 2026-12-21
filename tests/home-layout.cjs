// Run with Chrome and playwright-core: node tests/home-layout.cjs [web build folder]
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PRESET_ORDER } = require('../src/rug-wash/engine.js');
const root = path.resolve(process.argv[2] || 'release/web');

// A standalone Web export can be current while the IDE still serves older JS.
// A clean checkout without editor build output can still run the Web tests.
for (const bundle of ['bundle.js', 'bundle.scene.js']) {
  const mapPath = path.resolve(__dirname, '../bin/js/bundles', bundle + '.map');
  if (!fs.existsSync(mapPath)) continue;
  const {sources, sourcesContent} = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  const normalize = text => text.replace(/\r\n/g, '\n');
  for (const name of fs.readdirSync(path.resolve(__dirname, '../src/rug-wash'))) {
    if (!/\.(js|ts)$/.test(name)) continue;
    const index = sources.findIndex(file => file.endsWith('/src/rug-wash/' + name));
    const source = fs.readFileSync(path.resolve(__dirname, '../src/rug-wash', name), 'utf8');
    assert.ok(sourcesContent?.[index] && normalize(sourcesContent[index]) === normalize(source),
      'Recompile the LayaAir preview before testing. ' + bundle + ' is out of date for ' + name);
  }
}

async function checkHome(page, width, height, top = 0, bottom = 0, left = 0, right = 0) {
  await page.setViewportSize({ width, height });
  await page.evaluate(area => {
    window.tt = { getWindowInfo: () => ({ safeArea: area }) };
    window.dispatchEvent(new Event('resize'));
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }, { top, bottom: height - bottom, left, right: width - right });

  const scale = width >= height ? height/720 : 1;
  const gameWidth = width >= height ? height*9/16 : width;
  const side = (width-gameWidth)/2;
  left = Math.max(left,side);
  right = Math.max(right,side);
  await page.waitForFunction(([w,h,x]) => {
    const host = document.querySelector('#rug-wash').getBoundingClientRect();
    return Math.abs(host.width-w)<.1 && Math.abs(host.height-h)<.1 && Math.abs(host.x-x)<.1;
  }, [gameWidth,height,side], {timeout:3500});
  await page.waitForTimeout(200);
  const data = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
    const buttons = ['#play', '#settings', '#home-rank'].map(box);
    const wrapped = ['#play-label'].filter(selector => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector(selector).firstChild);
      return range.getClientRects().length > 1;
    });
    return { buttons, wrapped, score:box('#home-score'), icons:document.querySelector('#settings').textContent, logo:box('.logo'), rug:box('.hero-rug') };
  });
  const [play, settings, rank] = data.buttons;
  const label = width + 'x' + height;
  assert.deepEqual(data.wrapped, [], label);
  for (const b of data.buttons) {
    assert.ok(b.left >= left && b.right <= width - right, label + JSON.stringify(data.buttons));
    assert.ok(b.top >= top && b.bottom <= height - bottom && b.height >= 44*scale-.1, label + JSON.stringify(b));
  }
  assert.ok(Math.abs(data.score.left + data.score.width/2 - (left+width-right)/2)<1,label);
  assert.ok(data.score.top >= top && data.score.left > settings.right,label);
  assert.ok(data.score.bottom <= data.logo.top || data.score.left > data.logo.right,label);
  assert.equal(data.icons.trim(), '');
  assert.match(await page.textContent('#play-label'), /^Level \d+$/);
  assert.ok(data.logo.bottom < data.rug.top, label);
  assert.ok(settings.left >= left + 12*scale, label);
  for (const button of [settings,rank]) {
    assert.ok(Math.abs(button.top + button.height/2 - (height+top-bottom)/2) < 1, label);
  }
  assert.ok(Math.abs(settings.left-left - (width-right-rank.right)) < 1, label);
  assert.ok(settings.right < data.rug.left && rank.left > data.rug.right, label);
  assert.ok(settings.width >= Math.min((width-left-right)*.135,(height-top-bottom)*.075), label);
  assert.ok(settings.right <= data.logo.left + data.logo.width * .16, label);
  assert.ok(data.rug.bottom < play.top && play.width <= gameWidth * .55, label);
  assert.ok(data.logo.top >= top, label);
  console.log(label, 'OK');
  return {gameWidth, side, scale};
}

async function checkDialogs(page, [width,height,top=0,bottom=0,left=0,right=0]) {
  const {gameWidth,side,scale} = await checkHome(page, width,height,top,bottom,left,right);
  const homeScore = await page.textContent('#home-score span');
  let reference;
  async function check(id) {
    const modal = page.locator('#' + id + '-modal');
    await modal.waitFor({state:'visible'});
    await modal.evaluate(layer => Promise.all(layer.getAnimations({subtree:true})
      .filter(a => Number.isFinite(a.effect.getTiming().iterations)).map(a => a.finished)));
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
    assert.ok(Math.abs(mask.x-side)<.1 && mask.y===0 && Math.abs(mask.width-gameWidth)<.1 &&
      Math.abs(mask.height-height)<.1,label);
    assert.ok(Math.abs(data.title.x + data.title.width/2 - box.x - box.width/2) < 2, label);
    assert.ok(data.title.y > box.y && data.title.y < box.y + 36 * box.width/390 + 4, label);
    assert.equal(blur,'blur(3px)',label);
    assert.equal(color,'rgba(0, 0, 0, 0.52)', label);
    reference ??= [box.width,blur];
    assert.deepEqual([box.width,blur],reference,label);
    assert.ok(box.width >= Math.min(gameWidth * .68, height * .47),label);
    assert.ok(box.left >= left && box.right <= width-right && box.top >= top && box.bottom <= height-bottom,label);
    assert.equal(data.horizontal,0,label);
    assert.equal(data.overflow,0,label);
  }
  await page.click('#settings');
  await check('settings');
  await page.click('#settings-close');
  await page.click('#play');
  await page.click('#pause');
  await check('pause');
  assert.equal(await page.textContent('#score-value'),homeScore);
  const hud = await page.evaluate(() => {
    const rect = id => document.querySelector(id).getBoundingClientRect().toJSON();
    return { moves:rect('#moves'), pause:rect('#pause'), goal:rect('.goal'), tools:rect('.tool-row'),
      debug:rect('#debug-game'), level:rect('#level-label'), progress:rect('.meter-track'),
      status:rect('#play-status'), score:rect('#score-total') };
  });
  assert.ok(hud.moves.left >= left && hud.moves.top >= top);
  assert.ok(hud.goal.bottom <= hud.tools.top && hud.goal.right <= width - right);
  assert.equal(await page.textContent('#level-label'), 'Level 40');
  assert.ok(Math.abs(hud.debug.right - (width - Math.max(side,right))) < .1);
  assert.ok(Math.abs(hud.debug.top + hud.debug.height / 2 - height / 2) < .1);
  assert.ok(hud.pause.right <= hud.level.left);
  {
    const center = rect => rect.left + rect.width / 2;
    for (const label of [hud.level, hud.moves]) {
      assert.ok(Math.abs(center(label) - center(hud.status)) < 1);
      assert.ok(Math.abs(center(label) - (left + width - right)/2) < 1);
      assert.ok(hud.pause.right < hud.score.left && hud.score.right < hud.status.left);
    }
    assert.ok(await page.isHidden('#moves'));
    assert.ok(await page.isVisible('#level-label'));
    assert.ok(hud.moves.bottom <= hud.progress.top);
    assert.ok(hud.score.right <= width - Math.max(side,right) - 90*scale);
    assert.ok(Math.max(hud.progress.right,hud.moves.right) <= width - Math.max(side,right) - 90*scale);
  }
  assert.equal(await page.locator('#pause-modal').innerText().then(t => t.replace(/\s+/g,' ').trim()), 'Pause Resume Restart Home');
  await page.click('#resume');
  await page.locator('#pause-modal').waitFor({state:'hidden'});
  await page.goto('http://preview.local/?preview=gallery');
  await page.evaluate(area => {
    window.tt = { getWindowInfo: () => ({ safeArea: area }) };
    window.dispatchEvent(new Event('resize'));
  }, {top,bottom:height-bottom,left,right:width-right});
  await check('gallery');
  const grid = page.locator('#rug-card-list');
  assert.equal(await grid.locator('button').count(), PRESET_ORDER.length);
  assert.ok(await grid.evaluate(el => {
    const current = el.querySelector('.is-current').getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const first = el.children[0].getBoundingClientRect();
    const next = [...el.children].map(b => b.getBoundingClientRect()).find(r => r.top > first.top);
    return el.scrollHeight > el.clientHeight && box.height <= 4 * (next.top - first.top) + 4 &&
      el.scrollWidth <= el.clientWidth && next.top > first.bottom &&
      current.top >= box.top - 1 && current.bottom <= box.bottom + 1;
  }));
  assert.equal(await grid.locator('.is-current').textContent(), '40');
  assert.equal(await grid.locator('.level-stars').count(), PRESET_ORDER.length - 1);
  await page.goto('http://preview.local/?preview=rank');
  await page.evaluate(area => {
    window.tt = {getWindowInfo:()=>({safeArea:area})};
    window.dispatchEvent(new Event('resize'));
  }, {top,bottom:height-bottom,left,right:width-right});
  await page.waitForSelector('#rank-modal:not([hidden])');
  await page.waitForFunction(()=>!document.querySelector('#rank-modal').classList.contains('climbing'));
  await check('rank');
  assert.equal(await page.locator('#rank-modal button').count(),1);
  assert.equal(await page.locator('#rank-points').textContent(),'+270 PTS');
  const podium = page.locator('#rank-podium');
  assert.deepEqual(await podium.locator('b').allTextContents(),['#1','#2','#3']);
  const fixed = await podium.boundingBox();
  assert.ok(await podium.evaluate(el => Array.from(el.querySelectorAll('.champ span')).every(score =>
    score.children.length === score.textContent.length &&
    score.firstElementChild.getBoundingClientRect().left >= score.getBoundingClientRect().left &&
    score.lastElementChild.getBoundingClientRect().right <= score.getBoundingClientRect().right)));
  const looping = await page.locator('#rank-modal').evaluate(el => el.getAnimations({subtree:true})
    .filter(a => a.effect.getTiming().iterations === Infinity).map(a => a.animationName));
  for (const name of ['pet-look','pet-blink','rival-look','suds-rise','party-fall']) assert.ok(looping.includes(name),name);
  await page.locator('#rank-scroll').evaluate(el => { el.scrollTop = 0; });
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#rank-rows .ladder-row:not([hidden]) b'))
    .some(el => el.textContent === '#4'));
  assert.deepEqual(await podium.boundingBox(),fixed);
  assert.ok(await page.isHidden('#complete-modal'));
  await page.click('#rank-continue');
  await page.evaluate(area => {
    window.tt = { getWindowInfo: () => ({ safeArea: area }) };
    window.dispatchEvent(new Event('resize'));
  }, {top,bottom:height-bottom,left,right:width-right});
  await check('complete');
  assert.equal(await page.locator('#result-stars span').count(), 3);
  const reveal = await page.locator('.result-rug').evaluate(rug => {
    const clean = rug.querySelector('#result-clean');
    const dirty = rug.querySelector('#result-dirty');
    const line = rug.querySelector('.result-wipe');
    const box = rug.getBoundingClientRect();
    const frames = [0, .5, 1].map(fraction => {
      for (const node of [dirty,line]) {
        const animation = node.getAnimations()[0];
        const {delay,duration} = animation.effect.getTiming();
        animation.pause();
        animation.currentTime = delay + duration * fraction;
      }
      const x = (line.getBoundingClientRect().right - box.left) / box.width;
      const inset = parseFloat(getComputedStyle(dirty).clipPath.split(' ')[1]) || 0;
      return {x,inset};
    });
    return {frames, size:box.width, distinct:clean.toDataURL() !== dirty.toDataURL()};
  });
  assert.ok(reveal.size >= 100*scale && reveal.distinct);
  const [start,mid,end] = reveal.frames;
  assert.ok(start.x > .95 && start.inset === 0);
  assert.ok(mid.x > .2 && mid.x < .8 && Math.abs(mid.x + mid.inset/100 - 1) < .04);
  assert.ok(end.x < .05 && end.inset === 100);
  const buttonIds = id => page.locator('#' + id + '-modal button:visible').evaluateAll(nodes => nodes.map(e => e.id));
  assert.deepEqual(await buttonIds('complete'), ['btn-next-rug','result-home']);
  assert.doesNotMatch(await page.locator('#complete-modal').innerText(), /Moves|Rotary Scrubs|Jets|Replay/i);
  await page.goto('http://preview.local/?preview=fail');
  await page.evaluate(area => {
    window.tt = { getWindowInfo: () => ({ safeArea: area }) };
    window.dispatchEvent(new Event('resize'));
  }, {top,bottom:height-bottom,left,right:width-right});
  await check('fail');
  assert.deepEqual(await buttonIds('fail'), ['revive','retry']);
  // Stop the continuous pulse so Playwright can wait for a stable click target.
  await page.addStyleTag({content:'#revive { animation-play-state: paused !important; }'});
  await page.click('#revive');
  await page.locator('#fail-modal').waitFor({state:'hidden'});
  assert.equal(await page.textContent('#moves-left'), '5');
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
    // The splash fade can delay the first home animation frames.
    await page.waitForSelector('#splash',{state:'hidden'});
    const rug = page.locator('#sample-rug');
    assert.equal(await rug.evaluate(el => getComputedStyle(el).pointerEvents),'none');
    const suds = page.locator('#suds');
    const foamFrame = () => suds.evaluate(canvas => canvas.toDataURL());
    const initialFoam = await foamFrame();
    await page.waitForFunction(frame => document.querySelector('#suds').toDataURL() !== frame, initialFoam);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForTimeout(200);
    const stillFoam = await foamFrame();
    await page.waitForTimeout(200);
    assert.ok(await foamFrame() === stillFoam);
    await page.emulateMedia({reducedMotion:'no-preference'});
    const sampleBox = await rug.boundingBox();
    await page.mouse.move(sampleBox.x + sampleBox.width*.2, sampleBox.y + sampleBox.height*.5);
    await page.mouse.down();
    await page.mouse.move(sampleBox.x + sampleBox.width, sampleBox.y + sampleBox.height*.5, {steps:5});
    await page.mouse.up();
    assert.equal(await rug.getAttribute('aria-valuenow'),null);
    const sweep = await rug.evaluate(el => {
      const brush = el.querySelector('.scrubber');
      const foam = el.querySelector('#suds');
      const dirty = el.querySelector('#hero-dirty');
      const motion = el.getAnimations().find(a => a.animationName === 'sweep-home');
      const duration = motion.effect.getTiming().duration;
      // Measure in the rug's own coordinates, before its perspective transform.
      const transform = el.style.transform;
      el.style.transform = 'translateY(-50%)';
      motion.pause();
      try {
        const rug = dirty.getBoundingClientRect();
        const center = node => {
          const box = node.getBoundingClientRect();
          return (box.x + box.width/2 - rug.x) / rug.width;
        };
        const frames = Array.from({length:33}, (_,i) => {
          motion.currentTime = i * duration / 16;
          const polygon = getComputedStyle(dirty).clipPath;
          const [top,,,bottom] = polygon.slice(8,-1).split(',').map(s => parseFloat(s)/100);
          return {brush:center(brush), foam:center(foam), top, bottom};
        });
        const {width,height} = foam;
        const pixels = foam.getContext('2d').getImageData(0,0,width,height).data;
        const {top,bottom} = frames[0];
        let minAlpha = 255;
        for (let y=0; y<height; y++) {
          const x = Math.floor(width/2 + (top-bottom)*(height/2-y-.5));
          minAlpha = Math.min(minAlpha,pixels[(y*width+x)*4+3]);
        }
        return {frames, minAlpha, visible:[brush,dirty].map(node => getComputedStyle(node).opacity)};
      } finally {
        el.style.transform = transform;
        motion.play();
      }
    });
    assert.deepEqual(sweep.visible,['1','1']);
    assert.ok(sweep.minAlpha >= 220, 'Foam must cover the entire dirty edge');
    assert.ok(sweep.frames[16].brush - sweep.frames[0].brush > .6);
    assert.deepEqual(sweep.frames[32],sweep.frames[0]);
    for (const {brush,foam,top,bottom} of sweep.frames) {
      assert.ok(Math.abs(brush - foam) < .001);
      assert.ok(Math.abs(brush - (top+bottom)/2) < .001);
      assert.ok(Math.abs(top-bottom-.22) < .001);
      assert.ok(bottom > 0 && top < 1);
    }
    const screens = [[1080,1920], [393,852,95,34], [320,568,40,20], [768,1024,24,20],
      [852,393,0,21,59,59], [568,320,0,21,30,30]];
    for (const screen of screens) await checkHome(page, ...screen);
    assert.equal(await page.locator('#home button').count(), 3);
    await page.click('#home-rank');
    await page.waitForSelector('#rank-modal:not([hidden])');
    assert.ok(await page.isVisible('#rank-continue:focus'));
    assert.equal(await page.textContent('#rank-continue'),'Close');
    assert.equal(await page.textContent('#rank-points'),'0 PTS');
    assert.equal(await page.textContent('.my-rank b'),'#1000');
    await page.click('#rank-continue');
    await page.waitForSelector('#rank-modal[hidden]',{state:'attached'});
    assert.ok(await page.isVisible('#home-rank:focus'));
    assert.ok(await page.isHidden('#complete-modal'));
    assert.equal(await page.locator('#stock,#stars,.home-tray,#daily,#orders').count(), 0);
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
    await page.click('#play');
    const toolStyles = await page.locator('.tool-row button').evaluateAll(buttons => buttons.map(button => {
      const style = getComputedStyle(button);
      const badge = getComputedStyle(button.querySelector('b'));
      return [style.backgroundColor, style.borderColor, style.boxShadow, badge.backgroundColor, badge.color];
    }));
    assert.equal(toolStyles.length, 5);
    for (const style of toolStyles) assert.deepEqual(style, toolStyles[0]);
    assert.equal(await page.locator('.tool-row [title]').count(), 0);
    const counts = () => page.locator('.tool-row button b').allTextContents();
    assert.deepEqual(await counts(), ['','','','','']);
    assert.equal(await page.locator('.ad-badge').count(),5);
    await page.evaluate(() => {
      Laya.PlayerConfig.IvySdkSettings = {tt:{rewardedAds:[{tag:'booster_refill',adUnitId:'test-unit'}]}};
      window.calls = [];
      window.tt.createRewardedVideoAd = ({adUnitId}) => ({
        onClose(fn) { window.closeAd = fn; },
        onError(fn) { window.failAd = fn; },
        show() { window.calls.push(adUnitId); return Promise.resolve(); }
      });
    });
    await page.click('#hint');
    await page.evaluate(() => {
      document.querySelector('#rotate').click();
      window.closeAd({isEnded:false});
    });
    assert.deepEqual(await page.evaluate(() => window.calls), ['test-unit']);
    assert.deepEqual(await counts(), ['','','','','']);
    await page.click('#rotate');
    await page.evaluate(() => window.failAd());
    assert.deepEqual(await counts(), ['','','','','']);
    for (const id of ['hint','rotate','btn-rescue','undo','boost']) {
      await page.click('#' + id);
      await page.evaluate(() => {
        window.closeAd({isEnded:true});
        window.closeAd({isEnded:true});
      });
    }
    assert.deepEqual(await counts(), ['1','1','1','1','1']);
    for (const id of ['hint','rotate','boost','boost']) await page.click('#' + id);
    assert.deepEqual(await counts(), ['','','1','1','1']);
    await page.click('#pause');
    await page.click('#go-home');
    assert.equal(await page.textContent('#play-label'), 'Level 1');
    await page.click('#play');
    assert.deepEqual(await counts(), ['','','1','1','1']);
    await page.click('#pause');
    await page.click('#btn-restart');
    await page.locator('#pause-modal').waitFor({state:'hidden'});
    assert.deepEqual(await counts(), ['','','1','1','1']);
    await page.reload();
    await page.click('#settings');
    assert.equal(await vibration.getAttribute('aria-pressed'), 'false');
    await page.click('#settings-close');
    const saved = () => page.evaluate(() => localStorage.getItem('rugwash_profile_v3'));
    const original = JSON.parse(await saved());
    await page.click('#debug-toggle');
    await page.click('#debug-prev');
    assert.equal(await page.textContent('#debug-level'), 'Level 40');
    await page.click('#debug-refill');
    await page.locator('#debug-modal').waitFor({state:'hidden'});
    assert.deepEqual(await counts(), ['9','9','9','9','9']);
    await page.click('#debug-game');
    const beforeSimulation = await saved();
    const centeredRevive = () => page.locator('#revive').evaluate(el => {
      const box = el.getBoundingClientRect();
      const text = el.querySelector('#revive-bonus').getBoundingClientRect();
      const icon = el.querySelector('svg').getBoundingClientRect();
      return Math.abs(text.left + text.right - box.left - box.right) < 1 &&
        icon.left >= box.left && icon.right < text.left;
    });
    await page.click('#debug-empty');
    await page.waitForSelector('#fail-modal:not([hidden])',{timeout:6000});
    assert.equal(await page.textContent('#fail-heading'),'Out of moves');
    assert.equal(await page.textContent('#revive-bonus'),'+5 moves');
    assert.ok(await centeredRevive());
    assert.equal(await page.locator('#revive svg').evaluate(el => getComputedStyle(el).opacity),'0.05');
    assert.equal(await page.locator('#fail-modal button').count(),2);
    await page.click('#retry');
    await page.waitForSelector('#fail-modal[hidden]',{state:'attached'});
    await page.click('#debug-game');
    await page.click('#debug-blocked');
    await page.waitForSelector('#fail-modal:not([hidden])',{timeout:6000});
    assert.equal(await page.textContent('#fail-heading'),'No space');
    assert.equal(await page.textContent('#revive-bonus'),'New pieces');
    assert.ok(await centeredRevive());
    await page.click('#revive');
    await page.waitForSelector('#fail-modal[hidden]',{state:'attached'});
    await page.waitForSelector('#btn-rescue:enabled');
    await page.click('#debug-game');
    await page.click('#debug-last');
    await page.waitForSelector('#debug-game.testing');
    assert.equal(await page.textContent('#moves-left'),'1');
    await page.click('#debug-game');
    for (const stars of [1,2,3]) {
      await page.click('#debug-win'+stars);
      await page.waitForSelector('#rank-continue:visible');
      assert.equal(await page.textContent('#rank-continue'),'Continue');
      await page.click('#rank-continue');
      await page.waitForSelector('#complete-modal:not([hidden])');
      assert.equal(await page.locator('#result-stars .earned').count(),stars);
      assert.equal(await page.locator('#complete-modal button').count(),2);
      assert.equal(await page.textContent('#result-home'),'Home');
      assert.equal(await page.locator('#result-home svg').count(),0);
      assert.ok(await page.locator('#result-home').evaluate(el =>
        el.getBoundingClientRect().top > document.querySelector('#btn-next-rug').getBoundingClientRect().bottom));
      await page.click('#result-home');
      await page.click('#debug-toggle');
      await page.waitForSelector('#debug-modal:not([hidden])');
      assert.equal(await saved(),beforeSimulation);
    }
    await page.click('#debug-auto');
    await page.waitForSelector('#debug-game.running');
    await page.click('#debug-game');
    assert.equal(await page.getAttribute('#debug-game','aria-label'), 'Debug');
    await page.click('#pause');
    await page.click('#go-home');
    await page.locator('#home').waitFor({state:'visible'});
    const changed = JSON.parse(await saved());
    assert.equal(changed.currentOrder, PRESET_ORDER[39]);
    assert.deepEqual(changed.records, original.records);
    assert.equal(await page.textContent('#play-label'), 'Level 40');
    await page.reload();
    await page.waitForSelector('#play:enabled');
    assert.equal(await page.textContent('#play-label'), 'Level 40');
    await page.click('#play');
    assert.deepEqual(await counts(), ['9','9','9','9','9']);
    await page.click('#hint');
    assert.equal(JSON.parse(await saved()).hints, 8);
    await page.reload();
    await page.click('#play');
    assert.deepEqual(await counts(), ['8','9','9','9','9']);
    await page.evaluate(ids => localStorage.setItem('rugwash_profile_v3', JSON.stringify({
      records: Object.fromEntries(ids.map(id => [id, { stars:3 }])), boosts:15
    })), PRESET_ORDER.slice(0, -1));
    await page.reload();
    for (const id of ['play','pause','go-home']) await page.click('#' + id);
    await page.locator('#home').waitFor({state:'visible'});
    assert.equal(await page.textContent('#play-label'), 'Level 40');
    for (const screen of screens) await checkHome(page, ...screen);
    for (const screen of [screens[0],screens[1],screens[2],screens[5]]) await checkDialogs(page,screen);
    // Reproduce the mobile tutorial bug on a 390 × 844 screen with safe insets.
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(() => {
      window.tt = {getWindowInfo:()=>({windowWidth:390,windowHeight:844,
        safeArea:{top:40,bottom:824,left:0,right:390}})};
      window.dispatchEvent(new Event('resize'));
    });
    await page.click('#debug-toggle');
    await page.click('#debug-next'); // From the last order back to level one.
    await page.click('#debug-refill');
    await page.locator('#debug-modal').waitFor({state:'hidden'});
    assert.equal(await page.textContent('#level-label'), 'Level 1');
    const client = await page.context().newCDPSession(page);
    async function drop(x,tx,ty,progress,moves) {
      for (const [type,touchPoints] of [['touchStart',[{x,y:640}]],['touchMove',[{x:tx,y:ty}]],['touchEnd',[]]]) {
        await client.send('Input.dispatchTouchEvent',{type,touchPoints});
      }
      await page.waitForTimeout(380);
      assert.equal(await page.getAttribute('.meter-track','aria-valuenow'),String(progress));
      assert.equal(await page.textContent('#moves-left'),String(moves));
    }
    await drop(195,172,278,0,4); // Wrong piece
    await drop(65,270,450,0,4); // Wrong destination
    await drop(65,172,278,50,3); // Fingertip over the target
    assert.ok(await page.isVisible('#moves'));
    assert.ok(await page.isHidden('#level-label'));
    assert.ok(await page.locator('#play-status').evaluate(el => el.classList.contains('low')));
    // Simulate backgrounding, then losing the entire JS runtime during a wipe.
    const checkpoint = JSON.parse(await saved());
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForSelector('#pause-modal:not([hidden])');
    await page.reload();
    await page.waitForSelector('#play:enabled');
    await page.evaluate(() => {
      window.tt = {getWindowInfo:()=>({windowWidth:390,windowHeight:844,
        safeArea:{top:40,bottom:824,left:0,right:390}})};
      window.dispatchEvent(new Event('resize'));
    });
    await page.click('#play');
    assert.deepEqual(JSON.parse(await saved()),checkpoint);
    assert.equal(await page.textContent('#moves-left'),'3');
    assert.equal(await page.getAttribute('.meter-track','aria-valuenow'),'50');
    await page.click('#undo');
    assert.equal(await page.textContent('#moves-left'),'4');
    assert.equal(await page.getAttribute('.meter-track','aria-valuenow'),'0');
    assert.equal(await page.textContent('#undo-count'),'8');
    assert.ok(await page.isDisabled('#undo'));
    await drop(65,172,278,50,3);
    await page.waitForTimeout(1800);
    await drop(194,195,473,100,2); // Lifted piece over the target

    // Touch the first charge. Its splash reaches beyond the normal spray radius
    // and its center stays clean after losing the runtime.
    await page.waitForSelector('#spray:not([hidden])');
    const stage = await page.locator('#stage').boundingBox();
    const size = Math.floor((stage.width-32)/8)*8;
    const charge = {x:stage.x+stage.width/2-size*.275,
      y:stage.y+(stage.height-size)*.4+size*.275};
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[charge]});
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const sprayed = JSON.parse(await saved()).run.wash.mask;
    assert.equal(sprayed[5*20+4],'1');
    assert.equal(sprayed[5*20+8],'1');
    assert.equal(sprayed[5*20+15],'0');
    await page.reload();
    await page.click('#play');
    await page.waitForSelector('#spray:not([hidden])');
    assert.equal(JSON.parse(await saved()).run.wash.mask,sprayed);

    // Restore a blocked tray with moves and refresh charges still available.
    await page.evaluate(profile => {
      const s = profile.run.state;
      s.board = s.board.map((row,r) => row.map((_,c) =>
        r === c ? null : {pieceId:'p',seed:11,placedAt:0}));
      localStorage.setItem('rugwash_profile_v3',JSON.stringify(profile));
    }, checkpoint);
    await page.reload();
    await page.waitForSelector('#play:enabled');
    await page.evaluate(() => {
      Laya.PlayerConfig.IvySdkSettings = {tt:{rewardedAds:[
        {tag:'booster_refill',adUnitId:'tool-test'}, {tag:'revive',adUnitId:'revive-test'}
      ]}};
      window.calls = [];
      window.tt = {createRewardedVideoAd:({adUnitId}) => ({
        onClose(fn) { window.closeAd = fn; },
        onError(fn) { window.failAd = fn; },
        show() { window.calls.push(adUnitId); return Promise.resolve(); }
      })};
    });
    await page.click('#play');
    await page.waitForSelector('#fail-modal:not([hidden])',{timeout:5000});
    assert.equal(await page.textContent('#fail-heading'),'No space');
    assert.ok(await page.isDisabled('#btn-rescue'));
    assert.deepEqual(JSON.parse(await saved()).run.state.tray, checkpoint.run.state.tray);
    assert.ok(await page.isVisible('#revive-ad'));
    // Playwright waits for stable bounds. Pause the looping pulse during ad retries.
    await page.addStyleTag({ content: '#revive { animation-play-state: paused !important; }' });
    const failedSave = await saved();
    await page.click('#revive');
    assert.ok(await page.isDisabled('#retry'));
    await page.evaluate(() => window.closeAd({isEnded:false}));
    assert.equal(await saved(),failedSave);
    await page.click('#revive');
    await page.evaluate(() => window.failAd());
    assert.equal(await saved(),failedSave);
    await page.click('#revive');
    assert.deepEqual(await page.evaluate(() => window.calls),Array(3).fill('revive-test'));
    await page.evaluate(() => {
      window.closeAd({isEnded:true});
      window.closeAd({isEnded:true});
    });
    await page.waitForSelector('#fail-modal[hidden]',{state:'attached'});
    await page.waitForTimeout(500);
    const revived = JSON.parse(await saved());
    assert.equal(revived.refreshes, checkpoint.refreshes);
    assert.ok(revived.run.state.tray.every(piece => piece.shapeId === 'dot1'));
    assert.equal(await page.textContent('#moves-left'),'3');

    // Award 250 points to land exactly on the second rival's score.
    await page.evaluate(() => localStorage.setItem('rugwash_profile_v3',JSON.stringify({totalScore:10716})));
    await page.reload();
    await page.click('#debug-toggle');
    await page.click('#debug-win3');
    await page.waitForFunction(() => {
      const value = parseInt(document.querySelector('#rank-points').textContent,10);
      return value > 0 && value < 250;
    },null,{timeout:5000});
    await page.waitForSelector('#rank-modal.landed',{timeout:6000});
    assert.equal(await page.textContent('.champ-me strong'),'YOU');
    assert.equal(await page.textContent('.champ-me b'),'#2');
    assert.equal(await page.textContent('.champ-me span'),'10,966');
    assert.ok(await page.isHidden('.my-rank'));
    const places = await page.locator('#rank-rows .ladder-row:not([hidden]) b').allTextContents();
    assert.equal(Math.min(...places.map(text => Number(text.slice(1)))),4);

    await page.click('#rank-continue');
    await page.click('#result-home');
    await page.waitForSelector('#home:visible');
    // The debug win is simulated. Load a real standings snapshot for the lobby.
    await page.evaluate(() => localStorage.setItem('rugwash_profile_v3',JSON.stringify({totalScore:540,lastAward:270})));
    await page.reload();
    await page.waitForSelector('#play:enabled');
    const standingsSave = await saved();
    await page.click('#home-rank');
    await page.waitForSelector('#rank-modal:visible');
    assert.equal(await page.textContent('#rank-points'),'+270 PTS');
    assert.equal(await page.textContent('#rank-gain'),'46');
    assert.equal(await page.textContent('.my-rank b'),'#904');
    await page.click('#rank-continue');
    await page.waitForSelector('#rank-modal[hidden]',{state:'attached'});
    assert.ok(await page.isHidden('#complete-modal'));
    assert.equal(await saved(),standingsSave);
    await page.evaluate(() => localStorage.setItem('rugwash_done_v2','["persian"]'));
    await page.click('#debug-toggle');
    const oldSave = await saved();
    await page.click('#debug-reset');
    await page.click('#debug-cancel');
    assert.equal(await saved(),oldSave);
    await page.click('#debug-next');
    await page.click('#debug-refill');
    await page.click('#debug-game');
    await page.click('#debug-reset');
    await page.click('#debug-erase');
    await page.waitForSelector('#debug-modal[hidden]',{state:'attached'});
    assert.equal(await page.textContent('#home-score span'),'0');
    assert.equal(await page.textContent('#play-label'),'Level 1');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.equal(await saved(),null);
    assert.equal(await page.evaluate(() => localStorage.getItem('rugwash_done_v2')),null);
    await page.reload();
    await page.waitForSelector('#play:enabled');
    assert.equal(await page.textContent('#play-label'),'Level 1');
    await page.click('#play');
    assert.equal(await page.textContent('#moves-left'),'4');
    assert.equal(await page.locator('.ad-badge').count(),5);
    assert.equal(JSON.parse(await saved()).run.state.moveCount,0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
