/** 广告平台适配器：微信 / 抖音 / TikTok / 兜底 */
import { AdConfig, AdEvent, AdResultCallback, BannerPosition, RewardAdResultCallback } from '../core/Types';
import { invoke } from '../platform/NativeBridge';
import { IvyLog } from '../core/Logger';

export interface BannerStyle {
    left: number;
    top: number;
    width: number;
}

export interface IAdAdapter {
    showBanner(config: AdConfig, style: BannerStyle, callback?: AdResultCallback): void;
    hideBanner(tag: string): void;
    showInterstitial(adUnitId: string, callback?: AdResultCallback): void;
    showRewardedVideo(adUnitId: string, callback?: RewardAdResultCallback,
        multiton?: boolean, multitonRewardMsg?: string[], multitonRewardTime?: number): void;
    onShown?(hook: () => void): void;
    preload?(configs: AdConfig[]): void;
}

function defaultStyle(bp: BannerPosition): BannerStyle {
    // 与 Unity 版一致：默认顶部左侧、宽 400
    return { left: 0, top: 0, width: 400 };
}

function emitAdAnalytics(network: string, format: string, adUnitId: string, type: string): void {
    // 保留埋点入口；具体上报由 EventTracker 处理
    const tracker = (globalThis as any).__ivyTrackEvent;
    if (typeof tracker === 'function') {
        tracker(`sdk_ad_${type}`, { ad_format: format, ad_unit: adUnitId, ad_network: network });
    }
}

/* ------------------------------- 微信 ------------------------------- */

export class WeChatAds implements IAdAdapter {
    private banners: Record<string, any> = {};
    private showingInterstitial = false;
    private showingReward = false;
    private onShownHook: (() => void) | null = null;

    constructor(private native: any) {}

    onShown(hook: () => void): void {
        this.onShownHook = hook;
    }

    showBanner(config: AdConfig, style: BannerStyle, callback?: AdResultCallback): void {
        this.hideBanner(config.tag);
        if (!this.native || typeof this.native.createCustomAd !== 'function') {
            callback?.(AdEvent.SHOW_FAILURE, 'createCustomAd not available');
            return;
        }
        const options: any = {
            adUnitId: config.adUnitId,
            style: { left: style.left, top: style.top, width: style.width },
        };
        if (config.adIntervals > 0) options.adIntervals = config.adIntervals;
        const ad = this.native.createCustomAd(options);
        this.banners[config.tag] = ad;
        ad.onLoad?.(() => {
            ad.show?.();
            callback?.(AdEvent.SHOW_SUCCESS, '');
        });
        ad.onError?.((err: any) => callback?.(AdEvent.SHOW_FAILURE, err?.errMsg || 'banner load failed'));
    }

    hideBanner(tag: string): void {
        const ad = this.banners[tag];
        if (!ad) return;
        delete this.banners[tag];
        try {
            ad.hide?.();
            ad.destroy?.();
        } catch (e) { /* ignore */ }
    }

    showInterstitial(adUnitId: string, callback?: AdResultCallback): void {
        if (this.showingInterstitial) {
            callback?.(AdEvent.SHOW_FAILURE, 'interstitial is showing');
            return;
        }
        if (!this.native || typeof this.native.createInterstitialAd !== 'function') {
            callback?.(AdEvent.SHOW_FAILURE, 'not available');
            return;
        }
        this.showingInterstitial = true;
        const ad = this.native.createInterstitialAd({ adUnitId });
        ad.onLoad?.(() => {
            ad.show?.().catch?.((): void => {});
            callback?.(AdEvent.SHOW_SUCCESS, '');
            this.onShownHook?.();
            emitAdAnalytics('WX', 'interstitial', adUnitId, 'shown');
        });
        ad.onError?.((err: any) => {
            this.showingInterstitial = false;
            callback?.(AdEvent.SHOW_FAILURE, err?.errMsg || 'interstitial load failed');
            emitAdAnalytics('WX', 'interstitial', adUnitId, 'show_failed');
        });
        ad.onClose?.(() => {
            this.showingInterstitial = false;
            callback?.(AdEvent.CLOSED, '');
            emitAdAnalytics('WX', 'interstitial', adUnitId, 'closed');
        });
    }

