// Canvas 2D artwork shared by the DOM leaderboard and the TT game.
export const rankLime = '#bdff27';

function fade(g,y,h,...colors) {
  const paint = g.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>paint.addColorStop(i/(colors.length-1),color));
  return paint;
}

function star(g,x,y,r,color,stretch=1) {
  g.fillStyle = color;
  g.beginPath();
  for (let i=0;i<8;i++) {
    const a = i*Math.PI/4, d = i%2 ? r*.31 : r;
    g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d*stretch);
  }
  g.closePath();
  g.fill();
}

function arrow(g,x,y,s) {
  g.save();
  g.translate(x,y);
  g.scale(s,s);
  g.beginPath();
  g.moveTo(-10,0); g.lineTo(0,-7); g.lineTo(10,0);
  g.lineTo(10,6); g.lineTo(0,-1); g.lineTo(-10,6);
  g.closePath();
  g.strokeStyle = '#350b55'; g.lineWidth = 3;
  g.stroke();
  g.fillStyle = fade(g,-7,12,'#faffd5',rankLime,'#79c600');
  g.fill();
  g.restore();
}

// The joint sits under the ribbon. Each feather has a bright leading edge.
function wing(g,angle) {
  g.save();
  g.translate(91,1);
  g.rotate(angle);
  g.lineWidth = 2.4;
  g.strokeStyle = '#6b1944';
  for (let i=2;i>=0;i--) {
    g.save();
    g.translate(0,i*6);
    g.rotate(i*.11);
    const x = 56-i*8, y = -35+i*5;
    g.beginPath();
    g.moveTo(0,-14);
    g.quadraticCurveTo(x-9,-15,x,y);
    g.bezierCurveTo(x+4,y+20,x-17,1,0,4);
    g.closePath();
    g.stroke();
    g.fillStyle = fade(g,y,4-y,'#fffde1','#ffef54','#ff9600','#ef4b09');
    g.fill();
    g.beginPath();
    g.moveTo(3,-13); g.quadraticCurveTo(x-9,-14,x-1,y+3);
    g.strokeStyle = '#fffad6'; g.lineWidth = 2.6; g.stroke();
    g.restore();
  }
  g.restore();
}

function lettering(g,label,x,size,width,ink) {
  g.save();
  g.translate(x,1);
  g.transform(1,0,-.09,1,0,0);
  g.font = '900 '+size+'px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeStyle = '#41083d'; g.lineWidth = 5;
  g.strokeText(label,0,3,width);
  g.strokeText(label,0,0,width);
  g.fillStyle = ink;
  g.fillText(label,0,0,width);
  g.restore();
}

