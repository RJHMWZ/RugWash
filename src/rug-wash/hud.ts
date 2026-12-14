const bolt = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#ffcd36" stroke="#a85c0e" stroke-width="2" stroke-linejoin="round" d="M18 2 5 19h10l-2 11 14-18H17z"/></svg>';
const gear = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#fffbed" stroke="#166080" stroke-width="2.5" stroke-linejoin="round" fill-rule="evenodd" d="M20 3h8l1 5 4 2 5-3 5 6-3 4 1 4 5 1v7l-5 1-2 4 3 4-6 5-4-3-4 1-1 5h-7l-1-5-4-2-4 3-6-6 3-4-1-4-5-1v-7l5-1 2-4-3-4 6-5 4 3 3-1z M24 16a8 8 0 1 0 0 16 8 8 0 1 0 0-16"/></svg>';
const gift = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#ae3549" stroke-width="2.4" stroke-linejoin="round"><path fill="#ffd657" d="M24 17C2 16 10-5 24 13 38-5 46 16 24 17Z"/><rect x="7" y="19" width="34" height="24" rx="4" fill="#fc5e69"/><rect x="4" y="15" width="40" height="10" rx="3" fill="#ff8383"/><path fill="#ffdb55" d="M20 15h8v28h-8z"/></g></svg>';
const album = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#14678b" stroke-width="2.5"><rect x="7" y="6" width="34" height="37" rx="6" fill="#56ccea"/><rect x="12" y="10" width="24" height="29" rx="3" fill="#fff9da"/><path fill="#ffbb44" d="m24 15 7 9-7 9-7-9Z"/></g></svg>';

