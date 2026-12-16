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
    const code = (id*373)%1024;
    face.innerHTML = avatar(id);
    name.textContent = id ? first[code>>5]+last[code%32] : 'YOU';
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
  const panel = find('rank-modal');
  let raf, result, lastTick;
  let height = 1, count = 5;
  function measure() {
    const preferred = parseFloat(getComputedStyle(viewport).getPropertyValue('--row-h'));
    count = Math.max(1,Math.min(5,Math.round(viewport.clientHeight / preferred)));
    height = viewport.clientHeight / count;
    viewport.style.setProperty('--slot',height+'px');
    rows.style.height = LIST_SIZE * height + 'px';
  }
  function paint(rank,score,offset,animated,playerY,gap=1) {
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
      // Move a continuous belt of rivals behind the player during the climb.
      // Open the player's space only as the list settles.
      const id = index+1;
      const below = id >= rank;
      const place = below ? id+1 : id;
      node.hidden = id >= PLAYER_COUNT || place <= TOP;
      if (node.hidden) continue;
      if (node.rank !== place || node.rival !== id) {
        node.rank = place;
        fill(node,place,id,rivalScore(id));
      }
      node.style.top = (index - TOP + (below ? (rank <= TOP ? 1 : gap) : 0))*height + 'px';
    }
    mine.hidden = rank <= TOP;
    if (!mine.hidden) fill(mine,rank,0,score);
    const y = clamp(playerY ?? rank-TOP-1-offset,count-1);
    mine.style.transform = 'translateY(' + y*height + 'px)';
    if (animated) scroll.scrollTop = offset*height;
  }
  function position(rank) {
    return clamp(rank-TOP-1-Math.floor(count/2),LIST_SIZE-count);
  }
  function finish(effects) {
    cancelAnimationFrame(raf);
    raf = 0;
    const {end,after,climb,reward} = result;
    points.textContent = '+' + fmt(reward) + ' PTS';
    paint(end,after,position(end),true);
    panel.classList.remove('climbing');
    gain.textContent = climb ? fmt(climb) : end === 1 ? '#1' : '#' + end;
    if (effects) {
      panel.classList.add('landed');
      celebrate(true);
    }
  }
  listen(scroll,'scroll',()=>{
    if (!raf && result && !panel.hidden) paint(result.end,result.after,scroll.scrollTop/height,false);
  });
  const observer = new ResizeObserver(() => {
    if (panel.hidden || !result || viewport.clientHeight === Math.round(count*height)) return;
    measure();
    finish(false);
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
    const start = rankFor(before), end = rankFor(after);
    const climb = start - end;
    result = {end,after,climb,reward:after-before};
    find('rank-unit').textContent = climb ? (climb === 1 ? 'PLACE' : 'PLACES') : end === 1 ? 'CHAMPION' : 'RANK';
    find('rank-arrow').toggleAttribute('hidden', !climb);
    measure();
    if (reduced || !climb) return finish(!reduced);
    panel.classList.add('climbing');
    const from = position(start), to = position(end);
    const begin = performance.now()+300;
    lastTick = 0;
    function roll(now) {
      const t = clamp((now-begin)/1850,1);
      if (t >= 1) return finish(true);
      const u = 1-Math.pow(1-t*t,3);
      const score = Math.round(before+(after-before)*u);
      const rank = rankFor(score);
      points.textContent = '+' + fmt(score-before) + ' PTS';
      gain.textContent = fmt(start-rank);
      // Slide the player toward the podium while opponents stream past.
      const startY = Math.max(0,start-TOP-1-from), endY = Math.max(0,end-TOP-1-to);
      const lift = Math.min(1,t*3);
      const y = startY + (endY-startY)*(1-(1-lift)**3) - .6*Math.sin(t*Math.PI);
      const gap = Math.max(0,1-t*8,(t-.77)/.23);
      const offset = clamp(start-TOP-1-climb*u-y-(1-gap)*.5,LIST_SIZE-count);
      paint(rank,score,offset,true,y,gap);
      const tick = Math.floor(u*7);
      if (tick > lastTick) { lastTick = tick; celebrate(false,tick); }
      raf = requestAnimationFrame(roll);
    }
    roll(begin-300);
  }
  return {show,cancel};
}