export function drawRankBanner(g,x,y,scale,f) {
  const {age,up,lift,pulse,bounce,t,kick,boost,impact} = f;
  const windup = Math.sin(Math.PI*Math.max(0,(t-.9)*10));
  const enter = Math.max(0,Math.min(1,(age-100)/340));
  const zoom = (age === null ? 1 : 1+2.5*(enter-1)**3+1.5*(enter-1)**2) + .085*bounce+.045*kick;
  if (zoom <= 0) return;
  g.save();
  g.translate(x,y+4*windup-2*kick);
  g.scale(scale*zoom,scale*zoom*(1+.05*bounce-.17*windup));
  g.lineJoin = 'round';
  for (const side of [-1,1]) {
    g.save();
    g.scale(side,1);
    wing(g,.06*Math.sin(age*.005)+lift*.25*Math.sin(age*.021+boost*6)-bounce*.17);
    g.restore();
  }
  g.beginPath();
  g.moveTo(-106,-11);
  g.quadraticCurveTo(-108,-21,-98,-22);
  g.quadraticCurveTo(0,-32,98,-22);
  g.quadraticCurveTo(108,-21,106,-11);
  g.lineTo(102,17); g.quadraticCurveTo(101,25,93,24);
  g.quadraticCurveTo(0,17,-93,24);
  g.quadraticCurveTo(-101,25,-102,17);
  g.closePath();
  g.strokeStyle = '#480742'; g.lineWidth = 7; g.stroke();
  g.strokeStyle = '#ffdd5a'; g.lineWidth = 4; g.stroke();
  g.fillStyle = fade(g,-27,51,'#ffb0d7','#ff3287','#ec0058','#a40353');
  g.fill();
  if (g.setLineDash) {
    g.save(); g.scale(.965,.81);
    g.beginPath(); g.moveTo(-101,-16); g.quadraticCurveTo(0,-28,101,-16);
    g.moveTo(-98,22); g.quadraticCurveTo(0,13,98,22);
    g.setLineDash([3,3]); g.strokeStyle = '#ffbad2'; g.lineWidth = 1; g.stroke();
    g.restore();
  }
  for (const side of [-1,1]) {
    for (let i=0;i<2;i++) {
      arrow(g,side*88,6-10*i-2*Math.sin(age*.012+i),.87);
      const phase = (age*.0014+i*.5)%1;
      star(g,side*(122+i*15),16-35*phase,6*Math.sin(phase*Math.PI),'#fff',1.4);
    }
  }
  const white = fade(g,-14,30,'#fff','#fff','#ffc0ed');
  if (up) {
    const wide = up>=100 ? 64 : up>=10 ? 51 : 31;
    g.save();
    g.translate(-71+wide/2,-3*pulse);
    g.scale(1+.08*pulse,1+.16*pulse+.08*bounce);
    lettering(g,String(up),0,52,wide,fade(g,-20,40,'#fffda7','#ffd121','#ff7c02'));
    g.restore();
    lettering(g,up===1?'PLACE':'PLACES',wide/2+3,30,139-wide,white);
  } else lettering(g,'RANK UP',0,32,139,white);
  if (impact>0 && impact<1) {
    const sx = 210*impact-105;
    star(g,sx,-27+5*(sx/105)**2,10*Math.sin(impact*Math.PI),'#fffce1',1.4);
  }
  g.restore();
}

// Both layouts order the podium 2–1–3. Fly the badge to the actual winning column.
export function drawPromotion(g,f,start,end,width,height,pitch) {
  if (!f.jump || f.impact >= 1) return;
  const centers = [.5,.5,.165,.835];
  const x0 = width*(centers[start] ?? .5), x1 = width*centers[end];
  const y0 = start > 3 ? height+10+pitch*.5 : height*.52;
  const y1 = height*(end === 1 ? .39 : .53);
  const alpha = g.globalAlpha;
  g.save();
  if (f.jump<1) {
    for (let i=9;i>=0;i--) {
      const u = f.jump-i*.04;
      if (u<=0) continue;
      const arc = Math.sin(Math.PI*u);
      const x = x0+(x1-x0)*u+(end===1 && start>3 ? width*.12*arc : 0);
      const y = y0+(y1-y0)*u-height*.38*arc;
      g.globalAlpha = alpha*(1-i/10);
      if (i) {
        star(g,x,y,10-i,rankLime,1.6);
      } else {
        g.translate(x,y);
        const scale = Math.min(1,height/100)*(.13+.1*arc);
        g.scale(scale,scale);
        wing(g,-.25*arc);
        g.scale(-1,1);
        wing(g,-.25*arc);
        star(g,0,0,116,'#451553');
        star(g,0,0,101,rankLime);
        star(g,0,0,68,'#ffffb7');
      }
    }
  } else {
    const radius = (1-(1-f.impact)**3)*Math.min(width*.18,height*.56);
    for (let i=0;i<12;i++) {
      const a = i*Math.PI/6;
      star(g,x1+Math.cos(a)*radius,y1+Math.sin(a)*radius,
        (i%2?6:10)*Math.sin(f.impact*Math.PI),i%2?rankLime:'#ffad0a',1.4);
    }
  }
  g.restore();
}

// Two expanding arcs follow the card edges, leaving the score line clear.
function shockwave(g,width,cy,pitch,phase) {
  const reach = 1-(1-phase)**3;
  g.save();
  g.translate(width/2,cy);
  g.globalAlpha *= (1-phase)**2;
  g.beginPath();
  for (const side of [-1,1]) {
    const y = side*pitch*(.48+reach*.64);
    g.moveTo(-width*.62,side*pitch*.38);
    g.quadraticCurveTo(0,2*y-side*pitch*.38,width*.62,side*pitch*.38);
  }
  g.strokeStyle = rankLime; g.lineWidth = 7-4*reach; g.stroke();
  g.strokeStyle = '#ffffdf'; g.lineWidth = 2; g.stroke();
  g.restore();
}