    showRewardedVideo(adUnitId: string, callback?: RewardAdResultCallback,
        multiton = false, multitonRewardMsg?: string[], multitonRewardTime = 0): void {
        if (this.showingReward) {
            callback?.(AdEvent.SHOW_FAILURE, 'rewarded video is showing', 0);
            return;
        }
        if (!this.native || typeof this.native.createRewardedVideoAd !== 'function') {
            callback?.(AdEvent.SHOW_FAILURE, 'not available', 0);
            return;
        }
        this.showingReward = true;
        const ad = this.native.createRewardedVideoAd({ adUnitId, multiton, multitonRewardMsg, multitonRewardTime });
        ad.onLoad?.(() => {
            ad.show?.().catch?.((): void => {});
            callback?.(AdEvent.SHOW_SUCCESS, '', 0);
            this.onShownHook?.();
            emitAdAnalytics('WX', 'rewarded', adUnitId, 'shown');
        });
        ad.onError?.((err: any) => {
            this.showingReward = false;
            callback?.(AdEvent.SHOW_FAILURE, err?.errMsg || 'rewarded load failed', 0);
            emitAdAnalytics('WX', 'rewarded', adUnitId, 'show_failed');
        });
        ad.onClose?.((res: any) => {
            this.showingReward = false;
            const ended = res?.isEnded ?? res?.is_end ?? true;
            if (ended) callback?.(AdEvent.REWARD_USER, '', 1);
            callback?.(AdEvent.CLOSED, '', 0);
            emitAdAnalytics('WX', 'rewarded', adUnitId, 'closed');
        });
    }
}

/* ------------------------------- 抖音 ------------------------------- */

export class ByteAds implements IAdAdapter {
    private banners: Record<string, any> = {};
    private interstitials: Record<string, any> = {};
    private rewards: Record<string, any> = {};
    private showingInterstitial = false;
    private showingReward = false;
    private onShownHook: (() => void) | null = null;

    constructor(private native: any) {}

    onShown(hook: () => void): void {
        this.onShownHook = hook;
    }

    showBanner(config: AdConfig, style: BannerStyle, callback?: AdResultCallback): void {
        this.hideBanner(config.tag);
        if (!this.native || typeof this.native.createBannerAd !== 'function') {
            callback?.(AdEvent.SHOW_FAILURE, 'createBannerAd not available');
            return;
        }
        const options: any = { adUnitId: config.adUnitId, style: { left: style.left, top: style.top, width: style.width } };
        if (config.adIntervals > 0) options.adIntervals = config.adIntervals;
        const ad = this.native.createBannerAd(options);
        this.banners[config.tag] = ad;
        ad.onLoad?.(() => {
            ad.show?.();
            callback?.(AdEvent.SHOW_SUCCESS, '');
        });
        ad.onError?.((err: any) => callback?.(AdEvent.SHOW_FAILURE, err?.errMsg || 'banner load failed'));
    }

    hideBanner(tag: string): void {
        const ad = this.banners[tag];
        if (!ad) return;
        delete this.banners[tag];
        try { ad.hide?.(); ad.destroy?.(); } catch (e) { /* ignore */ }
    }

    showInterstitial(adUnitId: string, callback?: AdResultCallback): void {
        if (this.showingInterstitial) {
            callback?.(AdEvent.SHOW_FAILURE, 'interstitial is showing');
            return;
        }
        if (!this.native || typeof this.native.createInterstitialAd !== 'function') {
            callback?.(AdEvent.SHOW_FAILURE, 'not available');
            return;
        }
        this.showingInterstitial = true;
        let ad = this.interstitials[adUnitId];
        if (!ad) {
            ad = this.native.createInterstitialAd({ adUnitId });
            this.interstitials[adUnitId] = ad;
        }
        ad.onLoad?.(() => {
            ad.show?.();
            callback?.(AdEvent.SHOW_SUCCESS, '');
            this.onShownHook?.();
            emitAdAnalytics('DY', 'interstitial', adUnitId, 'shown');
        });
        ad.onError?.((err: any) => {
            this.showingInterstitial = false;
            callback?.(AdEvent.SHOW_FAILURE, err?.errMsg || 'interstitial load failed');
            emitAdAnalytics('DY', 'interstitial', adUnitId, 'show_failed');
        });
        ad.onClose?.(() => {
            this.showingInterstitial = false;
            callback?.(AdEvent.CLOSED, '');
            delete this.interstitials[adUnitId];
            emitAdAnalytics('DY', 'interstitial', adUnitId, 'closed');
        });
        ad.load?.();
    }

