/**
 * IvySdk 门面：对齐 Unity 版 IvySdk + MiniGameProxy 的公开 API。
 * 业务代码只需 IvySdk.instance.xxx()，平台差异由适配层屏蔽。
 */
import {
    AdEvent, AdResultCallback, BannerPosition, BoolCallback, DEFAULT_FEATURES, ErrorCallback, IPlatform,
    ParamMap, PayData, PlatformConfig, PlatformKind, Product, RevisitRewardResult, RevisitRewardScene, RewardAdResultCallback,
    SDKConfig, SafeAreaOffset, StringCallback, SystemInfo, UserInfo, VoidCallback,
} from '../core/Types';
import { DEFAULT_ENDPOINTS, SDKContext } from '../core/Context';
import { getJson, HttpErrorCode } from '../core/Http';
import { IvyLog, setSilent } from '../core/Logger';
import { uuid } from '../core/Utils';
import { createPlatform, resolvePlatformKind } from '../platform/PlatformFactory';
import { PaymentManager } from '../payment/PaymentManager';
import { AdManager } from '../ads/AdManager';
import { EventTracker } from '../tracker/EventTracker';
import { GravityTracker } from '../tracker/GravityTracker';
import { CloudStorage } from '../services/CloudStorage';
import { Archive, ReadCallback, SaveCallback } from '../services/Archive';
import { RemoteConfig } from '../services/RemoteConfig';
import { Attribution } from '../tracker/Attribution';
import { RevisitReward } from '../services/RevisitReward';

const KEY_ROLE_ID = 'user_role_id';

function emptyConfig(): SDKConfig {
    const emptyPlatform = (): PlatformConfig => ({
        enable: false, appName: '', appId: '', channel: '', versionCode: '0', versionName: '0.0.0',
        packageName: '', debug: false, miMasterAppId: '', gravityAccessToken: '',
        bannerAds: [], interstitialAds: [], rewardedAds: [],
    });
    return {
        wx: emptyPlatform(), dy: emptyPlatform(), tt: emptyPlatform(), browser: emptyPlatform(),
        endpoints: {}, features: Object.assign({}, DEFAULT_FEATURES),
    };
}

/**
 * 将 IDE 项目设置面板 / JSON 里的普通对象补全为 SDKConfig。
 * 只接受已知平台字段，避免把无关设置带进运行时。
 */
function normalizeConfig(raw: any): SDKConfig {
    const base = emptyConfig();
    if (!raw || typeof raw !== 'object') return base;
    for (const kind of [PlatformKind.WX, PlatformKind.DY, PlatformKind.TT, PlatformKind.BROWSER]) {
        const src = raw[kind];
        if (src && typeof src === 'object') {
            (base as any)[kind] = Object.assign((base as any)[kind], src);
        }
    }
    if (raw.forcePlatform) {
        // 面板「运行平台」为互斥选择：选中后强制启用该平台并关闭其它平台
        base.forcePlatform = raw.forcePlatform;
        for (const kind of [PlatformKind.WX, PlatformKind.DY, PlatformKind.TT, PlatformKind.BROWSER]) {
            (base as any)[kind].enable = kind === raw.forcePlatform;
        }
    }
    if (typeof raw.silent === 'boolean') base.silent = raw.silent;
    if (raw.endpoints && typeof raw.endpoints === 'object') {
        // 面板/JSON 中的空字符串不应覆盖 DEFAULT_ENDPOINTS，否则云存档、打点等请求会打到空地址
        const endpoints: any = {};
        for (const key of Object.keys(raw.endpoints)) {
            const value = raw.endpoints[key];
            if (value == null || (typeof value === 'string' && !value.trim())) continue;
            endpoints[key] = value;
        }
        base.endpoints = endpoints;
    }
    if (raw.features && typeof raw.features === 'object') {
        const features: any = Object.assign({}, DEFAULT_FEATURES);
        for (const key of Object.keys(DEFAULT_FEATURES)) {
            const value = raw.features[key];
            if (typeof value === 'boolean') features[key] = value;
        }
        base.features = features;
    }
    if (Array.isArray(raw.products)) base.products = raw.products.slice();
    return base;
}

/**
 * 读取 LayaAir IDE 项目设置面板生成的数据。
 * 插件调用 createSettings(..., { contributeToPlayerConfig: true }) 后，
 * 设置内容会在预览与发布时注入 Laya.PlayerConfig.IvySdkSettings。
 */
