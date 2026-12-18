/** 抖音小游戏平台适配（tt 全球对象，国内渠道） */
import { BasePlatform } from './BasePlatform';
import { invoke, canIUse } from './NativeBridge';
import { SDKContext } from '../core/Context';
import { BoolCallback, ErrorCallback, PlatformConfig, PlatformKind, SafeAreaOffset, StringCallback, VoidCallback } from '../core/Types';
import { IvyLog } from '../core/Logger';
import { CloudStorage } from '../services/CloudStorage';
import { EventTracker } from '../tracker/EventTracker';
import { PaymentManager } from '../payment/PaymentManager';
import { generateOrderNo } from '../core/Utils';

export class DouyinPlatform extends BasePlatform {
    readonly kind = PlatformKind.DY;
    private fromSidebar = false;

    init(config: PlatformConfig, onComplete: BoolCallback): void {
        this.config = config;
        const native = this.native;
        this.registerLifecycle();
        this.decodeUserInfo();
        this.commonInit();
        this.isLogin();

        if (native && typeof native.getLaunchOptionsSync === 'function') {
            try {
                const options = native.getLaunchOptionsSync();
                const query = options?.query || {};
                this.fromSidebar = query.launch_from === 'homepage' && query.location === 'sidebar_card';
            } catch (e) { /* ignore */ }
        }
        this.onShow(() => {
            let query: any = {};
            try {
                query = (native?.getLaunchOptionsSync?.()?.query) || {};
            } catch (e) { /* ignore */ }
            if (query.launch_from === 'homepage' && query.location === 'sidebar_card') this.fromSidebar = true;
            (globalThis as any).__ivyOpenFromSidebar?.(this.fromSidebar);
        });
        onComplete?.(true);
    }

    private decodeUserInfo(): void {
        const content = this.getLocalStringSync('user_info', '');
        if (!content) return;
        try {
            const parsed = JSON.parse(content);
            this.userInfo = typeof parsed.data === 'object' && parsed.data !== null
                ? { open_id: parsed.data.uuid, login_code: parsed.data.login_code, union_id: parsed.data.unionid }
                : parsed;
        } catch (e) {
            IvyLog.w(`decode dy user info failed: ${(e as Error).message}`);
        }
    }

    isLogin(callback?: BoolCallback): void {
        const native = this.native;
        if (!native || typeof native.checkSession !== 'function') {
            callback?.(false);
            return;
        }
        invoke(native, 'checkSession', {}).then(() => {
            this.decodeUserInfo();
            const info = this.userInfo;
            if (!info?.open_id || !info.login_code || !info.union_id) {
                this.deleteLocalKey('user_info');
                callback?.(false);
                return;
            }
            callback?.(true);
            EventTracker.initGravityWithOpenId(info.open_id!, this.config);
            EventTracker.reportRegister();
        }).catch(() => {
            this.userInfo = null;
            callback?.(false);
        });
    }

    login(onSuccess: StringCallback, onFail: ErrorCallback): void {
        const native = this.native;
        if (!native || typeof native.login !== 'function') {
            onFail?.('tt.login not available');
            return;
        }
        invoke(native, 'login', { timeout: 10000 }).then((res: any) => {
            const code = typeof res === 'string' ? res : res?.code;
            if (!code) {
                onFail?.('login code empty');
                return;
            }
            CloudStorage.callFunctionToSelf('user_login', { appid: this.config.appId, code }, (action, content) => {
                try {
                    const parsed = JSON.parse(content);
                    this.userInfo = {
                        open_id: parsed.data?.uuid,
                        login_code: parsed.data?.login_code,
                        union_id: parsed.data?.unionid,
                    };
                    this.setLocalString('user_info', content);
                    onSuccess?.(content);
                    EventTracker.initGravityWithOpenId(this.userInfo.open_id!, this.config);
                    EventTracker.reportRegister();
                    EventTracker.addUserProperty('open_id', this.userInfo.open_id!);
                    EventTracker.trackEvent('sdk_user_login', {});
                } catch (e: any) {
                    onFail?.(e?.message || 'invalid login response');
                }
            }, (err) => onFail?.(err));
        }).catch((e) => onFail?.(e.message));
    }

    getHorizonSafeAreaOffsetAndMenuOffset(): SafeAreaOffset {
        const offset = super.getHorizonSafeAreaOffsetAndMenuOffset();
        const native = this.native;
        if (native && typeof native.getMenuButtonLayout === 'function') {
            try {
                const rect = native.getMenuButtonLayout();
                const info = this.getSystemInfo();
                const left = Number(rect.left || 0);
                const right = Number(rect.right || 0);
                let menuOffset = ((right - left) / 2) * 0.6;
                if (this.isIOSSystem()) menuOffset = -25;
                offset.z = Math.floor(((info.screenWidth || 0) - left + menuOffset) * (info.pixelRatio || 1));
            } catch (e) { /* ignore */ }
        }
        return offset;
    }

    openCustomerServicePage(callback?: BoolCallback): void {
        const native = this.native;
        if (!native || typeof native.openCustomerServicePage !== 'function') {
            callback?.(false);
            return;
        }
        invoke(native, 'openCustomerServicePage', {})
            .then(() => callback?.(true))
            .catch(() => callback?.(false));
    }

    pay(product: any, payload?: string): void {
        const native = this.native;
        if (!native || typeof native.requestGamePayment !== 'function' || !this.userInfo?.open_id) {
            PaymentManager.failPay(product.payId);
            return;
        }
        // 与 Unity 版一致：支付前先校验抖音登录态，避免会话过期导致下单失败
        invoke(native, 'checkSession', {}).then(() => {
            this.requestPayment(product, payload);
        }).catch((err: any) => {
            IvyLog.e(`dy checkSession failed: ${err?.message || err}`);
            PaymentManager.failPay(product.payId);
        });
    }

