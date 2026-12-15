import Assets from './assets';
import Tex from './textures';
import Engine from './engine';
import Audio from './audio';
import { KEY, dayNumber, GIFTS, dailyStatus, claimGift, nextOrder, unlocked, readProfile, saveProfile } from './profile';

export function createLobby(find, listen, preview, dialogs, enter) {
  const levels = Engine.PRESET_ORDER;
  const home = find('home');
  const settings = find('settings-modal');
  const gift = find('gift-modal');
  const gallery = find('gallery-modal');
  const play = find('play');
  let storage;
  try { storage = window.localStorage; } catch { /* session only */ }
  const profile = readProfile(storage);
  let resumeId;
  let ready = false;
  let date = dayNumber();
  const url = key => Laya.URL.formatURL(Assets.MANIFEST[key]);

  function save() {
    if (!preview) find('session-note').hidden = saveProfile(storage, profile);
  }

  function vibrate(type) {
    if (!profile.vibration || preview || document.hidden) return;
    try {
      const host = [window.TTMinis?.game, window.tt].find(api => typeof api?.vibrateShort === 'function');
      if (host) host.vibrateShort({type});
      else navigator.vibrate?.({light:12, medium:22, heavy:35}[type]);
    } catch { /* Optional on desktop and embedded browsers. */ }
  }

  function settingsState() {
    find('vibration').setAttribute('aria-pressed', String(profile.vibration));
    find('vibration-state').textContent = profile.vibration ? 'On' : 'Off';
    Audio.setMuted(profile.muted);
    find('icon-sound-off').toggleAttribute('hidden', !profile.muted);
    find('icon-sound-on').toggleAttribute('hidden', profile.muted);
    find('sound-state').textContent = profile.muted ? 'Off' : 'On';
    find('home-sound').setAttribute('aria-pressed', String(!profile.muted));
    find('home-sound').title = profile.muted ? 'Sound off' : 'Sound on';
  }

  function decorate() {
    find('brush').src = url('scrubberBody');
    for (let i = 0; i < 34; i++) {
      const foam = new Image();
      foam.src = url('foamSuds');
      const size = 9 + i * 7 % 11;
      foam.style.cssText = 'left:' + (59 - i * .92 + i * 5 % 12) + '%;top:' + (i * 3.1 - 7) +
        '%;width:' + size + '%;height:' + size + '%;transform:rotate(' + i * 71 + 'deg)';
      find('suds').append(foam);
    }
    home.style.setProperty('--floor', 'url("' + url('homeFloor') + '")');
  }

  function rewards() {
    const { ready, index } = dailyStatus(profile);
    find('daily').classList.toggle('ready', ready);
    find('daily').setAttribute('aria-label', ready ? 'Daily gift available' : 'Daily gift');
    if (gift.hidden) return;
    const bolt = find('boost').querySelector('svg').outerHTML;
    find('calendar').innerHTML = GIFTS.map((count, i) => {
      const cls = i < index || (!ready && i === index) ? 'claimed' : i === index ? 'today' : '';
      return '<div class="' + cls + '">Day ' + (i + 1) + '<b>' + bolt + '×' + count + '</b></div>';
    }).join('');
    find('claim').textContent = ready ? 'Claim ×' + GIFTS[index] : 'Done';
  }

  function selectedLevel() {
    return resumeId || nextOrder(profile) || levels[0];
  }

  function orders() {
    const list = find('rug-card-list');
    const selected = selectedLevel();
    list.replaceChildren();
    levels.forEach(id => {
      const preset = Engine.PRESETS[id];
      const record = profile.records[id];
      const current = selected === id;
      const button = document.createElement('button');
      button.disabled = !ready || !unlocked(profile, id);
      button.dataset.order = id;
      button.className = 'level-tile';
      button.classList.toggle('is-current', current);
      if (current) button.setAttribute('aria-current', 'step');
      const status = button.disabled ? 'Locked' : record ? record.stars + ' stars' : '';
      button.setAttribute('aria-label', ['Level ' + preset.levelNum, preset.name, status].filter(Boolean).join(', '));
      button.textContent = preset.levelNum;
      if (button.disabled) {
        button.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 20 20" aria-hidden="true">' +
          '<path d="M6 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
          '<rect x="3" y="8" width="14" height="11" rx="3" fill="currentColor"/></svg>');
      } else if (record) {
        const stars = document.createElement('span');
        stars.className = 'level-stars';
        stars.textContent = '★'.repeat(record.stars);
        button.append(stars);
      }
      list.append(button);
    });
    dialogs.open(gallery);
    list.querySelector('.is-current')?.scrollIntoView({block:'nearest'});
  }

  function show(resume) {
    resumeId = resume;
    home.hidden = false;
    const preset = Engine.PRESETS[selectedLevel()];
    find('hero-clean').src = url('rug_' + preset.rug + '_front_clean');
    const spill = find('hero-dirty');
    if (ready && spill.dataset.level !== String(preset.levelNum)) {
      Tex.paintSpill(spill, preset.dirtTheme, preset.levelNum);
      spill.dataset.level = preset.levelNum;
    }
    play.disabled = !ready;
    find('orders').disabled = !ready;
    const label = 'Level ' + preset.levelNum;
    find('play-label').textContent = ready ? label : 'Loading…';
    play.setAttribute('aria-label', label + ', ' + preset.name);
    rewards();
  }

  function start(id) {
    if (!ready || !unlocked(profile, id)) return;
    Audio.unlock();
    const begin = () => {
      home.hidden = true;
      enter(id, id === resumeId);
    };
    if (gallery.hidden) begin();
    else dialogs.close(gallery, begin);
  }

  listen(play, 'click', () => start(selectedLevel()));
  listen(find('orders'), 'click', orders);
  listen(find('rug-card-list'), 'click', e => {
    const button = e.target.closest('button');
    if (button) start(button.dataset.order);
  });
  listen(find('btn-close-gallery'), 'click', () => dialogs.close(gallery));
  listen(find('daily'), 'click', () => { dialogs.open(gift); rewards(); });
  listen(find('claim'), 'click', () => {
    if (!dailyStatus(profile).ready) { dialogs.close(gift); return; }
    claimGift(profile);
    save();
    rewards();
    Audio.playClearChime(2, 2);
  });
  listen(find('settings'), 'click', () => dialogs.open(settings));
  listen(find('settings-close'), 'click', () => dialogs.close(settings));
  for (const modal of [settings, gift, gallery]) listen(modal, 'click', e => {
    if (e.target === modal) dialogs.close(modal);
  });
  listen(find('vibration'), 'click', () => {
    profile.vibration = !profile.vibration;
    settingsState();
    save();
    if (profile.vibration) vibrate('light');
  });
  listen(find('home-sound'), 'click', () => {
    profile.muted = !profile.muted;
    settingsState();
    save();
    Audio.playPickup();
  });
  listen(window, 'focus', () => rewards());
  listen(document, 'visibilitychange', () => { if (!document.hidden) rewards(); });
  settingsState();
  decorate();
  show();
  if (preview) home.hidden = true;
  return {
    profile, save, show, orders, vibrate,
    sync(event) {
      if (preview || event.key !== KEY || !event.newValue || event.storageArea !== storage) return false;
      Object.assign(profile, readProfile(storage));
      settingsState();
      if (!home.hidden) show(resumeId);
      if (!gallery.hidden) orders();
      return true;
    },
    refreshDate() {
      if (date !== dayNumber()) {
        date = dayNumber();
        rewards();
      }
    },
    loaded() { ready = true; if (!preview) show(); }
  };
}
