/** 平台适配基类：存储、系统信息、生命周期等通用实现 */
import { getLaya, getNative } from '../core/LayaRuntime';
import { IvyLog } from '../core/Logger';
import { invoke, toParamMap } from './NativeBridge';
import { EventTracker } from '../tracker/EventTracker';
import {
    BoolCallback, ErrorCallback, IPlatform, PlatformConfig, PlatformKind, SafeAreaOffset,
    StringCallback, SystemInfo, UserInfo, VoidCallback,
} from '../core/Types';

export abstract class BasePlatform implements IPlatform {
    abstract readonly kind: PlatformKind;

    protected config: PlatformConfig;
    protected userInfo: UserInfo | null = null;
    protected showHandlers: VoidCallback[] = [];
    protected hideHandlers: VoidCallback[] = [];
    private keyboardHandlers: { input?: StringCallback; confirm?: StringCallback; complete?: VoidCallback } = {};

    constructor(config?: PlatformConfig) {
        this.config = config || BasePlatform.emptyConfig();
    }

    static emptyConfig(): PlatformConfig {
        return {
            enable: true, appName: '', appId: '', channel: '', versionCode: '0', versionName: '0.0.0',
            packageName: '', debug: false, miMasterAppId: '', gravityAccessToken: '',
            bannerAds: [], interstitialAds: [], rewardedAds: [],
        };
    }

    get native(): any {
        return getNative(this.kind);
    }

    getPlatformConfig(): PlatformConfig {
        return this.config;
    }

    setConfig(config: PlatformConfig): void {
        this.config = config;
    }

    /* -------------------- 生命周期 -------------------- */

    onShow(handler: VoidCallback): void {
        if (handler) this.showHandlers.push(handler);
    }

    onHide(handler: VoidCallback): void {
        if (handler) this.hideHandlers.push(handler);
    }

    /** 与 Unity 版一致的启动事件：首开、打开次数、open_id 用户属性 */
    protected commonInit(): void {
        if (this.userInfo?.open_id) EventTracker.addUserProperty('open_id', this.userInfo.open_id);
        const openTimes = this.getLocalIntSync('open_times', 0) + 1;
        this.setLocalInt('open_times', openTimes);
        if (openTimes === 1) EventTracker.trackEvent('sdk_first_open', {});
        EventTracker.trackEvent('sdk_app_open', {});
    }

    protected fireShow(): void {
        this.showHandlers.forEach((h) => h());
    }

    protected fireHide(): void {
        this.hideHandlers.forEach((h) => h());
    }

    protected registerLifecycle(): void {
        const native = this.native;
        if (!native) return;
        if (typeof native.onShow === 'function') native.onShow(() => this.fireShow());
        if (typeof native.onHide === 'function') native.onHide(() => this.fireHide());
    }

    /* -------------------- 本地存储 -------------------- */

    private nativeStorage(): boolean {
        const native = this.native;
        return !!native && typeof native.getStorageSync === 'function' && typeof native.setStorageSync === 'function';
    }

    hasLocalKey(key: string): boolean {
        if (this.nativeStorage()) {
            const v = this.native.getStorageSync(key);
            return v !== undefined && v !== null;
        }
        const laya = getLaya();
        const v = laya?.LocalStorage?.getItem(key);
        return v !== undefined && v !== null;
    }

    deleteLocalKey(key: string): void {
        if (this.nativeStorage()) this.native.removeStorageSync(key);
        else getLaya()?.LocalStorage?.removeItem(key);
    }

    deleteAll(): void {
        if (this.nativeStorage()) this.native.clearStorageSync();
        else getLaya()?.LocalStorage?.clear();
    }

    setLocalString(key: string, value = ''): void {
        if (this.nativeStorage()) this.native.setStorageSync(key, value);
        else getLaya()?.LocalStorage?.setItem(key, value);
    }

    getLocalStringSync(key: string, defaultValue?: string): string {
        let v: any;
        if (this.nativeStorage()) v = this.native.getStorageSync(key);
        else v = getLaya()?.LocalStorage?.getItem(key);
        return v === undefined || v === null || v === '' ? (defaultValue ?? '') : String(v);
    }

    setLocalInt(key: string, value: number): void {
        if (this.nativeStorage()) this.native.setStorageSync(key, value);
        else getLaya()?.LocalStorage?.setItem(key, String(value));
    }

    getLocalIntSync(key: string, defaultValue = 0): number {
        if (this.nativeStorage()) {
            const v = this.native.getStorageSync(key);
            if (typeof v === 'number') return v;
            if (typeof v === 'string' && v !== '') {
                const n = Number(v);
                return isNaN(n) ? defaultValue : n;
            }
            return defaultValue;
        }
        const v = getLaya()?.LocalStorage?.getItem(key);
        return v == null || v === '' ? defaultValue : Number(v) || 0;
    }

    setLocalFloat(key: string, value: number): void {
        this.setLocalInt(key, value);
    }

    getLocalFloatSync(key: string, defaultValue = 0): number {
        return this.getLocalIntSync(key, defaultValue);
    }

    /* -------------------- 系统与设备 -------------------- */

