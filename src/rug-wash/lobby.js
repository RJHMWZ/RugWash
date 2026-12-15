import Assets from './assets';
import Engine from './engine';
import Audio from './audio';
import { KEY, dayNumber, GIFTS, dailyStatus, claimGift, nextOrder, unlocked, readProfile, saveProfile } from './profile';

export function createLobby(find, listen, preview, enter) {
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

  function sound() {
    Audio.setMuted(profile.muted);
    const icon = find(profile.muted ? 'icon-sound-off' : 'icon-sound-on');
    find('icon-sound-off').toggleAttribute('hidden', !profile.muted);
    find('icon-sound-on').toggleAttribute('hidden', profile.muted);
    const copy = icon.cloneNode(true);
    copy.removeAttribute('id');
    find('sound-icon').replaceChildren(copy);
    find('sound-state').textContent = profile.muted ? 'Off' : 'On';
    for (const id of ['home-sound', 'btn-sound']) {
      find(id).setAttribute('aria-pressed', String(!profile.muted));
      find(id).title = profile.muted ? 'Sound off' : 'Sound on';
    }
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

  function rewards(granted = 0) {
    const { ready, index } = dailyStatus(profile);
    find('daily').classList.toggle('ready', ready);
    find('daily').setAttribute('aria-label', ready ? 'Daily gift available' : 'Daily gift');
    if (gift.hidden) return;
    const bolt = find('boost').querySelector('svg').outerHTML;
    find('calendar').innerHTML = GIFTS.map((count, i) => {
      const cls = i < index || (!ready && i === index) ? 'claimed' : i === index ? 'today' : '';
      return '<div class="' + cls + '">Day ' + (i + 1) + '<b>' + bolt + '×' + count + '</b></div>';
    }).join('');
    find('gift-msg').textContent = granted ? '⚡ +' + granted :
      ready ? '' : 'Next gift tomorrow';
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
    gallery.hidden = false;
    list.querySelector('.is-current')?.scrollIntoView({block:'nearest'});
  }

  function show(resume) {
    resumeId = resume;
    home.hidden = false;
    const preset = Engine.PRESETS[selectedLevel()];
    for (const variant of ['clean', 'dirty'])
      find('hero-' + variant).src = url('rug_' + preset.rug + '_front_' + variant);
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
    home.hidden = gallery.hidden = true;
    enter(id, id === resumeId);
  }

  listen(play, 'click', () => start(selectedLevel()));
  listen(find('orders'), 'click', orders);
  listen(find('rug-card-list'), 'click', e => {
    const button = e.target.closest('button');
    if (button) start(button.dataset.order);
  });
  listen(find('btn-close-gallery'), 'click', () => gallery.hidden = true);
  listen(find('daily'), 'click', () => { gift.hidden = false; rewards(); });
  listen(find('gift-close'), 'click', () => gift.hidden = true);
  listen(find('claim'), 'click', () => {
    if (!dailyStatus(profile).ready) { gift.hidden = true; return; }
    const count = claimGift(profile);
    save();
    rewards(count);
    Audio.playClearChime(2, 2);
  });
  listen(find('settings'), 'click', () => settings.hidden = false);
  listen(find('settings-close'), 'click', () => settings.hidden = true);
  for (const modal of [settings, gift, gallery]) listen(modal, 'click', e => {
    if (e.target === modal) modal.hidden = true;
  });
  for (const id of ['btn-sound', 'home-sound']) listen(find(id), 'click', () => {
    profile.muted = !profile.muted;
    sound();
    save();
    Audio.playPickup();
  });
  listen(window, 'focus', () => rewards());
  listen(document, 'visibilitychange', () => { if (!document.hidden) rewards(); });
  sound();
  decorate();
  show();
  if (preview) home.hidden = true;
  return {
    profile, save, show, orders,
    sync(event) {
      if (preview || event.key !== KEY || !event.newValue || event.storageArea !== storage) return false;
      Object.assign(profile, readProfile(storage));
      sound();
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