    showRewardedVideo(adUnitId: string, callback?: RewardAdResultCallback,
        multiton = false, multitonRewardMsg?: string[], multitonRewardTime = 0): void {
        if (this.showingReward) {
            callback?.(AdEvent.SHOW_FAILURE, 'rewarded video is showing', 0);
            return;
        }
        if (!this.native || typeof this.native.createRewardedVideoAd !== 'function') {
            callback?.(AdEvent.SHOW_FAILURE, 'not available', 0);
            return;
        }
        this.showingReward = true;
        const options: any = { adUnitId, multiton, multitonRewardMsg, multitonRewardTime };
        let ad = this.rewards[adUnitId];
        if (!ad) {
            ad = this.native.createRewardedVideoAd(options);
            this.rewards[adUnitId] = ad;
        }
        ad.onLoad?.(() => {
            ad.show?.();
            callback?.(AdEvent.SHOW_SUCCESS, '', 0);
            this.onShownHook?.();
            emitAdAnalytics('DY', 'rewarded', adUnitId, 'shown');
        });
        ad.onError?.((err: any) => {
            this.showingReward = false;
            callback?.(AdEvent.SHOW_FAILURE, err?.errMsg || 'rewarded load failed', 0);
            emitAdAnalytics('DY', 'rewarded', adUnitId, 'show_failed');
        });
        ad.onClose?.((res: any) => {
            this.showingReward = false;
            const ended = typeof res === 'boolean' ? res : (res?.isEnded ?? res?.is_end ?? true);
            const count = typeof res === 'object' && res ? Number(res.count || 1) : 1;
            if (ended) callback?.(AdEvent.REWARD_USER, '', count || 1);
            callback?.(AdEvent.CLOSED, '', 0);
            delete this.rewards[adUnitId];
            emitAdAnalytics('DY', 'rewarded', adUnitId, 'closed');
        });
        ad.load?.();
    }
}

/* ------------------------------ TikTok ----------------------------- */

// One preloaded instance per placement. Discard late callbacks after close or timeout.
class TikTokVideo {
    private video: any;
    ready = false;
    private loading = false;
    private finish: ((watched: boolean | null) => void) | null = null;
    private timeout: any;
    private waiting: ((ready: boolean) => void) | null = null;

    constructor(private native: any, private unit: string) {}

    private release(): void {
        const video = this.video;
        this.video = null;
        this.ready = this.loading = false;
        clearTimeout(this.timeout);
        try { video?.destroy?.(); } catch { /* Already released by host. */ }
    }

    preload(): void {
        if (!this.native?.createRewardedVideoAd || this.loading || this.ready || this.finish) return;
        clearTimeout(this.timeout);
        this.loading = true;
        const fail = () => {
            this.release();
            this.timeout = setTimeout(() => this.preload(), 30000);
            this.waiting?.(false);
        };
        try {
            const ad = this.video = this.native.createRewardedVideoAd({ adUnitId: this.unit });
            const loaded = () => {
                if (ad !== this.video || !this.loading) return;
                clearTimeout(this.timeout);
                this.ready = true;
                this.loading = false;
                this.waiting?.(true);
            };
            const error = () => {
                if (ad !== this.video) return;
                if (this.finish) this.finish(null);
                else fail();
            };
            ad.onError(error);
            ad.onClose((r: any) => {
                if (ad === this.video && this.finish) this.finish(r === true || r?.isEnded === true);
            });
            ad.onLoad?.(loaded);
            this.timeout = setTimeout(error, 20000);
            if (typeof ad.load === 'function') ad.load()?.then(loaded, error);
            else loaded();
        } catch { fail(); }
    }

    play(callback: RewardAdResultCallback): void {
        const done = (watched: boolean) => {
            if (watched) callback?.(AdEvent.REWARD_USER, '', 1);
            callback?.(AdEvent.CLOSED, '', 0);
            emitAdAnalytics('TT', 'rewarded', this.unit, 'closed');
        };
        const failed = () => {
            callback?.(AdEvent.SHOW_FAILURE, 'video unavailable', 0);
            emitAdAnalytics('TT', 'rewarded', this.unit, 'show_failed');
        };
        if (this.finish || this.waiting) return failed();
        if (!this.ready) {
            if (!this.native?.createRewardedVideoAd) return failed();
            // Only an explicit opt-in may wait for the current 20 s load.
            this.waiting = ready => {
                this.waiting = null;
                if (ready) this.play(callback);
                else failed();
            };
            this.preload();
            return;
        }
        const ad = this.video;
        this.ready = false;
        const complete = (watched: boolean | null) => {
            if (this.finish !== complete) return;
            this.finish = null;
            this.release();
            this.preload();
            if (watched === null) failed();
            else done(watched);
        };
        this.finish = complete;
        this.timeout = setTimeout(() => complete(null), 180000);
        try {
            const shown = () => {
                if (this.finish !== complete) return;
                callback?.(AdEvent.SHOW_SUCCESS, '', 0);
                emitAdAnalytics('TT', 'rewarded', this.unit, 'shown');
            };
            const result = ad.show();
            if (result?.then) result.then(shown, () => complete(null));
            else shown();
        } catch { complete(null); }
    }

}