// Draw only in the margins and behind the lower edge of the player's row.
export function drawRankWake(g,width,height,cy,pitch,f) {
  const {t,lift,impact,kick,boost} = f;
  if (!lift && (impact<=0 || impact>=1)) return;
  const speed = t*(2.6+2.6*t)+boost*boost*1.35;
  const alpha = g.globalAlpha;
  g.save();
  g.lineJoin = 'round';
  if (impact>0 && impact<.76) shockwave(g,width,cy,pitch,impact/.76);
  if (lift && kick) {
    const phase = boost ? boost*2.2 : t*5;
    g.globalAlpha = alpha*lift;
    shockwave(g,width,cy,pitch,phase);
  }
  if (lift) for (const side of [-1,1]) {
    // Fast peripheral streaks give a continuous direction even when many
    // ranks go by in one frame. Keep the middle clear for the names.
    for (let i=0;i<10;i++) {
      const u = (speed+i*.381+side*.1+1)%1;
      const x = width*.5+side*(width*.49-(i*13)%36);
      const y = height*u;
      if (Math.abs(y-cy)<pitch*.65) continue;
      g.globalAlpha = alpha*lift*Math.sin(u*Math.PI);
      const length = Math.min(Math.abs(y-cy)-pitch*.57,pitch*(.42+.65*t));
      star(g,x,y,2+i%2,i%3?'#e3ff99':'#ffaced',length/(2+i%2));
      star(g,x,y,2.3,'white',3);
    }
    const x = width*.5+side*width*.395;
    const y = cy+pitch*.46*f.scaleY;
    const trail = pitch*(1.15+.88*t+.35*kick+.14*f.pulse);
    g.globalAlpha = alpha*lift;
    // A soft outer glow and a narrow bright core keep the next rank visible.
    g.save();
    g.translate(x,y);
    g.scale(24+7*kick,trail);
    const glow = g.createRadialGradient(0,0,0,0,0,1);
    glow.addColorStop(0,rankLime);
    glow.addColorStop(.45,'rgba(172,255,39,.42)');
    glow.addColorStop(1,'rgba(172,255,39,0)');
    g.fillStyle = glow;
    g.fillRect(-1,0,2,1);
    g.restore();
    g.fillStyle = fade(g,y,trail,'#f7ffd2',rankLime,'rgba(189,255,39,0)');
    g.beginPath(); g.moveTo(x-4,y); g.lineTo(x+4,y); g.lineTo(x,y+trail); g.fill();
    for (let i=0;i<3;i++) {
      const u = (speed*1.4+i/3)%1;
      g.globalAlpha = alpha*lift;
      star(g,x+Math.sin(u*7+i)*11,y+u*trail,9*(1-u),'#fff673',1.55);
      const v = (f.age*.0027+boost+i/3)%1;
      g.globalAlpha = alpha*lift*lift*Math.sin(Math.PI*v);
      arrow(g,width*.5+side*(width*.5-10),cy+pitch*(1-2*v),.78);
    }
  }
  if (impact>0 && impact<1) {
    g.globalAlpha = alpha;
    const reach = 1-(1-impact)**3;
    for (let i=0;i<18;i++) {
      const theta = Math.PI*2*i/18;
      const x = width*(.5+.55*Math.cos(theta)*reach);
      // Leave a clear strip over the rank, name and score during the burst.
      const y = cy+pitch*(.43+1.2*reach)*Math.sin(theta);
      if (Math.abs(y-cy)<pitch*.38 && Math.abs(x-width*.5)<width*.46) continue;
      const size = (i%3?6:11)*Math.sin(impact*Math.PI);
      star(g,x,y,size,'#ffab13',1.4);
      star(g,x,y,size*.72,'#ffffab',1.4);
    }
  }
  g.restore();
}