function readEditorSettings(): SDKConfig | null {
    const playerConfig = (globalThis as any)?.Laya?.PlayerConfig;
    const raw = playerConfig?.IvySdkSettings;
    if (!raw || typeof raw !== 'object') return null;
    return normalizeConfig(raw);
}

export class IvySdk {
    private static _instance: IvySdk | null = null;
    static get instance(): IvySdk {
        if (!IvySdk._instance) IvySdk._instance = new IvySdk();
        return IvySdk._instance;
    }

    /** Unity 版 IvySdk.Instance 兼容 */
    static get Instance(): IvySdk {
        return IvySdk.instance;
    }

    successPayCall: ((billId: string, data: PayData) => void) | null = null;
    failPayCall: ((billId: string) => void) | null = null;
    onAppShow: VoidCallback | null = null;
    onAppHide: VoidCallback | null = null;
    openFromSideBar: BoolCallback | null = null;
    /** 复访奖励本次新发放回调，业务据此真正发放游戏内资产 */
    onRevisitReward: ((result: RevisitRewardResult) => void) | null = null;

    private ready = false;

    private constructor() { /* singleton */ }

    /* ------------------------------- 初始化 ------------------------------- */

    /**
     * 初始化 SDK。配置优先级：显式传入的对象 / URL > IDE 项目设置面板 > 空配置。
     * 未在 IDE 中配置时，可在项目设置面板「Ivy SDK」里编辑 PlatformConfig。
     */
    async init(config?: SDKConfig | string): Promise<boolean> {
        let cfg: SDKConfig;
        if (typeof config === 'string') {
            cfg = await this.loadConfigFromUrl(config);
        } else if (config) {
            cfg = normalizeConfig(config);
        } else {
            const fromEditor = readEditorSettings();
            if (fromEditor) {
                cfg = fromEditor;
            } else {
                // 常见原因：未在 IDE 面板配置、或发布工程时没有注入 Laya.PlayerConfig
                IvyLog.w('no config and Laya.PlayerConfig.IvySdkSettings missing; using empty config');
                cfg = emptyConfig();
            }
        }
        SDKContext.setConfig(cfg);
        setSilent(!!cfg.silent);

        const platformConfig = (cfg as any)[cfg.forcePlatform || PlatformKind.BROWSER] as PlatformConfig | undefined;
        const kind = resolvePlatformKind(cfg.forcePlatform, platformConfig?.channel);
        const active = (cfg as any)[kind] as PlatformConfig | undefined;
        if (!active) {
            IvyLog.e(`no platform config for ${kind}`);
            return false;
        }
        // 与 IDE 设置面板中的「启用该平台」开关联动
        if (active.enable === false) {
            IvyLog.e(`platform ${kind} is disabled in config`);
            return false;
        }

        const platform = createPlatform(kind, active);
        SDKContext.setPlatform(platform);

        this.initRoleId();
        const features = SDKContext.features;
        // 引力 SDK 必须在任何上报前注入：仅在配置了 token 时才等待加载
        if (features.gravity && active.gravityAccessToken) {
            await GravityTracker.loadSdk();
        }
        PaymentManager.loadProducts(features.payment ? (cfg.products || []) : []);
        PaymentManager.setCallbacks(
            (billId, data) => this.successPayCall?.(billId, data),
            (billId) => this.failPayCall?.(billId),
        );
        platform.onShow(() => this.onAppShow?.());
        platform.onHide(() => {
            this.onAppHide?.();
            EventTracker.flush();
        });
        (globalThis as any).__ivyOpenFromSidebar = (value: boolean) => this.openFromSideBar?.(value);

        EventTracker.initTrack();

        const ok = await new Promise<boolean>((resolve) => {
            platform.init(active, resolve);
        });

        // TT login uses the verification endpoint directly. Do not gate ads on unused cloud services.
        const cloud = kind !== PlatformKind.TT || features.cloudSave || features.payment
            ? CloudStorage.init(cfg.endpoints?.cloudFunctionList || DEFAULT_ENDPOINTS.cloudFunctionList) : null;
        if (features.remoteConfig) RemoteConfig.init();
        AdManager.init(features.ads ? active : { bannerAds: [], interstitialAds: [], rewardedAds: [] });

        const launchOptions = (platform.native as any)?.getLaunchOptionsSync?.();
        if (features.attribution && launchOptions) Attribution.onShow(launchOptions);

        await cloud;
        this.ready = ok;
        IvyLog.d(`SDK init ${ok ? 'success' : 'failed'} on ${kind}`);
        return ok;
    }