export class TikTokAds implements IAdAdapter {
    private interstitialPreload: Record<string, any> = {};
    private rewardPreload: Record<string, TikTokVideo> = {};
    private showingInterstitial = false;
    private onShownHook: (() => void) | null = null;

    constructor(private native: any) {}

    onShown(hook: () => void): void {
        this.onShownHook = hook;
    }

    showBanner(config: AdConfig, style: BannerStyle, callback?: AdResultCallback): void {
        // 原 Unity 版 TikTok banner 未实现，保持失败回调
        callback?.(AdEvent.SHOW_FAILURE, 'banner not supported on tiktok');
    }

    hideBanner(tag: string): void { /* noop */ }

    rewardReady(unit: string): boolean {
        return !!this.rewardPreload[unit]?.ready;
    }

    preload(configs: AdConfig[], rewarded = false): void {
        for (const conf of configs || []) {
            if (!conf?.adUnitId) continue;
            if (!rewarded && !this.interstitialPreload[conf.adUnitId] && typeof this.native?.createInterstitialAd === 'function') {
                this.interstitialPreload[conf.adUnitId] = this.native.createInterstitialAd({ adUnitId: conf.adUnitId });
            }
            if (rewarded && !this.rewardPreload[conf.adUnitId] && typeof this.native?.createRewardedVideoAd === 'function') {
                const slot = this.rewardPreload[conf.adUnitId] = new TikTokVideo(this.native, conf.adUnitId);
                slot.preload();
            }
        }
    }

    showInterstitial(adUnitId: string, callback?: AdResultCallback): void {
        if (this.showingInterstitial) {
            callback?.(AdEvent.SHOW_FAILURE, 'interstitial is showing');
            return;
        }
        const ad = this.interstitialPreload[adUnitId];
        if (!ad) {
            callback?.(AdEvent.SHOW_FAILURE, 'ad not ready');
            return;
        }
        delete this.interstitialPreload[adUnitId];
        this.showingInterstitial = true;
        const reload = () => this.preload([{ tag: '', adUnitId, adIntervals: 0 }]);
        ad.onError?.(() => {
            this.showingInterstitial = false;
            callback?.(AdEvent.SHOW_FAILURE, 'load failed');
            reload();
            emitAdAnalytics('TT', 'interstitial', adUnitId, 'show_failed');
        });
        ad.onClose?.(() => {
            this.showingInterstitial = false;
            callback?.(AdEvent.CLOSED, '');
            reload();
            emitAdAnalytics('TT', 'interstitial', adUnitId, 'closed');
        });
        callback?.(AdEvent.SHOW_SUCCESS, '');
        ad.show?.();
        this.onShownHook?.();
        emitAdAnalytics('TT', 'interstitial', adUnitId, 'shown');
    }

    showRewardedVideo(adUnitId: string, callback?: RewardAdResultCallback): void {
        const slot = this.rewardPreload[adUnitId];
        if (!slot) return callback?.(AdEvent.SHOW_FAILURE, 'ad not ready', 0);
        slot.play(callback);
    }
}

/* ------------------------------- 兜底 ------------------------------- */

export class NoopAds implements IAdAdapter {
    showBanner(config: AdConfig, style: BannerStyle, callback?: AdResultCallback): void {
        callback?.(AdEvent.SHOW_FAILURE, 'no ad adapter');
    }
    hideBanner(tag: string): void { /* noop */ }
    showInterstitial(id: string, callback?: AdResultCallback): void {
        callback?.(AdEvent.SHOW_FAILURE, 'no ad adapter');
    }
    showRewardedVideo(id: string, callback?: RewardAdResultCallback): void {
        callback?.(AdEvent.SHOW_FAILURE, 'no ad adapter', 0);
    }
}
