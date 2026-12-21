import { drawRankBanner, drawRankWake, drawPromotion } from './rankArt.js';

// Local ladder. Stable competitors keep the displayed climb reproducible on reload.
export const PLAYER_COUNT = 1000;
const first = 'Boba Mud Fizzy Neon Lava Mint Boo Turbo Goo Aqua Dust Astro Snail Pink Echo Sour Tiny Plush Jolly Sugar Big Blue Gold Zippy Wild Lucky Sky Moss Disco Snap Moon Bubble'.split(' ');
const last = 'Mop Sloth Fox Bean Jet Bat Cat Frog Yeti Rex Pop Squid Ghost Fang Duck Puff Wolf Bun Sock Shark Slug Pug Crab Jam Goo Owl Kiwi Panda Bug Eel Bear Rat'.split(' ');
const colors = ['#ff81c5','#4de0ff','#ffd55b','#bc87ff','#70edc4','#ff8e50'];

export function rivalScore(rank) {
  const n = PLAYER_COUNT - rank;
  return Math.round(5*n + .006*n*n);
}

export function rankFor(score) {
  // Player wins ties.
  let lo = 1, hi = PLAYER_COUNT;
  while (lo < hi) {
    const mid = Math.floor((lo+hi)/2);
    if (rivalScore(mid) > score) lo = mid+1;
    else hi = mid;
  }
  return lo;
}

export function rivalName(id) {
  const code = (id*373)%1024;
  return id ? first[code>>5]+last[code%32] : 'YOU';
}

function avatar(id) {
  const color = id ? colors[id%colors.length] : '#bdff27';
  const eyes = id && id%3 ? [14,30] : [22];
  const r = eyes.length === 1 ? 11 : 8;
  return `<svg viewBox="0 0 44 44" aria-hidden="true" stroke="#320e55" stroke-width="2.4">
    <path fill="${color}" stroke-linejoin="round" d="M4 35Q1 26 6 16L4 4 16 10Q22 7 29 10L40 4 38 17Q43 27 39 36Q36 42 30 38Q22 44 15 38Q6 43 4 35Z"/>
    ${eyes.map(x=>`<circle cx="${x}" cy="20" r="${r}" fill="#fff"/><g class="rival-pupil"><circle cx="${x+1}" cy="20" r="${r*.55}" fill="#300652"/><circle cx="${x+3}" cy="17" r="2.5" fill="#fff" stroke="none"/></g>`).join('')}
    <path d="M14 31Q22 34 30 31Q24 44 14 31Z" fill="#4e164f"/>
    <path d="M20 34q7-3 6 1t-6 1Z" stroke="none" fill="#ff5696"/>
  </svg>`;
}

const fmt = n => n.toLocaleString('en-US');
const clamp = (n,max) => Math.max(0,Math.min(max,n));
const TOP = 3;
const LIST_SIZE = PLAYER_COUNT - TOP;
const launch = 450, landing = 1960;
const wave = t => t > 0 && t < 1 ? Math.sin(Math.PI*t) : 0;

function fractionalRank(score) {
  const rank = rankFor(score);
  if (rank === 1) return 1;
  const lower = rivalScore(rank);
  return rank-(score-lower)/(rivalScore(rank-1)-lower);
}