export const markup = `
  <div class="shell">
    <section id="home" aria-label="Rug Wash home">
      <div class="showcase">
        <button id="settings" class="side-icon" aria-label="Settings">${gear}</button>
        <button id="daily" class="side-icon" aria-label="Daily gift">${gift}</button>
        <div class="hero-rug" aria-hidden="true">
          <img id="hero-clean" alt=""><img id="hero-dirty" alt="">
          <div class="suds" id="suds"></div>
          <div class="scrubber"><img id="brush" alt=""></div>
          <i>✦</i><i>✦</i><i>✦</i>
        </div>
        <svg class="logo" viewBox="0 0 360 196" role="img" aria-label="Rug Wash">
          <g text-anchor="middle" stroke-linejoin="round" paint-order="stroke" stroke="#105070" stroke-width="16">
            <text textLength="205" lengthAdjust="spacingAndGlyphs" x="180" y="85" fill="#fffdf2">RUG</text>
            <text textLength="308" lengthAdjust="spacingAndGlyphs" x="180" y="168" fill="#ffda52">WASH</text>
          </g>
        </svg>
        <div id="bubbles"></div>
      </div>
      <div class="home-bottom">
        <button id="play" disabled>
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 5Q6 1 10 3L28 14Q31 16 28 18L10 29Q6 31 6 27Z" fill="#fffef3" stroke="#b96b0b" stroke-width="2" stroke-linejoin="round"/></svg>
          <span id="play-label">Loading…</span>
        </button>
        <button id="orders">${album}<span>Levels</span></button>
      </div>
    </section>
    <div id="session-note" hidden>Storage unavailable · progress lasts this session</div>
    <header class="topbar">
      <div class="brand-row">
        <button id="pause" class="icon-btn" aria-label="Pause"><svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><rect x="3" y="2" width="4" height="14" rx="1.5"/><rect x="11" y="2" width="4" height="14" rx="1.5"/></svg></button>
        <div class="meter-track" role="progressbar" aria-label="Order progress" aria-valuemin="0" aria-valuemax="100">
          <div class="meter-fill" id="meter-fill"></div>
        </div>
        <div class="goal">
          <svg id="water" viewBox="0 0 24 24" aria-hidden="true"><path fill="#46c9ea" stroke="#177e9f" stroke-width="1.5" d="M12 2C8 8 4 12 4 15a8 8 0 1 0 16 0c0-3-4-7-8-13Z"/><path stroke="white" stroke-width="2" stroke-linecap="round" d="M8 15q0 3 3 4"/></svg>
          <svg id="spray" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#208ea2" stroke-width="2.4" stroke-linecap="round" hidden><path d="m4 20 7-7m-4-2 6 6m-1-9 2-5m2 6 4-4m-3 8 5-2"/></svg>
          <img id="debris-icon" alt="Debris" hidden>
          <span class="meter-pct" id="clean-pct"></span>
        </div>
      </div>
    </header>

    <main class="stage-wrap">
      <div id="stage" aria-label="Rug washing playfield"></div>
    </main>
    <footer class="tool-row">
      <button id="btn-rescue" aria-label="Refresh foam" title="Refresh foam" hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10A8 8 0 1 0 19 17M20 4v6h-6"/></svg>
      </button>
      <button id="hint" aria-label="Show a move" title="Show a move">
        <svg viewBox="0 0 32 32" stroke="#935315" stroke-width="2" stroke-linecap="round"><path fill="#ffdb54" d="M12 23c0-5-5-5-5-12a9 9 0 0 1 18 0c0 7-5 7-5 12Z"/><path d="M13 26h6m-5 3h4M16 22v-7l-3-3m3 3 3-3" fill="none"/></svg>
      </button>
      <button id="boost" aria-label="Cross wash" title="Cross wash"><span class="bolt">${bolt}</span><span class="cancel">✕</span><b id="boost-count"></b></button>
    </footer>
  </div>

  <div class="modal-backdrop" id="pause-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-label="Paused">
      <div class="dialog-head"><h2 id="level-label"></h2>
        <button class="icon-btn" id="btn-sound" type="button" aria-label="Toggle sound" aria-pressed="true" title="Sound On">
            <svg id="icon-sound-on" viewBox="0 0 24 24" width="19" height="19"><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4z" fill="currentColor"/><path d="M16.5 8.8a4.8 4.8 0 0 1 0 6.4M19 6.3a8.2 8.2 0 0 1 0 11.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            <svg id="icon-sound-off" viewBox="0 0 24 24" width="19" height="19" hidden><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4z" fill="currentColor"/><path d="M16.5 9l5 6m0-6-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </button>
</div>
      <b id="step-count"></b>
      <p class="modal-sub" id="mission"></p>
      <div class="tips">
        <b id="star-goal"></b>
        <details><summary>How to play</summary>
          <p>Fill a row or column with foam. Clear two lines at once or three turns in a row to power up.</p>
          <p>Tap ⚡ then a tile to clear both lines. Sweep the jet to rinse.</p>
        </details>
      </div>
      <div class="modal-actions">
        <button class="primary-btn" id="resume">Resume</button>
        <button class="secondary-btn" id="btn-restart">Restart</button>
        <button class="secondary-btn" id="go-home">Home</button>
      </div>
    </section>
  </div>
  <div class="modal-backdrop" id="settings-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div class="dialog-head"><h2 id="settings-title">Settings</h2><button class="icon-btn" id="settings-close" aria-label="Close">✕</button></div>
      <button id="home-sound" aria-label="Sound"><span id="sound-icon"></span>Sound<span id="sound-state"></span></button>
    </section>
  </div>
  <div class="modal-backdrop" id="gift-modal" hidden>
    <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="gift-title">
      <div class="dialog-head"><h2 id="gift-title">Daily gift</h2><button class="icon-btn" id="gift-close" aria-label="Close">✕</button></div>

      <div id="calendar"></div>
      <p id="gift-msg" aria-live="polite"></p>
      <button class="primary-btn" id="claim"></button>
    </section>
  </div>
  <div class="modal-backdrop" id="gallery-modal" hidden>
    <div class="modal-card gallery-card" role="dialog" aria-modal="true" aria-labelledby="gallery-heading">
      <div class="dialog-head">
        <div>
          <h2 id="gallery-heading">Levels</h2>
        </div>
        <button class="icon-btn" id="btn-close-gallery" type="button" aria-label="Close rug picker">✕</button>
      </div>
      <div class="rug-card-list" id="rug-card-list"></div>
    </div>
  </div>

  <div class="modal-backdrop" id="complete-modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
      <div class="modal-badge" id="result-stars"></div>
      <h2 id="modal-heading">Good as new!</h2>
      <p id="result-goals"></p>
      <p class="modal-sub" id="modal-sub"></p>

      <div class="ba-slider" id="ba-slider" style="--split:42%;">
        <img class="ba-img-after" id="img-after" alt="Clean rug after washing">
        <div class="ba-before-wrap" id="ba-before-wrap">
          <img class="ba-img-before" id="img-before" alt="Dirty rug before washing">
        </div>
        <span class="ba-tag is-before">BEFORE</span>
        <span class="ba-tag is-after">AFTER</span>
        <div class="ba-divider" aria-hidden="true">
          <span class="ba-knob">◀ ▶</span>
        </div>
        <input class="ba-range" id="ba-range" type="range" min="4" max="96" value="42" aria-label="Compare before and after">
      </div>

      <div class="modal-stats">
        <div class="stat-chip"><b id="stat-moves">0</b><span>Moves</span></div>
        <div class="stat-chip"><b id="stat-scrubs">0</b><span>Rotary Scrubs</span></div>
        <div class="stat-chip"><b id="stat-washers">0</b><span>Jets</span></div>
      </div>

      <div class="modal-actions">
        <button class="primary-btn" id="btn-next-rug" type="button">Wash Next Rug →</button>
        <button class="secondary-btn" id="btn-replay-rug" type="button">Replay</button>
        <button class="secondary-btn" id="result-home">Home</button>
      </div>
    </div>
  </div>
`;

