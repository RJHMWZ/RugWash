import Assets from '../src/rug-wash/assets';
import { startRugWash } from '../src/rug-wash/game';
import { bindViewport } from '../src/rug-wash/viewport';
import { markup, styles } from '../src/rug-wash/hud';

for (const [key,file] of Object.entries(Assets.MANIFEST)) {
  if (!HTML_ART[file]) delete Assets.MANIFEST[key];
}
const host = document.getElementById('rug-wash');
const css = document.createElement('style');
css.textContent = styles + `
  .tool-row .ad-badge::before {content:"+";clip-path:none;background:none;width:auto;height:auto}
`;
document.head.append(css);
host.innerHTML = markup;
const surface = host.querySelector('#stage');
const {signal} = new AbortController();
bindViewport(host, signal);
// The shared game already paints the entire playfield into one 2D canvas.
// Mount it once instead of copying it into a WebGL texture every frame.
const game = startRugWash(host,surface,canvas=>{
  if (canvas.parentNode !== surface) surface.append(canvas);
},signal);
function draw(t) {
  game.frame(t);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
