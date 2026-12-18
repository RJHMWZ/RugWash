/** 事件埋点总控：平台分析 + 引力引擎 + Ivy 上报 + 买量归因 */
import { ParamMap, PlatformConfig } from '../core/Types';
import { SDKContext } from '../core/Context';
import { IvyLog } from '../core/Logger';
import { GravityTracker } from './GravityTracker';
import { IvyTracker } from './IvyTracker';

const userProperties: ParamMap = {};
let gravityTracker: GravityTracker | null = null;
let analyticsInitialized = false;

export const EventTracker = {
    initTrack(): void {
        if (SDKContext.features.analytics && !analyticsInitialized) {
            IvyTracker.init();
            analyticsInitialized = true;
        }
        // 供广告适配器调用，避免循环依赖
        (globalThis as any).__ivyTrackEvent = (key: string, params: ParamMap) => {
            EventTracker.trackEvent(key, params);
        };
    },

    addUserProperty(key: string, value: any): void {
        userProperties[key] = value;
    },

    removeUserProperty(key: string): void {
        delete userProperties[key];
    },

    trackEvent(eventKey: string, params?: ParamMap | string): void {
        let merged: ParamMap;
        if (typeof params === 'string') {
            merged = {};
            const parts = params.split(',');
            for (let i = 0; i + 1 < parts.length; i += 2) {
                if (parts[i]) merged[parts[i]] = parts[i + 1];
            }
        } else {
            merged = Object.assign({}, params || {});
        }
        Object.assign(merged, userProperties);

        // Unity 版各平台 Tracker 都会补充 role_id，这里统一合并后再分发
        const withRole = Object.assign({}, merged, { role_id: SDKContext.roleId });
        const features = SDKContext.features;
        if (features.analytics) {
            try {
                SDKContext.platform?.reportEvent(eventKey, withRole);
            } catch (e: any) {
                IvyLog.w(`platform report failed: ${e?.message || e}`);
            }
            IvyTracker.report(eventKey, withRole);
        }
        if (features.gravity) {
            if (!gravityTracker) gravityTracker = new GravityTracker();
            gravityTracker.report(eventKey, withRole);
        }
    },

    initGravityWithOpenId(openId: string, config: PlatformConfig): void {
        if (!SDKContext.features.gravity) return;
        if (!gravityTracker) gravityTracker = new GravityTracker();
        gravityTracker.initWithOpenId(openId, config);
    },

    reportRegister(): void {
        if (!SDKContext.features.gravity) return;
        gravityTracker?.reportRegister();
    },

    reportPayment(amount: number, currency: string, orderId: string, reason: string, method: string): void {
        EventTracker.trackEvent('sdk_payment', {
            amount, payType: currency, orderId, sku: reason, payMethod: method,
        });
        if (SDKContext.features.gravity) {
            gravityTracker?.reportPayment(amount, currency, orderId, reason, method);
        }
        (globalThis as any).__ivyAttributionTrackPurchase?.(amount);
    },

    flush(): void {
        if (SDKContext.features.analytics) IvyTracker.flush();
    },
};
