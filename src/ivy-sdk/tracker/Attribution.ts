/** 微信买量归因：广点通 ADQ + 巨量 Ocean */
import { ParamMap, PlatformKind } from '../core/Types';
import { SDKContext } from '../core/Context';
import { CloudStorage } from '../services/CloudStorage';
import { postEvent } from '../core/Http';
import { sha1Hex } from '../core/Utils';
import { IvyLog } from '../core/Logger';

export enum ADQEventType { REGISTER, RE_ACTIVE, PURCHASE }
export enum OceanEventType { Active = 0, ActiveRegister = 1, ActivePay = 2 }

const ADQ_BASE_URL = 'http://tracking.e.qq.com/conv';
const OCEAN_URL = '';
const OCEAN_TOKEN = '';

class ADQTracker {
    query: ParamMap = {};
    private gdtVid = '';
    private cb = '';

    onShow(launchOptions: any): void {
        const platform = SDKContext.platform;
        if (!platform) return;
        const query = launchOptions?.query || {};
        let merged = query;
        if (!Object.keys(merged).length) {
            const cached = platform.getLocalStringSync('adq_query', '');
            if (cached) {
                try { merged = JSON.parse(cached); } catch (e) { /* ignore */ }
            }
        }
        this.query = merged || {};
        platform.setLocalString('adq_query', JSON.stringify(this.query));
        this.gdtVid = this.query.gdt_vid || '';
        if (this.gdtVid) this.fetchClickData(this.gdtVid);
        if (platform.getLocalIntSync('IsADQActived', 1) === 0) {
            this.trackEvent(ADQEventType.REGISTER);
            platform.setLocalInt('IsADQActived', 1);
        }
    }

    private fetchClickData(clickId: string): void {
        const config = SDKContext.getPlatformConfig(PlatformKind.WX);
        if (!config) return;
        CloudStorage.callFunctionToSelf('api_get_click', {
            channel: 'gdt', appid: config.appId, requestId: clickId,
        }, (action, result) => {
            try {
                const parsed = JSON.parse(result);
                if (Number(parsed.code) === 1 && parsed.data) this.cb = parsed.data.callbackurl || '';
            } catch (e) { /* ignore */ }
        }, (err) => IvyLog.d(`ADQ get click failed: ${err}`));
    }

    trackPurchase(price: number): void {
        this.trackEvent(ADQEventType.PURCHASE, { action_param: { value: price } });
    }

    private trackEvent(type: ADQEventType, extra: ParamMap = {}): void {
        if (!this.gdtVid || !Object.keys(this.query).length) return;
        const config = SDKContext.getPlatformConfig(PlatformKind.WX);
        const user = SDKContext.platform?.me?.();
        const userId: ParamMap = {};
        if (config?.miMasterAppId) userId.wechat_app_id = config.miMasterAppId;
        if (user?.open_id) userId.wechat_openid = user.open_id;
        else if (user?.union_id) userId.wechat_unionid = user.union_id;
        const body: ParamMap = Object.assign({}, extra, {
            action_time: Date.now(),
            user_id: userId,
            trace: { click_id: this.gdtVid },
            action_type: ADQEventType[type],
        });
        const url = this.cb ? `${ADQ_BASE_URL}?cb=${this.cb}` : ADQ_BASE_URL;
        postEvent(url, JSON.stringify(body)).catch((): void => {});
    }
}

class OceanTracker {
    clueToken = '';
    query: ParamMap = {};
    private url = OCEAN_URL;

    onShow(launchOptions: any): void {
        const platform = SDKContext.platform;
        if (!platform) return;
        const query = launchOptions?.query || {};
        if (Object.keys(query).length) {
            this.query = query;
            platform.setLocalString('wx_query', JSON.stringify(query));
        } else {
            const cached = platform.getLocalStringSync('wx_query', '');
            if (cached) {
                try { this.query = JSON.parse(cached); } catch (e) { /* ignore */ }
            }
        }
        this.clueToken = this.query.clue_token || platform.getLocalStringSync('clue_token', '');
        if (this.clueToken) platform.setLocalString('clue_token', this.clueToken);
        const reqId = this.query.req_id || this.query.request_id;
        if (reqId) this.fetchClickData(reqId);
        if (!platform.hasLocalKey('IsRangerActived')) {
            this.event(OceanEventType.Active);
            platform.setLocalString('IsRangerActived', '1');
        }
    }

    private fetchClickData(reqId: string): void {
        const config = SDKContext.getPlatformConfig(PlatformKind.WX);
        if (!config) return;
        CloudStorage.callFunctionToSelf('api_get_click', {
            channel: 'juliang', appid: config.appId, requestId: reqId,
        }, (action, result) => {
            IvyLog.d(`Ocean get click success: ${result}`);
        }, (err) => IvyLog.d(`Ocean get click failed: ${err}`));
    }

    event(type: OceanEventType, payNum = 0): void {
        if (!OCEAN_TOKEN || !this.url || !this.clueToken || !Object.keys(this.query).length) return;
        const params: ParamMap = { event_type: String(type) };
        if (type === OceanEventType.ActivePay) params.props = { pay_amount: payNum };
        const user = SDKContext.platform?.me?.();
        params.clue_token = this.clueToken;
        params.union_id = user?.union_id || '';
        params.open_id = user?.open_id || '';
        postEvent(this.signedUrl(), JSON.stringify(params)).catch((): void => {});
    }

    private signedUrl(): string {
        const timestamp = String(Math.floor(Date.now() / 1000));
        const nonce = String(Math.floor(Math.random() * 2147483647));
        const arr = [OCEAN_TOKEN, nonce, timestamp].sort();
        const signature = sha1Hex(arr.join(''));
        return `${this.url}?timestamp=${timestamp}&nonce=${nonce}&signature=${signature}`;
    }
}

const adq = new ADQTracker();
const ocean = new OceanTracker();

export const Attribution = {
    /** 微信冷启动时传入 wx.getLaunchOptionsSync() 的结果 */
    onShow(launchOptions: any): void {
        if (!SDKContext.features.attribution) return;
        if (SDKContext.platform?.kind !== PlatformKind.WX) return;
        adq.onShow(launchOptions);
        ocean.onShow(launchOptions);
    },
    trackPurchase(amount: number): void {
        if (!SDKContext.features.attribution) return;
        if (SDKContext.platform?.kind !== PlatformKind.WX) return;
        adq.trackPurchase(amount);
        ocean.event(OceanEventType.ActivePay, amount);
    },
};

// 供 EventTracker 调用，避免循环依赖
(globalThis as any).__ivyAttributionTrackPurchase = (amount: number) => Attribution.trackPurchase(amount);
