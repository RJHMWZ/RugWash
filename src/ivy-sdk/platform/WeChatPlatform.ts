/** 微信小游戏平台适配 */
import { BasePlatform } from './BasePlatform';
import { invoke, canIUse } from './NativeBridge';
import { BoolCallback, ErrorCallback, PlatformConfig, PlatformKind, SafeAreaOffset, StringCallback } from '../core/Types';
import { IvyLog } from '../core/Logger';
import { CloudStorage } from '../services/CloudStorage';
import { EventTracker } from '../tracker/EventTracker';
import { PaymentManager } from '../payment/PaymentManager';
import { generateOrderNo } from '../core/Utils';
import { Scheduler } from '../core/Scheduler';
import { httpPostSafe } from '../core/Http';

export class WeChatPlatform extends BasePlatform {
    readonly kind = PlatformKind.WX;

    init(config: PlatformConfig, onComplete: BoolCallback): void {
        this.config = config;
        this.registerLifecycle();
        this.decodeUserInfo();
        this.commonInit();
        this.isLogin();
        onComplete?.(true);
    }

    private decodeUserInfo(): void {
        const content = this.getLocalStringSync('user_info', '');
        if (!content) return;
        try {
            const parsed = JSON.parse(content);
            this.userInfo = {
                open_id: parsed.data?.uuid ?? parsed.open_id,
                login_code: parsed.data?.login_code ?? parsed.login_code,
                union_id: parsed.data?.unionid ?? parsed.union_id,
            };
        } catch (e) {
            IvyLog.w(`decode wx user info failed: ${(e as Error).message}`);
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
        }).catch(() => callback?.(false));
    }

    login(onSuccess: StringCallback, onFail: ErrorCallback): void {
        const native = this.native;
        if (!native || typeof native.login !== 'function') {
            onFail?.('wx.login not available');
            return;
        }
        invoke(native, 'login', { timeout: 10000 }).then((res: any) => {
            const code = res?.code;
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
        }).catch((err) => onFail?.(err.message));
    }

    getHorizonSafeAreaOffsetAndMenuOffset(): SafeAreaOffset {
        const offset = super.getHorizonSafeAreaOffsetAndMenuOffset();
        const native = this.native;
        if (native && typeof native.getMenuButtonBoundingClientRect === 'function') {
            try {
                const rect = native.getMenuButtonBoundingClientRect();
                const info = this.getSystemInfo();
                offset.z = Math.floor(((info.screenWidth || 0) - (rect.left || 0)) * (info.pixelRatio || 1));
            } catch (e) { /* ignore */ }
        }
        return offset;
    }

    openCustomerServicePage(callback?: BoolCallback): void {
        const native = this.native;
        if (!native || typeof native.openCustomerServiceConversation !== 'function') {
            callback?.(false);
            return;
        }
        invoke(native, 'openCustomerServiceConversation', {})
            .then(() => callback?.(true))
            .catch(() => callback?.(false));
    }

    pay(product: any, payload?: string): void {
        const native = this.native;
        const config = this.config;
        const outTradeNo = generateOrderNo(config.appId, config.channel);
        const billId = Number(product.payId) || 0;
        const respContent = JSON.stringify({
            code: 1,
            message: '',
            data: { orderId: outTradeNo, billId, payload: payload ?? '' },
        });
        const isSandbox = config.debug ? 1 : 0;

        const verify = (platform: string) => {
            CloudStorage.callFunctionToSelf('pay_queryOrderLocal', {
                outTradeNo, is_dev: isSandbox, platform,
            }, (action, content) => {
                PaymentManager.parsePayResponse(action, respContent);
                EventTracker.reportPayment(product.amount, product.currency, outTradeNo, product.name,
                    platform === 'ios' ? 'wechat_ios' : 'wechat_android');
            }, () => PaymentManager.failPay(product.payId));
        };

        if (this.isIOSSystem()) {
            // iOS 通过客服消息卡片完成支付，需轮询订单状态
            httpPostSafe('https://wxapi.winwingplane.cn:8081/queryip', '', (code, ip) => {
                if (code !== 0) {
                    PaymentManager.failPay(product.payId);
                    return;
                }
                if (!native || typeof native.openCustomerServiceConversation !== 'function') {
                    PaymentManager.failPay(product.payId);
                    return;
                }
                native.openCustomerServiceConversation({
                    showMessageCard: true,
                    sessionFrom: JSON.stringify({
                        client_ip: ip, platform: 'ios', tradeNo: outTradeNo, payId: product.payId,
                    }),
                    sendMessageTitle: config.appName,
                    sendMessageImg: product.imageUrl || '',
                    complete: () => this.queryIOSOrder(outTradeNo, respContent, product.payId, 0),
                });
            }, true);
            return;
        }

        if (!native || typeof native.requestMidasPayment !== 'function') {
            PaymentManager.failPay(product.payId);
            return;
        }
        native.requestMidasPayment({
            mode: 'game',
            env: isSandbox,
            currencyType: 'CNY',
            offerId: config.miMasterAppId,
            buyQuantity: product.amount,
            outTradeNo,
            success: () => verify('android'),
            fail: (err: any) => {
                IvyLog.e(`wechat pay failed: ${err?.errMsg || err}`);
                PaymentManager.failPay(product.payId);
            },
        });
    }

    private queryIOSOrder(tradeNo: string, respContent: string, payId: string, count: number): void {
        if (count > 6) {
            PaymentManager.failPay(payId);
            return;
        }
        CloudStorage.callFunctionToSelf('pay_queryOrderLocal', { outTradeNo: tradeNo, platform: 'ios' },
            (action, content) => PaymentManager.parsePayResponse(action, respContent),
            () => Scheduler.delay(4000, () => this.queryIOSOrder(tradeNo, respContent, payId, count + 1)));
    }

    subscribeSystemMessage(tmplIds: string[], success?: (result: Record<string, string>) => void, fail?: (code: number, msg: string) => void): void {
        const native = this.native;
        if (!native || typeof native.requestSubscribeMessage !== 'function' || !tmplIds?.length) {
            fail?.(0, 'not available');
            return;
        }
        invoke(native, 'requestSubscribeMessage', { tmplIds })
            .then((res: any) => {
                const out: Record<string, string> = {};
                for (const key of Object.keys(res || {})) out[key] = String(res[key]);
                success?.(out);
            })
            .catch((e) => fail?.(0, e.message));
    }

    isSubscribeSystemMessage(tmplId: string, callback: BoolCallback): void {
        const native = this.native;
        if (!native || typeof native.getSetting !== 'function') {
            callback?.(false);
            return;
        }
        invoke(native, 'getSetting', { withSubscriptions: true })
            .then((res: any) => {
                const setting = res?.subscriptionsSetting;
                const item = setting?.itemSettings?.[tmplId];
                callback?.(!!(setting?.mainSwitch && item === 'accept'));
            })
            .catch(() => callback?.(false));
    }

    /** 微信广告位创建能力，供 AdManager 使用 */
    createBannerAd(options: any): any {
        return canIUse(this.native, 'createCustomAd') ? this.native.createCustomAd(options) : null;
    }
}