// The Web list and the native canvas share the same clock, including sound cues.
export function createClimb(before,after,reduced,celebrate) {
  const start = rankFor(before), end = rankFor(after);
  const climb = start-end;
  const moving = !reduced && climb > 0;
  // Reserve the promotion for impact, even if the reward greatly exceeds #1.
  const promote = moving && end <= TOP;
  const destination = promote ? Math.min(TOP+1,start) : end;
  const target = promote ? rivalScore(destination-1)-1 : after;
  const from = fractionalRank(before), to = fractionalRank(target);
  let lastTick = -Infinity, lastRank = start, launched = false, landed = false;
  function frame(age,count) {
    const t = moving ? clamp((age-launch)/(landing-launch),1) : 1;
    const jump = promote ? clamp((age-landing+360)/360,1) : 0;
    const run = promote ? clamp((age-launch)/(landing-launch-360),1) : t;
    // Give the final third of a long climb a second push.
    const boost = climb >= 5 ? clamp((run-.58)/.42,1) : 0;
    const p = (.18*run+.82*run*run)*(1-.3*boost*(1-boost));
    const progressScore = before+(target-before)*p;
    const score = t === 1 ? after : Math.floor(progressScore);
    const rank = rankFor(score);
    if (!launched && t > 0 && t < 1) {
      launched = true;
      if (age-launch < 150) celebrate('launch');
    }
    if (t === 1 && !landed) {
      landed = true;
      if (!reduced) celebrate('land');
    } else if (!landed && rank !== lastRank && age-lastTick >= 158-96*t) {
      lastRank = rank;
      lastTick = age;
      celebrate('pass',Math.min(7,Math.floor(t*8)));
    }
    const lift = moving && rank > TOP ? Math.min(1,t*8,(1-run)*14) : 0;
    const pulse = landed ? 0 : wave((age-lastTick)/98);
    const crouch = moving ? wave((age-launch+210)/210) : 0;
    const impact = moving ? clamp((age-landing)/520,1) : 1;
    const bounce = wave(impact*2.5);
    const kick = wave(t*5)+wave(boost*2.2);
    // Race ahead of the camera, then let it catch up just before landing.
    const center = Math.floor(count/2);
    const rise = 1-(1-clamp(t*3.8,1))**3;
    const catchUp = clamp((t-.86)/.14,1);
    const lead = (.38*rise+.23*(1-(1-boost)**3))*(1-catchUp*catchUp);
    const slot = count-1-(count-1-center)*(.74*rise+.26*p)-center*lead;
    // Interpolate between score thresholds so even a one-place pass moves smoothly.
    const travel = from > to ? (from-fractionalRank(progressScore))/(from-to) : p;
    const pos = t === 1 ? end : start-(start-destination)*travel;
    const offset = clamp(pos-TOP-1-slot,LIST_SIZE-count);
    const y = clamp(pos-TOP-1-offset,count-1);
    const rebound = .21*wave((impact-.12)*2.9)-.06*wave((impact-.46)*3.4);
    const dy = .15*crouch-Math.min(y*.5,.08*pulse+.13*kick+rebound);
    return {score,points:score-before,rank,up:start-rank,age:moving?age:null,t,lift,pulse,impact,bounce,
      pos,offset,y,dy,boost,kick,jump,scaleY:1+.18*lift+.09*kick-.3*crouch-.2*wave(impact*7)+.6*rebound};
  }
  return {frame,climb,start,end,after,moving};
}

// A passed rival slides down into the player's previous slot.
export function rivalSlot(id,pos,offset) {
  const pass = clamp(id+1-pos,1);
  return id-TOP-1+pass*pass*(3-2*pass)-offset;
}

function row(mine) {
  const node = document.createElement('div');
  node.className = 'ladder-row' + (mine ? ' my-rank' : '');
  node.innerHTML = '<b></b><i></i><strong></strong><span></span>';
  return node;
}

function fill(node,rank,id,score) {
  const [place,face,name,points] = node.children;
  if (node.rival !== id) {
    node.rival = id;
    face.innerHTML = avatar(id);
    name.textContent = rivalName(id);
  }
  place.textContent = '#' + rank;
  node.dataset.podium = rank <= 3 ? rank : 0;
  const label = fmt(score);
  if (rank > TOP) {
    points.textContent = label;
    return;
  }
  // Keep the typewriter timeline intact while the player's score is counting up.
  if (points.children.length !== label.length) {
    points.replaceChildren(...Array.from(label, (_,index) => {
      const digit = document.createElement('em');
      digit.style.setProperty('--digit',index);
      return digit;
    }));
    points.style.setProperty('--digits',label.length);
  }
  if (points.getAttribute('aria-label') !== label) {
    points.setAttribute('aria-label',label);
    for (let i=0;i<label.length;i++) {
      const digit = points.children[i];
      if (digit.textContent !== label[i]) digit.textContent = label[i];
    }
  }
}

