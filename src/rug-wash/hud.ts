import { resultPulse } from './dialogs';
import { rankLime } from './rankArt';
import { HOME_SWEEP } from './viewport';

// The same eye and dark ink tie the five silhouettes to the rug creatures.
function toolArt(id:string, light:string, dark:string, art:string) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true" class="tool-art"
    stroke="#320c54" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" fill="url(#gel-${id})">
    <defs><linearGradient id="gel-${id}" x2="0" y2="1">
      <stop stop-color="${light}"/><stop offset=".54" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
    </linearGradient></defs>${art}</svg>`;
}
function eye(x:number,y:number,r:number) {
  return `<g transform="translate(${x} ${y}) scale(${r/12})">
    <circle r="12" fill="#fff" stroke-width="3"/>
    <g class="pupil" stroke="none"><circle cx="1" cy="-1" r="8.5" fill="#47126d"/>
    <circle cx="2" cy="-2" r="6" fill="#190727"/><circle cx="-1.5" cy="-5" r="3.2" fill="white"/>
    <circle cx="5" cy="1" r="1.5" fill="#ec94ff"/></g></g>`;
}
const hintIcon = toolArt('hint','#fff139','#ff8206',`
  <path d="M24 43C24 37 12 35 12 22a19 19 0 0 1 38 1c0 12-10 13-10 20v4H24Z"/>
  <path d="M24 44h16v8q0 8-8 8t-8-8Z" fill="#ab87ff"/>
  <path d="M23 47l18-3m-17 9 16-3M6 17l-3-2m4 15-4 2M55 29l4 2M14 6l-2-3" fill="none"/>
  <path d="M19 17q2-6 10-7" fill="none" stroke="white"/>
  ${eye(32,25,12.5)}
  <path d="M51 3l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#fff483" stroke-width="2.4"/>`);
const rotateIcon = toolArt('turn','#4cffff','#0087ee',`
  <path d="M5 29Q8 1 34 5q10 1 16 8l6-6 2 22-23-1 7-7Q26 7 5 29Z"/>
  <path d="M12 34h22v9h14q6 0 6 6v5q0 5-6 5H16q-7 0-7-7V40Z"/>
  <path d="M14 31q-3-6 3-9t10 1q10-2 10 8v8q-4 6-7 0v-3Z" fill="#87ffff" stroke-width="2.8"/>
  ${eye(21,36,11)}
  <path d="M26 9q7-2 15 2M16 51v2h12" fill="none" stroke="white" stroke-width="3"/>`);
const refreshIcon = toolArt('swap','#baff1f','#20c644',`
  <path d="M4 27Q10-1 39 6l7 4 6-6 3 21-21-1 5-6Q23 11 4 27Z"/>
  <path d="M60 36Q52 62 32 57l-2 3q-5 3-6-5l-6-2-7 6-3-22 22 2-6 6Q40 52 60 36Z"/>
  <path d="M36 31a8 8 0 1 0 14 0q0-4-7-12Z" fill="#73eeff" stroke-width="2.8"/>
  ${eye(29,31,12)}
  <path d="M20 11l9-2M34 52l7-1" stroke="#fff" stroke-width="3"/>`);
const undoIcon = toolArt('undo','#ff91cc','#fc226c',`
  <path d="M29 4 3 25l26 21V35q19 0 22 21C70 38 57 15 29 15Z"/>
  <path d="M33 36q7-1 8 5v9q-4 8-7 0v-6" stroke-width="3"/>
  <path d="M12 24l11-9M11 43l4 8-5 6-5-6Z" fill="#ff89d5" stroke-width="2.5"/>
  <path d="M13 23l9-7" stroke="white" stroke-width="3.5"/>
  ${eye(39,26,10.8)}
  <path d="m47 38 5 4 2-7Z" fill="white" stroke-width="2"/>`);
const crossWashIcon = toolArt('jet','#4ef7ff','#0062ed',`
  <path d="M32 3C28 11 15 23 15 34Q15 37 16 39C9 34 2 36 3 41Q4 46 15 48C6 55 16 59 24 55Q32 65 40 55C49 60 57 54 49 48Q60 46 61 41C62 36 55 34 48 39Q49 37 49 34C49 23 36 11 32 3Z"/>
  <path d="M11 29C5 29 4 24 4 19Q15 21 11 29ZM53 29Q49 21 60 19C60 24 59 29 53 29Z" fill="#71faff" stroke-width="2.8"/>
  <path d="M22 26Q24 21 30 15M10 41L16 44M48 44L54 41M30 54Q32 57 35 54" fill="none" stroke="#fff" stroke-width="3.4"/>
  ${eye(32,36,12.5)}`);
const cup = '<svg class="cup" viewBox="0 0 36 36" aria-hidden="true" stroke="#7b350d" stroke-width="2" stroke-linejoin="round"><path fill="#ffae14" d="M8 6H1q0 12 11 14l1-4q-7-1-7-6h4Zm20 0h7q0 12-11 14l-1-4q7-1 7-6h-4Z"/><path fill="#ffdc38" d="M7 3h22q0 16-9 19v5l6 2v4H10v-4l6-2v-5Q7 19 7 3Z"/><path d="M10 6h16M13 30h10" stroke="#fffaa3"/><path d="m18 8 2 4 4 .5-3 3 .5 4-3.5-2-3.5 2 .5-4-3-3 4-.5Z" fill="#ff941c" stroke="none"/></svg>';

// Each home icon is also rasterized in isolation for the mini-game.
function goldGradient(id:string) {
  return `<linearGradient id="${id}" x2="0" y2="1">
    <stop stop-color="#fff888"/><stop offset=".38" stop-color="#ffda28"/><stop offset="1" stop-color="#ff8713"/>
  </linearGradient>`;
}
const gear = `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#340e58" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">
  <defs>
    <linearGradient id="gear-aqua" x2="0" y2="1">
      <stop stop-color="#d9ffff"/><stop offset=".4" stop-color="#56f9ff"/>
      <stop offset=".84" stop-color="#0098ff"/><stop offset="1" stop-color="#3854ee"/>
    </linearGradient>
    ${goldGradient('gear-gold')}
  </defs>
  <path fill="url(#gear-aqua)" d="M29 3h6q2 0 2.5 2l1 5Q41 11 43 12l4-3q2-1.5 4 .5l4 4q2 2 0 4L52 21q1 2 2 4.5l5 1
    Q61 27 61 29v6q0 2-2 2.5l-5 1Q53 41 52 43l3 4q1.5 2-.5 4l-4 4q-2 2-4 0L43 52q-2 1-4.5 2l-1 5
    Q37 61 35 61h-6q-2 0-2.5-2l-1-5Q23 53 21 52l-4 3q-2 1.5-4-.5l-4-4q-2-2 0-4L12 43q-1-2-2-4.5l-5-1
    Q3 37 3 35v-6q0-2 2-2.5l5-1Q11 23 12 21l-3-4q-1.5-2 .5-4l4-4q2-2 4 0L21 12q2-1 4.5-2l1-5Q27 3 29 3Z"/>
  <path d="M13 16l3-3M30 7h4M7 31v3" stroke="#fff" stroke-width="2.8"/>
  <circle cx="32" cy="32" r="14" fill="url(#gear-gold)"/>
  <circle cx="32" cy="32" r="8" fill="#6425ae" stroke-width="2.8"/>
  <path d="M28 31q1-3 4-3" fill="none" stroke="#efe1ff" stroke-width="2.2"/>
  <g stroke-width="2.3">
    <circle cx="52" cy="13" r="6.2" fill="#81f6ff"/>
    <circle cx="59" cy="5" r="3.3" fill="#d9ffff"/>
    <path d="M49 13q0-2 2-2" fill="none" stroke="white"/>
  </g>
</svg>`;

const leaderboardIcon = `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#340e58" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
  <defs>${goldGradient('podium-gold')}</defs>
  <path fill="#ffb41c" fill-rule="evenodd" d="M20 8H6q0 19 18 19Zm-3 6h-5q1 5 7 7ZM44 8h14q0 19-18 19Zm3 6h5q-1 5-7 7Z"/>
  <path fill="url(#podium-gold)" d="M15 4h34q-1 21-13 25v7h-8v-7Q16 25 15 4Z"/>
  <path d="M20 8h24" stroke="#fffcdc"/>
  <path fill="#fffbd3" stroke="#ed8000" stroke-width="1.6" d="m32 10 2.6 5 5.6.8-4 4 .9 5.5-5.1-2.6-5.1 2.6.9-5.5-4-4 5.6-.8Z"/>
  <rect x="2" y="40" width="23" height="20" rx="4" fill="#79e9ff"/>
  <rect x="39" y="43" width="23" height="17" rx="4" fill="#ff9054"/>
  <rect x="21" y="33" width="22" height="27" rx="4" fill="url(#podium-gold)"/>
  <path d="M8 47c1-4 8-3 7 1q0 2-7 6h7m34-6q7-2 6 2l-3 1q5 0 3 3-2 2-6 1" fill="none" stroke-width="2.6"/>
  <path d="m29 44 4-3v12" fill="none" stroke-width="4.5"/>
</svg>`;

const replayIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4V10H10M4 10A8 8 0 1 1 6 18"/></svg>';
const homeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M1 11 12 1 23 11H20V22H14V14H10V22H4V11Z"/></svg>';
const debugIcon = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="5" width="12" height="16" rx="6"/><path d="M8 2l2 3m6-3-2 3M6 10h12m-6 0v10M3 6l3 3m12 0 3-3M2 13h4m12 0h4M3 20l3-3m12 0 3 3"/></svg>';

// The label stays live on both platforms, including during loading.
const playFace = `<svg class="play-face" viewBox="0 0 216 72" aria-hidden="true">
  <defs>
    <linearGradient id="play-gel" x2="0" y2="1">
      <stop stop-color="#f4ffae"/><stop offset=".4" stop-color="#c5fa45"/><stop offset="1" stop-color="#92ed1a"/>
    </linearGradient>
  </defs>
  <rect x="3" y="3" width="210" height="66" rx="29" fill="#55b11e" stroke="#2d104c" stroke-width="5"/>
  <rect x="5.5" y="5.5" width="205" height="54" rx="26" fill="url(#play-gel)"/>
  <path d="M6 30Q14 52 33 52H183Q204 52 210 30Q210 59.5 183 59.5H33Q6 59.5 6 30Z" fill="#64d600" opacity=".42"/>
  <path d="M16 20Q22 11 34 11H181Q194 11 200 20Q193 15 181 15H34Q23 15 16 20Z" fill="white" opacity=".24"/>
  <path d="M15 23Q18 16 27 14M34 13h3" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/>
  <ellipse cx="196" cy="41" rx="4.8" ry="6" fill="#fff" opacity=".35" transform="rotate(36 196 41)"/>
  <circle cx="185" cy="48" r="2.1" fill="#fff" opacity=".55"/>
</svg>`;
const playSymbol = `<svg class="play-symbol" viewBox="0 0 32 32" aria-hidden="true">
  <path d="M5 6Q5 1 10 3.5L27 13Q31 16 27 19L10 28.5Q5 31 5 26Z" fill="#fffef6" stroke="#2d104c" stroke-width="3.2" stroke-linejoin="round"/>
</svg>`;

// Shared by all dialogs. Keep the title and controls above the artwork.
const bubbles = '<span class="wash-bubbles" aria-hidden="true">' + '<i></i>'.repeat(6) + '</span>';
// Keep the celebration at the edges of the score banner.
const partyColors = ['#ffef4a','#56fafa','#ff7ad9','#baff36','#ff9949'];
const rankParty = `<div class="rank-party" aria-hidden="true">
  ${Array.from({length:18},(_,i) => {
    const x = 2 + (i * 7 % 25);
    return '<i style="left:' + (i%2 ? 100-x : x) + '%;background:' + partyColors[i%5] +
      ';--drift:' + (i%2 ? -1 : 1)*(5+i%11) + 'px;--time:' + (2.1+i%6*.23) + 's;--phase:-' + (i*.53) + 's"></i>';
  }).join('')}
  ${['gold','mint'].map(color => `<svg class="firework ${color}" viewBox="-42 -42 84 84" fill="currentColor">
    ${Array.from({length:10},(_,n)=>`<g transform="rotate(${36*n})">
      <path d="M-1 -11Q-4 -24 0 -31Q3 -18 1 -11Z" fill="${partyColors[n%5]}"/>
      <circle cy="-36" r="2.2" fill="${n%2 ? '#fff' : 'currentColor'}"/>
    </g>`).join('')}
    <path d="M0-16 4-4 15 0 4 4 0 16-4 4-15 0-4-4Z"/>
  </svg>`).join('')}
</div>`;
const panelArt = `
  <svg class="wash-pet" viewBox="0 0 96 76" aria-hidden="true">
    <g stroke="#310f59" stroke-width="3" stroke-linejoin="round">
      <path fill="#7dca0c" d="M9 64C0 46 14 41 15 30Q16 9 39 11C34 4 46 1 49 9Q65 1 62 14C86 21 64 36 84 53L88 72H7Z"/>
      <path fill="#c3fa28" stroke="none" d="M12 47Q18 41 19 29Q21 13 40 13Q68 10 69 33Q69 46 80 52Q57 68 15 56Z"/>
      <path stroke="#f6ffa7" stroke-linecap="round" stroke-width="4" d="M24 23Q26 18 32 18"/>
      <g class="pet-lid"><ellipse cx="46" cy="29" rx="18.8" ry="17.6" fill="#fffdec"/>
      <g class="pet-eye" stroke="none">
        <circle cx="51" cy="29" r="12.5" fill="#903afa"/><circle cx="52" cy="29" r="9.5" fill="#250a42"/>
        <circle cx="55" cy="24" r="4" fill="white"/><circle cx="49" cy="33" r="1.9" fill="#fff"/>
      </g></g>
      <path fill="#471044" d="M31 45Q44 52 63 42Q61 60 47 60Q36 60 31 45Z"/>
      <path fill="#ff5891" stroke="none" d="M42 57Q46 51 55 55Q50 61 42 57Z"/>
      <path fill="white" stroke="none" d="m36 48 7 2-4 4Zm17 0 7-3-2 7Z"/>
      <path fill="#89ce0e" stroke="none" d="M19 39q6-7 8 0t-8 0M65 38q4-6 6-1t-6 1"/>
      <path fill="#b6efff" d="M-4 75V55Q1 42 15 49Q27 46 29 58Q39 52 46 64Q51 57 62 59Q64 45 77 51Q87 46 90 62Q98 63 98 76Z"/>
      <path fill="white" stroke="none" d="M-1 59Q4 45 15 52Q26 48 27 63Q39 55 43 69Q29 63 23 72Q20 56 9 62Q7 54-1 59M60 65Q68 47 77 54Q86 48 88 64Q77 57 75 66Q70 61 60 65"/>
    </g>
  </svg>
  <svg class="wash-drip" viewBox="0 0 110 58" aria-hidden="true">
    <path d="M0 -3Q2 13 18 11Q29 9 28 21C26 42 42 40 41 23Q40 11 49 16Q57 23 67 18Q75 15 77 29C77 54 95 54 93 33Q91 21 113 28V-3Z" fill="#8ed000" stroke="#390f67" stroke-width="3"/>
    <path d="M0 0Q5 11 18 8Q32 6 31 21Q31 32 36 30Q41 29 38 17Q37 9 49 12Q59 19 66 15Q79 12 80 29Q81 44 88 39Q92 37 90 28Q89 18 110 21V0Z" fill="#ccff36"/>
    <path d="M33 17v7M81 21l2 10M55 9l6 1" stroke="#f5ffb5" stroke-linecap="round" stroke-width="3"/>
  </svg>
  ${bubbles}`;

export const markup = `
  <div class="shell">
    <section id="home" aria-label="Rug Wash home">
      <button id="settings" class="home-side" aria-label="Settings" aria-haspopup="dialog" aria-controls="settings-modal">${gear}</button>
      <button id="home-rank" class="home-side" aria-label="Leaderboard" aria-haspopup="dialog" aria-controls="rank-modal">${leaderboardIcon}</button>
      <div id="home-score">${cup}<span>0</span></div>
      <div class="showcase">
        <div class="hero-rug" id="sample-rug" aria-hidden="true">
          <canvas id="hero-clean" width="512" height="512"></canvas><canvas id="hero-dirty" width="512" height="512"></canvas>
          <div class="suds">
            <canvas id="suds" width="256" height="512" aria-hidden="true"></canvas>
            <div class="scrubber"><img id="brush" alt=""></div>
          </div>
          <i>✦</i><i>✦</i><i>✦</i>
        </div>
        <svg class="logo" viewBox="0 0 360 196" role="img" aria-label="Rug Wash">
          <defs>
            <linearGradient id="ooze" x2="0" y2="1">
              <stop stop-color="#faff8d"/><stop offset=".55" stop-color="#ceff26"/><stop offset="1" stop-color="#80f30f"/>
            </linearGradient>
          </defs>
          <g stroke-linejoin="round" stroke="#230d47" stroke-width="15">
            <path d="M38 155Q46 190 52 169Q55 145 69 163Q76 195 85 182L92 157M259 158Q268 196 278 163Q284 148 290 168Q297 191 303 156" fill="#87f40d"/>
            <g text-anchor="middle" paint-order="stroke">
              <text textLength="222" lengthAdjust="spacingAndGlyphs" x="180" y="84" fill="#fffdfc">RUG</text>
              <text textLength="312" lengthAdjust="spacingAndGlyphs" x="180" y="165" fill="url(#ooze)">WASH</text>
            </g>
          </g>
          <path d="M39 155Q46 190 52 169Q55 145 69 163Q76 195 85 182L92 155M259 155Q268 196 278 163Q284 148 290 168Q297 191 303 155" fill="#87f40d"/>
          <path d="M45 31Q45 53 26 54Q45 56 45 78Q47 56 65 54Q46 53 45 31M313 13Q313 29 299 30Q313 31 313 47Q315 31 328 30Q315 29 313 13" fill="white"/>
        </svg>
      </div>
      <div class="home-bottom">
        <button id="play" disabled>
          ${playFace}${playSymbol}
          <span id="play-label">Loading…</span>
        </button>
      </div>
    </section>
    <button id="debug-toggle" class="icon-btn" aria-label="Debug" disabled>${debugIcon}</button>
    <div id="session-note" hidden>Storage unavailable · progress lasts this session</div>
    <button id="debug-game" class="icon-btn" aria-label="Debug">${debugIcon}</button>
    <header class="topbar">
      <div class="brand-row">
        <button id="pause" class="icon-btn" aria-label="Pause"><svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><rect x="3" y="2" width="4" height="14" rx="1.5"/><rect x="11" y="2" width="4" height="14" rx="1.5"/></svg></button>
        <div id="score-total">${cup}<span id="score-value">0</span></div>
        <div id="play-status" aria-live="polite">
          <div id="level-label"></div>
          <div id="moves">Moves <strong id="moves-left"></strong></div>
        </div>
        <div class="meter-track" role="progressbar" aria-label="Order progress" aria-valuemin="0" aria-valuemax="100">
          <div class="meter-fill" id="meter-fill"></div>
        </div>
        <div class="goal">
          <svg id="water" viewBox="0 0 24 24" aria-hidden="true"><path fill="#46c9ea" stroke="#177e9f" stroke-width="1.5" d="M12 2C8 8 4 12 4 15a8 8 0 1 0 16 0c0-3-4-7-8-13Z"/><path stroke="white" stroke-width="2" stroke-linecap="round" d="M8 15q0 3 3 4"/></svg>
          <svg id="spray" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#208ea2" stroke-width="2.4" stroke-linecap="round" hidden><path d="m4 20 7-7m-4-2 6 6m-1-9 2-5m2 6 4-4m-3 8 5-2"/></svg>
          <img id="debris-icon" alt="Debris" hidden>
        </div>
      </div>
    </header>

    <main class="stage-wrap">
      <div id="stage" aria-label="Rug washing playfield"></div>
    </main>
    <footer class="tool-row">
      <button id="hint" aria-label="Show a move">
        ${hintIcon}
        <b id="hint-count"></b>
      </button>
      <button id="rotate" aria-label="Rotate foam clockwise">
        ${rotateIcon}
        <b id="rotate-count"></b>
      </button>
      <button id="btn-rescue" aria-label="Refresh foam">
        ${refreshIcon}
        <b id="refresh-count"></b>
      </button>
      <button id="undo" aria-label="Undo last placement">
        ${undoIcon}
        <b id="undo-count"></b>
      </button>
      <button id="boost" aria-label="Cross wash">${crossWashIcon}<span class="cancel">✕</span><b id="boost-count"></b></button>
    </footer>
  </div>

  <div class="modal-backdrop" id="pause-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div class="dialog-head">${panelArt}<h2 id="pause-title">Pause</h2></div>
      <div class="modal-actions">
        <button class="primary-btn" id="resume"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z" fill="white" stroke="#a75011" stroke-width="2"/></svg>Resume</button>
        <button class="secondary-btn" id="btn-restart">${replayIcon}Restart</button>
        <button class="secondary-btn" id="go-home">${homeIcon}Home</button>
      </div>
    </section>
  </div>
  <div class="modal-backdrop" id="debug-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="debug-title">
      <div class="dialog-head">${panelArt}<h2 id="debug-title">Debug</h2><button class="icon-btn" id="debug-close" aria-label="Close">✕</button></div>
      <div id="debug-options">
      <div id="debug-picker">
        <button class="icon-btn" id="debug-prev" aria-label="Previous level">−</button>
        <strong id="debug-level" aria-live="polite"></strong>
        <button class="icon-btn" id="debug-next" aria-label="Next level">+</button>
      </div>
      <div class="modal-actions">
        <button class="primary-btn" id="debug-auto">Auto play</button>
        <button class="secondary-btn" id="debug-start">Play level</button>
        <button class="secondary-btn" id="debug-refill">Tools ×9</button>
      </div>
      <div class="debug-controls">
        <label id="debug-chain"><input type="checkbox" id="debug-continue"> Auto next level</label>
        <button id="debug-reset">Reset data</button>
      </div>
      <small>Changes saved to your game</small>
      <div id="debug-scenarios">
        <strong>Simulate · No save</strong>
        <button class="secondary-btn" id="debug-empty">0 moves</button>
        <button class="secondary-btn" id="debug-blocked">No space</button>
        <button class="secondary-btn" id="debug-last">1 left</button>
        <button class="secondary-btn" id="debug-win1" aria-label="Win with 1 star">★</button>
        <button class="secondary-btn" id="debug-win2" aria-label="Win with 2 stars">★★</button>
        <button class="secondary-btn" id="debug-win3" aria-label="Win with 3 stars">★★★</button>
      </div>
      </div>
      <div id="debug-confirm" hidden>
        <p>Erase all local progress, scores, tools and settings? This can’t be undone.</p>
        <p id="debug-reset-error" role="alert" hidden>Couldn’t clear local storage. Please try again.</p>
        <div class="debug-controls">
          <button class="secondary-btn" id="debug-cancel">Cancel</button>
          <button class="secondary-btn" id="debug-erase">Erase data</button>
        </div>
      </div>
    </section>
  </div>
  <div class="modal-backdrop" id="settings-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div class="dialog-head">${panelArt}<h2 id="settings-title">Settings</h2><button class="icon-btn" id="settings-close" aria-label="Close">✕</button></div>
      <button class="setting-row" id="home-sound" aria-label="Sound"><span id="sound-icon" aria-hidden="true">
          <svg id="icon-sound-on" viewBox="0 0 24 24" width="19" height="19"><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4z" fill="currentColor"/><path d="M16.5 8.8a4.8 4.8 0 0 1 0 6.4M19 6.3a8.2 8.2 0 0 1 0 11.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          <svg id="icon-sound-off" viewBox="0 0 24 24" width="19" height="19" hidden><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4z" fill="currentColor"/><path d="M16.5 9l5 6m0-6-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </span>Sound<span class="setting-state" id="sound-state"></span></button>
      <button class="setting-row" id="vibration" aria-label="Vibration">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
          <rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2M4 8v8M1 10v4M20 8v8M23 10v4"/>
        </svg>
        Vibration<span class="setting-state" id="vibration-state"></span>
      </button>
    </section>
  </div>
  <div class="modal-backdrop" id="gallery-modal" hidden>
    <div class="modal-card gallery-card" role="dialog" aria-modal="true" aria-labelledby="gallery-heading">
      <div class="dialog-head">${panelArt}
        <h2 id="gallery-heading">Levels</h2>
        <button class="icon-btn" id="btn-close-gallery" type="button" aria-label="Close levels">✕</button>
      </div>
      <div class="rug-card-list" id="rug-card-list"></div>
    </div>
  </div>

  <div class="modal-backdrop result-panel" id="rank-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="rank-heading">
      <div class="dialog-head">${panelArt}<h2 id="rank-heading">Leaderboard</h2></div>
      <div class="rank-burst">
        ${bubbles}${rankParty}
        <div class="rank-reward">${cup}<span id="rank-points"></span>
          <span id="rank-change" hidden><span></span> ➜ <b></b></span>
        </div>
        <div class="rank-rise">
          <canvas id="rank-banner" width="660" height="160" aria-hidden="true"></canvas>
          <strong id="rank-gain"></strong><span id="rank-unit"></span>
        </div>
        <div class="rank-confetti" aria-hidden="true">${Array.from({length:22},(_,i)=>'<i style="--a:'+ (i*137.5) +'deg;--d:'+(50+i%5*14)+'px;background:'+['#fff458','#4dfffc','#ff67c6','#bdff25'][i%4]+'"></i>').join('')}</div>
      </div>
      <div id="rank-podium" role="group" aria-label="Top three">
        <canvas id="rank-flight" aria-hidden="true"></canvas>
      </div>
      <div id="rank-window">
        <canvas id="rank-wake" aria-hidden="true"></canvas>
        <div id="rank-scroll" tabindex="0" aria-label="Local leaderboard"><div id="rank-rows"></div></div>
      </div>
      <button id="rank-continue" class="primary-btn">Continue</button>
    </section>
  </div>
  <div class="modal-backdrop result-panel" id="complete-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
      <div class="dialog-head">${panelArt}<h2 id="modal-heading">Level clear!</h2></div>
      <div id="result-stars" role="img"></div>
      <div class="result-art">
        <div class="result-rug" role="img" aria-label="Your rug before and after cleaning">
          <canvas id="result-clean" width="512" height="512"></canvas>
          <canvas id="result-dirty" width="512" height="512"></canvas>
          <div class="result-wipe" aria-hidden="true"></div>
          <i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i>
        </div>
      </div>
      <div class="win-actions">
        <button class="primary-btn" id="btn-next-rug">Next Level</button>
        <button id="result-home">Home</button>
      </div>
    </section>
  </div>
  <div class="modal-backdrop result-panel" id="fail-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="fail-heading">
      <div class="dialog-head">${panelArt}<h2 id="fail-heading">Out of moves</h2></div>
      <div class="fail-actions">
        <button class="primary-btn" id="revive">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path fill-rule="evenodd" d="M5 3h14a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm4 4v10l8-5Z"/>
          </svg>
          <span><span id="revive-bonus"></span><small id="revive-ad" hidden></small></span>
        </button>
        <button class="secondary-btn" id="retry">${replayIcon}Replay</button>
      </div>
    </section>
  </div>

`;

export const styles = `
body:has(> #rug-wash) { background:#000 !important; overflow:hidden; }
#rug-wash {
  container: game / size;
  transform-origin: top left;
  --safe-top: max(env(safe-area-inset-top, 0px) / var(--view-scale), var(--host-top));
  --safe-bottom: max(env(safe-area-inset-bottom, 0px) / var(--view-scale), var(--host-bottom));
  --safe-left: max((env(safe-area-inset-left, 0px) - var(--side-gap)) / var(--view-scale), var(--host-left));
  --safe-right: max((env(safe-area-inset-right, 0px) - var(--side-gap)) / var(--view-scale), var(--host-right));
  --cream: #fcf7ee;
  --cream-border: #dfcfb6;
  --ink: #3c2e23;
  --ink-soft: #756150;
  --aqua: #41b4c0;
  --aqua-deep: #248893;
  --gold: #dfa239;
}

#rug-wash, #rug-wash * {
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

#rug-wash [hidden] {
  display: none !important;
}