export const styles = `
#rug-wash {
  --safe-top: max(env(safe-area-inset-top, 0px), var(--host-top, 0px));
  --safe-bottom: max(env(safe-area-inset-bottom, 0px), var(--host-bottom, 0px));
  --safe-left: max(env(safe-area-inset-left, 0px), var(--host-left, 0px));
  --safe-right: max(env(safe-area-inset-right, 0px), var(--host-right, 0px));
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
  background:linear-gradient(#fdfaf4,#f5ebdc 45%,#fcf7ee);
  box-shadow: 0 18px 50px rgba(45, 32, 18, 0.22);
  position: relative;
  overflow: hidden;
}

.topbar {
  flex: 0 0 auto;
  padding: 12px 4% 10px;
  background: linear-gradient(180deg, #fdfaf4 0%, #f5ebdc 100%);
  border-bottom: 1.5px solid var(--cream-border);
  box-shadow: 0 4px 14px rgba(68, 49, 28, 0.08);
  z-index: 3;
}

.brand-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin:0 auto; width:100%;
}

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

.goal { display:flex; align-items:center; gap:4px; }
.goal svg, .goal img { width:24px; height:24px; }
.brand-row .meter-track { flex:1; height:11px; margin:0 8px; }
.meter-pct {
  font-size: 14px;
  font-weight: 800;
  color: var(--aqua-deep);
  display: inline-block;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), color 0.22s ease;
}

.meter-pct.is-pop {
  transform: scale(1.22);
  color: #1597a6;
}

.meter-track {
  position: relative;
  height: 16px;
  border-radius: 999px;
  background: #e2d3bd;
  box-shadow: inset 0 2px 4px rgba(58, 42, 26, 0.14);
  overflow: visible;
}

.meter-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #6bd2db 0%, #37aebc 60%, #248a96 100%);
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

.modal-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, .52);
  --gap: calc(16px * var(--dialog-scale, 1));
  backdrop-filter: blur(calc(3px * var(--dialog-scale, 1)));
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
  background: linear-gradient(180deg, #fffdf9 0%, #f6ecdc 100%);
  border: 2px solid #e7d7bf;
  border-radius: 26px;
  padding: 20px;
  text-align: center;
  box-shadow: 0 24px 60px rgba(24, 15, 6, 0.35);
}

.modal-badge {
  display: inline-block;
  padding: 5px 14px;
  border-radius: 999px;
  background: #e3f6f8;
  color: var(--aqua-deep);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.05em;
  margin-bottom: 6px;
}

.modal-card h2 {
  margin: 0;
  font-size: 23px;
  font-weight: 800;
  color: var(--ink);
}

.modal-sub {
  margin: 4px 0 14px;
  font-size: 14px;
  color: var(--ink-soft);
}

.ba-slider {
  position: relative;
  width: 100%;
  max-width: 268px;
  aspect-ratio: 1 / 1;
  margin: 0 auto 14px;
  border-radius: 18px;
  overflow: hidden;
  border: 2.5px solid #decbb1;
  background: #e6d7c1;
  box-shadow: 0 10px 26px rgba(42, 28, 14, 0.18);
  touch-action: none;
}

.ba-img-after,
.ba-img-before {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  pointer-events: none;
}

.ba-before-wrap {
  position: absolute;
  inset: 0;
  clip-path: inset(0 calc(100% - var(--split, 42%)) 0 0);
  pointer-events: none;
}

.ba-tag {
  position: absolute;
  top: 10px;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
  color: #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.26);
  pointer-events: none;
  z-index: 2;
}

.ba-tag.is-before {
  left: 10px;
  background: rgba(82, 62, 46, 0.88);
}

.ba-tag.is-after {
  right: 10px;
  background: rgba(36, 146, 158, 0.92);
}

.ba-divider {
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--split, 42%);
  width: 3px;
  transform: translateX(-50%);
  background: rgba(255, 253, 248, 0.95);
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.35);
  pointer-events: none;
  z-index: 3;
}

.ba-knob {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: #fffdf9;
  color: var(--aqua-deep);
  border: 2px solid var(--aqua);
  border-radius: 999px;
  padding: 5px 9px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 1px;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(24, 58, 64, 0.32);
}

.ba-range {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: ew-resize;
  z-index: 4;
}

.modal-stats {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-bottom: 16px;
}

.stat-chip {
  flex: 1 1 0;
  background: #f1e5d2;
  border-radius: 14px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
}

.stat-chip b {
  font-size: 20px;
  color: var(--ink);
}

.stat-chip span {
  font-size: 12px;
  color: var(--ink-soft);
  font-weight: 600;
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
  color: #fff;
  background: linear-gradient(180deg, #43bcc8 0%, #248a96 100%);
  box-shadow: 0 6px 16px rgba(36, 138, 150, 0.34);
  cursor: pointer;
}

.gallery-card {
  display: flex;
  flex-direction: column;
  text-align: left;
}

.dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 16px;
}
.rug-card-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rug-order-card {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  text-align: left;
  padding: 9px 11px 9px 9px;
  border-radius: 18px;
  border: 1.8px solid #e2d3bc;
  background: #fffdf9;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

.rug-order-card:active {
  transform: scale(0.985);
}

.rug-order-card.is-current {
  border-color: var(--aqua);
  box-shadow: 0 4px 14px rgba(36, 138, 150, 0.18);
  background: #f5fcfd;
}

.rug-order-card.is-done {
  border-color: #e6c47a;
}

.rug-order-thumb {
  width: 58px;
  height: 58px;
  flex: 0 0 58px;
  border-radius: 12px;
  object-fit: cover;
  border: 1.5px solid #dfd0b8;
  background: #dfd1bd;
}

.rug-order-info {
  flex: 1 1 auto;
  min-width: 0;
}

.rug-order-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}

.rug-order-lvl {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 999px;
  background: #ece0cd;
  color: var(--ink-soft);
}

.rug-order-name {
  font-size: 14px;
  font-weight: 800;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rug-order-sub {
  font-size: 11.5px;
  color: var(--ink-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rug-order-tag {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 800;
  padding: 5px 10px;
  border-radius: 999px;
  background: #f0e4d2;
  color: var(--ink-soft);
}

.rug-order-card.is-current .rug-order-tag {
  background: var(--aqua);
  color: #fff;
}

.rug-order-card.is-done:not(.is-current) .rug-order-tag {
  background: #fff1cf;
  color: #a16207;
}

.secondary-btn {
  border: 1.5px solid #dccab0;
  border-radius: 14px;
  padding: 10px 6px;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink-soft);
  background: #fcf7ee;
  cursor: pointer;
}

#rug-wash { --ink:#133f53; --ink-soft:#506773; background:#174957; }
#rug-wash button { font-family:inherit; cursor:pointer; touch-action:manipulation; }
#rug-wash button:active:not(:disabled) { transform:translateY(2px); }
#rug-wash button:disabled { cursor:default; }
#home {
  position:absolute; inset:0; z-index:8;
  display:flex; flex-direction:column; align-items:center; overflow:hidden; overflow:clip;
  --home-w: calc(var(--view-width, 100vw) - var(--safe-left) - var(--safe-right));
  --home-h: calc(var(--view-height, 100vh) - var(--safe-top) - var(--safe-bottom));
  font-size:max(12px,min(var(--home-w) / 24, var(--home-h) / 43));
  padding:calc(var(--safe-top) + 1em) var(--safe-right) calc(var(--safe-bottom) + 1.75em) var(--safe-left);
  background:
    radial-gradient(ellipse at 35% 20%, #faffdc88, transparent 58%),
    linear-gradient(110deg, #ffffff24 15%, transparent 15% 20%, #ffffff12 20% 24%, transparent 24%),
    linear-gradient(#52dbdf,#59cfdf 48%,#179ebe);
}
#home:before {
  content:""; position:absolute; inset:0;
  background:linear-gradient(#fff2 2px,transparent 2px),linear-gradient(90deg,#fff2 2px,transparent 2px);
  background-size:3.5em 3.5em; transform:scale(1.4) rotate(12deg);
}
.tool-row,.tool-row button {
  display:flex; align-items:center; justify-content:center; gap:8px;
}
.home-bottom { width:min(84%, 24em); z-index:2; }
#boost svg { width:27px; height:27px; }
#home-sound {
  display:flex; align-items:center; gap:10px; width:100%; padding:12px;
  border:0; border-radius:16px; font-weight:800; font-size:18px; background:#e9f6f5; color:var(--ink);
}
#sound-icon svg { display:block; width:26px; height:26px; }
#sound-state { margin-left:auto; padding:5px 14px; border-radius:24px; background:#647785; color:white; }
#home-sound[aria-pressed=true] #sound-state { background:#087786; }
.side-icon {
  position:absolute; top:66%; translate:0 -50%; z-index:2;
  width:max(44px,13%); aspect-ratio:1; padding:0; border:0; background:transparent; font-size:inherit;
  display:grid; place-items:center; filter:drop-shadow(0 .18em 0 #08476388) drop-shadow(0 .25em .25em #07556b33);
}
#settings { left:3%; }
#daily { right:3%; }
.side-icon svg { width:91%; }
#bubbles { pointer-events:none; }
.showcase {
  flex:1; width:min(100%,34em); position:relative; min-height:0;
  display:grid; place-items:center; container-type:size;
}
.logo {
  position:absolute; top:23%; width:min(67%,62cqh); transform:translateY(-50%) rotate(-4deg);
  font:1000 98px "Arial Black","Segoe UI",sans-serif; letter-spacing:-6px;
  filter:drop-shadow(0 .85cqh 0 #093b56) drop-shadow(0 .42cqh 0 #fff9) drop-shadow(0 1cqh .8cqh #00446444);
}
.hero-rug {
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
.hero-rug img { position:absolute; width:100%; height:100%; object-fit:cover; }
#hero-clean { filter:saturate(1.5) brightness(1.08); }
#hero-dirty { clip-path:polygon(72% 0,100% 0,100% 100%,42% 100%); }
.suds { position:absolute; inset:0; overflow:hidden; }
.suds img { filter:brightness(1.12) drop-shadow(1px 3px 2px #00344942); }
.scrubber {
  width:46%; height:46%; position:absolute; left:36%; top:28%; transform:rotate(42deg);
  filter:drop-shadow(3px 6px 4px #0c293b77);
}
.scrubber:before {
  position:absolute; content:""; width:15%; height:122%; left:42%; bottom:50%;
  border-radius:2cqh; background:linear-gradient(90deg,#596573,#f5f5e9 33%,#799ba6);
}
#brush { animation:spin 9s linear infinite; filter:saturate(1.8); }
.hero-rug i { position:absolute; color:white; font:normal 9cqh Arial; text-shadow:0 0 14px #fff; left:8%; top:39%; }
.hero-rug i:nth-of-type(2) { top:70%; left:33%; font-size:6cqh; }
.hero-rug i:nth-of-type(3) { top:27%; left:27%; font-size:4cqh; }
#bubbles i {
  position:absolute; aspect-ratio:1; border-radius:50%; border:1px solid #fff9;
  background:radial-gradient(ellipse at 28% 21%,#fff 3%,transparent 17%),radial-gradient(circle at 43% 38%,#cafaff15 42%,#acfcff99 54%,#fff8);
  box-shadow:inset 1px 2px 5px #fffe,0 4px 8px #0959701a;
  animation:float 3s ease-in-out infinite alternate;
}
@keyframes float { to { transform:translateY(-15px); } }
@keyframes spin { to { transform:rotate(360deg); } }
.home-bottom { flex:none; text-align:center; container-type:inline-size; }
#play {
  display:flex; align-items:center; justify-content:center; gap:.38em;
  width:100%; padding:0; height:2.65em;
  background:linear-gradient(#ffe879,#ffb627); color:#733d10;
  font-size:1.75em; font-weight:900; line-height:1;
  border:.11em solid #fff9cd; border-radius:1em;
  box-shadow:inset 0 .14em #fff6,0 .2em #d67a20,0 .31em #125773,0 .44em .6em #12577355;
  text-shadow:0 .06em #fff8;
}
#play svg { width:1.04em; height:1.04em; }
#play:disabled { opacity:.8; }
#play:disabled svg { display:none; }
#orders {
  display:flex; align-items:center; justify-content:center; gap:.5em;
  margin:1.25em auto 0; width:62%; min-height:44px; height:2.85em; padding:0;
  border-radius:1em; border:.12em solid white; background:#fff9ec;
  color:var(--ink); font-size:1.28em; font-weight:900;
  box-shadow:0 .19em #d9cbb5,0 .31em #126682aa;
}
#orders svg { width:1.6em; }
@container (max-width:265px) {
  #play { font-size:1.5em; min-height:46px; }
}
#daily.ready:after {
  content:""; width:.78em; height:.78em; position:absolute; right:0; top:0;
  border:.16em solid white; background:#ff5462; border-radius:50%;
}

#session-note { position:absolute; bottom:var(--safe-bottom); left:var(--safe-left); max-width:calc(100% - var(--safe-left) - var(--safe-right)); z-index:12; text-align:center; width:100%; font-size:11px; background:#ffecba; }
#calendar { display:grid; grid-template-columns:repeat(6,1fr); gap:8px; }
#calendar div { grid-column:span 2; background:#eee5d6; border-radius:14px; padding:12px 0; font-size:13px; font-weight:700; }
#calendar b { display:flex; justify-content:center; align-items:center; font-size:22px; margin-top:4px; }
#calendar svg { width:28px; }
#calendar div:last-child { grid-column:span 6; background:#ffe6a0; }
#calendar .today { outline:3px solid #1cb4c1; background:#e2ffff; }
#calendar .claimed { color:#246e67; background:#c5ede4; }
#calendar .claimed b:after { content:"✓"; margin-left:4px; }
#claim { width:100%; }
#gift-msg,.tips { font-size:14px; line-height:1.5; }
.tips { text-align:left; margin-bottom:16px; }
.tips summary { min-height:44px; }
#pause-modal .modal-sub { margin-bottom:8px; }
#pause-modal .modal-actions { margin-top:4px; }
@media (max-height:430px) {
  .dialog-head { margin-bottom:6px; }
  .tips { margin-bottom:6px; }
}
.tips b { display:block; color:#177d88; text-align:center; }
.tips summary { cursor:pointer; padding:12px 0 0; text-align:center; color:var(--ink-soft); }
#pause-modal #step-count { font-size:18px; }
#result-goals:empty { display:none; }
#result-goals { margin:4px 0; font-size:14px; font-weight:700; }
.rug-card-list { overflow-y:auto; padding:4px; overscroll-behavior:contain; }
.rug-order-card { flex-shrink:0; }
#home:not([hidden]) ~ header, #home:not([hidden]) ~ main, #home:not([hidden]) ~ footer { visibility:hidden; }
#result-stars { background:#fff0bd; color:#f2a424; font-size:24px; letter-spacing:5px; padding:2px 12px 4px 17px; }
.rug-order-card:disabled { opacity:.64; }
.rug-order-card:disabled img { filter:grayscale(1); }
.rug-order-card { gap:8px; }
.rug-order-tag { padding:5px; }
.rug-order-sub { white-space:normal; }
#step-count { margin-left:auto; font-weight:700; font-size:14px; }
.tool-row { flex-shrink:0; padding:8px 10px 12px; border-top:1px solid #dfcfb6; background:#fcf7ee; }
.tool-row button {
  font-size:15px; font-weight:800; border-radius:18px; background:white; color:#176577;
  border:1px solid #d1c3ab; box-shadow:0 3px #d1c3ab; height:44px; padding:0 16px;
}
#boost { background:#136e81; border-color:#1c7687; box-shadow:0 3px #104b59; color:white; }
#boost[aria-pressed=true] { background:#a45016; }
#boost-count { background:#fff; color:#145567; padding:2px 7px; border-radius:15px; }
.tool-row button:disabled { opacity:.52; }
#rug-wash .icon-btn { flex-shrink:0; }
@media(max-height:690px),(max-width:360px) {
  .topbar { padding: 9px 9px 7px; }
  .meter-track { height:12px; }
  .meter-title,.meter-pct { font-size:14px; }
  .tool-row button { height:36px; font-size:14px; padding:0 10px; }
  .modal-card { padding:14px; }
  .rug-order-thumb { width:40px; height:40px; flex-basis:40px; }
  .ba-slider { max-width:min(268px, 30vh); margin-bottom:8px; }
  .modal-stats { gap:6px; margin-bottom:10px; }
  .stat-chip { padding:5px 2px; }
  .modal-sub { margin-bottom:8px; }
  .modal-actions { gap:8px; }
  .primary-btn { padding:10px 6px; }
}
@media(max-height:600px) {
  .modal-actions { grid-template-columns:1.2fr 1fr 1fr; gap:6px; }
  .modal-actions .primary-btn { grid-column:auto; font-size:15px; }
  .secondary-btn { font-size:14px; }
  .ba-slider { max-width:28vh; }
  .ba-tag { font-size:9px; padding:3px 6px; }
}
@media(max-height:430px) {
  #calendar { grid-template-columns:repeat(4,1fr); gap:6px; }
  #calendar div { grid-column:span 1; padding:5px 0; }
  #calendar div:last-child { grid-column:span 2; }
  #calendar svg { width:20px; }
  #calendar b { font-size:16px; }
  #gift-msg { margin:5px 0; }
  #complete-modal .modal-card {
    display:grid; grid-template-columns:40% 1fr; column-gap:8px; align-items:center;
  }
  #complete-modal .ba-slider { grid-area:1 / 1 / 5 / 2; max-width:114px; margin:auto; }
  #complete-modal .modal-stats, #complete-modal .modal-actions { grid-column:span 2; }
  #complete-modal .modal-stats { margin:6px 0; }
  .ba-tag.is-before { left:2px; }
  .ba-tag.is-after { right:2px; }
  #result-stars { justify-self:center; margin:0; font-size:18px; }
  #modal-heading { font-size:19px; }
  #modal-sub, #result-goals { margin:0; font-size:13px; }
}
@media (min-width:600px) and (min-height:700px) {
  .topbar { padding-block:18px; }
  .icon-btn { width:48px; height:48px; }
  .tool-row { gap:18px; padding-block:16px 22px; }
  .tool-row button { height:54px; padding-inline:26px; }
}
@media (aspect-ratio > 6/5) and (min-width:520px) {
  #home {
    display:grid;
    font-size:max(11px,min(var(--home-w) / 49, var(--home-h) / 24));
    --menu-width:min(92%,48em);
    grid-template:minmax(0,1fr) / minmax(0,1fr) minmax(0,1fr);
    justify-items:center;
  }
  .showcase { height:100%; justify-self:end; width:var(--menu-width); }
  .home-bottom { width:min(86%,21em); justify-self:start; margin-left:min(6%,3em); }
  .shell {
    display:grid; grid-template: minmax(0,1fr) auto / clamp(178px,24%,322px) minmax(0,1fr);
  }
  .stage-wrap { grid-row:1 / 3; grid-column:2; }
  .topbar {
    padding:clamp(10px,3vh,30px) 12px; overflow:auto;
    display:flex; flex-direction:column; gap:clamp(6px,3vh,32px);
    background:transparent; box-shadow:none; border:none;
  }
  .tool-row { grid-column:1; flex-direction:column; padding-inline:10px; background:transparent; gap:10px; }
  .tool-row button { width:100%; gap:4px; padding-inline:2px; }
}
@media (max-height:430px) {
  #home { padding-block:calc(var(--safe-top) + .65em) calc(var(--safe-bottom) + 1em); }
  .topbar { gap:7px; padding:9px; }
  .topbar .icon-btn { width:38px; height:38px; }
  .tool-row { padding-block:6px 9px; gap:7px; }
  .tool-row button { height:38px; }
}
@media (max-width:315px) {
}
.tool-row button { min-height:44px; min-width:58px; }
.tool-row svg { display:block; width:26px; height:26px; }
#boost .cancel, #boost[aria-pressed=true] .bolt { display:none; }
#boost[aria-pressed=true] .cancel { display:block; }
#btn-rescue { background:#ffdf77; }
.tool-row.inactive { visibility:hidden; }

/* Scale controls in the same proportions as the playable portrait surface.
   The height limit keeps the board large on short screens and tablets. */
@media (max-aspect-ratio:6/5), (max-width:519px) {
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
  .brand-row { gap:.9em; }
  #pause {
    width:max(44px, 2.9em); height:max(44px, 2.9em);
    font-size:inherit; padding:0;
  }
  #pause svg { width:46%; height:46%; }
  .brand-row .meter-track { margin:0; height:1em; }
  .goal { gap:.3em; }
  .goal svg, .goal img { width:1.8em; height:1.8em; }
  .meter-pct { font-size:1.18em; font-variant-numeric:tabular-nums; }
  .tool-row {
    font-size:calc(16 * var(--unit));
    padding:calc(.7em + var(--room) * .2) 4% calc(1em + var(--room) * .3);
    gap:1.1em;
  }
  .tool-row button {
    font-size:inherit; width:8em; padding:0;
    height:calc(3.45em + var(--room) * .45);
    border-radius:1.25em; gap:.45em;
    box-shadow:0 .22em #d1c3ab,0 .3em .6em #613b1512;
  }
  .tool-row button, .topbar #pause { border-width:max(1px,.065em); }
  .tool-row #boost { box-shadow:0 .22em #104b59,0 .3em .6em #12577322; }
  .tool-row svg, .tool-row #boost svg { width:2.15em; height:2.15em; }
  #boost-count { font-size:1.15em; padding:.1em .48em; border-radius:1em; }
  #boost .cancel { font-size:1.55em; }
}
@media (aspect-ratio > 6/5) and (min-width:520px) {
  .shell { grid-template-columns:clamp(106px,14%,176px) minmax(0,1fr); }
  .brand-row { flex-direction:column; width:100%; gap:14px; }
  .brand-row .meter-track { width:100%; flex:none; }
  .tool-row button { min-width:0; }
}
@media(prefers-reduced-motion:reduce) {
  #bubbles i,#brush { animation:none; }
}
`;