    getSystemInfo(): SystemInfo {
        const native = this.native;
        let info: any = {};
        if (native && typeof native.getSystemInfoSync === 'function') {
            try { info = native.getSystemInfoSync() || {}; } catch (e) { info = {}; }
        }
        const browser = getLaya()?.Browser || {};
        return {
            model: info.model,
            system: info.system,
            platform: info.platform || browser.platformName || 'browser',
            brand: info.brand,
            language: info.language,
            pixelRatio: info.pixelRatio || browser.pixelRatio || 1,
            safeArea: info.safeArea,
            screenHeight: info.screenHeight || browser.clientHeight,
            screenWidth: info.screenWidth || browser.clientWidth,
            sdkVersion: info.SDKVersion || info.sdkVersion,
            statusBarHeight: info.statusBarHeight,
            hostName: info.hostName,
            hostVersion: info.hostVersion,
            deviceScore: info.deviceScore,
        };
    }

    getOS(): string {
        return this.getSystemInfo().platform || 'Android';
    }

    isIOSSystem(): boolean {
        return String(this.getOS()).toLowerCase() === 'ios';
    }

    getHorizonSafeAreaOffsetAndMenuOffset(): SafeAreaOffset {
        const info = this.getSystemInfo();
        const rate = info.pixelRatio || 1;
        const area = info.safeArea || { left: 0, right: info.screenWidth || 0 };
        return {
            x: Math.floor((area.left || 0) * rate),
            y: Math.floor(((info.screenWidth || 0) - (area.right || 0)) * rate),
            z: 0,
        };
    }

    vibratePhone(isShort: boolean): void {
        const native = this.native;
        if (!native) return;
        if (isShort && typeof native.vibrateShort === 'function') {
            native.vibrateShort({ type: 'light' });
        } else if (!isShort && typeof native.vibrateLong === 'function') {
            native.vibrateLong({});
        }
    }

    setClipboardData(text: string, callback?: BoolCallback): void {
        const native = this.native;
        if (!native || typeof native.setClipboardData !== 'function') {
            callback?.(false);
            return;
        }
        invoke(native, 'setClipboardData', { data: text })
            .then(() => callback?.(true))
            .catch(() => callback?.(false));
    }

    /* -------------------- 键盘 -------------------- */

    showKeyboard(onInput?: StringCallback, onConfirm?: StringCallback, onComplete?: VoidCallback, defaultValue = '', maxLength = 999): void {
        this.keyboardHandlers = { input: onInput, confirm: onConfirm, complete: onComplete };
        const native = this.native;
        if (!native) return;
        if (typeof native.onKeyboardInput === 'function') {
            native.onKeyboardInput((res: any) => this.keyboardHandlers.input?.(typeof res === 'string' ? res : res?.value));
        }
        if (typeof native.onKeyboardConfirm === 'function') {
            native.onKeyboardConfirm((res: any) => this.keyboardHandlers.confirm?.(typeof res === 'string' ? res : res?.value));
        }
        if (typeof native.onKeyboardComplete === 'function') {
            native.onKeyboardComplete(() => this.keyboardHandlers.complete?.());
        }
        if (typeof native.showKeyboard === 'function') {
            native.showKeyboard({ defaultValue, maxLength, confirmType: 'done' });
        }
    }

    hideKeyboard(): void {
        const native = this.native;
        if (!native) return;
        if (typeof native.hideKeyboard === 'function') native.hideKeyboard({});
        this.keyboardHandlers.complete?.();
        this.keyboardHandlers = {};
    }

    /* -------------------- 其他 -------------------- */

    cleanAllFileCache(): void {
        const native = this.native;
        if (!native) return;
        const restart = () => {
            if (typeof native.restartMiniProgram === 'function') {
                invoke(native, 'restartMiniProgram', {}).catch((): void => {});
            }
        };
        if (typeof native.cleanAllFileCache === 'function') {
            invoke(native, 'cleanAllFileCache', {}).then(restart).catch((): void => {});
        } else if (typeof native.clearAllSavings === 'function') {
            native.clearAllSavings();
            restart();
        }
    }

    reportEvent(eventKey: string, params: Record<string, any>): void {
        const native = this.native;
        if (!native) return;
        const map = toParamMap(params);
        if (this.kind === PlatformKind.WX && typeof native.reportEvent === 'function') {
            native.reportEvent(eventKey, map);
        } else if (typeof native.reportAnalytics === 'function') {
            native.reportAnalytics(eventKey, map);
        } else if (typeof native.reportEvent === 'function') {
            invoke(native, 'reportEvent', { eventName: eventKey, params: map }).catch((): void => {});
        }
    }

    me(): UserInfo | null {
        return this.userInfo;
    }

    reportGameStart(): void {
        const native = this.native;
        if (native && typeof native.reportGameStart === 'function') native.reportGameStart();
    }

    /* 需要子类实现 */
    abstract init(config: PlatformConfig, onComplete: BoolCallback): void;
    abstract isLogin(callback?: BoolCallback): void;
    abstract login(onSuccess: StringCallback, onFail: ErrorCallback): void;
    abstract openCustomerServicePage(callback?: BoolCallback): void;
    abstract pay(product: any, payload?: string): void;

    protected logError(msg: string): void {
        IvyLog.e(`[${this.kind}] ${msg}`);
    }
}
