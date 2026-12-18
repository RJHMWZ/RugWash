/** 云函数路由与调用（对应 Unity 版 CloudStorage） */
import { ParamMap } from '../core/Types';
import { SDKContext } from '../core/Context';
import { postJson } from '../core/Http';
import { IvyLog } from '../core/Logger';

const CloudCode = { Fail: 0, Success: 1, UnLogin: 401, NetErr: -114514001, DataErr: -114514002 };

let actionMap: Record<string, string> = {};
let isFailed = true;

function parseCode(text: string): { code: number; text: string } {
    try {
        const parsed = JSON.parse(text);
        return { code: Number(parsed.code ?? CloudCode.DataErr), text };
    } catch (e) {
        return { code: CloudCode.DataErr, text };
    }
}

export const CloudStorage = {
    async init(url?: string): Promise<void> {
        const target = url || SDKContext.endpoints.cloudFunctionList;
        try {
            const reply = await postJson(target, {}, 15000);
            const parsed = JSON.parse(reply.text);
            const data = parsed.data;
            const map = typeof data === 'string' ? JSON.parse(data) : data;
            actionMap = {};
            for (const key of Object.keys(map || {})) actionMap[key] = String(map[key]);
            isFailed = false;
        } catch (e: any) {
            isFailed = true;
            IvyLog.w(`cloud storage init failed: ${e?.message || e}`);
        }
    },

    isRunning(): boolean {
        return !isFailed;
    },

    /** SDK 内部调用：按 code 判定业务成功失败 */
    callFunctionToSelf(action: string, content: ParamMap,
        onSuccess?: (action: string, content: string) => void, onFail?: (action: string) => void): void {
        this.callFunctionInternal(action, content, onSuccess, onFail, false);
    },

    /** 游戏侧调用：无论业务 code 如何都把原始响应交给调用方 */
    callFunctionToGame(action: string, content: ParamMap,
        onSuccess?: (action: string, content: string) => void, onFail?: (action: string) => void): void {
        this.callFunctionInternal(action, content, onSuccess, onFail, true);
    },

    /** 与 Unity 版 IvySdk.CallTencentCloudFunction 对齐 */
    callFunctionString(action: string, content: string,
        onSuccess?: (result: string) => void, onFail?: (action: string) => void): void {
        let parsed: ParamMap;
        try {
            parsed = JSON.parse(content);
        } catch (e) {
            onFail?.(action);
            return;
        }
        this.callFunctionToGame(action, parsed, (name, data) => {
            onSuccess?.(JSON.stringify({ funcKey: name, count: 1, index: 1, data }));
        }, onFail);
    },

    callFunctionInternal(action: string, contentMap: ParamMap | undefined,
        onSuccess?: (action: string, content: string) => void, onFail?: (action: string) => void,
        toGame = false): void {
        if (!contentMap) {
            onFail?.(action);
            return;
        }
        if (isFailed) {
            onFail?.(action);
            return;
        }
        const url = actionMap[action];
        if (!url) {
            onFail?.(action);
            return;
        }
        const config = SDKContext.getPlatformConfig();
        const user = SDKContext.platform?.me?.();
        if (!config || !user) {
            IvyLog.w(`cloud call ${action} skipped: no config or user`);
            return;
        }

        const body: ParamMap = Object.assign({}, contentMap);
        body.version = config.versionCode;
        body.os = SDKContext.platform?.getOS?.() || '';
        body.channel = config.channel;
        if (user.union_id) body.unionid = user.union_id;

        const remoteActions = ['api_timestamp', 'api_remote_config', 'api_latest_version'];
        const payQueryActions = ['pay_queryOrderLocal', 'pay_queryOrderDouYin', 'pay_confirmOrder', 'pay_unConfirmOrder'];
        const blocked = ['pay_payAliOrderLocal', 'pay_payWxOrderLocal'];
        if (blocked.indexOf(action) >= 0) {
            onFail?.(action);
            return;
        }
        if (remoteActions.indexOf(action) >= 0) {
            body.appid = config.appId;
            body.uuid = user.open_id;
        } else {
            body.appid = config.appId;
            body.uuid = user.open_id;
            body.login_code = user.login_code;
        }
        if (payQueryActions.indexOf(action) < 0 && remoteActions.indexOf(action) < 0) {
            // 默认分支与 Unity 版一致：补齐 appid/uuid/login_code
            body.appid = config.appId;
            body.uuid = user.open_id;
            body.login_code = user.login_code;
        }

        postJson(url, body, 20000).then((reply) => {
            const parsed = parseCode(reply.text);
            IvyLog.d(`cloud ${action} response: ${reply.text}`);
            const accepted = toGame
                ? (parsed.code === CloudCode.Fail || parsed.code === CloudCode.Success || parsed.code === CloudCode.UnLogin)
                : parsed.code === CloudCode.Success;
            if (accepted) onSuccess?.(action, reply.text);
            else onFail?.(action);
        }).catch(() => onFail?.(action));
    },
};