    /** 从 URL 加载 JSON 配置（LayaAir 项目可放在 bin/config/ 下） */
    async initFromJson(url: string): Promise<boolean> {
        return this.init(url);
    }

    private async loadConfigFromUrl(url: string): Promise<SDKConfig> {
        try {
            const reply = await getJson(url, 10000);
            const parsed = JSON.parse(reply.text);
            // 支持只提供单个平台配置的精简格式
            if (parsed.wx || parsed.dy || parsed.tt || parsed.browser) return normalizeConfig(parsed);
            const base = emptyConfig();
            const kind = parsed.forcePlatform || PlatformKind.BROWSER;
            (base as any)[kind] = Object.assign((base as any)[kind], parsed);
            return base;
        } catch (e: any) {
            IvyLog.e(`load config failed: ${e?.message || e}`);
            return emptyConfig();
        }
    }

    private initRoleId(): void {
        const platform = SDKContext.platform;
        let id = platform?.getLocalStringSync(KEY_ROLE_ID, '') || '';
        if (!id) {
            id = uuid();
            platform?.setLocalString(KEY_ROLE_ID, id);
        }
        SDKContext.setRoleId(id);
    }

    get isReady(): boolean {
        return this.ready;
    }

    get platform(): IPlatform | null {
        return SDKContext.platform;
    }

    /* -------------------------------- 基础 -------------------------------- */

    getRoleId(): string {
        return SDKContext.roleId;
    }

    reportGameStart(): void {
        SDKContext.platform?.reportGameStart();
    }

    getPlatformConfig(): PlatformConfig | null {
        return SDKContext.getPlatformConfig();
    }

    getAppId(): string | null {
        return this.getPlatformConfig()?.appId || null;
    }

    /* -------------------------------- 登录 -------------------------------- */

    me(): UserInfo | null {
        return SDKContext.platform?.me() || null;
    }

    isLogin(callback?: BoolCallback): void {
        const platform = SDKContext.platform;
        if (platform) platform.isLogin(callback);
        else callback?.(false);
    }

    login(onSuccess: StringCallback, onFail: ErrorCallback): void {
        const platform = SDKContext.platform;
        if (platform && onSuccess) platform.login(onSuccess, onFail);
        else onFail?.('not initialized');
    }

    /* ------------------------------- 本地缓存 ------------------------------ */

    hasLocalKey(key: string): boolean {
        return !!SDKContext.platform?.hasLocalKey(key);
    }

    deleteLocalKey(key: string): void {
        SDKContext.platform?.deleteLocalKey(key);
    }

    deleteAll(): void {
        SDKContext.platform?.deleteAll();
    }

    setLocalString(key: string, value = ''): void {
        SDKContext.platform?.setLocalString(key, value);
    }

    getLocalStringSync(key: string, defaultValue = ''): string {
        return SDKContext.platform?.getLocalStringSync(key, defaultValue) ?? defaultValue;
    }

    setLocalInt(key: string, value: number): void {
        SDKContext.platform?.setLocalInt(key, value);
    }

    getLocalIntSync(key: string, defaultValue = 0): number {
        return SDKContext.platform?.getLocalIntSync(key, defaultValue) ?? defaultValue;
    }

    setLocalFloat(key: string, value: number): void {
        SDKContext.platform?.setLocalFloat(key, value);
    }

    getLocalFloatSync(key: string, defaultValue = 0): number {
        return SDKContext.platform?.getLocalFloatSync(key, defaultValue) ?? defaultValue;
    }

    /* ------------------------------- 远程配置 ------------------------------ */

    getRemoteConfigString(key: string, defaultValue = ''): string {
        return RemoteConfig.getString(key, defaultValue);
    }

    getRemoteConfigInt(key: string, defaultValue = 0): number {
        return RemoteConfig.getInt(key, defaultValue);
    }

    getRemoteConfigLong(key: string, defaultValue = 0): number {
        return RemoteConfig.getLong(key, defaultValue);
    }

    getRemoteConfigDouble(key: string, defaultValue = 0): number {
        return RemoteConfig.getDouble(key, defaultValue);
    }

