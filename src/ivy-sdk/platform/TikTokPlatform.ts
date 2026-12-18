/** TikTok（海外）小游戏平台适配 */
import { BasePlatform } from './BasePlatform';
import { canIUse, invoke } from './NativeBridge';
import { getGlobalWindow } from '../core/LayaRuntime';
import { BoolCallback, ErrorCallback, PlatformConfig, PlatformKind, RevisitMissionInfo, SafeAreaOffset, StringCallback, VoidCallback } from '../core/Types';
import { SDKContext } from '../core/Context';
import { IvyLog } from '../core/Logger';
import { httpPostSafe, httpGet } from '../core/Http';
import { EventTracker } from '../tracker/EventTracker';
import { PaymentManager } from '../payment/PaymentManager';
import { Scheduler } from '../core/Scheduler';

export class TikTokPlatform extends BasePlatform {
    readonly kind = PlatformKind.TT;

    init(config: PlatformConfig, onComplete: BoolCallback): void {
        this.config = config;
        this.registerLifecycle();
        this.decodeUserInfo();
        this.commonInit();
        this.isLogin(active => {
            if (!active && this.native?.login) {
                this.login(() => {}, () => IvyLog.w('TikTok login unavailable'));
            }
        });
        onComplete?.(true);
    }

    private decodeUserInfo(): void {
        const content = this.getLocalStringSync('user_info', '');
        if (!content) return;
        try {
            const parsed = JSON.parse(content);
            this.userInfo = parsed;
        } catch (e) {
            IvyLog.w(`decode tt user info failed: ${(e as Error).message}`);
        }
    }