#rug-wash {
  position: fixed;
  inset: 0;
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: radial-gradient(circle at 50% 25%, #ebe1cf 0%, #d3c2aa 100%);
  font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
  color: var(--ink);
}

.shell {
  width: 100%;
  height: 100%;
  padding: var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  background:linear-gradient(#361563,#5521a0 45%,#30105e);
  box-shadow: 0 18px 50px rgba(45, 32, 18, 0.22);
  position: relative;
  overflow: hidden;
}

.topbar {
  flex: 0 0 auto;
  padding: 12px 4% 10px;
  background: linear-gradient(180deg, #361563, #502394);
  border-bottom: 1.5px solid #b997e688;
  box-shadow: 0 4px 14px rgba(68, 49, 28, 0.08);
  z-index: 3;
}

.brand-row {
  display:grid; align-items:center; grid-template-columns:auto 1fr;
  column-gap:.75em; row-gap:.12em;
}
#pause { grid-row:1 / 3; }
#home-score, #score-total {
  display:flex; align-items:center; justify-content:center; gap:.23em;
  color:#ffe561; font-weight:900; white-space:nowrap; font-variant-numeric:tabular-nums;
  text-shadow:0 2px #2a073e;
}
#home-score .cup, #score-total .cup { filter:drop-shadow(0 2px #24043d); }
#play-status {
  grid-area:1 / 2; display:grid; place-items:center; perspective:18em;
  color:white; font-weight:900; white-space:nowrap; line-height:1.1;
}
#play-status::before {
  content:''; grid-area:1 / 1; width:min(100%,8.75em); height:1.95em; box-sizing:border-box;
  border-radius:2em; border:max(1px,.1em) solid #d3a3ff;
  background:linear-gradient(#59228e,#2a0b54 70%);
  box-shadow:inset 0 .12em #ffffff26,0 .14em #1a073e;
}
#play-status.started.low::before {
  background:linear-gradient(#791f50,#410b32 75%); border-color:#ff8499;
  box-shadow:inset 0 .12em #ffffff25,0 .14em #240624,0 0 .45em #ff367855;
}
#play-status > div { grid-area:1 / 1; position:relative; text-shadow:0 .1em #24073e; }
#moves, #play-status.started #level-label { visibility:hidden; }
#play-status.started #moves { visibility:visible; }

