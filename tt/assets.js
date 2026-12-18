import {api} from './platform.js';
const images={};
const manifest=TT_ART;
export default {
  MANIFEST:manifest,get:id=>images[id],
  loadAll(ready) {
    // Bound the simultaneous decodes, with the lobby textures first.
    const keys=Object.keys(manifest);
    let remaining=keys.length;
    function next() {
      const key=keys.shift();
      if (!key) return;
      const image=api.createImage();
      function done() {
        image.onload=image.onerror=null;
        if (--remaining===0) ready(); else next();
      }
      image.onload=()=>{images[key]=image;done()};
      image.onerror=e=>{console.warn('Texture failed',key,e);done()};
      image.src=manifest[key];
    }
    for (let i=0;i<4;i++) next();
  }
};