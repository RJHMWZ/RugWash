/* Original Rug Wash artwork, included in the LayaAir Web build. */

export default (function () {

  const MANIFEST = {
    cleanerGrip: 'resources/rug-wash/cleaner-grip.webp',
    homeFloor: 'resources/rug-wash/home-floor.webp',
    spills: 'resources/rug-wash/spills.webp',
    bgPatio: 'resources/rug-wash/bg-patio.webp',
    rug_persian_front_clean: 'resources/rug-wash/rug-front-clean.jpg',
    rug_persian_front_dirty: 'resources/rug-wash/rug-front-dirty.webp',
    rug_moss_front_clean: 'resources/rug-wash/rug-moss-clean.webp',
    rug_moss_front_dirty: 'resources/rug-wash/rug-moss-dirty.webp',
    rug_wine_front_clean: 'resources/rug-wash/rug-wine-clean.webp',
    rug_wine_front_dirty: 'resources/rug-wash/rug-wine-dirty.webp',
    rug_back_clean: 'resources/rug-wash/rug-back-clean.webp',
    rug_back_dirty: 'resources/rug-wash/rug-back-dirty.webp',
    foamSuds: 'resources/rug-wash/foam-suds-atlas.png',
    foamTexture: 'resources/rug-wash/foam-texture.webp',
    squeegee: 'resources/rug-wash/squeegee.png',
    scrubberBody: 'resources/rug-wash/rotary-scrubber-body.png',
    washerJet: 'resources/rug-wash/power-washer-jet.png',
    debrisCan: 'resources/rug-wash/debris-can.png',
    debrisLeaves: 'resources/rug-wash/debris-leaves.png',
    debrisTwigs: 'resources/rug-wash/debris-twigs.png'
  };

  const loaded = {};

  function loadAll(onDone) {
    const keys = Object.keys(MANIFEST);
    let remaining = keys.length;
    if (remaining === 0) {
      if (onDone) onDone(loaded);
      return;
    }

    keys.forEach(function (key) {
      const img = new Image();
      img.onload = function () {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          loaded[key] = img;
        }
        remaining--;
        if (remaining === 0 && onDone) onDone(loaded);
      };
      img.onerror = function () {
        remaining--;
        if (remaining === 0 && onDone) onDone(loaded);
      };
      img.src = Laya.URL.formatURL(MANIFEST[key]);
    });
  }

  function get(key) {
    return loaded[key] || null;
  }

  return {
    MANIFEST: MANIFEST,
    loadAll: loadAll,
    get: get
  };
})();