    isLogin(callback?: BoolCallback): void {
        const info = this.userInfo;
        if (!info?.access_token || !info.open_id || !info.refresh_token) {
            callback?.(false);
            return;
        }
        const url = `${SDKContext.endpoints.verifyTestHost}/login/token_refresh_tiktok`;
        httpPostSafe(url, {
            is_encrypt: false,
            data: { app_id: this.config.appId, token: info.refresh_token },
        }, (netCode, resp) => {
            if (netCode !== 200) {
                callback?.(false);
                return;
            }
            try {
                const parsed = JSON.parse(resp);
                if (Number(parsed.code) !== 0) {
                    callback?.(false);
                    return;
                }
                const data = parsed.data || {};
                if (!data.access_token || !data.open_id || !data.refresh_token) {
                    callback?.(false);
                    return;
                }
                this.userInfo = {
                    open_id: data.open_id,
                    access_token: data.access_token,
                    refresh_token: data.refresh_token,
                    login_code: info.login_code,
                };
                this.setLocalString('user_info', JSON.stringify(this.userInfo));
                callback?.(true);
                EventTracker.initGravityWithOpenId(this.userInfo.open_id!, this.config);
                EventTracker.reportRegister();
            } catch (e) {
                callback?.(false);
            }
        }, true);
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
            const url = `${SDKContext.endpoints.verifyTestHost}/login/tiktok`;
            httpPostSafe(url, {
                is_encrypt: false,
                data: { app_id: this.config.appId, token: code },
            }, (netCode, resp) => {
                try {
                    if (netCode !== 200) {
                        onFail?.(String(netCode));
                        return;
                    }
                    const parsed = JSON.parse(resp);
                    if (Number(parsed.code) !== 0) {
                        onFail?.(String(parsed.code));
                        return;
                    }
                    const data = parsed.data || {};
                    this.userInfo = {
                        open_id: data.open_id,
                        access_token: data.access_token,
                        refresh_token: data.refresh_token,
                        login_code: code,
                    };
                    const str = JSON.stringify(this.userInfo);
                    this.setLocalString('user_info', str);
                    onSuccess?.(str);
                    EventTracker.initGravityWithOpenId(this.userInfo.open_id!, this.config);
                    EventTracker.reportRegister();
                    EventTracker.addUserProperty('open_id', this.userInfo.open_id!);
                    EventTracker.trackEvent('sdk_user_login', {});
                } catch (e: any) {
                    onFail?.(e?.message || 'invalid server result');
                }
            }, true);
        }).catch((e) => onFail?.(e.message));
    }

    getHorizonSafeAreaOffsetAndMenuOffset(): SafeAreaOffset {
        const offset = super.getHorizonSafeAreaOffsetAndMenuOffset();
        const info = this.getSystemInfo();
        let menuOffset = -25;
        offset.z = Math.floor(((info.screenWidth || 0) + menuOffset) * (info.pixelRatio || 1));
        return offset;
    }

    openCustomerServicePage(callback?: BoolCallback): void {
        callback?.(false);
    }

    pay(product: any, payload?: string): void {
        const native = this.native;
        const info = this.userInfo;
        if (!native || typeof native.pay !== 'function' || !info?.access_token || !info.open_id) {
            PaymentManager.failPay(product.payId);
            return;
        }
        const sku = {
            pay_id: product.payId, id: product.skuId, price: product.price,
            price_amount: product.amount, usd: product.amount, currency: product.currency,
            name: product.name, title: product.name, desc: product.desc,
            payload: payload ?? '', quantity: 1, quantity_unit: '个', image_url: product.imageUrl || '',
        };
        const body = {
            is_encrypt: false,
            data: {
                app_id: this.config.appId, token: info.access_token, uuid: info.open_id,
                country: this.getSystemInfo().language || 'US', is_sandbox: false, sku_json: sku,
            },
        };
        const host = SDKContext.endpoints.verifyHost;
        httpPostSafe(`${host}/purchase/pre_tiktok`, body, (code, resp) => {
            if (code !== 200) {
                PaymentManager.failPay(product.payId);
                return;
            }
            try {
                const parsed = JSON.parse(resp);
                if (Number(parsed.code) !== 0) {
                    PaymentManager.failPay(product.payId);
                    return;
                }
                const data = parsed.data || {};
                const merchantTransactionId = data.merchant_transaction_id;
                const orderId = data.order_id;
                if (!merchantTransactionId || !orderId) {
                    PaymentManager.failPay(product.payId);
                    return;
                }
                native.pay({
                    trade_order_id: orderId,
                    success: () => {
                        httpPostSafe(`${host}/purchase/tiktok`, {
                            is_encrypt: false,
                            data: { app_id: this.config.appId, action: 'success', merchant_transaction_id: merchantTransactionId },
                        }, (confirmCode, confirmResp) => {
                            if (confirmCode !== 200) {
                                PaymentManager.failPay(product.payId);
                                return;
                            }
                            try {
                                if (!JSON.parse(confirmResp).data) {
                                    PaymentManager.failPay(product.payId);
                                    return;
                                }
                                const checkBody = {
                                    is_encrypt: false,
                                    data: {
                                        app_id: this.config.appId,
                                        merchant_transaction_id: merchantTransactionId,
                                        token: info.access_token,
                                    },
                                };
                                this.recheckPayment(product, orderId, merchantTransactionId, checkBody, payload, 0);
                            } catch (e) {
                                PaymentManager.failPay(product.payId);
                            }
                        }, true);
                    },
                    fail: (err: any) => {
                        IvyLog.e(`tt pay failed: ${err?.errMsg || err}`);
                        PaymentManager.failPay(product.payId);
                    },
                });
            } catch (e) {
                PaymentManager.failPay(product.payId);
            }
        }, true);
    }

    private recheckPayment(product: any, orderId: string, merchantTransactionId: string,
        body: any, payload: string | undefined, count: number): void {
        if (count > 10) {
            PaymentManager.failPay(product.payId);
            return;
        }
        Scheduler.delay(3000, () => {
            const host = SDKContext.endpoints.verifyHost;
            httpPostSafe(`${host}/purchase/verify_google`, body, (code, resp) => {
                let ok = false;
                try { ok = !!JSON.parse(resp).data; } catch (e) { ok = false; }
                if (code === 200 && ok) {
                    PaymentManager.successPay(product.payId, {
                        billId: Number(product.payId) || 0,
                        orderId: merchantTransactionId,
                        payload: payload ?? '',
                    });
                    EventTracker.reportPayment(product.amount, product.currency, orderId, product.name, 'TT');
                } else {
                    this.recheckPayment(product, orderId, merchantTransactionId, body, payload, count + 1);
                }
            }, true);
        });
    }

    confirmPay(merchantTransactionId: string, callback: BoolCallback): void {
        httpPostSafe(`${SDKContext.endpoints.verifyHost}/purchase/consume_tiktok`, {
            is_encrypt: false,
            data: { app_id: this.config.appId, merchant_transaction_id: merchantTransactionId },
        }, (code, resp) => {
            try {
                callback?.(code === 200 && !!JSON.parse(resp).data);
            } catch (e) {
                callback?.(false);
            }
        }, true);
    }

    queryUnconsumed(): void {
        if (!this.userInfo?.open_id) return;
        httpGet(`${SDKContext.endpoints.verifyHost}/purchase/unconsume_tiktok`, {
            app_id: this.config.appId, uuid: this.userInfo.open_id,
        }, (code, resp) => {
            if (code !== 200) return;
            try {
                const parsed = JSON.parse(resp);
                for (const item of parsed.data || []) {
                    PaymentManager.successPay(String(item.pay_id), {
                        billId: Number(item.pay_id) || 0,
                        orderId: item.merchant_transaction_id,
                        payload: item.payload || '',
                    });
                }
            } catch (e) { /* ignore */ }
        });
    }

    cacheData(key: string, data: string): void {
        if (data) this.setLocalString(key, data);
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

    shareMessage(title: string, desc: string, onSuccess: VoidCallback, onFail: ErrorCallback, onCancel: VoidCallback, imageUrl?: string): void {
        const native = this.native;
        if (!native || typeof native.shareAppMessage !== 'function') {
            onFail?.('not available');
            return;
        }
        invoke(native, 'shareAppMessage', {
            title, desc, imageUrl: imageUrl || '', success: () => onSuccess?.(),
            fail: (e: any) => onFail?.(e?.errMsg || 'share failed'),
        }).then(() => onCancel?.()).catch(() => onCancel?.());
    }

    /**
     * 复访奖励相关接口：TikTok Minis 运行时把能力挂在 TTMinis.game 上，
     * 部分环境同时提供 tt 全局对象，按方法可用性择一使用。
     */
    private missionApi(method: string): any | null {
        const native = this.native;
        if (native && typeof native[method] === 'function') return native;
        const win = getGlobalWindow() as any;
        const minis = win?.TTMinis?.game || win?.TTMINIS?.game || (globalThis as any)?.TTMinis?.game;
        return minis && typeof minis[method] === 'function' ? minis : null;
    }

    /** 查询复访奖励资格（返回 canReceiveReward 与 rewardScene） */
    getRevisitMissionReward(callback: (result: RevisitMissionInfo) => void): void {
        const api = this.missionApi('getRevisitMissionReward');
        if (!api || !canIUse(api, 'getRevisitMissionReward')) {
            callback({ canReceiveReward: false, rewardScene: '' });
            return;
        }
        invoke(api, 'getRevisitMissionReward', {})
            .then((res: any) => {
                const scene = res?.rewardScene ?? res?.reward_scene ?? '';
                callback({
                    canReceiveReward: !!(res?.canReceiveReward ?? res?.can_receive_reward),
                    rewardScene: scene === 'REVISIT_EDUCATION' || scene === 'ADD_TO_DESKTOP' ? scene : '',
                });
            })
            .catch((e: any) => {
                IvyLog.w(`getRevisitMissionReward failed: ${e?.message || e}`);
                callback({ canReceiveReward: false, rewardScene: '' });
            });
    }

    /** 通知客户端展示原生到账 Toast；仅在本次新发放时调用 */
    reportMissionRewardGranted(callback?: BoolCallback): void {
        const api = this.missionApi('reportMissionRewardGranted');
        if (!api || !canIUse(api, 'reportMissionRewardGranted')) {
            callback?.(false);
            return;
        }
        invoke(api, 'reportMissionRewardGranted', {})
            .then(() => callback?.(true))
            .catch((e: any) => {
                IvyLog.w(`reportMissionRewardGranted failed: ${e?.message || e}`);
                callback?.(false);
            });
    }
}