.icon-btn {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1.5px solid #e1d2bc;
  background: #fffcf6;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(60, 44, 24, 0.1);
}

.icon-btn:active {
  transform: scale(0.94);
}

.goal { grid-area:2 / 2; display:flex; align-items:center; }
.goal svg, .goal img { width:1.3em; height:1.3em; }
.brand-row .meter-track { grid-area:2 / 2; margin-left:1.65em; height:.68em; }
#moves { transform-origin:center; font-variant-numeric:tabular-nums; }
#moves-left { font-weight:inherit; }
#play-status.low #moves { color:#ff9199; text-shadow:0 2px #651242; }
@media(prefers-reduced-motion:no-preference) {
  #play-status.started #level-label { animation:level-out .18s ease-in; }
  #play-status.started #moves { animation:moves-in .22s ease-out .18s backwards; }
}
@keyframes level-out {
  from { visibility:visible; transform:rotateX(0); }
  to { visibility:visible; transform:rotateX(90deg); }
}
@keyframes moves-in {
  from { transform:rotateX(-90deg); }
  to { transform:rotateX(0); }
}

.meter-track {
  position: relative;
  height: 16px;
  border-radius: 999px;
  background: #210d45;
  box-shadow: inset 0 2px 4px rgba(58, 42, 26, 0.14);
  overflow: visible;
}