// A virtualized list with a separate player layer, following the personal
// pinned row in the Unity template. Only the visible neighbors need DOM nodes.
export function createLeaderboard(find,listen,signal,celebrate) {
  const viewport = find('rank-window');
  const scroll = find('rank-scroll');
  const rows = find('rank-rows');
  const podium = Array.from({length:TOP}, () => {
    const node = row(false);
    node.className = 'champ';
    find('rank-podium').append(node);
    return node;
  });
  const mine = row(true);
  const pool = Array.from({length:8},()=>row(false));
  rows.append(...pool);
  viewport.append(mine);
  const gain = find('rank-gain');
  const points = find('rank-points');
  const change = find('rank-change');
  const panel = find('rank-modal');
  const banner = find('rank-banner').getContext('2d');
  const wake = find('rank-wake').getContext('2d');
  const flight = find('rank-flight').getContext('2d');
  let podiumHeight;
  let raf, result, width;
  let height = 1, count = 5;
  function measure() {
    const preferred = parseFloat(getComputedStyle(viewport).getPropertyValue('--row-h'));
    count = Math.max(1,Math.min(5,Math.round(viewport.clientHeight / preferred)));
    height = viewport.clientHeight / count;
    viewport.style.setProperty('--slot',height+'px');
    rows.style.height = LIST_SIZE * height + 'px';
    width = viewport.clientWidth;
    wake.canvas.width = width*2;
    wake.canvas.height = viewport.clientHeight*2;
    wake.scale(2,2);
    podiumHeight = find('rank-podium').clientHeight;
    flight.canvas.width = width*2;
    flight.canvas.height = (podiumHeight+height+12)*2;
    flight.scale(2,2);
  }
  function pose(y,frame) {
    mine.style.transform = 'translateY(' + (y+(frame?.dy ?? 0))*height + 'px) scaleY('+(frame?.scaleY ?? 1)+')';
  }
  function paint(rank,score,offset,frame) {
    podium.forEach((node,i) => {
      const place = i+1;
      const id = place === rank ? 0 : place > rank ? place-1 : place;
      if (node.rival === id && id) return;
      fill(node,place,id,id ? rivalScore(id) : score);
      node.classList.toggle('champ-me',id === 0);
    });
    // When YOU join the podium the third rival becomes the first scrolling row.
    const start = TOP + Math.floor(offset)-1;
    for (let j=0;j<pool.length;j++) {
      const index = start+j;
      const node = pool[index % pool.length];
      const id = index+1;
      const below = id >= rank;
      const place = below ? id+1 : id;
      node.hidden = id >= PLAYER_COUNT || place <= TOP;
      if (node.hidden) continue;
      if (node.rank !== place || node.rival !== id) {
        node.rank = place;
        fill(node,place,id,rivalScore(id));
      }
      const slot = rivalSlot(id,frame?.pos ?? rank,0);
      node.style.top = slot*height + 'px';
      // The rival ducks behind YOU, then drops back into view below.
      const distance = frame?.lift ? Math.abs(slot-offset-frame.y-frame.dy) : 1;
      node.style.setProperty('--pass',clamp((1-distance)*2,1));
    }
    mine.hidden = rank <= TOP;
    if (!mine.hidden) fill(mine,rank,0,score);
    pose(frame ? frame.y : clamp(rank-TOP-1-offset,count-1),frame);
    if (frame) scroll.scrollTop = offset*height;
  }
  function onScroll() {
    if (result && !panel.hidden && !panel.classList.contains('climbing')) {
      paint(result.end,result.after,scroll.scrollTop/height);
    }
  }
  listen(scroll,'scroll',onScroll);
  const observer = new ResizeObserver(() => {
    if (panel.hidden || !result || (viewport.clientHeight === Math.round(count*height) && viewport.clientWidth === width)) return;
    measure();
    if (!panel.classList.contains('climbing')) {
      scroll.scrollTop = clamp(result.end-TOP-1-Math.floor(count/2),LIST_SIZE-count)*height;
      onScroll();
    }
  });
  observer.observe(viewport);
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  function cancel() {
    cancelAnimationFrame(raf);
    raf = 0;
    result = null;
    panel.classList.remove('landed','climbing');
  }
  signal.addEventListener('abort',cancel,{once:true});
  function show(before,after,reduced) {
    cancel();
    result = createClimb(before,after,reduced,celebrate);
    const {climb,start,end,moving} = result;
    change.hidden = true;
    change.firstElementChild.textContent = '#'+start;
    change.lastElementChild.textContent = '#'+end;
    find('rank-unit').textContent = climb ? (climb === 1 ? 'PLACE' : 'PLACES') : end === 1 ? 'CHAMPION' : 'RANK';
    panel.classList.toggle('rising',climb>0);
    panel.classList.toggle('climbing',moving);
    measure();
    const begin = performance.now();
    function roll(now) {
      const f = result.frame(now-begin,count);
      if (climb) {
        banner.clearRect(0,0,660,160);
        drawRankBanner(banner,330,90,2,f);
      }
      // Hand scrolling back at impact while the last sparks finish independently.
      let y = f.y;
      if (!panel.classList.contains('landed')) {
        points.textContent = (before === after ? fmt(after) : '+' + fmt(f.points)) + ' PTS';
        gain.textContent = climb ? fmt(f.up) : '#' + end;
        viewport.style.setProperty('--lift',f.lift);
        mine.style.setProperty('--pulse',f.pulse);
        paint(f.rank,f.score,f.offset,f);
        if (f.t === 1) {
          change.hidden = !climb;
          panel.classList.remove('climbing');
          panel.classList.toggle('landed',!reduced);
        }
      } else if (end > TOP) {
        y = clamp(end-TOP-1-scroll.scrollTop/height,count-1);
        pose(y,f);
      }
      wake.clearRect(0,0,width,height*count);
      if (f.rank > TOP) drawRankWake(wake,width,height*count,(y+f.dy+.5)*height,height,f);
      if (f.jump) {
        flight.clearRect(0,0,width,podiumHeight+height+12);
        drawPromotion(flight,f,start,end,width,podiumHeight,height);
      }
      if (f.impact < 1) raf = requestAnimationFrame(roll);
    }
    roll(begin);
  }
  return {show,cancel};
}
