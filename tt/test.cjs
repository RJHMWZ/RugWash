// Run the packaged JS with a TT-only interface. Chromium supplies test canvas pixels and image decoders.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,process.argv[2]||'../release/tt');
const out=path.resolve(__dirname,'../release/screenshots');
fs.mkdirSync(out,{recursive:true});
// Keep this check independent of the bundler so a future resize or recompression fails CI.
async function verifyPackage(){
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'game.json'),'utf8')).deviceOrientation,'portrait');
 const {MANIFEST}=(await import('../src/rug-wash/assets.js')).default;
 const required=['homeFloor','oddRugs','spills','rug_back_clean','foamTexture','foamSuds',
   'cleanerGrip','scrubberBody','washerJet','squeegee','debrisCan','debrisLeaves','debrisTwigs'];
 for(const id of required){
   const source=path.resolve(__dirname,'../assets',MANIFEST[id]);
   const packed=path.join(root,'art',id+path.extname(source));
   assert(fs.readFileSync(source).equals(fs.readFileSync(packed)),id+' must ship at original quality');
 }
 const bytes=fs.readdirSync(root,{recursive:true}).reduce((total,name)=>{
   const file=fs.statSync(path.join(root,name));
   return total+(file.isFile()?file.size:0);
 },0);
 assert(bytes<=4*1024*1024,'Package over 4 MiB');
 console.log('Verified',required.length,'original textures, package',bytes,'bytes');
}
// Check the actual MP3 decoder output, including codec peaks and encoder padding.
async function verifySounds(page){
 const {measure}=require('./levels.cjs');
 const names=fs.readdirSync(path.join(root,'sfx')).filter(f=>f.endsWith('.mp3'));
 const levels=[];
 await page.evaluate(()=>{window.decoder=new OfflineAudioContext(1,1,24000)});
 for(const name of names){
   const samples=await page.evaluate(async file=>{
     const data=await (await fetch('sfx/'+file)).arrayBuffer();
     const sound=await decoder.decodeAudioData(data);
     return Array.from(sound.getChannelData(0));
   },name);
   const {level,peak}=measure(samples,24000);
   assert(level>=-29 && level<=-19 && peak<.5,name+' level '+level+' peak '+peak);
   levels.push(level);
 }
 const spread=Math.max(...levels)-Math.min(...levels);
 assert(levels.length && spread<8,'Excessive SFX spread '+spread);
 console.log('Decoded',levels.length,'effects, short-term spread',spread.toFixed(1),'dB');
}
async function test(){
 await verifyPackage();
 const browser=await chromium.launch({channel:'chrome'});
 try {
   const p=await browser.newPage({viewport:{width:390,height:844}});
   const errors=[];
   p.on('pageerror',e=>{console.error(e.stack.slice(0,550));errors.push(e.message)});
   p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,200))});
   await p.route('**/*',route=>{
     const url=new URL(route.request().url());
     if(url.origin!=='http://local.test')return route.abort();
     if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100vw;height:100vh}</style>'});
     const file=path.resolve(root,'.'+url.pathname);
     if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){errors.push(file);return route.abort()}
     return route.fulfill({path:file});
   });
   await p.goto('http://local.test/');
   await verifySounds(p);
   const packed=fs.readFileSync(path.join(root,'game.js'),'utf8');
   const launch=(source=packed)=>p.evaluate(code=>{
     const events={},clips=[],ready=[],labels=new Set(),volumes=[],scales={};
     const analytics=[],requests=[],videos=[];
     let screen,frames=0,wide=false;
     const api={
       getSystemInfo({success}){success(api.getSystemInfoSync())},
       getNetworkType({success}){success({networkType:'wifi'})},
       getLaunchOptionsSync(){return {scene:1001,query:{}}},
       onNetworkStatusChange(){},
       reportScene({sceneId}){ready.push(sceneId)},
       reportAnalytics(name,data){analytics.push([name,data.level||data.ad_reward_type])},
       login({success}){success({code:'test-login'})},
       request({url,success}){
         requests.push(url);
         const data=url.endsWith('/login/tiktok')?{code:0,data:{open_id:'offline',access_token:'fake',refresh_token:'fake'}}:{code:0};
         success?.({statusCode:200,data});
       },
       createRewardedVideoAd({adUnitId}){
         const ad={adUnitId,load:async()=>{},onClose(fn){this.close=fn},onError(fn){this.error=fn},
           show:async()=>{videos.push(ad);if(driver.fail)throw Error('mock show failure')}};
         return ad;
       },
       createCanvas(){
         const c=document.createElement('canvas');
         if(!screen){
           screen=c;document.body.append(c);
           const g=c.getContext('2d'),draw=g.fillText.bind(g);
           g.fillText=(text,...args)=>{
             labels.add(text);
             if(['Next Level','New pieces','+5 moves','Home','Replay'].includes(text))scales[text]=g.getTransform().a;
             draw(text,...args);
           };
         }
         return c;
       },
       createImage:()=>new Image(),getSystemInfoSync:()=>wide
         ? {windowWidth:844,windowHeight:390,pixelRatio:3,safeArea:{top:0,left:48,right:796,bottom:390}}
         : {windowWidth:390,windowHeight:844,pixelRatio:3,safeArea:{top:40,left:0,right:390,bottom:824}},
       getStorageSync:key=>localStorage.getItem(key),setStorageSync:(k,v)=>localStorage.setItem(k,v),
       removeStorageSync:k=>localStorage.removeItem(k),vibrateShort(){},
       createInnerAudioContext(){return {
         set volume(v){volumes.push(v);this.gain=v},
         get volume(){return this.gain},
         play(){clips.push(this.src)},stop(){},destroy(){}
       }}
     };
     for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Show','Hide','MemoryWarning','WindowResize'])
       api['on'+name]=fn=>(events[name]||=[]).push(fn);
     const emit=(type,x,y)=>events[type].forEach(fn=>fn({changedTouches:[{identifier:1,clientX:x,clientY:y}]}));
     window.driver={emit,clips,labels,ready,volumes,scales,analytics,requests,videos,get frames(){return frames},
       gravity:()=>typeof host.GravityAnalyticsAPI==='function',
       rotate(value){wide=value;emit('WindowResize')}};
     const raf=fn=>requestAnimationFrame(t=>{frames++;fn(t)});
     const host={TTMinis:{game:api},performance};
     Function('globalThis','document','window','navigator','Laya','Path2D','ResizeObserver','Image','requestAnimationFrame',code)(
       host,undefined,undefined,undefined,undefined,undefined,undefined,undefined,raf);
   },source);
   // Inject test-only settings in memory. No production identifiers, ad views or network requests.
   const {bundleGame}=require('./build.cjs');
   const art=Object.fromEntries(fs.readdirSync(path.join(root,'art')).map(f=>[path.parse(f).name,'art/'+f]));
   const ivy=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../settings/plugin-IvySdkSettings.json'),'utf8'));
   const source=Buffer.from(await bundleGame(art,{
     forcePlatform:'tt',features:{...ivy.features,ads:true,analytics:true,gravity:true},
     tt:{appId:'offline',appName:'Test',packageName:'offline.test',enable:true,channel:'TT',versionCode:'1',
       gravityAccessToken:'offline',rewardedAds:[{tag:'rugwash_video',adUnitId:'mock-video',adIntervals:0}]}
   })).toString();
   await launch(source);
   const wait=ms=>p.waitForTimeout(ms);
   const shot=name=>p.screenshot({path:path.join(out,'tt-'+name+'.png')});
   const event=(...args)=>p.evaluate(a=>driver.emit(...a),args);
   const tap=async(x,y)=>{await event('TouchStart',x,y);await event('TouchEnd',x,y);await wait(320)};
   const profile=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('rugwash_profile_v3')));
   const until=async label=>p.waitForFunction(t=>driver.labels.has(t),label,{timeout:8000});
   async function checkPulse(primary,secondary,shotName){
     const atScale=(min,max)=>p.waitForFunction(([a,b,min,max])=>{
       const ratio=driver.scales[a]/driver.scales[b];
       return ratio>=min && ratio<=max;
     },[primary,secondary,min,max],{timeout:4000});
     await atScale(1.032,1.04);
     await shot(shotName);
     await atScale(.999,1.003);
   }
   await until('Level 1');await wait(380);await shot('home');
   async function rotate(wide){
     await p.setViewportSize(wide?{width:844,height:390}:{width:390,height:844});
     await p.evaluate(value=>driver.rotate(value),wide);
     await wait(300);
   }
   await rotate(true);
   await shot('wide-home');
   assert.deepEqual(await p.evaluate(()=>{
     const c=document.querySelector('canvas'),g=c.getContext('2d');
     return [.35,.39,.61,.65].map(x=>g.getImageData(x*c.width,c.height/2,1,1).data[3]===255 &&
       g.getImageData(x*c.width,c.height/2,1,1).data.slice(0,3).every(n=>n===0));
   }),[true,false,false,true]);
   await tap(42,40);
   assert.equal(await p.evaluate(()=>driver.labels.has('Settings')),false);
   await tap(336,195);await until('Settings');
   await rotate(false);await tap(338,345);
   await tap(42,432);await until('Settings');await shot('settings');await tap(338,345);
   await tap(348,432);await until('Leaderboard');await until('0 PTS');await until('Close');await shot('home-rank');
   await tap(195,638);
   assert.equal(await p.evaluate(()=>driver.labels.has('Level clear!')),false);
   await p.evaluate(()=>driver.labels.clear());
   assert.deepEqual(await p.evaluate(()=>driver.ready),[]);
   await tap(195,722);await wait(500);await shot('board');
   console.log('start',await p.evaluate(()=>Array.from(driver.labels).slice(-12)));
   assert.equal((await profile()).run.state.levelNum,1);
   await event('Hide');await wait(120);const before=await p.evaluate(()=>driver.frames);await wait(190);
   assert.equal(await p.evaluate(()=>driver.frames),before);
   await event('Show');await until('Resume');await tap(195,425);
   async function drag(x,tx,ty){
     await event('TouchStart',x,644);await event('TouchMove',tx,ty);await event('TouchEnd',tx,ty);await wait(420);
   }
   await rotate(true);
   // Drop the first piece on row three in the centred 9:16 frame.
   await event('TouchStart',353,306);
   await event('TouchMove',410,123);
   await event('TouchEnd',410,123);
   await wait(650);await shot('wide-sweep');
   assert.equal((await profile()).run.state.moveCount,1);
   assert.equal((await profile()).run.state.clearsTotal,1);
   await rotate(false);
   await wait(1950);await drag(195,195,470);
   assert.equal((await profile()).run.state.moveCount,2);
   await p.waitForFunction(()=>JSON.parse(localStorage.rugwash_profile_v3).run?.wash?.mask,{},{timeout:10000});
   await wait(600);await shot('rinse');
   await event('TouchStart',98,348);await wait(175);await shot('blast');
   await event('TouchEnd',98,348);await wait(240);
   assert.equal((await profile()).run.wash.mask[108],'1');
   await event('MemoryWarning');
   await event('TouchStart',24,260);
   for(let i=0;i<7;i++){
     await event('TouchMove',i%2?25:364,263+i*58);
     await wait(210);
   }
   await event('TouchEnd',358,600);
   await until('Leaderboard');await until('Continue');await wait(2100);await shot('rank');
   await tap(195,638);await until('Level clear!');await checkPulse('Next Level','Home','win');
   await tap(195,595);await wait(2100);
   const clips=await p.evaluate(()=>driver.clips);
   const gains=await p.evaluate(()=>driver.volumes);
   assert(gains.every(v=>v>0 && v<=1) && gains.some(v=>v<.88),'Expected overlap attenuation');
   console.log('sound events',clips.length);
   for(const id of ['jet','BubbleBlast','RankLaunch','RankLanding','Reveal'])assert(clips.includes('sfx/'+id+'.mp3'),id);
   for(const file of clips)assert(fs.existsSync(path.join(root,file)),file);
   assert.equal((await profile()).run.state.levelNum,2);
   assert.deepEqual(await p.evaluate(()=>driver.ready),[9999]);
   assert.deepEqual(await p.evaluate(()=>driver.analytics.filter(([name])=>name.startsWith('round_'))),[
     ['round_start','level_1'],['round_pass','level_1'],['round_start','level_2']
   ]);
   // Exercise saved progress through a complete restart, including a blocked tray.
   const saved=await profile();
   const state=saved.run.state;
   state.board=state.board.map((row,r)=>row.map((_,c)=>r===c?null:{pieceId:'occluded',seed:12,placedAt:0}));
   state.tray=state.tray.map(piece=>({...piece,shapeId:'domH',rows:1,cols:2,cells:[[0,0],[0,1]]}));
   state.moveCount=1;
   await p.evaluate(value=>localStorage.setItem('rugwash_profile_v3',JSON.stringify(value)),saved);
   await p.reload();await launch();await until('Level 2');await tap(195,722);
   await until('No space');await checkPulse('New pieces','Replay','blocked');
   // The outer edge remains tappable even when the animation contracts.
   await tap(32,421);await wait(450);
   assert((await profile()).run.state.tray.every(piece=>piece.shapeId==='dot1'));
   await tap(37,74);await until('Resume');await tap(280,495);await wait(300);
   assert.equal((await profile()).totalScore,saved.totalScore);
   // Exercise the packaged tool, including cancellation and its own water cue.
   await p.evaluate(()=>localStorage.setItem('rugwash_profile_v3',JSON.stringify({boosts:2})));
   await p.reload();await launch();await until('Level 1');await tap(195,722);
   await tap(339,782);await shot('cross-aim');await tap(339,782);
   assert.equal((await profile()).boosts,2);
   await tap(339,782);await tap(173,323);await wait(110);await shot('cross-jet');
   const used=await profile();
   assert.equal(used.boosts,1);
   assert.equal(used.run.state.clearsTotal,2);
   assert.equal(used.run.state.moveCount,1);
   assert(await p.evaluate(()=>driver.clips.includes('sfx/CrossJet.mp3')));
   await p.evaluate(()=>localStorage.clear());
   await p.reload();await launch(source);await until('Level 1');await tap(195,722);
   assert(await p.evaluate(()=>driver.gravity()));
   assert(await p.evaluate(()=>driver.requests.some(url=>url.endsWith('/login/tiktok'))));
   await tap(37,74);await until('Resume');await tap(112,495);await wait(450);
   const analytics=()=>p.evaluate(()=>driver.analytics.filter(([name])=>!name.startsWith('sdk_')));
   assert.deepEqual(await analytics(),[['round_start','level_1'],['ingame_restart','level_1'],['round_start','level_1']]);
   await p.evaluate(()=>driver.fail=true);await tap(51,782);
   assert.equal((await profile()).hints,0);
   await p.evaluate(()=>driver.fail=false);
   const closeVideo=async ended=>{
     await p.evaluate(ended=>{
       const ad=driver.videos.at(-1);
       if(ad.adUnitId!=='mock-video')throw Error('Wrong placement');
       ad.close({isEnded:ended});ad.close({isEnded:true});
     },ended);
     await wait(350);
   };
   await tap(51,782);await closeVideo(false);
   assert.equal((await profile()).hints,0);
   await tap(51,782);await closeVideo(true);
   assert.equal((await profile()).hints,1);
   assert.equal((await analytics()).filter(([n])=>n==='reward_shown').length,2);
   assert.deepEqual((await analytics()).at(-1),['reward_shown','hint']);
   const failed=await profile();
   failed.run.state.moveCount=failed.run.state.moveLimit;
   await p.evaluate(save=>localStorage.setItem('rugwash_profile_v3',JSON.stringify(save)),failed);
   await p.reload();await launch(source);await until('Level 1');await tap(195,722);await until('Out of moves');await wait(300);
   assert.deepEqual((await analytics()).at(-1),['round_fail','level_1']);
   await tap(195,421);await closeVideo(false);
   assert.equal((await profile()).run.state.moveLimit,failed.run.state.moveLimit);
   await tap(195,421);await closeVideo(true);
   assert.deepEqual((await analytics()).at(-1),['reward_shown','revive']);
   assert((await profile()).run.state.moveLimit>failed.run.state.moveLimit);
   await event('Hide');await wait(100);
   assert(await p.evaluate(()=>driver.requests.some(url=>url.endsWith('/track/event'))));
   assert(await p.evaluate(()=>driver.requests.some(url=>url.includes('gravity-engine.com'))));
   console.log('Offline Ivy SDK ad and analytics checks OK');
   assert.deepEqual(errors,[]);
   console.log('TT API simulation OK');
 } finally {await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