.meter-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #28ebc9, #bcff31);
  box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.55);
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1), filter 0.22s ease;
}

.meter-fill.is-surge {
  filter: brightness(1.18) saturate(1.15);
}

.stage-wrap {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  position: relative;
  overflow: hidden;
}

#stage {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

#debug-toggle {
  position:absolute; bottom:calc(var(--safe-bottom) + 16px); left:calc(var(--safe-left) + 12px);
  width:42px; height:42px; z-index:9;
}
#home[hidden] ~ #debug-toggle, #debug-game.running svg { display:none; }
#debug-game {
  position:absolute; z-index:4; right:var(--safe-right); top:50%; translate:0 -50%;
  padding:0; width:28px; height:42px; border-radius:16px 0 0 16px;
  background:#321460cb; color:white; border:1px solid #fff9; border-right:none;
}
#debug-game svg { width:18px; height:18px; }
#debug-game.running { background:#ffda54; }
#debug-game.running::before { content:''; width:15px; height:15px; border-radius:3px; background:#532150; }
#debug-picker, #debug-chain { display:flex; justify-content:space-between; align-items:center; gap:10px; }
#debug-picker { margin-bottom:14px; }
#debug-picker .icon-btn { background:linear-gradient(#a565fc,#742bd0); color:white; border:2px solid #481193; box-shadow:inset 0 2px #f7efff91,0 2px #3d165e; font-weight:900; }
#pause-modal .modal-actions button { display:flex; gap:7px; align-items:center; justify-content:center; }
#pause-modal .modal-actions svg { width:1.22em; height:1.22em; }
#debug-chain { justify-content:center; min-height:44px; font-weight:700; cursor:pointer; }
#debug-chain input { width:20px; height:20px; accent-color:#542596; }
#debug-modal .modal-card { touch-action:pan-y; }
.debug-controls { display:flex; align-items:center; justify-content:space-between; gap:8px; }
#debug-options .debug-controls { margin-top:6px; font-size:clamp(12px,calc(var(--view-width) * 0.037),15px); }
#debug-chain { gap:4px; }
#debug-reset {
  background:none; border:0; padding:0 6px; color:#ad1748; font-weight:850; font-size:inherit;
  text-decoration:underline; text-underline-offset:3px;
}
#debug-confirm p { font-size:15px; line-height:1.4; font-weight:700; }
#debug-confirm button { flex:1; }
#debug-reset-error { color:#ad1748; }
#debug-erase { color:white; background:linear-gradient(#f84977,#bd124b); border-color:#93133f; box-shadow:0 3px #75163b; }
#debug-scenarios {
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px 6px;
  margin-top:12px; padding-top:10px; border-top:2px dashed #c9acec;
}
#debug-scenarios strong { grid-column:1/-1; text-align:center; font-size:15px; }
#debug-scenarios button { font-size:clamp(12px,calc(var(--view-width) * 0.036),15px); padding:4px 0; }
#debug-scenarios button:nth-of-type(-n+2) { color:#982051; background:linear-gradient(#fff5fa,#ffcee0); }
#debug-scenarios button:nth-of-type(n+4) {
  background:linear-gradient(#8542da,#50219b); border-color:#421378; color:#ffde43;
  font-size:20px; text-shadow:0 2px #8b4511;
}
#debug-game.testing { background:#ffc73d; color:#461866; }
#debug-modal small { display:block; text-align:center; opacity:.76; }
.modal-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, .52);
  --gap: calc(16px * var(--dialog-scale, 1));
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(var(--safe-top) + var(--gap)) calc(var(--safe-right) + var(--gap))
           calc(var(--safe-bottom) + var(--gap)) calc(var(--safe-left) + var(--gap));
  z-index: 25;
}

.modal-backdrop[hidden] {
  display: none;
}

