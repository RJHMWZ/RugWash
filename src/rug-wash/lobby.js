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
    for (const [x, y, w] of [[6,21,7],[13,16,3],[82,19,6],[88,37,9],[4,47,4],[6,84,10],[84,84,6],[80,91,3]]) {
      const bubble = document.createElement('i');
      bubble.style.cssText = 'left:' + x + '%;top:' + y + '%;width:' + w + '%;animation-delay:-' + x/16 + 's';
      find('bubbles').append(bubble);
    }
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

  function orders() {
    const list = find('rug-card-list');
    list.replaceChildren();
    levels.forEach(id => {
      const preset = Engine.PRESETS[id];
      const record = profile.records[id];
      const current = (resumeId || nextOrder(profile)) === id;
      const button = document.createElement('button');
      button.disabled = !ready || !unlocked(profile, id);
      button.dataset.order = id;
      button.className = 'rug-order-card' + (current ? ' is-current' : '') + (record ? ' is-done' : '');
      const tag = resumeId === id ? 'Resume' : record ? '★'.repeat(record.stars) : button.disabled ? 'Locked' : 'Play';
      const thumb = url('rug_' + preset.rug + '_front_' + (record ? 'clean' : 'dirty'));
      button.innerHTML = '<img class="rug-order-thumb" alt="" src="' + thumb + '">' +
        '<span class="rug-order-info"><span class="rug-order-top"><span class="rug-order-lvl">' +
        preset.levelNum + '</span><span class="rug-order-name">' + preset.name + '</span></span>' +
        '<span class="rug-order-sub">' + preset.subtitle + (record?.best ? ' · Best ' + record.best : '') +
        '</span></span><span class="rug-order-tag">' + tag + '</span>';
      list.append(button);
    });
    gallery.hidden = false;
    list.querySelector('.is-current')?.scrollIntoView({block:'nearest'});
  }

  function show(resume) {
    resumeId = resume;
    home.hidden = false;
    const preset = Engine.PRESETS[resumeId || nextOrder(profile) || levels[0]];
    for (const variant of ['clean', 'dirty'])
      find('hero-' + variant).src = url('rug_' + preset.rug + '_front_' + variant);
    play.disabled = !ready;
    find('orders').disabled = !ready;
    const complete = !resumeId && !nextOrder(profile);
    const label = complete ? 'Replay' : (resumeId ? 'Resume · ' : 'Play · ') + 'Level ' + preset.levelNum;
    find('play-label').textContent = ready ? label : 'Loading…';
    play.setAttribute('aria-label', complete ? label : (resumeId ? 'Resume ' : 'Play ') + preset.name);
    rewards();
  }

  function start(id) {
    if (!ready || !unlocked(profile, id)) return;
    Audio.unlock();
    home.hidden = gallery.hidden = true;
    enter(id, id === resumeId);
  }

  listen(play, 'click', () => {
    const id = resumeId || nextOrder(profile);
    if (id) start(id);
    else orders();
  });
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