    getRemoteConfigBool(key: string, defaultValue = false): boolean {
        return RemoteConfig.getBool(key, defaultValue);
    }

    hasRemoteConfigKey(key: string): boolean {
        return RemoteConfig.hasKey(key);
    }

    /* -------------------------------- 云存档 ------------------------------ */

    saveCloudData(collection: string, documentId: string, data: string, compressed: boolean, callback?: SaveCallback): void {
        Archive.save(collection, documentId, data, compressed, callback);
    }

    readCloudData(collection: string, documentId: string, callback?: ReadCallback): void {
        Archive.read(collection, documentId, callback);
    }

    deleteCloudData(collection: string, documentId: string, callback?: ReadCallback): void {
        Archive.delete(collection, documentId, callback);
    }

    /* ------------------------------- 设备能力 ------------------------------ */

    vibratePhone(isShort: boolean): void {
        SDKContext.platform?.vibratePhone(isShort);
    }

    setClipboardData(text: string, callback?: BoolCallback): void {
        SDKContext.platform?.setClipboardData(text, callback);
    }

    getSystemInfo(): SystemInfo {
        return SDKContext.platform?.getSystemInfo() || {};
    }

    getOS(): string {
        return SDKContext.platform?.getOS() || 'Android';
    }

    isIOSSystem(): boolean {
        return !!SDKContext.platform?.isIOSSystem();
    }

    getHorizonSafeAreaOffsetAndMenuOffset(): SafeAreaOffset {
        return SDKContext.platform?.getHorizonSafeAreaOffsetAndMenuOffset() || { x: 0, y: 0, z: 0 };
    }

    showHelp(callback?: BoolCallback): void {
        SDKContext.platform?.openCustomerServicePage(callback);
    }

    showKeyboard(onInput?: StringCallback, onConfirm?: StringCallback, onComplete?: VoidCallback, defaultValue = '', maxLength = 999): void {
        SDKContext.platform?.showKeyboard(onInput, onConfirm, onComplete, defaultValue, maxLength);
    }

    hideKeyboard(): void {
        SDKContext.platform?.hideKeyboard();
    }

    cleanAllFileCache(): void {
        SDKContext.platform?.cleanAllFileCache();
    }

    /* -------------------------------- 支付 -------------------------------- */

    getPaymentData(billId: string): Product | null {
        return PaymentManager.getPayConfig(billId);
    }

    pay(billId: string, payload?: string): void {
        PaymentManager.pay(billId, payload);
    }

    confirmPay(merchantTransactionId: string, callback: BoolCallback): void {
        if (!SDKContext.features.payment) {
            callback?.(false);
            return;
        }
        const fn = SDKContext.platform?.confirmPay;
        if (fn) fn.call(SDKContext.platform, merchantTransactionId, callback);
        else callback?.(false);
    }

    query(): void {
        if (!SDKContext.features.payment) return;
        SDKContext.platform?.queryUnconsumed?.();
    }

    /* -------------------------------- 事件 -------------------------------- */

    logEvent(key: string, params?: ParamMap | string): void {
        EventTracker.trackEvent(key, params);
    }

    callTencentCloudFunction(api: string, content: string,
        onSuccess?: (result: string) => void, onFail?: (action: string) => void): void {
        CloudStorage.callFunctionString(api, content, onSuccess, onFail);
    }

    /* -------------------------------- 广告 -------------------------------- */

    triggerBannerAd(placement: string): void {
        EventTracker.trackEvent('sdk_ad_triggered', { ad_format: 'banner', placement });
    }

    showBanner(tag: string, bp: BannerPosition, callback?: AdResultCallback): void;
    showBanner(tag: string, left: number, top: number, width: number, callback?: AdResultCallback): void;
    showBanner(tag: string, a: BannerPosition | number, b?: number | AdResultCallback, c?: number, d?: AdResultCallback): void {
        if (typeof a === 'number' && typeof b === 'number' && typeof c === 'number') {
            AdManager.showBanner(tag, a, b, c, d);
        } else {
            AdManager.showBanner(tag, a as BannerPosition, typeof b === 'function' ? b : undefined);
        }
    }

    hideBanner(tag: string): void {
        AdManager.hideBanner(tag);
    }

    triggerRewardedAd(placement: string): void {
        EventTracker.trackEvent('sdk_ad_triggered', { ad_format: 'rewarded', placement });
    }