.modal-card {
  width: 100%;
  zoom: var(--dialog-scale, 1);
  max-width: 390px;
  max-height: 100%;
  overflow: auto;
  overscroll-behavior: contain;
  --inset:18px;
  background:radial-gradient(#ae80ed25 1.2px,transparent 1.5px) 0 0/11px 11px,
    linear-gradient(165deg,#fffbff 20%,#e3d5ff);
  border:4px solid #360f61;
  border-radius:26px;
  padding:var(--inset);
  text-align:center;
  box-shadow:inset 0 -4px #b794ef,0 0 0 2px #dcaaff,0 6px #531480,0 9px #260847,0 19px 36px #1c003b75;
}

.modal-card h2 {
  margin: 0;
  font-size: 23px;
  font-weight: 800;
  color: var(--ink);
}

.win-actions,.fail-actions { display:grid; gap:12px; margin-bottom:4px; }
.win-actions { gap:7px; margin-bottom:-7px; }
#result-home {
  justify-self:center; min-width:104px; padding:0 20px; font-size:16px; font-weight:850;
  color:#62329c; border:0; background:transparent; text-decoration:underline; text-underline-offset:3px;
}
#result-home:active { color:#320a62; }
.result-panel button { display:flex; justify-content:center; align-items:center; gap:8px; }
.result-panel button svg { width:23px; height:23px; }
#revive {
  display:grid; grid-template-columns:1fr auto 1fr;
  padding-inline:6px; font-size:clamp(15px,calc(var(--view-width) * 0.045),18px);
}
#revive svg { opacity:.05; justify-self:end; }
#revive-ad { display:block; font-size:12px; font-weight:800; color:#55205c; }
#revive.rewarded { padding-block:7px; }
#revive:disabled, #retry:disabled { opacity:.7; }
@media (prefers-reduced-motion:no-preference) {
  .result-panel:not([data-closing]) :is(#btn-next-rug,#revive):enabled:not(:active) {
    position:relative;
    animation:result-breathe ${resultPulse.period}ms ease-in-out ${resultPulse.delay}ms infinite;
  }
  .result-panel:not([data-closing]) :is(#btn-next-rug,#revive):enabled:not(:active)::after {
    content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none;
    box-shadow:0 0 0 3px #ffc43155,0 0 0 6px #ffbe2926;
    opacity:0;
    animation:result-halo ${resultPulse.period}ms ease-in-out ${resultPulse.delay}ms infinite;
  }
}
@keyframes result-breathe { 50% { transform:scale(${resultPulse.scale}); } }
@keyframes result-halo { 50% { opacity:1; } }
#fail-modal .wash-pet { transform:translateY(3px); }
#fail-modal .dialog-head { background:radial-gradient(ellipse at 50% 100%,#e451a4,#902799 67%,#5b128e); }
#fail-heading { font-size:clamp(19px,calc(var(--view-width) * 0.060),24px); }
#complete-modal .modal-card { display:flex; flex-direction:column; }
#complete-modal .dialog-head { margin-bottom:10px; }
#complete-modal .win-actions,#result-stars { flex:none; }
.result-art {
  display:grid; place-items:center; container-type:size;
  height:266px; min-height:0; margin:0 0 16px;
}
.result-rug {
  width:min(100cqw,100cqh); aspect-ratio:1; position:relative;
  overflow:hidden; border:3px solid #52138e; border-radius:15px;
  box-shadow:0 3px #ab76df,0 6px 12px #3804623d;
  --reveal:1.5s cubic-bezier(.42,.03,.35,1) .42s both;
}
.result-rug canvas,.result-wipe { position:absolute; inset:0; width:100%; height:100%; }
#result-dirty { clip-path:inset(0 50% 0 0); }
.result-wipe {
  translate:-50% 0; border-right:3px solid white;
  box-shadow:3px 0 9px #4afffb, inset -3px 0 10px #4afffbb3;
}
.result-rug i {
  position:absolute; left:78%; top:18%; width:11%; aspect-ratio:1; opacity:0;
  background:#fff; clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);
}
.result-rug i:nth-of-type(2) { left:49%; top:72%; width:8%; }
.result-rug i:nth-of-type(3) { left:12%; top:28%; width:13%; }
@media (prefers-reduced-motion:no-preference) {
  #result-dirty { animation:rug-reveal var(--reveal); }
  .result-wipe { animation:rug-divider var(--reveal); }
  .result-rug i { animation:rug-spark .62s 1s ease-out; }
  .result-rug i:nth-of-type(2) { animation-delay:1.26s; }
  .result-rug i:nth-of-type(3) { animation-delay:1.55s; }
}
@keyframes rug-reveal { from {clip-path:inset(0)} to {clip-path:inset(0 100% 0 0)} }
@keyframes rug-divider {
  from {translate:0 0; opacity:0}
  5%,91% {opacity:1}
  to {translate:-100% 0; opacity:0}
}
@keyframes rug-spark {
  from {scale:.15; rotate:-28deg}
  36% {opacity:1; scale:1.15}
  to {scale:.1; rotate:35deg}
}
#result-stars {
  display:flex; justify-content:center; align-items:center; gap:10px; height:56px; margin-bottom:14px;
}
#result-stars span {
  display:inline-block; font:900 40px/1 Arial,sans-serif; color:#d2bee8;
  -webkit-text-stroke:4px #7646ae; paint-order:stroke fill;
  filter:drop-shadow(0 3px #532281);
}
#result-stars span:nth-child(2) { font-size:52px; margin-bottom:9px; }
#result-stars span.earned { color:#ffda38; -webkit-text-stroke-color:#b9550b; filter:drop-shadow(0 3px #962e36); }
@container game (max-height:430px) {
  #complete-modal .modal-card {
    display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);
    grid-template-rows:auto auto auto; column-gap:12px; --inset:12px;
  }
  #complete-modal .dialog-head { grid-column:1/-1; }
  .result-art { grid-row:2/4; margin:0; height:auto; }
  #result-stars { height:48px; margin-bottom:8px; gap:4px; }
  #result-stars span { font-size:32px; }
  #result-stars span:nth-child(2) { font-size:42px; }
  #btn-next-rug { padding:8px 3px; font-size:15px; }
  .win-actions,.fail-actions { gap:8px; }
}
.modal-actions {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 12px;
}
.modal-actions .primary-btn { grid-column:1 / -1; }
.modal-card button { min-height:44px; }
.modal-card .icon-btn { width:44px; height:44px; font-size:18px; }
.modal-card .icon-btn svg { width:24px; height:24px; }
.primary-btn {
  border: 0;
  border-radius: 16px;
  padding: 14px 18px;
  font-size: 17px;
  font-weight: 800;
  color:#52264a;
  background:linear-gradient(170deg,#fff68a,#ffdc42 55%,#ffae22);
  box-shadow:inset 0 0 0 2px #fffbad,inset 0 4px #fffbd9,0 3px #e48517,0 5px #55205c;
  text-shadow:0 1px #fff8a8;
  cursor: pointer;
}

/* Local slime league. Row heights are shared with the scroller. */
#rank-modal .modal-card { --inset:13px; display:flex; flex-direction:column; overflow:hidden; }
#rank-modal .dialog-head { margin-bottom:0; }
#rank-heading { font-size:clamp(20px,calc(var(--view-width) * 0.060),25px); }
.rank-burst {
  position:relative; height:108px; flex:none; isolation:isolate; display:flex; flex-direction:column;
  align-items:center; justify-content:center; margin:0 calc(-1 * var(--inset)) 10px;
  background:radial-gradient(ellipse at 50% 85%,#c44fff,#6213ba 58%,#390967);
  border-bottom:3px solid #51118b; box-shadow:0 3px #d6adff; overflow:hidden;
}
.rank-burst::before {
  content:''; position:absolute; z-index:-2; width:125%; aspect-ratio:1; top:64%; left:50%;
  translate:-50% -50%; background:repeating-conic-gradient(#fff2 0deg 7deg,transparent 8deg 18deg);
}
.rank-reward::after {
  content:''; position:absolute; inset:0; translate:-110% 0;
  background:linear-gradient(110deg,transparent 30%,#fff9,transparent 70%);
}
.rank-reward {
  position:relative; overflow:hidden; font-variant-numeric:tabular-nums;
  display:flex; align-items:center; gap:7px; padding:2px 13px; font-size:18px; font-weight:950;
  background:#2d084e; color:#ffeb65; border:2px solid #bc78ff; border-radius:22px;
  box-shadow:0 2px #1d0436;
}
.cup { display:block; width:1.35em; height:1.35em; flex:none; }
#rank-change {
  border-left:1px solid #bd8de1; padding-left:8px; white-space:nowrap;
  color:#e2ccf8; font-size:.84em; line-height:1.25;
}
#rank-change b { color:${rankLime}; font-size:1.18em; font-weight:1000; }
.rising .rank-reward { font-size:min(17px,calc(var(--view-width) * 0.045)); padding-inline:9px; gap:5px; white-space:nowrap; }
.rank-rise {
  position:relative; display:flex; gap:7px; align-items:center; transform:rotate(-4deg);
  font-weight:1000; font-style:italic; line-height:1; margin:4px 0 2px;
  color:#fff; -webkit-text-stroke:6px #28094e; paint-order:stroke fill;
  text-shadow:0 5px #29034c,0 7px #862faf;
}
#rank-modal.rising .rank-rise { width:100%; height:69px; flex:0 1 auto; min-height:0; margin:0; transform:none; justify-content:center; }
#rank-banner { display:none; }
.rising #rank-banner { display:block; height:100%; width:100%; object-fit:contain; }
.rising #rank-gain,.rising #rank-unit { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
#rank-wake { position:absolute; inset:0; width:100%; height:100%; z-index:2; pointer-events:none; }
#rank-gain { font-size:58px; color:#e4ff40; font-weight:1000; letter-spacing:-2px; }
#rank-unit { font-size:25px; letter-spacing:-1px; padding-top:9px; }
.rank-party { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:-1; container-type:size; }
.rank-party i {
  position:absolute; top:-12px; width:5px; height:10px; border-radius:1px;
  box-shadow:inset 0 2px #ffffff88; opacity:0;
}
.rank-party i:nth-child(3n) { width:7px; height:7px; border-radius:50%; }
.rank-party i:nth-child(4n) { width:4px; height:14px; }
.rank-party .firework { position:absolute; width:min(22%,84cqh); opacity:0; }
.firework.gold { left:2%; top:3%; color:#fff389; }
.firework.mint { right:1%; bottom:2%; color:#8affeb; }
.rank-confetti { position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:-1; }
.rank-confetti i { position:absolute; left:50%; top:64%; width:6px; height:10px; border-radius:2px; opacity:0; }
#rank-podium {
  position:relative; display:grid; grid-template-columns:1fr 1.1fr 1fr; align-items:end;
  gap:6px; margin:0 1px 11px; flex:none; height:125px;
}
#rank-flight { position:absolute; left:0; top:0; width:100%; height:auto; z-index:3; pointer-events:none; }
.champ {
  --edge:#742f0c; --light:#fff897; --dark:#ffac21; --tone:#54210f;
  position:relative; min-width:0; padding:13px 2px 5px; border-radius:12px;
  border:2px solid var(--edge); color:var(--tone); font-size:13px; font-weight:950;
  background:linear-gradient(var(--light),var(--dark)); order:2;
  box-shadow:inset 0 3px #fffc,0 3px var(--edge),0 5px #49115a29;
}
.champ[data-podium="2"] { --edge:#41417f; --tone:#212465; --light:#f9ffff; --dark:#9ecaf8; order:1; }
.champ[data-podium="3"] { --edge:#873332; --tone:#581924; --light:#ffdec3; --dark:#ff8b61; order:3; }
.champ[data-podium="1"] { padding-bottom:14px; }
.champ b {
  position:absolute; top:-13px; left:4%; font-size:14px; line-height:22px; min-width:22px; z-index:1;
  background:var(--light); border:2px solid var(--edge); border-radius:50%; box-shadow:0 2px var(--edge);
}
.champ strong,.champ span { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2; }
.champ { --ink-score:#ffe34c; --stagger:.22s; --gaze:6.1s; }
.champ[data-podium="2"] { --ink-score:#adf6ff; --stagger:.39s; --gaze:7.7s; }
.champ[data-podium="3"] { --ink-score:#ffbc8d; --stagger:.56s; --gaze:5.2s; }
.champ span {
  position:relative; margin:3px 2px 0; padding:3px 0; border-radius:9px;
  background:linear-gradient(#200839,#481765); color:var(--ink-score);
  box-shadow:inset 0 2px #190824,0 1px 1px #fff9;
  font-size:min(1.39em,calc(8em / var(--digits,6))); font-weight:1000;
  font-variant-numeric:tabular-nums; text-shadow:0 1px #160728,0 0 6px color-mix(in srgb,currentColor 36%,transparent);
}
.champ span em { display:inline-block; font-style:normal; }
.champ span::after {
  content:''; position:absolute; inset:0; translate:-110% 0;
  background:linear-gradient(115deg,transparent 30%,#fff6 47%,#fff1 49% 53%,#fff4 54%,transparent 63%);
}
.champ i {
  position:absolute; bottom:calc(100% - 9px); left:50%; translate:-50% 0; width:43px;
  filter:drop-shadow(0 2px 0 #46186744); transform-origin:bottom;
}
.champ svg { display:block; width:100%; }
.champ[data-podium="1"] i { width:49px; }
.champ[data-podium="1"] i::before {
  content:''; position:absolute; width:28px; height:17px; left:10px; top:-9px; rotate:-7deg;
  background:linear-gradient(#fff986,#ffb600 68%,#ffef70 70% 84%,#c3650b 85%);
  clip-path:polygon(0 11%,31% 45%,50% 0,70% 45%,100% 10%,85% 100%,14% 100%);
}
.champ.champ-me { outline:3px solid #8ced15; outline-offset:1px; }
#rank-window {
  --row-h:45px; flex:0 1 auto; min-height:var(--row-h); position:relative; height:calc(5 * var(--row-h)); margin:0 0 11px;
  overflow:hidden; border-radius:13px; background:#e3d1ff; box-shadow:inset 0 2px 4px #46156855;
  font-variant-numeric:tabular-nums; font-size:15px; font-weight:900;
}
#rank-scroll { position:absolute; inset:0; overflow:auto; scrollbar-width:none; overscroll-behavior:contain; touch-action:pan-y; }
#rank-scroll::-webkit-scrollbar { display:none; }
#rank-modal.climbing #rank-scroll { overflow:hidden; }
#rank-rows { position:relative; overflow:hidden; overflow-anchor:none; }
.ladder-row {
  position:absolute; top:0; left:0; width:100%; height:var(--slot); display:grid;
  grid-template-columns:3.5em 2.35em minmax(0,1fr) auto; align-items:center;
  padding:0 10px 0 0; color:#451c6b; text-align:left; isolation:isolate;
}
.ladder-row::before {
  content:''; position:absolute; inset:2px 3px; z-index:-1; border-radius:12px;
  background:linear-gradient(#fff,#f7f0ff); box-shadow:0 2px #c7a4ec;
}
.ladder-row i,.ladder-row svg { display:block; width:100%; }
.ladder-row strong { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding:0 6px; font-weight:900; }
.ladder-row b { color:#765299; text-align:center; font-size:.9em; font-weight:900; }
.ladder-row span { color:#6429a5; }
.ladder-row.my-rank { z-index:1; pointer-events:none; }
.ladder-row.my-rank::before {
  inset:1px 2px; background:linear-gradient(#f3ff86,${rankLime} 52%,#96e000);
  border:2px solid #512180; box-shadow:inset 0 2px #fffbc4,0 3px #39076d66;
}
.climbing #rank-window::before {
  content:''; position:absolute; inset:0; opacity:var(--lift);
  background:linear-gradient(#281042,#542086,#281042);
}
.climbing #rank-rows .ladder-row {
  scale:calc(1 - .1 * var(--lift) - .1 * var(--pass)) calc(1 - .17 * var(--lift) - .2 * var(--pass));
  opacity:calc(1 - .22 * var(--lift) - .7 * var(--pass));
}
.climbing #rank-rows .ladder-row::before {
  opacity:calc(1 - .86 * var(--lift)); border:1px solid #fff;
}
.climbing #rank-rows .ladder-row :is(b,strong,span) {
  color:color-mix(in srgb,#42136b,#fff calc(100% * var(--lift)));
}
.climbing .my-rank { padding:0 calc(10px + 13px * var(--lift)) 0 calc(18px * var(--lift)); }
.climbing .my-rank::before {
  box-shadow:inset 0 2px #fffbc4,0 4px #642493,0 0 16px 5px color-mix(in srgb,${rankLime} calc(95% * var(--lift)),transparent);
}
.my-rank b,.my-rank span,.my-rank strong { color:#30094f; }
.my-rank strong { font-size:1.14em; font-style:italic; }
.climbing .my-rank b { scale:calc(1 + .12 * var(--pulse)); }
.climbing .my-rank i { rotate:-9deg; translate:0 calc(-8% * var(--pulse)); }
#rank-continue { flex:none; width:100%; margin:0 0 5px; font-size:19px; padding:11px; }
@media(prefers-reduced-motion:no-preference) {
  .rank-burst::before { animation:rank-rays 24s linear infinite; }
  .rank-reward::after { animation:rank-gloss 3s ease-in-out infinite; }
  .climbing .rank-reward .cup { animation:rank-cheer .27s ease-in-out alternate infinite; }
  .landed .rank-reward { animation:rank-pop .55s ease-out; }
  .landed .champ i { animation:rank-bounce .65s ease-out; }
  .champ span em { animation:type-score .19s ease-out calc(var(--stagger) + var(--digit) * .105s) backwards; }
  .champ span::after { animation:rank-gloss 4.8s ease-in-out calc(1s + var(--stagger)) infinite; }
  .champ .rival-pupil { animation:rival-look var(--gaze) ease-in-out infinite; }
  .landed:not(.rising) .rank-rise { animation:rank-pop .58s ease-out; }
  .rank-party i { animation:party-fall var(--time) linear var(--phase) infinite; }
  .firework { animation:party-bloom 3.4s ease-out .28s infinite; }
  .firework.mint { animation-delay:1.14s; }
  .landed .firework.gold { animation-delay:0s; animation-name:party-finale; }
  .landed .firework.mint { animation-delay:.2s; animation-name:party-finale; }
  .landed .rank-confetti i { animation:rank-spray 1.05s ease-out both; }
  .landed .champ-me,.landed .my-rank::before { animation:rank-flash .52s ease-out; }
  .rising.landed .my-rank b,.rising.landed #rank-change b { animation:rank-pop .42s ease-out; display:inline-block; }
}
@keyframes type-score {
  0% { opacity:0; transform:translateY(45%) scale(.65); }
  44% { opacity:1; transform:translateY(-5%) scale(1.12); color:white; }
}
@keyframes rival-look {
  0%,14%,35%,60%,85%,100% {transform:translate(0,0)}
  16%,32% {transform:translate(-2.5px,1px)}
  63%,75% {transform:translate(1px,-1.5px)}
  78%,82% {transform:translate(-2px,-1px)}
}
@keyframes rank-rays { to { rotate:360deg; } }
@keyframes rank-gloss { 30%,100% { translate:110% 0; } }
@keyframes rank-cheer { from {rotate:-12deg} to {rotate:12deg;scale:1.12} }
@keyframes rank-bounce { 30% {translate:-50% -6px} 55% {scale:1.1 .9} }
@keyframes rank-pop { 0%{scale:.78} 40%{scale:1.19} 72%{scale:.95} }
@keyframes rank-flash {
  20% { filter:brightness(1.28); box-shadow:0 0 18px 6px ${rankLime}; }
  48% { box-shadow:0 0 8px 2px ${rankLime}; }
}
@keyframes party-fall {
  0% { opacity:0; transform:translate(0,0) rotate(0); }
  10%,78% { opacity:.95; }
  48% { transform:translate(var(--drift),57cqh) rotate(195deg) rotateY(145deg); }
  100% { opacity:0; transform:translate(0,calc(100cqh + 24px)) rotate(425deg) rotateY(390deg); }
}
@keyframes party-bloom {
  0% { opacity:0; transform:scale(.12); }
  5% { opacity:1; }
  16% { opacity:.85; }
  31%,100% { opacity:0; transform:scale(1.15) rotate(12deg); }
}
@keyframes party-finale {
  0% { opacity:0; transform:scale(.15); }
  4% { opacity:1; }
  14% { opacity:.95; }
  32%,100% { opacity:0; transform:scale(1.32) rotate(-14deg); }
}
@keyframes rank-spray {
  0% {opacity:0;transform:rotate(var(--a)) translateY(0)}
  12%,68% {opacity:1}
  100% {opacity:0;transform:rotate(var(--a)) translateY(calc(-1 * var(--d))) rotate(390deg)}
}
@container game (max-width:365px) {
  .champ {font-size:11px}
  .champ b {font-size:12px;line-height:18px;min-width:18px}
  #rank-window {font-size:13px}
  #rank-gain {font-size:50px}
  #rank-unit {font-size:22px}
}
@container game (max-height:630px) {
  #rank-podium { height:112px; margin-bottom:8px; }
  .champ { font-size:11px; padding-top:10px; }
  .champ[data-podium="1"] { padding-bottom:10px; }
  #rank-window {--row-h:42px;font-size:13px}
  .rank-burst {height:97px}
  #rank-gain {font-size:45px}
}
@container game (max-height:500px) {
  #rank-window {height:calc(3 * var(--row-h))}
}
@container game (max-height:430px) {
  #rank-modal .modal-card { --inset:8px; }
  #rank-podium {height:66px; margin-bottom:7px}
  .champ span { padding:1px 0; margin-top:1px; }
  .champ,.champ[data-podium="1"] {padding:5px 1px 3px; font-size:10px}
  .champ[data-podium="1"] {padding-bottom:7px}
  .champ i,.champ[data-podium="1"] i {width:25px}
  .champ[data-podium="1"] i::before {width:16px;height:9px;left:4px;top:-6px}
  .champ b {line-height:16px; min-width:16px; font-size:11px;top:-10px}
  #rank-modal .dialog-head { min-height:39px; }
  #rank-heading { font-size:19px; }
  .rank-burst {height:53px; flex-direction:row; gap:10px; margin-bottom:5px; }
  .rank-reward {font-size:13px;padding:2px 8px;gap:3px}
  #rank-gain {font-size:30px; letter-spacing:0}
  #rank-unit {font-size:16px;padding-top:2px;letter-spacing:0}
  #rank-modal.rising .rank-rise {width:60%; height:48px}
  .rising .rank-reward {font-size:13px}
  #rank-change {display:none}
  .rank-rise {gap:3px;-webkit-text-stroke-width:4px}
  #rank-window {--row-h:32px;font-size:12px;margin-bottom:6px}
  #rank-continue {min-height:36px;font-size:16px;padding:5px}
}

.gallery-card {
  display: flex;
  flex-direction: column;
  text-align: left;
}

.dialog-head {
  position:relative;
  display:grid;
  place-items:center;
  min-height:var(--head-h,68px);
  margin:calc(-1 * var(--inset)) calc(-1 * var(--inset)) 16px;
  flex-shrink:0;
  isolation:isolate;
  overflow:hidden;
  border-bottom:3px solid #401173;
  background:
    repeating-conic-gradient(from 4deg at 50% 120%,#fff1 0 9deg,transparent 9deg 20deg),
    radial-gradient(ellipse at center bottom,#ac5dfa,#7228cd 65%,#4d159b);
  box-shadow:inset 0 3px #ffffff52,0 3px #bba0ed;
  text-align:center;
}
.dialog-head h2 {
  z-index:1; color:#fffefa; font-size:27px; font-weight:900;
  letter-spacing:-.6px; line-height:1.15;
  -webkit-text-stroke:5px #351158; paint-order:stroke fill;
  text-shadow:0 4px #321056,0 5px 1px #42166c;
}
.dialog-head .icon-btn {
  position:absolute; right:10px; color:#fff;
  border:2px solid #501647;
  background:linear-gradient(#ff8798,#fa3867);
  box-shadow:inset 0 2px 0 #ffced6,0 3px #491066;
  font-weight:900; text-shadow:0 2px #ae2052;
}
.wash-pet,.wash-drip,.wash-bubbles {
  position:absolute; pointer-events:none; z-index:-1;
}
.wash-pet { left:-3px; bottom:-4px; height:104%; max-width:26%; }
.wash-drip { right:-6px; top:-2px; width:28%; max-width:110px; }
.wash-bubbles { inset:0; overflow:hidden; container-type:size; }
.wash-bubbles i:nth-child(n+4), .rank-burst .wash-bubbles { display:none; }
.wash-bubbles i {
  position:absolute; bottom:8%; right:18%; width:19px; aspect-ratio:1;
  border-radius:50%; border:1px solid #bdfaff;
  background:radial-gradient(circle at 30% 24%,white 6%,transparent 22%),
    radial-gradient(circle at 53% 43%,#91f9ff19 33%,#83f6ffc7 70%,white);
  box-shadow:inset -1px -2px #ffa6f685;
}
.wash-bubbles i:nth-child(2) { width:10px; right:24%; bottom:19%; }
.wash-bubbles i:nth-child(3) { width:12px; right:auto; left:22%; bottom:66%; }
.wash-bubbles:before,.wash-bubbles:after {
  content:""; position:absolute; width:15px; height:18px; left:26%; top:40%;
  background:white; clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);
}
.wash-bubbles:after { left:auto; right:26%; top:27%; width:11px; height:13px; }
@media(prefers-reduced-motion:no-preference) {
  .rank-burst .wash-bubbles,.wash-bubbles i:nth-child(n+4) { display:block; }
  .rank-burst .wash-bubbles::before,.rank-burst .wash-bubbles::after { display:none; }
  .wash-bubbles i {
    top:100%;
    animation:suds-rise var(--life,3.1s) linear var(--phase,-1.4s) infinite;
  }
  .wash-bubbles i:nth-child(2) { --life:2.6s; --phase:-.26s; }
  .wash-bubbles i:nth-child(3) { --life:3.7s; --phase:-2.8s; }
  .wash-bubbles i:nth-child(4) { --life:2.85s; --phase:-.85s; width:9px; left:17%; }
  .wash-bubbles i:nth-child(5) { --life:4.3s; --phase:-3.1s; width:15px; right:4%; }
  .wash-bubbles i:nth-child(6) { --life:3.4s; --phase:-1.25s; width:7px; left:24%; }
  .rank-burst .wash-bubbles i:nth-child(3) { left:5%; width:21px; }
  .rank-burst .wash-bubbles i:nth-child(4) { left:10%; }
  .rank-burst .wash-bubbles i:nth-child(6) { left:3%; width:12px; }
  .pet-lid { transform-origin:46px 29px; animation:pet-blink 5.7s ease-in-out infinite; }
  .pet-eye { animation:pet-look 7.6s ease-in-out infinite; }
  .setting-state:after { transition:transform .18s ease-out; }
}
@keyframes pet-blink {
  0%,5%,9%,63%,67%,70%,74%,100% { transform:scaleY(1); }
  7%,65%,72% { transform:scaleY(.08); }
}
@keyframes pet-look {
  0%,14%,44%,67%,100% { transform:translate(0,0); }
  17%,33% { transform:translate(-5px,3px); }
  35%,41% { transform:translate(-9px,0); }
  69%,82% { transform:translate(-5px,-3px); }
  85%,93% { transform:translate(-2px,2px); }
}
@keyframes suds-rise {
  0% { opacity:0; translate:0 4cqh; transform:scale(.25); }
  16% { opacity:.9; transform:translateX(-3px) scale(.8); }
  50% { transform:translateX(5px) scale(1); }
  78% { opacity:.85; transform:translateX(-3px) scale(1.07); }
  85% { opacity:0; transform:scale(1.38); }
  100% { opacity:0; translate:0 -112cqh; }
}
@container game (max-width:360px) {
  .dialog-head h2 { font-size:23px; }
  #modal-heading { font-size:21px; }
}
.result-panel .wash-bubbles:before,.result-panel .wash-bubbles:after { display:none; }
.result-panel .wash-bubbles i:nth-child(2) { right:13%; }
.result-panel .wash-bubbles i:nth-child(3) { left:20%; }
.result-panel .wash-bubbles i:first-child { right:7%; bottom:7%; }
.modal-backdrop[data-closing] .modal-card { pointer-events:none; }
.rug-card-list {
  min-height:0; touch-action:pan-y;
  display:grid;
  grid-template-columns:repeat(5,minmax(0,1fr));
  --tile-h:clamp(48px, calc(var(--view-height) * .07), 62px);
  --tile-gap:8px;
  grid-auto-rows:var(--tile-h);
  gap:var(--tile-gap);
  max-height:calc(4 * var(--tile-h) + 3 * var(--tile-gap) + 8px);
  scroll-padding-block:2px 6px;
  scrollbar-width:thin;
  scrollbar-color:#9863df #e9dbff;
  padding:2px 2px 6px;
  overflow-y:auto;
  overscroll-behavior:contain;
}
.level-tile {
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  gap:3px; padding:0; height:100%; width:100%; min-width:0;
  border:2px solid #d7bffa; border-radius:16px;
  background:#fff; color:var(--ink);
  font-size:22px; font-weight:900; line-height:1;
  box-shadow:0 3px #b996df;
}
.level-tile:disabled {
  background:linear-gradient(#f6eeff,#decaf9); border-color:#c8acec; box-shadow:0 2px #b292d6,inset 0 2px #fff8; color:#735393;
}
.level-tile.is-current {
  color:#733d10; background:linear-gradient(#ffe879,#ffb627);
  border-color:#ffdd73; box-shadow:0 3px #d67a20;
}
.level-tile svg { width:15px; height:15px; }
.level-stars { font-size:11px; color:#e69513; }
.is-current .level-stars { color:#854311; }
@container game (max-width:360px) or (max-height:430px) {
  .rug-card-list { --tile-gap:7px; }
  .level-tile { font-size:19px; border-radius:12px; }
}
.secondary-btn {
  border: 1.5px solid #d7c7f2;
  border-radius: 14px;
  padding: 10px 6px;
  font-size: 15px;
  font-weight: 700;
  color:#4b2279;
  background:linear-gradient(#fff,#eee3ff);
  box-shadow:inset 0 2px #fff,0 3px #a478d9;
  cursor: pointer;
}

#rug-wash { --ink:#321a59; --ink-soft:#57477a; background:#351465; }
#rug-wash button { font-family:inherit; cursor:pointer; touch-action:manipulation; }
#rug-wash button:active:not(:disabled) { transform:translateY(2px); }
#rug-wash button:disabled { cursor:default; }
#home {
  position:absolute; inset:0; z-index:8;
  display:flex; flex-direction:column; align-items:center; overflow:hidden; overflow:clip;
  --home-w: calc(var(--view-width, 100vw) - var(--safe-left) - var(--safe-right));
  --home-h: calc(var(--view-height, 100vh) - var(--safe-top) - var(--safe-bottom));
  --side-size:max(44px,min(var(--home-w) * .14, var(--home-h) * .079));
  --side-inset:min(var(--home-w) * .04, var(--home-h) * .045);
  --home-row:calc(var(--safe-top) + max(var(--home-h) * .068, var(--side-size) * .5 + 8px));
  font-size:max(12px,min(var(--home-w) / 24, var(--home-h) / 43));
  padding:calc(var(--safe-top) + 1em) var(--safe-right) calc(var(--safe-bottom) + 1.75em) var(--safe-left);
  background:#5321a4;
}
#home:before {
  content:""; position:absolute; left:50%; top:50%; transform:translate(-50%,-50%);
  width:100%; height:max(100%, min(115%, var(--view-width,100vw) * 1.65));
  background:var(--floor) center / 100% 100% no-repeat;
  pointer-events:none;
}
.tool-row,.tool-row button {
  display:flex; align-items:center; justify-content:center; gap:8px;
}
.setting-row {
  display:flex; align-items:center; gap:10px; width:100%; padding:10px;
  border:2px solid #c09af2; border-radius:18px; font-weight:800; font-size:17px;
  background:linear-gradient(#fff,#f7f1ff); color:var(--ink);
  box-shadow:0 3px #a277d2, inset 0 -3px #ede2fd;
}
.setting-row + .setting-row { margin-top:12px; }
.setting-row svg { display:block; width:24px; height:24px; }
#sound-icon,#vibration > svg {
  display:grid; place-items:center; flex:none; width:38px; height:38px; color:white;
  border:2px solid #422084; border-radius:13px;
  background:linear-gradient(#bb79ff,#6d29d4);
  box-shadow:inset 0 2px #fff7,0 2px #4e247e;
}
#vibration > svg { padding:5px; background:linear-gradient(#45e6ff,#008fc9); }
.setting-state {
  position:relative; margin-left:auto; min-width:78px; padding:6px 9px 6px 34px;
  border:2px solid #45216d; border-radius:24px; font-size:15px; line-height:20px;
  background:#786696; color:white; box-shadow:inset 0 3px #30044733;
}
.setting-state:after {
  content:""; position:absolute; left:3px; top:3px; width:26px; height:26px;
  border-radius:50%; background:radial-gradient(circle at 35% 25%,#fff 30%,#e7dcff);
  box-shadow:0 2px 2px #260f5ca1;
}
.setting-row[aria-pressed=true] .setting-state {
  background:linear-gradient(#d4ff4b,#97e51b); color:#29400a; padding-inline:9px 34px;
}
.setting-row[aria-pressed=true] .setting-state:after { transform:translateX(42px); }
#home-score {
  position:absolute; z-index:2; top:var(--home-row);
  left:calc(var(--safe-left) + var(--home-w) * .5); translate:-50% -50%;
  font-size:1.29em; line-height:1; gap:.34em; min-width:6.25em;
  padding:.23em .78em; border:max(1px,.095em) solid #d4a2ff; border-radius:2em;
  background:linear-gradient(#602398,#2d075b 75%);
  box-shadow:inset 0 .12em #fff3,0 .16em #240544,0 .25em .55em #24003566;
  pointer-events:none;
}
#home-score .cup { width:1.52em; height:1.52em; }
.home-side {
  position:absolute; top:calc(var(--safe-top) + var(--home-h) * .5); translate:0 -50%; z-index:2;
  width:var(--side-size); aspect-ratio:1; padding:0; border:0; background:transparent; font-size:inherit;
  display:grid; place-items:center; filter:drop-shadow(0 .16em 0 #28074d99) drop-shadow(0 .25em .25em #25044955);
}
#settings { left:calc(var(--safe-left) + var(--side-inset)); }
#home-rank { right:calc(var(--safe-right) + var(--side-inset)); }
.home-side svg { width:100%; height:100%; }
.showcase {
  flex:1; width:min(100%,34em); position:relative; min-height:0;
  display:grid; place-items:center; container-type:size;
}
.logo {
  position:absolute; top:26%; width:min(67%,52cqh); transform:translateY(-50%) rotate(-4deg);
  font:1000 98px "Arial Black","Segoe UI",sans-serif; letter-spacing:-6px;
  filter:drop-shadow(0 .9cqh 0 #230d47) drop-shadow(0 .32cqh 0 #ff86ff) drop-shadow(0 1cqh .8cqh #26034999);
}
@property --wash-x {
  syntax:"<percentage>";
  inherits:true;
  initial-value:50%;
}
.hero-rug {
  --wash-x:${50 + 100*HOME_SWEEP.travel}%;
  --wash-tilt:${100*HOME_SWEEP.tilt}%;
  container-type:size;
  pointer-events:none;
  width:min(53%,45cqh,calc(77% - 78px)); aspect-ratio:1; position:absolute; top:67%;
  transform:translateY(-50%) perspective(150cqh) rotateX(17deg) rotateZ(-9deg);
  background:#e8d9c1; border:.52cqh solid #fbe5c4; border-radius:1cqh;
  box-shadow:0 1cqh #c79771,0 3.2cqh 4cqh #07597280;
}
.hero-rug:before,.hero-rug:after {
  content:""; position:absolute; left:0; width:100%; height:6%; top:100%;
  background:repeating-linear-gradient(90deg,#fff1db 0 3px,#bd996c 4px,transparent 5px 6px);
}
.hero-rug:before { top:auto; bottom:100%; }
.hero-rug img, .hero-rug canvas { position:absolute; width:100%; height:100%; object-fit:cover; }
#hero-clean { background:#5c2f9d; }
#hero-dirty {
  clip-path:polygon(calc(var(--wash-x) + var(--wash-tilt)) 0,100% 0,100% 100%,
    calc(var(--wash-x) - var(--wash-tilt)) 100%);
}
@media (prefers-reduced-motion:no-preference) {
  .hero-rug { animation:sweep-home 3.2s ease-in-out infinite alternate; }
  .hero-rug i { animation:glint 3s ease-in-out infinite; }
}
@keyframes sweep-home {
  from { --wash-x:${50 - 100*HOME_SWEEP.travel}%; }
  to { --wash-x:${50 + 100*HOME_SWEEP.travel}%; }
}
@keyframes glint { 0%,100% { opacity:0; scale:.4; } 60% { opacity:1; scale:1; } }
.suds { position:absolute; inset:0; translate:calc(var(--wash-x) - 50%) 0; }
#suds { left:25%; top:0; width:50%; filter:brightness(1.06) drop-shadow(1px 3px 2px #00344942); }
.scrubber {
  width:31%; height:31%; position:absolute; left:34.5%; top:34.5%; transform:rotate(36deg);
  filter:drop-shadow(3px 6px 4px #0c293b77);
}
.scrubber:before {
  position:absolute; content:""; width:15%; height:122%; left:42%; bottom:50%;
  border-radius:2cqh; background:linear-gradient(90deg,#596573,#f5f5e9 33%,#799ba6);
}
#brush { animation:spin 3s linear infinite; filter:saturate(2); }
.hero-rug i { position:absolute; color:white; font:normal 14cqh Arial; text-shadow:0 0 14px #fff; left:8%; top:39%; }
.hero-rug i:nth-of-type(2) { top:76%; left:23%; font-size:10cqh; }
.hero-rug i:nth-of-type(3) { top:10%; left:23%; font-size:10cqh; }
@keyframes spin { to { transform:rotate(360deg); } }
.home-bottom {
  flex:none; z-index:2; width:min(50%,12em); margin-bottom:2.55em;
}
#play {
  position:relative; isolation:isolate;
  display:flex; align-items:center; justify-content:center; gap:.25em;
  width:100%; aspect-ratio:3; min-height:44px; padding:0 0 2.5%;
  border:0; border-radius:2em; background:transparent;
  font-size:1.43em; font-weight:900; line-height:1; letter-spacing:-.025em; white-space:nowrap;
  color:#2d104c; text-shadow:0 .05em #ffffff77;
  filter:drop-shadow(0 .13em 0 #2b084d77) drop-shadow(0 .22em .25em #31095c4d);
}
#play .play-face { position:absolute; inset:0; z-index:-1; width:100%; height:100%; }
#play .play-symbol { width:1.17em; height:1.17em; }
#play:disabled { opacity:.8; }
#play:disabled .play-symbol { display:none; }

#session-note { position:absolute; bottom:var(--safe-bottom); left:var(--safe-left); max-width:calc(100% - var(--safe-left) - var(--safe-right)); z-index:12; text-align:center; width:100%; font-size:11px; background:#ffecba; }
@container game (max-height:430px) {
  .dialog-head { --head-h:48px; margin-bottom:9px; }
  .dialog-head h2 { font-size:21px; }
  .dialog-head .icon-btn { scale:.87; }
}
#home:not([hidden]) ~ header, #home:not([hidden]) ~ main, #home:not([hidden]) ~ footer { visibility:hidden; }
@media (prefers-reduced-motion:no-preference) {
  #result-stars .earned { animation:earn-star .36s ease-out backwards; }
}
@keyframes earn-star {
  0% { opacity:0; transform:translateY(6px) rotate(-36deg) scale(.2); }
  65% { opacity:1; transform:rotate(8deg) scale(1.4); }
}
.tool-row { flex-shrink:0; padding:8px 10px 12px; border-top:1px solid #cc9aff66; background:linear-gradient(#451780,#260b50); }
.tool-row button {
  position:relative; font-size:15px; font-weight:800; border-radius:18px; color:#471566;
  background:linear-gradient(#fff 5%,#fcf5ff 55%,#ead8ff);
  border:1px solid #eedbff; height:44px; padding:0;
}
.tool-drop {
  position:absolute; pointer-events:none; width:.54em; height:.54em; left:45%; top:30%;
  border-radius:50%; border:.09em solid white; box-shadow:0 .1em .25em #37085b99;
}
.tool-row .tool-art {
  display:block; width:84%; height:84%; overflow:visible;
  filter:drop-shadow(0 .1em 0 #5c21904a);
}
.tool-row button:active { transform:translateY(.12em) scale(.96); }
.tool-row button[aria-pressed=true] {
  background:linear-gradient(#a9ffff,#25c7ff); border-color:#ddffff;
}
@media(prefers-reduced-motion:no-preference) {
  .tool-art .pupil { animation:peek 6s ease-in-out infinite; }
  .tool-row button:nth-child(even) .pupil { animation-delay:-3s; }
  .tool-row button:nth-child(3) .pupil { animation-delay:-1.5s; }
  .tool-row button:disabled .pupil { animation:none; }
}
@keyframes peek {
  0%,68%,92%,100% { transform:translate(0,0); }
  73%,78% { transform:translate(-3px,-1px); }
  83%,88% { transform:translate(1px,2px); }
}
.tool-row button b {
  position:absolute; top:-.45em; right:-.38em; pointer-events:none;
  display:grid; place-items:center; min-width:1.65em; height:1.65em; padding:0 .26em;
  border-radius:1em; border:.13em solid #fff; background:#6820bf; color:white;
  font-size:max(12px,.9em); font-variant-numeric:tabular-nums; line-height:1;
}
.ad-badge::before {
  content:''; width:.72em; height:.85em; background:white;
  clip-path:polygon(10% 0,100% 50%,10% 100%);
}
.tool-row .loading-ad b::before {
  clip-path:none; background:none; width:.8em; height:.8em; border:2px solid white;
  border-right-color:transparent; border-radius:50%; animation:ad-wait .7s linear infinite;
}
@keyframes ad-wait { to { transform:rotate(360deg); } }
.tool-row button:disabled { opacity:.52; }
#rug-wash .icon-btn { flex-shrink:0; }
@container game (max-height:690px) or (max-width:360px) {
  .topbar { padding: 9px 9px 7px; }
  .meter-track { height:12px; }
  .tool-row button { height:36px; font-size:14px; }
  .modal-card { --inset:12px; --head-h:58px; }
  .modal-actions { gap:8px; }
  .primary-btn { padding:10px 6px; }
}
@container game (max-height:600px) {
  .secondary-btn { font-size:14px; }
}
@container game (min-width:600px) and (min-height:700px) {
  .topbar { padding-block:18px; }
  .icon-btn { width:48px; height:48px; }
  .tool-row { gap:18px; padding-block:16px 22px; }
  .tool-row button { height:54px; padding-inline:26px; }
}
@container game (max-height:430px) {
  #home { padding-block:calc(var(--safe-top) + .65em) calc(var(--safe-bottom) + 1em); }
  .topbar { gap:7px; padding:9px; }
  .topbar .icon-btn { width:38px; height:38px; }
  .tool-row { padding-block:6px 9px; gap:7px; }
  .tool-row button { height:38px; }
}
.tool-row button {
  min-height:44px; min-width:58px;
  box-shadow:inset 0 -.15em #d2a9ff,0 .23em #8852ce,0 .34em #1e053c,0 .4em .65em #18033655;
}
#boost .cancel, #boost[aria-pressed=true] .tool-art { display:none; }
#boost[aria-pressed=true] .cancel { display:block; }
.tool-row.inactive { visibility:hidden; }

/* Scale controls in the same proportions as the playable portrait surface.
   The height limit keeps the board large on short screens and tablets. */
.shell {
  --usable-w: calc(var(--view-width, 100vw) - var(--safe-left) - var(--safe-right));
  --usable-h: calc(var(--view-height, 100vh) - var(--safe-top) - var(--safe-bottom));
  --unit: max(.85px, min(var(--usable-w) / 390, var(--usable-h) / 694));
  --room: clamp(0px, (var(--usable-h) - var(--usable-w) * 1.78) / 9, 18 * var(--unit));
}
.topbar {
  font-size:calc(16 * var(--unit));
  padding:calc(.63em + var(--room) * .25) 4%;
}
.brand-row {
  --pause-size:max(44px,2.9em);
  height:var(--pause-size); grid-template-rows:1.55em 1fr;
  /* Mirror the pause column to center the label independently of score length. */
  grid-template-columns:var(--pause-size) 1fr 6.2em 1fr var(--pause-size);
  column-gap:0;
}
.brand-row .goal { margin-left:.56em; }
.brand-row .meter-track { grid-column:2 / -1; margin-inline:2.21em clamp(88px,calc(var(--view-width) * 0.230),160px); }
#score-total { grid-area:1 / 2; justify-self:center; translate:0 -.18em; font-size:.94em; gap:.12em; }
#play-status { grid-area:1 / 3; translate:0 -.22em; }
#play-status > div { font-size:1.04em; }
@container game (max-width:355px) {
  #score-total {font-size:.81em}
  #score-total .cup {width:1.12em}
  #play-status > div {font-size:.95em}
}
#pause { width:var(--pause-size); height:var(--pause-size); font-size:inherit; padding:0; }
#pause svg { width:46%; height:46%; }
.tool-row {
  font-size:calc(16 * var(--unit));
  padding:calc(.7em + var(--room) * .2) 4% calc(1em + var(--room) * .3);
  gap:.65em;
}
.tool-row button {
  font-size:inherit; width:3.75em; padding:0; min-width:0;
  height:calc(3.45em + var(--room) * .45);
  border-radius:1.25em; gap:.45em;
}
.tool-row button, .topbar #pause { border-width:max(1px,.065em); }
#boost .cancel { font-size:1.55em; }
@media(prefers-reduced-motion:reduce) {
  #brush { animation:none; }
}
`;
