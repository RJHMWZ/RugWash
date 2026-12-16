// Standalone TT builds may set these instead of IvySdkSettings.tt.rewardedAds.
export const BOOSTER_AD_UNIT = '';
export const REVIVE_AD_UNIT = '';

function unitFor(tag, fallback, settings) {
  if (settings?.features?.ads === false) return '';
  const slots = settings?.tt?.rewardedAds;
  const slot = Array.isArray(slots) && slots.find(item =>
    item?.tag === tag && typeof item.adUnitId === 'string' && item.adUnitId.trim());
  return slot ? slot.adUnitId.trim() : fallback.trim();
}

export function showToolAd(signal, platform = globalThis.tt, settings = globalThis.Laya?.PlayerConfig?.IvySdkSettings) {
  return showRewardedAd(unitFor('booster_refill',BOOSTER_AD_UNIT,settings),signal,platform);
}

export function reviveUnit(settings = globalThis.Laya?.PlayerConfig?.IvySdkSettings) {
  return unitFor('revive',REVIVE_AD_UNIT,settings);
}

export function showRewardedAd(unit, signal, platform = globalThis.tt) {
  if (!unit || !platform?.createRewardedVideoAd || signal.aborted)
    return Promise.resolve('unavailable');

  return new Promise(resolve => {
    let ad, timer, closed = false;
    function finish(status) {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      try { ad?.offClose?.(close); } catch {}
      try { ad?.offError?.(fail); } catch {}
      resolve(status);
    }
    const close = result => finish(result?.isEnded === true ? 'completed' : 'skipped');
    const fail = () => finish('failed');
    const cancel = () => finish('cancelled');
    signal.addEventListener('abort', cancel, {once:true});
    timer = setTimeout(fail, 15000);
    try {
      ad = platform.createRewardedVideoAd({adUnitId:unit});
      ad.onClose(close);
      if (closed) return;
      ad.onError(fail);
      if (closed) return;
      Promise.resolve(ad.show()).then(() => {
        if (closed) return;
        clearTimeout(timer);
        timer = setTimeout(fail, 180000);
      }, fail);
    } catch { fail(); }
  });
}