    showRewardedVideo(tag: string, callback?: RewardAdResultCallback, multiton = false,
        multitonRewardMsg?: string[], multitonRewardTime = 0): void {
        AdManager.showRewardedVideo(tag, callback, multiton, multitonRewardMsg, multitonRewardTime);
    }

    triggerInterstitialAd(placement: string): void {
        EventTracker.trackEvent('sdk_ad_triggered', { ad_format: 'interstitial', placement });
    }

    hasInterstitial(): boolean {
        return AdManager.hasInterstitial();
    }

    showInterstitial(tag = 'main', callback?: AdResultCallback): void {
        AdManager.showInterstitial(tag, callback);
    }

    hasRewardAd(): boolean {
        return AdManager.hasRewardAd();
    }

    /* ---------------------------- 平台专属能力 ----------------------------- */
    //分享
    shareMessage(title: string, desc: string, onSuccess: VoidCallback,
        onFail: ErrorCallback, onCancel: VoidCallback, imageUrl?: string): void {
        const fn = SDKContext.platform?.shareMessage;
        if (!fn) {
            onFail?.('not available on this platform');
            return;
        }
        const platform = SDKContext.platform!;
        if (platform.kind === PlatformKind.TT) {
            fn.call(platform, title, desc, onSuccess, onFail, onCancel, imageUrl);
        } else {
            fn.call(platform, title, desc, onSuccess, onFail, onCancel);
        }
    }

    //开始录屏
    startRecordScreen(recordAudio: boolean, maxSeconds: number, onStart: VoidCallback,
        onError: (code: number, msg: string) => void, onComplete: StringCallback): void {
        const fn = SDKContext.platform?.startRecordScreen;
        if (fn) fn.call(SDKContext.platform, recordAudio, maxSeconds, onStart, onError, onComplete);
        else onError?.(-1, 'not available');
    }

    //结束录屏
    stopRecordScreen(onError: (code: number, msg: string) => void, onComplete: StringCallback): void {
        const fn = SDKContext.platform?.stopRecordScreen;
        if (fn) fn.call(SDKContext.platform, onError, onComplete);
        else onError?.(-1, 'not available');
    }

    //获取录屏时间
    getRecordDuration(): number {
        return SDKContext.platform?.getRecordDuration?.() || 0;
    }

    //敏感词替换
    replaceSensitiveWords(text: string, callback: StringCallback): void {
        const fn = SDKContext.platform?.replaceSensitiveWords;
        if (fn) fn.call(SDKContext.platform, text, callback);
        else callback?.(text);
    }

    //检查场景
    checkScene(success: BoolCallback, complete: VoidCallback, error: (code: number, msg: string) => void): void {
        const fn = SDKContext.platform?.checkScene;
        if (fn) fn.call(SDKContext.platform, success, complete, error);
        else error?.(-1, 'not available');
    }

    //
    navigateToScene(success: VoidCallback, complete: VoidCallback, error: (code: number, msg: string) => void): void {
        const fn = SDKContext.platform?.navigateToScene;
        if (fn) fn.call(SDKContext.platform, success, complete, error);
        else error?.(-1, 'not available');
    }

    isFromSidebarCard(): boolean {
        if (SDKContext.platform?.kind === PlatformKind.DY) {
            // 侧边栏状态变化时由平台层通知业务
            return !!SDKContext.platform.isFromSidebarCard?.();
        }
        return false;
    }

    cacheData(key: string, data: string): void {
        SDKContext.platform?.cacheData?.(key, data);
    }

    loadCachedData(key: string): string {
        return SDKContext.platform?.loadCachedData?.(key) || '';
    }

    deleteCachedData(key: string): void {
        SDKContext.platform?.deleteCachedData?.(key);
    }

    clearAllCachedData(): void {
        SDKContext.platform?.clearAllCachedData?.();
    }

    subscribeSystemMessage(tmplIds: string[],
        success?: (result: Record<string, string>) => void, fail?: (code: number, msg: string) => void): void {
        SDKContext.platform?.subscribeSystemMessage?.(tmplIds, success, fail);
    }

    isSubscribeSystemMessage(tmplId: string, callback: BoolCallback): void {
        const fn = SDKContext.platform?.isSubscribeSystemMessage;
        if (fn) fn.call(SDKContext.platform, tmplId, callback);
        else callback?.(false);
    }

