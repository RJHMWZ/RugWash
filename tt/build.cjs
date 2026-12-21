// npm ci --prefix tt && npm --prefix tt run build. Requires Chrome for baking the existing UI and audio.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright-core');
const esbuild = require('esbuild'), sharp = require('sharp');
const root = path.resolve(__dirname,'..');
const src = path.join(root,'src/rug-wash');
const release = path.join(root,'release');
const debug=process.argv.includes('--debug');
const ideIndex=process.argv.indexOf('--ide-output');
const ide=ideIndex<0?null:path.resolve(process.argv[ideIndex+1]);
const dest=path.join(release,debug?'tt-debug':'tt');
const archive=path.join(release,debug?'RugWash-TT-debug.zip':'RugWash-TT.zip');
const {zipSync,unzipSync}=require('fflate');
const {balance}=require('./levels.cjs');
const zipOptions={level:6,mtime:new Date(2000,0,1)};
fs.mkdirSync(release,{recursive:true});
const files = {};
const entries = {};
function put(file,content) {
  entries[file]=Buffer.from(content);
}

async function artwork() {
  const {MANIFEST} = (await import('../src/rug-wash/assets.js')).default;
  // All 40 levels use oddRugs and homeFloor. Skip only the legacy fallback artwork.
  const fallback=new Set(['bgPatio','rug_persian_front_clean','rug_moss_front_clean','rug_wine_front_clean']);
  for(const name of ['oddRugs','homeFloor']) {
    if(!MANIFEST[name])throw Error('Missing required artwork: '+name);
  }
  for(const [name,source] of Object.entries(MANIFEST)) {
    if(fallback.has(name))continue;
    put(files[name]='art/'+name+path.extname(source),fs.readFileSync(path.join(root,'assets',source)));
  }
}

async function iconsFromSVG(page) {
  const hud=esbuild.buildSync({entryPoints:[path.join(src,'hud.ts')],bundle:true,write:false,format:'iife',globalName:'hud'}).outputFiles[0];
  await page.addScriptTag({content:hud.text});
  // Rasterize the project's original SVG sprites at build time. No HTML or SVG runtime.
  const icons={logo:'.logo',cup:'.cup',gear:'#settings svg',leaderboard:'#home-rank svg',pause:'#pause svg',
    playFace:'#play .play-face',playSymbol:'#play .play-symbol',
    ...Object.fromEntries(['hint','rotate','btn-rescue','undo','boost'].map(n=>[n,'#'+n+' svg']))};
  const sizes={logo:[720,392],playFace:[432,144],playSymbol:[96,96]};
  await page.setViewportSize({width:800,height:450});
  await page.evaluate(()=>{window.original=document.createElement('template');original.innerHTML=hud.markup;document.body.style.margin='0'});
  for(const [key,selector] of Object.entries(icons)) {
    const [width,height]=sizes[key] || [144,144];
    await page.evaluate(([selector,w,h])=>{
      document.querySelector('body > svg')?.remove();
      const svg=original.content.querySelector(selector).cloneNode(true);
      svg.style.cssText='display:block;width:'+w+'px;height:'+h+'px;font:1000 98px "Arial Black","Segoe UI",sans-serif;letter-spacing:-6px;color:#301356';
      document.body.append(svg);
    },[selector,width,height]);
    const png=await page.screenshot({omitBackground:true,clip:{x:0,y:0,width,height}});
    put('art/'+key+'.webp',await sharp(png).webp({quality:94}).toBuffer());
  }
}

