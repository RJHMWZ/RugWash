/**
 * 小游戏原生 API 调用桥。
 * 统一处理 callback 风格与 Promise 风格，避免各平台适配层重复代码。
 */
import { cancelDelay, delay, TimerHandle } from '../core/LayaRuntime';
import { IvyLog } from '../core/Logger';

export function supports(native: any, method: string): boolean {
    return !!native && typeof native[method] === 'function';
}

export function canIUse(native: any, feature: string): boolean {
    if (!native || typeof native.canIUse !== 'function') return true;
    try {
        return !!native.canIUse(feature);
    } catch (e) {
        return true;
    }
}

/**
 * 调用 callback 风格 API 并转为 Promise。
 * options 中的 success/fail/complete 会被自动注入。
 */
export function invoke(native: any, method: string, options: any = {}, timeoutMs = 15000): Promise<any> {
    return new Promise((resolve, reject) => {
        if (!supports(native, method)) {
            reject(new Error(`${method} not supported`));
            return;
        }
        let settled = false;
        let handle: TimerHandle | null = null;
        const settle = (fn: () => void) => {
            if (settled) return;
            settled = true;
            if (handle) cancelDelay(handle);
            fn();
        };
        const opts: any = Object.assign({}, options);
        opts.success = (res: any) => settle(() => resolve(res));
        opts.fail = (err: any) => settle(() => reject(new Error(err?.errMsg || `${method} failed`)));
        opts.complete = () => {
            if (!settled) settle(() => resolve(undefined));
        };

        handle = delay(timeoutMs, () => {
            settle(() => {
                IvyLog.w(`${method} timeout`);
                reject(new Error(`${method} timeout`));
            });
        });

        try {
            const result = native[method](opts);
            if (result && typeof result.then === 'function') {
                result.then((res: any) => settle(() => resolve(res)))
                    .catch((err: any) => settle(() => reject(err)));
            }
        } catch (e: any) {
            settle(() => reject(e));
        }
    });
}

/** 直接调用多参数 API（如 tt.login(success, fail)） */
export function callWithArgs(native: any, method: string, args: any[]): Promise<any> {
    return new Promise((resolve, reject) => {
        if (!supports(native, method)) {
            reject(new Error(`${method} not supported`));
            return;
        }
        try {
            native[method](...args, resolve, reject);
        } catch (e) {
            reject(e);
        }
    });
}

/** 把任意值统一转为字符串，供平台埋点参数使用 */
export function toParamMap(params: Record<string, any>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const key of Object.keys(params || {})) {
        const v = params[key];
        if (v == null) continue;
        out[key] = typeof v === 'object' ? JSON.stringify(v) : String(v);
    }
    return out;
}
