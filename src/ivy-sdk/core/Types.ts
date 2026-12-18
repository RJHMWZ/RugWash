/**
 * IvyMiniGame SDK - LayaAir 3.x 版
 * 公共类型定义。保持与 Unity 版字段命名一致，便于业务代码迁移。
 */

export enum AdEvent {
    SHOW_SUCCESS = 0,
    SHOW_FAILURE = 1,
    CLOSED = 2,
    REWARD_USER = 3,
}

export enum BannerPosition {
    POS_LEFT_TOP = 1,
    POS_LEFT_BOTTOM = 2,
    POS_MIDDLE_TOP = 3,
    POS_MIDDLE_BOTTOM = 4,
    POS_MIDDLE_MIDDLE = 5,
    POS_RIGHT_TOP = 6,
    POS_RIGHT_BOTTOM = 7,
    POS_LEFT_MIDDLE = 8,
    POS_RIGHT_MIDDLE = 9,
}

export enum PlatformKind {
    WX = 'wx',
    DY = 'dy',
    TT = 'tt',
    BROWSER = 'browser',
}

export interface AdConfig {
    tag: string;
    adUnitId: string;
    adIntervals: number;
}

export interface PlatformConfig {
    enable: boolean;
    appName: string;
    appId: string;
    channel: string;
    versionCode: string;
    versionName: string;
    packageName: string;
    debug: boolean;
    /** 微信米大师应用 ID */
    miMasterAppId: string;
    /** 引力引擎 access token（不要硬编码在源码中） */
    gravityAccessToken: string;
    bannerAds: AdConfig[];
    interstitialAds: AdConfig[];
    rewardedAds: AdConfig[];
}

export interface ServerEndpoints {
    cloudFunctionList: string;
    verifyHost: string;
    verifyTestHost: string;
    configHost: string;
    trackHost: string;
    archiveHost: string;
    payNotifyUrl: string;
    /** 复访奖励服务端接口：负责按场景冷却幂等发奖；留空时用本地记录模拟 */
    revisitRewardApi: string;
}

/** 模块级功能开关：关闭后不初始化对应模块，也不发起相关请求 */
export interface FeatureSwitches {
    ads: boolean;
    payment: boolean;
    analytics: boolean;
    cloudSave: boolean;
    remoteConfig: boolean;
    gravity: boolean;
    attribution: boolean;
}

export const DEFAULT_FEATURES: FeatureSwitches = {
    ads: true,
    payment: true,
    analytics: true,
    cloudSave: true,
    remoteConfig: true,
    gravity: true,
    attribution: true,
};

export interface SDKConfig {
    wx: PlatformConfig;
    dy: PlatformConfig;
    tt: PlatformConfig;
    /** H5 / 编辑器调试环境 */
    browser?: PlatformConfig;
    /** 强制指定平台；不传则运行时自动探测 */
    forcePlatform?: PlatformKind;
    endpoints?: Partial<ServerEndpoints>;
    /** 关闭日志 */
    silent?: boolean;
    /** 模块级功能开关，缺省全部开启 */
    features?: Partial<FeatureSwitches>;
    /** 支付商品表（对应 Unity Resources/payConfig.json） */
    products?: Product[];
}

export interface UserInfo {
    open_id?: string;
    login_code?: string;
    union_id?: string;
    /** TikTok 专用 */
    access_token?: string;
    refresh_token?: string;
}

export interface Product {
    payId: string;
    name: string;
    skuId: string;
    price: string;
    currency: string;
    amount: number;
    desc: string;
    imageUrl: string;
}

export interface PayData {
    billId: number;
    orderId: string;
    payload: string;
}

/** TikTok 托管复访奖励场景 */
export type RevisitRewardScene = 'REVISIT_EDUCATION' | 'ADD_TO_DESKTOP';

/** getRevisitMissionReward 的查询结果 */
export interface RevisitMissionInfo {
    /** 本次是否可领取复访奖励 */
    canReceiveReward: boolean;
    /** 平台下发的场景；无法识别时为空串 */
    rewardScene: RevisitRewardScene | '';
}

/** 复访奖励处理结果，业务仅在 status === 'GRANTED_NOW' 时发奖 */
export interface RevisitRewardResult {
    scene: RevisitRewardScene | '';
    /** 平台是否判定本次可领取 */
    canReceive: boolean;
    /** 服务端/本地幂等状态 */
    status: 'GRANTED_NOW' | 'ALREADY_GRANTED' | 'NONE' | 'FAILED';
    /** 是否本次新发放（仅 GRANTED_NOW 为 true） */
    granted: boolean;
    /** 发奖记录来源 */
    source: 'server' | 'local' | 'none';
}

