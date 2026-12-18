// Private bindings injected into the shared controller. No changes to globalThis.
export const api = globalThis.TTMinis?.game || globalThis.TTMINIS?.game || globalThis.tt || globalThis.jssdk;
// The supplied LayaTS Gravity library uses the free identifiers tt, Laya and window.
export {api as tt};
if (!api?.createCanvas) throw Error('Rug Wash requires the TikTok mini-game runtime');
export const screen = api.createCanvas();
export const performance = globalThis.performance || {now:()=>Date.now()};
export const Laya = {URL:{formatURL:file=>file},Browser:{onTTMiniGame:true}};
export class Control {
  constructor(id) {
    this.id=id;
    this.hidden=id.endsWith('-modal');
    this.listeners={};
    this.attrs={};
    this.style={setProperty:(key,value)=>this.style[key]=value};
    this.dataset={};
    this.children=[];
    const classes=new Set();
    this.classList={
      add:name=>classes.add(name), remove:name=>classes.delete(name), contains:name=>classes.has(name),
      toggle:(name,value)=>value?classes.add(name):classes.delete(name)
    };
  }
  addEventListener(event,fn) { (this.listeners[event] ||= []).push(fn); }
  removeEventListener(event,fn) {
    if (this.listeners[event]) this.listeners[event]=this.listeners[event].filter(f=>f!==fn);
  }
  emit(event,data={}) {
    for (const fn of this.listeners[event] || []) fn({target:this,...data});
  }
  setAttribute(key,value) {this.attrs[key]=value}
  toggleAttribute(key,value) {if(key==='hidden')this.hidden=value}
  hasAttribute(key) {return key in this.attrs}
  removeAttribute(key) {delete this.attrs[key]}
  get parentElement() {return this}
  append(child) {this.children.push(child)}
  replaceChildren() {this.children=[]}
  querySelector(key) {
    if(!this.parts)this.parts={};
    return this.parts[key] ||= new Control(key);
  }
  setPointerCapture() {} // Touch ownership is tracked by main.js.
  focus() {}
}
export function context(canvas) {
  const g=canvas.getContext('2d');
  if (!g.ellipse) g.ellipse=function(x,y,a,b,rot,start,end,ccw) {
    this.save();this.translate(x,y);this.rotate(rot);this.scale(a,b);this.arc(0,0,1,start,end,ccw);this.restore();
  };
  if (!g.createImageData) g.createImageData=(w,h)=>g.getImageData(0,0,w,h);
  if (!g.setLineDash) g.setLineDash=()=>{};
  return g;
}
export function layer(w,h) {
  const c=api.createCanvas();
  if (w) {c.width=w;c.height=h}
  context(c);
  return c;
}
export const document=Object.assign(new Control('app'),{
  hidden:false,createElement:type=>type==='canvas'?layer():new Control(type)
});
export const window=Object.assign(new Control('host'),{
  tt:api,matchMedia:()=>({matches:false}),devicePixelRatio:1,
  localStorage:{
    getItem:key=>api.getStorageSync(key)||null,
    setItem:(key,value)=>api.setStorageSync(key,value),
    removeItem:key=>api.removeStorageSync(key)
  }
});