async function sounds(page) {
  const {Mp3Encoder} = await import('@breezystack/lamejs');
  const source=fs.readFileSync(path.join(src,'audio.js'),'utf8');
  await page.evaluate(async source=>{
    // Keep procedurally baked sounds stable across rebuilds.
    let seed=1739;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    window.makeAudio=(await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})))).createSoundEffects;
  },source);
  const variants = {ui:['UI'],start:['UI','start'],pause:['UI','pause'],back:['UI','back'],
    place:['Place',3],heavy:['Place',7],warning:['Warning',3],last:['Warning',1],
    single:['ClearChime',1,1],double:['ClearChime',2,2],multi:['ClearChime',3,3],cross:['ClearChime',4,2,true],
    rubber:['RubberStroke',Array.from({length:8},(_,i)=>({start:.16+i*.12,end:.28+i*.12,depth:i%3}))],
    runoff:['Runoff',.9],brush:['Scrubber',540],dual:['Scrubber',1000,true],washer:['PowerWasher',800],
    blade:['Squeegee',900],empty:['Failure',false],blocked:['Failure',true],jet:['startSpray']};
  for(const name of ['Pickup','Snap','Return','Refill','CrossJet','BubbleBlast','RugFlip','FinalRinse','Clean','RankLaunch','RankLanding','Reveal','Revive']) variants[name]=[name];
  for(const id of ['hint','rotate','btn-rescue','undo','boost']) variants[id]=['Tool',id];
  for(const id of ['debrisCan','debrisLeaves','debrisTwigs','lostEye']) variants[id]=['DebrisPop',id];
  for(let i=0;i<3;i++) variants['star'+i]=['Star',i];
  for(let i=0;i<=7;i++) variants['rank'+i]=['RankTick',i];
  for(const [id,args] of Object.entries(variants)) {
    const samples=await page.evaluate(async ([key,...args])=>{
      const loop=key==='startSpray';
      const ctx=new OfflineAudioContext(1,24000*(loop?3:2),24000);
      const audio=makeAudio(()=>ctx);
      audio[loop?key:'play'+key](...args);
      const pcm=(await ctx.startRendering()).getChannelData(0);
      let n=pcm.length;
      while(n>0 && Math.abs(pcm[n-1])<.00015) n--;
      if(!n) throw Error('silent clip '+key);
      return Array.from(pcm.subarray(loop?6000:0,n));
    },args);
    const encoder=new Mp3Encoder(1,24000,56);
    const data=balance(id,samples,24000);
    put('sfx/'+id+'.mp3',Buffer.concat([Buffer.from(encoder.encodeBuffer(data)),Buffer.from(encoder.flush())]));
  }
}

// Cache only derived sprites and clips. The original artwork is always read from source.
async function media() {
  const hash=require('node:crypto').createHash('sha256');
  for(const file of [__filename,require.resolve('./levels.cjs'),path.join(__dirname,'package-lock.json'),path.join(src,'hud.ts'),path.join(src,'audio.js')])
    hash.update(fs.readFileSync(file));
  const cache=path.join(root,'temp','tt-media-'+hash.digest('hex')+'.zip');
  if(fs.existsSync(cache)){
    const saved=unzipSync(fs.readFileSync(cache));
    for(const [name,body] of Object.entries(saved)){
      if(!/^(art\/[\w-]+\.webp|sfx\/[\w-]+\.mp3)$/.test(name))throw Error('Invalid media cache entry');
      put(name,body);
    }
    return;
  }
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage();
    await iconsFromSVG(page);
    await sounds(page);
  } finally {await browser.close()}
  fs.mkdirSync(path.dirname(cache),{recursive:true});
  fs.writeFileSync(cache,zipSync(entries,zipOptions));
}