export interface SafeAreaOffset {
    /** 左侧安全区（像素） */
    x: number;
    /** 右侧安全区（像素） */
    y: number;
    /** 菜单按钮所需避让宽度（像素） */
    z: number;
}

export interface SystemInfo {
    model?: string;
    system?: string;
    platform?: string;
    brand?: string;
    language?: string;
    pixelRatio?: number;
    safeArea?: any;
    screenHeight?: number;
    screenWidth?: number;
    sdkVersion?: string;
    statusBarHeight?: number;
    [key: string]: any;
}

export type VoidCallback = () => void;
export type BoolCallback = (value: boolean) => void;
export type StringCallback = (value: string) => void;
export type ErrorCallback = (error: string) => void;
export type AdResultCallback = (event: AdEvent, message: string) => void;
export type RewardAdResultCallback = (event: AdEvent, message: string, rewardCount: number) => void;
export type ParamMap = Record<string, any>;

/** 平台适配层统一接口 */
export interface IPlatform {
    readonly kind: PlatformKind;
    readonly native: any;

    init(config: PlatformConfig, onComplete: BoolCallback): void;
    getPlatformConfig(): PlatformConfig;

    reportGameStart(): void;
    me(): UserInfo | null;
    isLogin(callback?: BoolCallback): void;
    login(onSuccess: StringCallback, onFail: ErrorCallback): void;

    hasLocalKey(key: string): boolean;
    deleteLocalKey(key: string): void;
    deleteAll(): void;
    setLocalString(key: string, value?: string): void;
    getLocalStringSync(key: string, defaultValue?: string): string;
    setLocalInt(key: string, value: number): void;
    getLocalIntSync(key: string, defaultValue?: number): number;
    setLocalFloat(key: string, value: number): void;
    getLocalFloatSync(key: string, defaultValue?: number): number;

    vibratePhone(isShort: boolean): void;
    setClipboardData(text: string, callback?: BoolCallback): void;
    getSystemInfo(): SystemInfo;
    getOS(): string;
    isIOSSystem(): boolean;
    getHorizonSafeAreaOffsetAndMenuOffset(): SafeAreaOffset;
    openCustomerServicePage(callback?: BoolCallback): void;
    showKeyboard(onInput?: StringCallback, onConfirm?: StringCallback, onComplete?: VoidCallback, defaultValue?: string, maxLength?: number): void;
    hideKeyboard(): void;
    cleanAllFileCache(): void;
    reportEvent(eventKey: string, params: ParamMap): void;
    onShow(handler: VoidCallback): void;
    onHide(handler: VoidCallback): void;

    pay(product: Product, payload?: string): void;

    /** 平台专属能力，不支持时返回 false / 空实现 */
    cacheData?(key: string, data: string): void;
    loadCachedData?(key: string): string;
    deleteCachedData?(key: string): void;
    clearAllCachedData?(): void;
    shareMessage?(title: string, desc: string, onSuccess: VoidCallback, onFail: ErrorCallback, onCancel: VoidCallback, imageUrl?: string): void;
    startRecordScreen?(recordAudio: boolean, maxSeconds: number, onStart: VoidCallback, onError: (code: number, msg: string) => void, onComplete: StringCallback): void;
    stopRecordScreen?(onError: (code: number, msg: string) => void, onComplete: StringCallback): void;
    getRecordDuration?(): number;
    replaceSensitiveWords?(text: string, callback: StringCallback): void;
    checkScene?(success: BoolCallback, complete: VoidCallback, error: (code: number, msg: string) => void): void;
    navigateToScene?(success: VoidCallback, complete: VoidCallback, error: (code: number, msg: string) => void): void;
    isFromSidebarCard?(): boolean;
    subscribeSystemMessage?(tmplIds: string[], success?: (result: Record<string, string>) => void, fail?: (code: number, msg: string) => void): void;
    isSubscribeSystemMessage?(tmplId: string, callback: BoolCallback): void;
    /** TikTok 托管复访奖励：查询当前玩家奖励资格（含场景） */
    getRevisitMissionReward?(callback: (result: RevisitMissionInfo) => void): void;
    /** 通知客户端展示原生到账 Toast，仅在本次新发放时调用 */
    reportMissionRewardGranted?(callback?: BoolCallback): void;
    confirmPay?(merchantTransactionId: string, callback: BoolCallback): void;
    queryUnconsumed?(): void;
}