    private requestPayment(product: any, payload?: string): void {
        const native = this.native;
        if (!native || typeof native.requestGamePayment !== 'function' || !this.userInfo?.open_id) {
            PaymentManager.failPay(product.payId);
            return;
        }
        const config = this.config;
        const outTradeNo = generateOrderNo(config.appId, config.channel);
        const billId = Number(product.payId) || 0;
        const respContent = JSON.stringify({
            code: 1, message: '',
            data: { orderId: outTradeNo, billId, payload: payload ?? '' },
        });

        const extraInfo = JSON.stringify({
            uuid: this.userInfo.open_id,
            pkg: config.packageName,
            pid: product.payId,
            desc: product.desc,
            code: config.versionCode,
        });

        native.requestGamePayment({
            mode: 'game',
            env: '0',
            currencyType: product.currency || 'CNY',
            platform: 'android',
            buyQuantity: product.amount,
            customId: outTradeNo,
            notify_url: SDKContext.endpoints.payNotifyUrl,
            zoneId: '1',
            extraInfo,
            success: () => {
                CloudStorage.callFunctionToSelf('pay_queryOrderDouYin', { outTradeNo }, (action, content) => {
                    PaymentManager.parsePayResponse(action, respContent);
                    EventTracker.reportPayment(product.amount, product.currency, outTradeNo, product.name, 'DY');
                }, () => PaymentManager.failPay(product.payId));
            },
            fail: (err: any) => {
                IvyLog.e(`dy pay failed: ${err?.errMsg || err}`);
                PaymentManager.failPay(product.payId);
            },
        });
    }

    cacheData(key: string, data: string): void {
        if (!data) return;
        const native = this.native;
        if (native && typeof native.setStorageSync === 'function') native.setStorageSync(key, data);
        else this.setLocalString(key, data);
    }

    loadCachedData(key: string): string {
        return this.getLocalStringSync(key, '');
    }

    deleteCachedData(key: string): void {
        this.deleteLocalKey(key);
    }

    clearAllCachedData(): void {
        this.deleteAll();
    }

    shareMessage(title: string, desc: string, onSuccess: VoidCallback, onFail: ErrorCallback, onCancel: VoidCallback): void {
        const native = this.native;
        if (!native || typeof native.shareAppMessage !== 'function') {
            onFail?.('not available');
            return;
        }
        native.shareAppMessage({
            title, desc,
            success: () => onSuccess?.(),
            fail: (err: any) => onFail?.(err?.errMsg || 'share failed'),
            complete: () => onCancel?.(),
        });
    }

    private recorder(): any {
        const native = this.native;
        if (!native) return null;
        if (typeof native.getGameRecorderManager === 'function') return native.getGameRecorderManager();
        if (typeof native.getGameRecorder === 'function') return native.getGameRecorder();
        return null;
    }

    startRecordScreen(recordAudio: boolean, maxSeconds: number, onStart: VoidCallback,
        onError: (code: number, msg: string) => void, onComplete: StringCallback): void {
        const recorder = this.recorder();
        if (!recorder) {
            onError?.(-1, 'recorder not available');
            return;
        }
        recorder.onStart?.(() => onStart?.());
        recorder.onError?.((err: any) => onError?.(Number(err?.errNo ?? -1), err?.errMsg || 'record failed'));
        recorder.onStop?.((res: any) => onComplete?.(res?.videoPath || ''));
        recorder.start?.({ duration: maxSeconds, needAudio: recordAudio });
    }

    stopRecordScreen(onError: (code: number, msg: string) => void, onComplete: StringCallback): void {
        const recorder = this.recorder();
        if (!recorder) {
            onError?.(-1, 'recorder not available');
            return;
        }
        recorder.onError?.((err: any) => onError?.(Number(err?.errNo ?? -1), err?.errMsg || 'record failed'));
        recorder.onStop?.((res: any) => onComplete?.(res?.videoPath || ''));
        recorder.stop?.();
    }

    getRecordDuration(): number {
        return Number(this.recorder()?.getRecordDuration?.() || 0);
    }

    replaceSensitiveWords(text: string, callback: StringCallback): void {
        const native = this.native;
        if (!native || typeof native.replaceSensitiveWords !== 'function') {
            callback?.(text);
            return;
        }
        invoke(native, 'replaceSensitiveWords', { content: text })
            .then((res: any) => callback?.(res?.audit_content ?? text))
            .catch(() => callback?.(text));
    }

    checkScene(success: BoolCallback, complete: VoidCallback, error: (code: number, msg: string) => void): void {
        const native = this.native;
        if (!native || typeof native.checkScene !== 'function') {
            error?.(-1, 'not available');
            return;
        }
        invoke(native, 'checkScene', { scene: 'sidebar' })
            .then((res: any) => success?.(!!res?.result))
            .catch((e) => error?.(-1, e.message))
            .finally(() => complete?.());
    }

    navigateToScene(success: VoidCallback, complete: VoidCallback, error: (code: number, msg: string) => void): void {
        const native = this.native;
        if (!native || typeof native.navigateToScene !== 'function') {
            error?.(-1, 'not available');
            return;
        }
        invoke(native, 'navigateToScene', { scene: 'sidebar' })
            .then(() => success?.())
            .catch((e) => error?.(-1, e.message))
            .finally(() => complete?.());
    }

    isFromSidebarCard(): boolean {
        return this.fromSidebar;
    }

    /** 抖音广告位创建能力，供 AdManager 使用 */
    createBannerAd(options: any): any {
        return canIUse(this.native, 'createBannerAd') ? this.native.createBannerAd(options) : null;
    }
}