    /* ------------------------- 复访奖励（TikTok 托管能力） ------------------------- */

    /** 手动触发一次复访奖励检查；TikTok 冷启动与每次 onShow 已自动检查 */
    checkRevisitReward(callback?: (result: RevisitRewardResult) => void): void {
        RevisitReward.check((result) => {
            this.onRevisitReward?.(result);
            callback?.(result);
        });
    }

    /** 本地记录是否仍在冷却期（仅在未配置复访奖励接口时有效） */
    isRevisitRewardClaimed(scene: RevisitRewardScene): boolean {
        return RevisitReward.isClaimed(scene);
    }
}

/* ------------------------------------------------------------------ */
/* Unity 版 PascalCase 调用兼容：IvySdk.Instance.ShowBanner(...)        */
/* ------------------------------------------------------------------ */

const ALIASES: Record<string, string> = {
    getRoleId: 'GetRoleId', reportGameStart: 'ReportGameStart', getPlatformConfig: 'GetPlatformConfig',
    getAppId: 'GetAppId', me: 'Me', isLogin: 'IsLogin', login: 'Login',
    hasLocalKey: 'HasLocalKey', deleteLocalKey: 'DeleteLocalKey', deleteAll: 'DeleteAll',
    setLocalString: 'SetLocalString', getLocalStringSync: 'GetLocalStringSync',
    setLocalInt: 'SetLocalInt', getLocalIntSync: 'GetLocalIntSync',
    setLocalFloat: 'SetLocalFloat', getLocalFloatSync: 'GetLocalFloatSync',
    getRemoteConfigString: 'GetRemoteConfigString', getRemoteConfigInt: 'GetRemoteConfigInt',
    getRemoteConfigLong: 'GetRemoteConfigLong', getRemoteConfigDouble: 'GetRemoteConfigDouble',
    getRemoteConfigBool: 'GetRemoteConfigBool', hasRemoteConfigKey: 'HasRemoteConfigKey',
    saveCloudData: 'SaveCloudData', readCloudData: 'ReadCloudData', deleteCloudData: 'DeleteCloudData',
    vibratePhone: 'VibratePhone', setClipboardData: 'SetClipboardData', getSystemInfo: 'GetSystemInfo',
    getOS: 'GetOS', isIOSSystem: 'IsIOSSystem', getHorizonSafeAreaOffsetAndMenuOffset: 'GetHorizonSafeAreaOffsetAndMenuOffset',
    showHelp: 'ShowHelp', showKeyboard: 'ShowKeyboard', hideKeyboard: 'HideKeyboard',
    cleanAllFileCache: 'CleanAllFileCache', getPaymentData: 'GetPaymentData', pay: 'Pay',
    confirmPay: 'ConfirmPay', query: 'Query', logEvent: 'LogEvent',
    callTencentCloudFunction: 'CallTencentCloudFunction', triggerBannerAd: 'TriggerBannerAd',
    showBanner: 'ShowBanner', hideBanner: 'HideBanner', triggerRewardedAd: 'TriggerRewardedAd',
    showRewardedVideo: 'ShowRewardedVideo', triggerInterstitialAd: 'TriggerInterstitialAd',
    hasInterstitial: 'HasInterstitial', showInterstitial: 'ShowInterstitial', hasRewardAd: 'HasRewardAd',
    shareMessage: 'ShareMessage', startRecordScreen: 'StartRecordScreen', stopRecordScreen: 'StopRecordScreen',
    getRecordDuration: 'GetRecordDuration', replaceSensitiveWords: 'ReplaceSensitiveWords',
    checkScene: 'CheckScene', navigateToScene: 'NavigateToScene', isFromSidebarCard: 'IsFromSidebarCard',
    cacheData: 'CacheData', loadCachedData: 'LoadCachedData', deleteCachedData: 'DeleteCachedData',
    clearAllCachedData: 'ClearAllCachedData', subscribeSystemMessage: 'SubscribeSystemMessage',
    isSubscribeSystemMessage: 'IsSubscribeSystemMessage', checkRevisitReward: 'CheckRevisitReward',
    isRevisitRewardClaimed: 'IsRevisitRewardClaimed',
};

for (const camel of Object.keys(ALIASES)) {
    const pascal = ALIASES[camel];
    const proto = IvySdk.prototype as any;
    if (typeof proto[camel] === 'function' && !proto[pascal]) proto[pascal] = proto[camel];
}
