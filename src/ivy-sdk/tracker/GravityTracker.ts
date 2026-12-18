/** 引力引擎（Gravity Engine）Laya SDK 适配：宿主注入 gravityengine.mg.layats.min.js 后自动启用 */
import { ParamMap, PlatformConfig } from '../core/Types';
import { IvyLog } from '../core/Logger';
import { getGlobalWindow, getLaya } from '../core/LayaRuntime';

/** Laya 版 SDK 文件路径（文档要求放 bin/js，并在 bundle 之前加载） */
const GRAVITY_SDK_URL = 'js/gravityengine.mg.layats.min.js';

export class GravityTracker {
    private api: any = null;
    private initialized = false;
    /** setupAndStart 每次冷启动只能调用一次 */
    private started = false;
    private pendingRegister = false;

    /** 是否已能拿到 Laya SDK 的全局类 GravityAnalyticsAPI */
    static hasApi(): boolean {
        const win = getGlobalWindow();
        return typeof win?.GravityAnalyticsAPI === 'function';
    }

    /**
     * 确保引力 Laya SDK 已加载，供 IvySdk.init() 在平台初始化前调用。
     *
     * - 已按官方文档在 bin/index.js 里 loadLib 或随 bundle 执行时直接返回 true；
     * - 浏览器 / IDE 预览环境按约定路径动态插入 <script> 兜底加载；
     * - 小游戏不支持动态加载外部脚本，只能依赖打包方式引入。
     */
    static loadSdk(): Promise<boolean> {
        if (GravityTracker.hasApi()) return Promise.resolve(true);
        if (GravityTracker.loading) return GravityTracker.loading;

        const src = GRAVITY_SDK_URL;
        const laya = getLaya();
        if (laya?.Browser?.onWXMiniGame || laya?.Browser?.onTTMiniGame) {
            IvyLog.w('GravityAnalyticsAPI 未注入：请把引力 Laya SDK 放入工程并保证先于 IvySdk.init 执行');
            return Promise.resolve(false);
        }

        const doc = getGlobalWindow()?.document;
        if (!doc || typeof doc.createElement !== 'function') return Promise.resolve(false);

        GravityTracker.loading = new Promise<boolean>((resolve) => {
            let done = false;
            const finish = (ok: boolean) => {
                if (done) return;
                done = true;
                resolve(ok);
                if (!ok) IvyLog.w(`引力 Laya SDK 加载失败或未暴露 GravityAnalyticsAPI: ${src}`);
            };
            const script = doc.createElement('script');
            script.src = src;
            script.onload = () => finish(GravityTracker.hasApi());
            script.onerror = () => finish(false);
            (doc.head || doc.body || doc).appendChild(script);
            // 适配层可能不触发回调，超时后按"未加载"处理，避免阻塞初始化
            setTimeout(() => finish(GravityTracker.hasApi()), 3000);
        });
        return GravityTracker.loading;
    }

    private static loading: Promise<boolean> | null = null;

    /**
     * 拿到 openid 后初始化引力引擎。
     * 对应 Laya 文档：new GravityAnalyticsAPI(config) → setupAndStart() → initialize({ openid, ... })
     */
    initWithOpenId(openId: string, config: PlatformConfig): void {
        if (this.started || !openId || !config?.gravityAccessToken) return;
        const Api = getGlobalWindow()?.GravityAnalyticsAPI;
        if (typeof Api !== 'function') {
            IvyLog.d('GravityAnalyticsAPI not injected, skip');
            return;
        }
        this.started = true;
        try {
            const channel = (config.channel || '').toLowerCase();
            const api = new Api({
                accessToken: config.gravityAccessToken,
                clientId: openId,
                name: 'ge',
                presetSuperProperties: {},
                // TikTok 走海外节点，其余使用国内域名
                isChina: channel !== 'tt' && channel !== 'tiktok',
                enableNative: false,
                foregroundSessionThreshold: 10,
                enableAndroidId: true,
                enableOAID: true,
                enableIMEI: true,
                enableMAC: true,
            });
            api.setupAndStart();
            this.api = api;

            const result = api.initialize({
                name: openId,
                version: Number(config.versionCode) || 0,
                openid: openId,
                enable_sync_attribution: false,
                channel: config.channel,
            });
            const ready = () => {
                this.initialized = true;
                for (const [key, data] of this.pending.splice(0)) this.report(key, data);
                // initialize 完成前调用过注册上报时补发一次
                if (this.pendingRegister) {
                    this.pendingRegister = false;
                    this.reportRegister();
                }
            };
            if (result && typeof result.then === 'function') {
                result.then(ready).catch((e: any) => {
                    IvyLog.w(`Gravity initialize failed: ${e?.message || e}`);
                });
            } else {
                ready();
            }
            IvyLog.d('Gravity SDK setupAndStart done');
        } catch (e: any) {
            IvyLog.w(`Gravity init failed: ${e?.message || e}`);
        }
    }

    reportRegister(): void {
        if (!this.api) return;
        if (!this.initialized) {
            this.pendingRegister = true;
            return;
        }
        try {
            this.api.registerEvent?.();
        } catch (e) { /* ignore */ }
    }

    reportPayment(amount: number, currency: string, orderId: string, reason: string, method: string): void {
        if (!this.initialized) return;
        try {
            this.api.payEvent?.(amount, currency, orderId, reason, method);
        } catch (e) { /* ignore */ }
    }

    private pending: [string, ParamMap][] = [];

    report(eventKey: string, params: ParamMap): void {
        if (!this.initialized) {
            if (this.pending.length >= 256) this.pending.shift();
            this.pending.push([eventKey, params]);
            return;
        }
        try {
            this.api.track?.(eventKey, params);
        } catch (e) { /* ignore */ }
    }

    get isInitialized(): boolean {
        return this.initialized;
    }
}