async function bundleGame(art,settings) {
  const {forcePlatform,tt,features,endpoints,silent}=settings;
  const result=await esbuild.build({entryPoints:[path.join(__dirname,'main.js')],bundle:true,
    write:false,format:'iife',minify:true,target:'es2019',legalComments:'none',
    define:{TT_ART:JSON.stringify(art),TT_DEBUG:String(debug),IVY_SDK_PLATFORM:'"tt"',
      IVY_SETTINGS:JSON.stringify({forcePlatform,tt,features,endpoints,silent})},
    inject:[path.join(__dirname,'platform.js')],
    plugins:[{name:'native',setup(b){
      b.onResolve({filter:/^\.\/(assets|audio)$/},args=>({path:path.join(__dirname,args.path+'.js')}));
    }}]});
  return result.outputFiles[0].contents;
}
async function build() {
  await media();
  await artwork();
  for(const name of Object.keys(entries)){
    if(name.startsWith('art/'))files[path.parse(name).name]=name;
  }
  const readSettings=name=>JSON.parse(fs.readFileSync(path.join(root,'settings',name+'.json'),'utf8').replace(/^\uFEFF/,''));
  const ivy=readSettings('plugin-IvySdkSettings');
  const appid=readSettings('BuildSettings').bytedancegame?.appid?.trim();
  const missing=[];
  if(!appid)missing.push('bytedancegame.appid');
  if(ivy.forcePlatform!=='tt' || !ivy.tt?.enable)missing.push('platform TT');
  for(const key of ['appId','packageName','gravityAccessToken']){
    if(!ivy.tt?.[key]?.trim() && (key!=='gravityAccessToken'||ivy.features?.gravity))missing.push(key);
  }
  if(ivy.features?.ads && !ivy.tt?.rewardedAds?.some(a=>a?.tag && a.adUnitId?.trim()))missing.push('rewardedAds');
  if(missing.length)console.warn('TT setup incomplete:',missing.join(', '));
  put('game.js',await bundleGame(files,ivy));
  // Keep the IDE's project and platform settings, including the App ID when provided.
  const config=(name,defaults)=>put(name,ide?fs.readFileSync(path.join(ide,name)):JSON.stringify(defaults));
  config('game.json',{deviceOrientation:'portrait'});
  config('project.config.json',{projectname:'RugWash',appid:appid||undefined,setting:{es6:false,minified:true,urlCheck:true}});
  const bytes=Object.values(entries).reduce((n,data)=>n+data.length,0);
  if(bytes>4*1024*1024)throw Error('Main package over 4 MiB: '+bytes);
  const zip=zipSync(entries,zipOptions);
  if(ide)publishIDE(ide);
  publish(dest);
  if(!ide && !debug && process.argv.includes('--sync-laya'))publish(path.join(release,'bytedancegame'));
  fs.writeFileSync(archive,zip);
  console.log(archive,zip.length,'bytes');
  console.log('Native TT build:',ide||dest,bytes,'bytes');
}

function writePackage(dir) {
  for(const [name,body] of Object.entries(entries)){
    const file=path.join(dir,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,body);
  }
}

function publishIDE(dir) {
  // Only replace the current IDE task's generated files. Fail closed on unexpected content.
  const generated=new Set([...JSON.parse(fs.readFileSync(0,'utf8')),
    'js/index.js','fileconfig.json','microgame-adapter.js']);
  if(fs.lstatSync(dir).isSymbolicLink() ||
     !fs.readFileSync(path.join(dir,'game.js'),'utf8').includes('microgame-adapter.js'))
    throw Error('Expected a ByteDance IDE export: '+dir);
  const old=[],folders=[];
  for(const item of fs.readdirSync(dir,{recursive:true})){
    const file=path.join(dir,item),name=item.split(path.sep).join('/');
    const info=fs.lstatSync(file);
    if(info.isSymbolicLink())throw Error('Unexpected link: '+file);
    if(info.isDirectory()){folders.push(file);continue}
    if(Object.hasOwn(entries,name))continue;
    if(!generated.has(name))throw Error('Unexpected file in TT export: '+file);
    old.push(file);
  }
  writePackage(dir);
  for(const file of old)fs.unlinkSync(file);
  for(const folder of folders.reverse())if(!fs.readdirSync(folder).length)fs.rmdirSync(folder);
}

function publish(dir) {
  if(fs.existsSync(dir)){
    if(fs.lstatSync(dir).isSymbolicLink() || !fs.existsSync(path.join(dir,'game.json')) ||
       JSON.parse(fs.readFileSync(path.join(dir,'project.config.json'))).projectname!=='RugWash')
      throw Error('Unexpected output directory '+dir);
    // Do not accumulate a full backup on every identical build.
    const names=fs.readdirSync(dir,{recursive:true});
    if(names.every(name=>{
      const info=fs.lstatSync(path.join(dir,name));
      return !info.isSymbolicLink() && (info.isDirectory() || Object.hasOwn(entries,name.split(path.sep).join('/')));
    })){
      writePackage(dir);
      return;
    }
    const backups=path.join(release,'backups');
    fs.mkdirSync(backups,{recursive:true});
    const backup=path.join(backups,path.basename(dir)+'-'+Date.now());
    fs.renameSync(dir,backup);
    console.log('Previous output:',backup);
  }
  writePackage(dir);
}
module.exports={bundleGame};
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
