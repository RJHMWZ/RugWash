/** 广告总控：广告位查找、频次控制、平台适配器分发 */
import {
    AdConfig, AdEvent, AdResultCallback, AdResultCallback as AdCb, BannerPosition,
    PlatformKind, RewardAdResultCallback,
} from '../core/Types';
import { SDKContext } from '../core/Context';
import { frameNow } from '../core/LayaRuntime';
import { IvyLog } from '../core/Logger';
import { ByteAds, IAdAdapter, NoopAds, TikTokAds, WeChatAds } from './AdAdapters';
import { EventTracker } from '../tracker/EventTracker';

function findConfig(list: AdConfig[], tag: string): AdConfig | null {
    let fallback: AdConfig | null = null;
    for (const conf of list || []) {
        if (!conf) continue;
        fallback = conf;
        if (conf.tag === tag) return conf;
    }
    return fallback;
}

class AdController {
    private bannerConfigs: AdConfig[] = [];
    private interstitialConfigs: AdConfig[] = [];
    private rewardedConfigs: AdConfig[] = [];
    private adapter: IAdAdapter = new NoopAds();
    private lastInterstitialTime = 0;
    private lastRewardTime = 0;
    private initialized = false;

    init(config: {
        bannerAds?: AdConfig[];
        interstitialAds?: AdConfig[];
        rewardedAds?: AdConfig[];
    }): void {
        this.bannerConfigs = config?.bannerAds || [];
        this.interstitialConfigs = config?.interstitialAds || [];
        this.rewardedConfigs = config?.rewardedAds || [];
        const platform = SDKContext.platform;
        const native = platform?.native;
        switch (platform?.kind) {
            case PlatformKind.WX: this.adapter = new WeChatAds(native); break;
            case PlatformKind.DY: this.adapter = new ByteAds(native); break;
            case PlatformKind.TT: {
                const ads = new TikTokAds(native);
                ads.preload(this.interstitialConfigs);
                ads.preload(this.rewardedConfigs, true);
                this.adapter = ads;
                break;
            }
            default: this.adapter = new NoopAds();
        }
        this.adapter.onShown?.(() => this.onAdShown());
        this.initialized = true;
        EventTracker.trackEvent('sdk_ads_init', {});
    }

    private onAdShown(): void {
        // 频次计时由各 show 方法在成功后记录，此处保留扩展点
    }

    showBanner(tag: string, position: BannerPosition, callback?: AdCb): void;
    showBanner(tag: string, left: number, top: number, width: number, callback?: AdCb): void;
    showBanner(tag: string, a: BannerPosition | number, b?: number | AdCb, c?: number, d?: AdCb): void {
        let style: { left: number; top: number; width: number };
        let callback: AdResultCallback | undefined;
        if (typeof a === 'number' && typeof b === 'number' && typeof c === 'number') {
            style = { left: a, top: b, width: c };
            callback = d;
        } else {
            style = { left: 0, top: 0, width: 400 };
            callback = typeof b === 'function' ? b : undefined;
        }
        const conf = findConfig(this.bannerConfigs, tag);
        if (!conf) {
            callback?.(AdEvent.SHOW_FAILURE, `${tag} not found`);
            return;
        }
        this.adapter.showBanner(conf, style, callback);
    }

    hideBanner(tag: string): void {
        this.adapter.hideBanner(tag);
    }

    private intervalFor(config: AdConfig, isInterstitial: boolean): number {
        const kind = SDKContext.platform?.kind;
        if (isInterstitial && (kind === PlatformKind.DY || kind === PlatformKind.TT)) {
            return Math.max(30, config.adIntervals || 0);
        }
        return config.adIntervals || 0;
    }

    showInterstitial(tag: string, callback?: AdCb): void {
        const conf = findConfig(this.interstitialConfigs, tag);
        if (!conf) {
            callback?.(AdEvent.SHOW_FAILURE, `${tag} not found`);
            return;
        }
        const interval = this.intervalFor(conf, true) * 1000;
        if (interval > 0 && frameNow() - this.lastInterstitialTime < interval) {
            IvyLog.d(`interstitial interval not reached: ${interval}ms`);
            callback?.(AdEvent.SHOW_FAILURE, 'ad not ready');
            return;
        }
        this.adapter.showInterstitial(conf.adUnitId, (event, msg) => {
            if (event === AdEvent.SHOW_SUCCESS) this.lastInterstitialTime = frameNow();
            callback?.(event, msg);
        });
    }

    showRewardedVideo(tag: string, callback?: RewardAdResultCallback,
        multiton = false, multitonRewardMsg?: string[], multitonRewardTime = 0): void {
        const conf = findConfig(this.rewardedConfigs, tag);
        if (!conf) {
            callback?.(AdEvent.SHOW_FAILURE, `${tag} not found`, 0);
            return;
        }
        const interval = this.intervalFor(conf, false) * 1000;
        if (interval > 0 && frameNow() - this.lastRewardTime < interval) {
            callback?.(AdEvent.SHOW_FAILURE, 'ad not ready', 0);
            return;
        }
        this.adapter.showRewardedVideo(conf.adUnitId, (event, msg, count) => {
            if (event === AdEvent.SHOW_SUCCESS) this.lastRewardTime = frameNow();
            callback?.(event, msg, count);
        }, multiton, multitonRewardMsg, multitonRewardTime);
    }

    hasInterstitial(): boolean {
        return this.interstitialConfigs.length > 0;
    }

    hasRewardAd(): boolean {
        const adapter = this.adapter;
        if (adapter instanceof TikTokAds) return this.rewardedConfigs.some(c => adapter.rewardReady(c.adUnitId));
        return this.rewardedConfigs.length > 0;
    }

    get isInitialized(): boolean {
        return this.initialized;
    }
}

export const AdManager = new AdController();
