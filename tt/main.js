import {api,screen,window,document,Control,context,layer,performance} from './platform.js';
import Assets from './assets';
import Audio from './audio';
import {startRugWash} from '../src/rug-wash/game';
import {resultPulse} from '../src/rug-wash/dialogs';
import {hostInsets,portraitFrame,HOME_SWEEP} from '../src/rug-wash/viewport';
import {drawRankBanner,drawRankWake,drawPromotion,rankLime} from '../src/rug-wash/rankArt';
import {createClimb,rivalSlot,rivalScore,rivalName,PLAYER_COUNT} from '../src/rug-wash/leaderboard';
import Tex from '../src/rug-wash/textures';
import {startIvy} from './ivy';

const g=context(screen);
const nodes=new Map();
const node=id=>{
  if(!nodes.has(id))nodes.set(id,new Control(id));
  return nodes.get(id);
};
const board=node('stage');
const tools=['hint','rotate','btn-rescue','undo','boost'];
const targets=[];
const now=()=>performance.now();
const text=id=>node(id).textContent;
const visible=id=>!node(id).hidden;
const pressed=id=>node(id).attrs['aria-pressed']==='true';
const clamp=n=>Math.max(0,Math.min(1,n));
const fmt=x=>String(x).replace(/\B(?=(\d{3})+(?!\d))/g,',');
let w,h,dpr,view,top,bottom,left,right,unit,header,footer,frame,pointer,dialog,ladder,flash;
const controls=()=>visible('home')?0:node('.tool-row').hidden?0:footer;
board.getBoundingClientRect=()=>({left,top:top+header,width:w-left-right,height:h-top-header-bottom-controls()});
function resize() {
  const info={...api.getSystemInfoSync?.(),...api.getWindowInfo?.()};
  const width=Math.round(info.windowWidth||info.screenWidth||screen.width);
  const height=Math.round(info.windowHeight||info.screenHeight||screen.height);
  view=portraitFrame(width,height,hostInsets(width,height,[api]));
  ({width:w,height:h,insets:{top,bottom,left,right}}=view);
  unit=Math.min((w-left-right)/390,(h-top-bottom)/690,1.45);
  const ratio=Math.min(info.pixelRatio||2,2,Math.sqrt(1250000/(width*height)));
  screen.width=Math.round(width*ratio);screen.height=Math.round(height*ratio);
  dpr=window.devicePixelRatio=ratio*view.scale;
  if(view.x){
    g.setTransform(1,0,0,1,0,0);
    g.fillStyle='#000';g.fillRect(0,0,screen.width,screen.height);
  }
  targets.length=0;
  header=Math.round(68*unit);footer=Math.round(80*unit);
  window.emit('resize');
}
resize();
for(const id of ['hero-clean','hero-dirty','result-clean','result-dirty','suds']){
  const size=id==='suds'?320:512;
  const canvas=layer(id==='suds'?160:size,size);
  if(!canvas.dataset)canvas.dataset={};
  nodes.set(id,canvas);
}
const dialogs={
  open(panel){
    panel.hidden=false;
    dialog={panel,start:now(),stars:0};
  },
  close(panel,after){
    if(panel.hidden || panel.hasAttribute('data-closing'))return;
    panel.setAttribute('data-closing','');
    if(dialog)dialog.close=now();
    setTimeout(()=>{
      panel.hidden=true;
      panel.removeAttribute('data-closing');
      if(dialog?.panel===panel)dialog=null;
      after?.();
    },155);
  }
};
const hud={
  ivy:startIvy(),
  querySelector:key=>node(key.replace(/^#/,'')),
  textureSize:Math.min(w,h)<365?512:640,dialogs,
  flashTool:id=>{flash={id,start:now()}},
  createLeaderboard(find,listen,signal,celebrate){
    return {
      show(before,after,reduced){ladder=createClimb(before,after,reduced,celebrate)},
      cancel(){ladder=null}
    };
  }
};

// All HUD coordinates use logical points. The hit rectangles and visual bounds share one layout.
function rect(x,y,width,height,r,fill,stroke,line=1) {
  Tex.roundRect(g,x,y,width,height,r);
  g.fillStyle=fill;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke()}
}
function gradient(y,height,a,b) {
  const color=g.createLinearGradient(0,y,0,y+height);
  color.addColorStop(0,a);color.addColorStop(1,b);
  return color;
}
function label(value,x,y,size,color='#371658',max=w) {
  g.font='bold '+Math.round(size)+'px sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;
  g.fillText(String(value),x,y,max);
}
function image(id,x,y,width,height=width) {
  const img=Assets.get(id);
  if(img)g.drawImage(img,x-width/2,y-height/2,width,height);
}
function hit(id,x,y,width,height,data) {
  targets.push({id,x:x-width/2,y:y-height/2,w:width,h:height,data});
}
const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
function button(id,title,x,y,width,height,gold=false,resultAge=null) {
  const r=height*.33;
  const down=pointer?.key?.id===id;
  // A tap on the expanded edge stays valid when the button contracts or is pressed.
  const bounds=resultAge==null?1:resultPulse.scale;
  hit(id,x,y,width*bounds,height*bounds);
  const breathe=resultAge>resultPulse.delay && !down && !node(id).disabled && !reducedMotion?.matches;
  if(breathe){
    const pulse=.5-.5*Math.cos((resultAge-resultPulse.delay)*2*Math.PI/resultPulse.period);
    const zoom=1+(resultPulse.scale-1)*pulse;
    g.save();
    g.translate(x,y);g.scale(zoom,zoom);g.translate(-x,-y);
    const alpha=g.globalAlpha;
    g.globalAlpha=alpha*pulse;
    rect(x-width/2-6,y-height/2-6,width+12,height+12,r+6,'rgba(255,190,41,.15)');
    rect(x-width/2-3,y-height/2-3,width+6,height+6,r+3,'rgba(255,196,49,.33)');
    g.globalAlpha=alpha;
  }
  const offset=down?3*unit:0;
  rect(x-width/2,y-height/2+4*unit,width,height,r,gold?'#b95300':'#7542ba');
  rect(x-width/2,y-height/2+offset,width,height,r,
    gradient(y-height/2,height,gold?'#ffef73':'#fff',gold?'#ffb42a':'#eee0ff'),
    gold?'#fff9b3':'#d2b1f8',2*unit);
  if(title)label(title,x,y+offset,height*.4,gold?'#633115':'#371658',width*.9);
  if(breathe)g.restore();
}
function score(id,x,y,s) {
  const value=node(id).querySelector('span').textContent||'0';
  image('cup',x-s*1.56,y,s*1.35);
  label(value,x+s*.68,y,s,'#ffeb42',s*2.85);
}
function playButton(x,y,s) {
  const title=text('play-label')||'Loading…';
  hit('play',x,y,205*s,61*s);
  if(pointer?.key?.id==='play')y+=3*s;
  if(Assets.get('playFace'))image('playFace',x,y,195*s,65*s);
  else rect(x-95*s,y-30*s,190*s,60*s,26*s,'#c5fa45','#2d104c',4*s);
  y-=3*s;
  const icon=!node('play').disabled && Assets.get('playSymbol');
  const max=(icon?120:152)*s;
  if(icon){
    // Keep the triangle and label centered together as level numbers grow.
    g.font='bold '+Math.round(23*s)+'px sans-serif';
    const width=Math.min(max,g.measureText(title).width);
    image('playSymbol',x-(width+5*s)/2,y,27*s);
    x+=(27+5)*s/2;
  }
  label(title,x,y,23*s,'#2d104c',max);
}
function home(t) {
  const s=unit,cx=(w+left-right)/2,free=h-top-bottom;
  const bg=Assets.get('homeFloor');
  if(bg)g.drawImage(bg,0,0,w,h);
  const barY=top+39*s;
  const sideY=top+free/2;
  for(const [id,icon,x] of [['settings','gear',left+42*s],['home-rank','leaderboard',w-right-42*s]]){
    image(icon,x,sideY,(pointer?.key?.id===id?47:54)*s);
    hit(id,x,sideY,60*s,60*s);
  }
  rect(cx-74*s,barY-22*s,148*s,44*s,22*s,gradient(barY-22*s,44*s,'#8129ce','#2f0756'),'#ecc3ff',2*s);
  score('home-score',cx,barY,22*s);
  g.save();
  g.translate(cx,top+free*.225);
  g.rotate(-.07);image('logo',0,0,s*270,s*147);g.restore();
  const d=216*s;
  if(!node('play').disabled){
    const still=reducedMotion?.matches;
    const x=d*(.5+HOME_SWEEP.travel*(still?1:-Math.cos(t*.0013)));
    const tilt=d*HOME_SWEEP.tilt;
    g.save();g.translate(cx,top+free*.555);g.rotate(-.155);
    rect(-d*.52,-d*.51,d*1.04,d*1.05,3*s,'#341043');
    g.translate(-d/2,-d/2);
    g.drawImage(node('hero-clean'),0,0,d,d);
    g.save();g.beginPath();
    g.moveTo(x+tilt,0);g.lineTo(d,0);g.lineTo(d,d);g.lineTo(x-tilt,d);
    g.closePath();g.clip();
    g.drawImage(node('hero-dirty'),0,0,d,d);
    g.restore();
    g.drawImage(node('suds'),x-d*.25,0,d*.5,d);
    g.translate(x,d*.5);if(!still)g.rotate(t*.006);image('scrubberBody',0,0,.39*d);
    g.restore();
  }
  playButton(cx,top+free*.87,s);
}
function gameBar(t) {
  const s=unit,cx=(w+left-right)/2,cy=top+header/2;
  const r=board.getBoundingClientRect();
  if(frame)g.drawImage(frame,left,r.top,r.width,r.height);
  const x=left+37*s;
  button('pause','',x,cy,46*s,46*s);
  image('pause',x,cy,18*s);
  const bx=left+68*s,barWidth=Math.min(w-right-76*s-bx,252*s);
  const status=node('play-status').classList;
  const low=status.contains('started') && status.contains('low');
  const current=status.contains('started')?'Moves '+text('moves-left'):text('level-label');
  rect(cx-52*s,top+5*s,104*s,31*s,16*s,gradient(top,35*s,'#8544c8','#29044d'),'#dfa9ff',1.6*s);
  label(current,cx,top+21*s,(low?17+Math.sin(t*.008):17)*s,low?'#ff888b':'white',95*s);
  score('score-total',(cx-52*s+bx)*.5,top+21*s,14*s);
  const y=top+44*s;
  image(visible('spray')?'washerJet':visible('debris-icon')?'debrisLeaves':'foamSuds',bx+11*s,y+6*s,20*s);
  const pct=parseFloat(node('meter-fill').style.width||'0')/100;
  rect(bx+26*s,y,barWidth-26*s,12*s,7*s,'#210c40');
  if(pct>0){
    const width=(barWidth-26*s)*pct;
    const grad=g.createLinearGradient(bx+26*s,y,bx+26*s+width,y);
    grad.addColorStop(0,'#29eddc');grad.addColorStop(1,'#bcff2f');
    rect(bx+26*s,y,width,12*s,7*s,grad);
  }
  if(!controls())return;
  const stride=Math.min((w-left-right)/5.45,72*s),d=stride*.82;
  for(const [i,id] of tools.entries()){
    const btn=node(id),x=cx+(i-2)*stride, y=h-bottom-footer*.52;
    const pulse=flash?.id===id?Math.sin(Math.PI*clamp((t-flash.start)/490)):0;
    g.save();g.globalAlpha=btn.disabled?.6:1;
    button(id,'',x,y,d,d);
    if (id==='boost' && pressed(id)) {
      rect(x-d/2,y-d/2,d,d,d*.33,gradient(y-d/2,d,'#a9ffff','#25c7ff'),'#ddffff',2*s);
      label('×',x,y,d*.64);
    } else image(id,x,y-pulse*d*.23,d*(.8+pulse*.32));
    const count=btn.querySelector('b').textContent;
    const badge=x+d*.39;
    rect(badge-d*.18,y-d*.61,d*.36,d*.36,d*.18,'#7024d4','white',1.8*s);
    if(+count)label(count,badge,y-d*.43,d*.245,'white');
    else {g.fillStyle='white';g.beginPath();g.moveTo(badge-d*.05,y-d*.52);g.lineTo(badge+d*.09,y-d*.43);g.lineTo(badge-d*.05,y-d*.34);g.fill()}
    g.restore();
  }
}
function rankPanel(age,action) {
  if(!ladder)return;
  const f=ladder.frame(age,3);
  const {rank,score,lift,bounce}=f;
  rect(-160,56,320,94,0,gradient(56,94,'#48178e','#8b25d3'));
  const showChange=ladder.climb>0 && f.t===1;
  const points=visible('home') && !f.points ? fmt(score) : '+'+fmt(f.points);
  label(points+' PTS',showChange?-78:0,74,18,'#ffeb68',136);
  if(showChange){
    rect(-3,61,146,26,13,'#300750','#9652cb');
    label('#'+ladder.start,29,74,15,'#ead6ff',54);
    label('→',67,74,17,'#fff');
    label('#'+ladder.end,105,74,17+3*bounce,rankLime,59);
  }
  for(let i=0;i<14;i++){
    const y=(i*13+age*.063)%86;
    rect((i%2?1:-1)*(104+i*17%49),56+y,4,6,1,['#ff6993','#fff173','#35eadd'][i%3]);
  }
  if(ladder.climb)drawRankBanner(g,0,118,.86,f);
  else label('#'+rank,0,114,32,'#cbff25',290);

  for(let n=1;n<=3;n++){
    const me=n===rank,id=n-(n>rank?1:0);
    const x=[0,0,-101,101][n],y=(n===1?158:175)-(me?6*bounce:0);
    const points=fmt(me?score:rivalScore(id));
    const color=['','#ffda43','#badcfc','#ff9766'][n];
    rect(x-48,y,96,77,12,color,me?'#91e000':'white',me?4:2);
    label('#'+n,x,y+15,18);
    label(me?'YOU':rivalName(id),x,y+36,13,'#341358',88);
    label(points.slice(0,1+Math.floor(age/100)),x,y+58,18,'#481079',90);
  }
  // Transform into the same top-left coordinates used by the Web list.
  g.save();
  g.translate(-150,260);
  g.beginPath();g.rect(0,0,300,126);g.clip();
  if(lift)rect(0,0,300,126,12,'rgba(54,17,86,'+lift+')');
  function row(n,id,y,me) {
    g.save();
    g.translate(150,y);
    if(me)g.scale(1,f.scaleY);
    else {
      const pass=lift?clamp((1-Math.abs((y-cy)/42))*2):0;
      g.scale(1-.1*lift-.1*pass,1-.17*lift-.2*pass);
      g.globalAlpha*=1-.22*lift-.7*pass;
    }
    const ink=me?'#301055':lift>.62?'#fff':'#552180';
    if(me && lift){
      g.shadowColor=rankLime;
      g.shadowBlur=16*dpr*lift;
    }
    rect(-148,-19,296,38,11,me?rankLime:'rgba(255,255,255,'+(1-.87*lift)+')',me?'#572273':'#cda2f2',me?2:1);
    g.shadowBlur=0;
    label('#'+n,-109,0,me?14+2*f.pulse+3*bounce:14,ink,46);
    label(me?'YOU':rivalName(id),-17,0,16,ink,126);
    label(fmt(me?score:rivalScore(id)),97,0,16,ink,62);
    g.restore();
  }
  const cy=(f.y+f.dy+.5)*42;
  const first=3+Math.floor(f.offset);
  for(let id=first;id<Math.min(first+5,PLAYER_COUNT);id++){
    const n=id+Number(id>=rank);
    if(n>3)row(n,id,(rivalSlot(id,f.pos,f.offset)+.5)*42,false);
  }
  if(rank>3){
    row(rank,0,cy,true);
    drawRankWake(g,300,126,cy,42,f);
  }
  g.restore();
  if(f.jump){
    g.save();
    g.translate(-150,150);
    drawPromotion(g,f,ladder.start,ladder.end,300,100,42);
    g.restore();
  }
  action('rank-continue',text('rank-continue'),420,true);
}
function victory(age,action,panel) {
  const stars=node('result-stars').children;
  for(let i=0;i<3;i++) {
    const earned=stars[i]?.classList.contains('earned');
    const p=clamp((age-240-i*140)/300);
    if(earned && p>0 && dialog.stars<=i){Audio.playStar(i);dialog.stars=i+1}
    label('★',(i-1)*53,i===1?84:90,earned?41*(p+.5*Math.sin(Math.PI*p)):37,earned?'#ffae15':'#ba94db');
  }
  const d=220,u=clamp((age-420)/1500),split=d*(1-u*u*(3-2*u));
  if(u>0&&!dialog.wiping){Audio.playReveal();dialog.wiping=true}
  if(u===1&&!dialog.shone){Audio.playClean();dialog.shone=true}
  g.save();g.translate(-d/2,116);
  rect(-3,-3,d+6,d+6,9,'#622092');
  g.drawImage(node('result-clean'),0,0,d,d);
  if(split>0){
    g.save();g.beginPath();g.rect(0,0,split,d);g.clip();g.drawImage(node('result-dirty'),0,0,d,d);g.restore();
    rect(split-1,0,3,d,1,'#fff');
  }
  g.restore();
  action('btn-next-rug',text('btn-next-rug'),373,true);
  label('Home',0,422,17);hit('result-home',0,422,144,38);
}
function modal(t) {
  const {panel,start,close}=dialog;
  const id=panel.id,age=t-start;
  const alpha=clamp(close?(close+155-t)/155:age/180);
  const [title,height]=({
    'settings-modal':['Settings',206],'pause-modal':['Pause',210],
    'fail-modal':[text('fail-heading'),216],'rank-modal':['Leaderboard',462],
    'complete-modal':['Level clear!',451],'gallery-modal':['Levels',420],
    'debug-modal':[text('debug-title'),470]
  })[id];
  targets.length=0;
  rect(0,0,w,h,0,'rgba(10,1,25,'+(.63*alpha)+')');
  const scale=Math.min((w-left-right-32)/320,(h-top-bottom-32)/height,1.45)*(.9+.1*alpha);
  const cx=(w+left-right)/2,cy=(h+top-bottom-height*scale)/2;
  g.save();g.translate(cx,cy);g.scale(scale,scale);g.globalAlpha=alpha;
  rect(-162,4,324,height,23,'#431474','#dbb9ff',2);
  rect(-160,0,320,height,20,gradient(0,height,'#fff','#e8d5ff'),'#833ac7',2);
  rect(-160,0,320,56,18,gradient(0,56,'#993dee','#541393'));
  rect(-160,35,320,21,0,'#591599');
  image('boost',-131,29,49);
  for (let i=0;i<5;i++) {
    const y=10+((t*.02+13*i)%40);
    rect(105+i*9,y,6,6,3,'#69e9fc','#fff');
  }
  label(title,0,28,23,'white',214);
  const action=(key,name,y,gold=false)=>{
    const guide=!close && (key==='btn-next-rug' || key==='revive');
    button(key,name,0,y,286,46,gold,guide?age:null);
  };
  if (id==='settings-modal') {
    button('settings-close','×',132,26,34,34);
    action('home-sound','Sound    '+text('sound-state'),96,pressed('home-sound'));
    action('vibration','Vibration    '+text('vibration-state'),158,pressed('vibration'));
  } else if (id==='pause-modal') {
    action('resume','Resume',98,true);
    button('btn-restart','Restart',-74,161,138,43);button('go-home','Home',74,161,138,43);
  } else if (id==='fail-modal') {
    action('revive',(visible('revive-ad')?text('revive-ad')+'  ·  ':'')+text('revive-bonus'),98,true);
    action('retry','Replay',162);
  } else if(id==='complete-modal') victory(age,action,panel);
  else if(id==='rank-modal')rankPanel(age,action);
  else if(id==='gallery-modal'){
    button('btn-close-gallery','×',132,26,34,34);
    node('rug-card-list').children.forEach((item,i)=>{
      const x=(i%5-2)*59,y=87+Math.floor(i/5)*43;
      button('rug-card-list',i+1,x,y,51,34,item.classList.contains('is-current'));
      targets[targets.length-1].data=item;
    });
  } else if(TT_DEBUG && id==='debug-modal'){
    button('debug-close','×',132,26,34,34);
    if(visible('debug-confirm')){
      action('debug-cancel','Cancel',150);action('debug-erase','Erase',210,true);
    }else{
      label(text('debug-level'),0,82,20);
      ['prev','next','start','refill','auto','continue','empty','blocked','last','win1','win2','win3','reset'].forEach((key,i)=>{
        button('debug-'+key,key==='continue'?'Chain '+(node('debug-continue').checked?'On':'Off'):key,i%2?74:-74,124+Math.floor(i/2)*49,134,37);
      });
    }
  }
  g.restore();
  for(const r of targets){r.x=cx+r.x*scale;r.y=cy+r.y*scale;r.w*=scale;r.h*=scale}
}

const signal=new Control('lifetime');
const game=startRugWash(hud,board,c=>{frame=c},signal);
let last=-Infinity, scheduled=false, dirty=true, reported=false;
function request(){
  if(!scheduled&&!document.hidden){scheduled=true;requestAnimationFrame(draw)}
}
function draw(){
  scheduled=false;
  if(document.hidden)return;
  const t=now();
  const menu=visible('home');
  const fps=!menu && !dialog && pointer ? 60 : 30;
  if(!dirty && t-last<1000/fps-1){request();return}
  last=t;dirty=false;
  game.frame(t);
  targets.length=0;
  g.setTransform(dpr,0,0,dpr,(screen.width-w*dpr)/2,0);
  if(view.x){
    g.save();g.beginPath();g.rect(0,0,w,h);g.clip();
  }
  g.fillStyle='#37155f';g.fillRect(0,0,w,h);
  if(visible('home')) home(t);else gameBar(t);
  if(TT_DEBUG){
    if(visible('home'))button('debug-toggle','D',left+20*unit,h-bottom-25*unit,32*unit,32*unit);
    else if(visible('debug-game'))button('debug-game','D',w-right-17*unit,h/2,30*unit,30*unit);
  }
  if(dialog)modal(t);
  // Report once, after publishing a playable board with live touch targets.
  if (!reported && frame && !dialog && !visible('home')) {
    reported=true;
    try {if(api.reportScene) api.reportScene({sceneId:9999,fail:e=>console.warn('GAME_READY',e)})}
    catch(e){console.warn('GAME_READY',e)}
  }
  if(visible('session-note'))label('Storage unavailable',w/2,h-bottom-12*unit,12*unit,'white');
  if(view.x)g.restore();
  request();
}
function target(x,y){
  return targets.find(r=>x>=r.x&&y>=r.y&&x<=r.x+r.w&&y<=r.y+r.h);
}
function touch(type,event){
  const points=event.changedTouches?.length?event.changedTouches:event.touches;
  let pt=points && Array.from(points).find(p=>!pointer||pointer.id===(p.identifier??0));
  if(!pt && pointer && type==='pointercancel')pt=pointer.pt;
  if(!pt)return;
  const x=((pt.clientX??pt.pageX??pt.x)-view.x)/view.scale;
  const y=(pt.clientY??pt.pageY??pt.y)/view.scale;
  if(type==='pointerdown'){
    if(pointer || dialog?.close || x<0 || x>=w || y<0 || y>=h)return;
    const key=target(x,y);
    if(!key && (dialog || visible('home') || y<top+header || y>=h-bottom-controls()))return;
    pointer={id:pt.identifier??0,key,pt};
  }
  if(!pointer)return;
  dirty=true;
  const {id,key}=pointer;
  if(!key)board.emit(type,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});
  else if(type==='pointerup' && target(x,y)?.id===key.id && !node(key.id).disabled) {
    if(key.data) {
      if(!key.data.disabled)node(key.id).emit('click',{target:{closest:()=>key.data}});
    } else if(key.id==='debug-continue')node(key.id).checked=!node(key.id).checked;
    else node(key.id).emit('click');
  }
  if(type==='pointerup'||type==='pointercancel')pointer=null;
}
api.onTouchStart(e=>touch('pointerdown',e));
api.onTouchMove(e=>touch('pointermove',e));
api.onTouchEnd(e=>touch('pointerup',e));
api.onTouchCancel(e=>touch('pointercancel',e));
api.onWindowResize?.(()=>{pointer=null;resize();dirty=true});
api.onHide?.(()=>{document.hidden=true;pointer=null;Audio.silence()});
api.onShow?.(()=>{document.hidden=false;resize();dirty=true;request()});
api.onMemoryWarning?.(()=>{Tex.clearFoamCache();Audio.dispose()});
node('session-note').hidden=true;
request();
