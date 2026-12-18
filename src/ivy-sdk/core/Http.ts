/**
 * HTTP 封装：优先使用 Laya.HttpRequest，无 Laya 环境时退回小游戏原生 request。
 */
import { getLaya, getNative } from './LayaRuntime';
import { IvyLog } from './Logger';
import { ErrorCallback, ParamMap, PlatformKind } from './Types';

export interface HttpReply {
    status: number;
    text: string;
}

export interface HttpOptions {
    method?: 'get' | 'post';
    /** 已序列化好的请求体；对象会自动 JSON.stringify */
    body?: any;
    headers?: string[];
    timeoutMs?: number;
}

function stringifyBody(body: any): string {
    if (body == null) return '';
    if (typeof body === 'string') return body;
    try {
        return JSON.stringify(body);
    } catch (e) {
        return String(body);
    }
}

export function request(url: string, options: HttpOptions = {}): Promise<HttpReply> {
    const method = options.method || 'get';
    const body = stringifyBody(options.body);
    const headers = options.headers || ['Content-Type', 'application/json'];
    const timeout = options.timeoutMs || 10000;

    return new Promise<HttpReply>((resolve, reject) => {
        const laya = getLaya();
        if (laya?.HttpRequest) {
            const req = new laya.HttpRequest();
            try {
                if (req.http) req.http.timeout = timeout;
            } catch (e) { /* 兼容适配库未实现 timeout */ }
            const onDone = (data: any) => {
                const status = (req.http && req.http.status) || 200;
                resolve({ status, text: typeof data === 'string' ? data : String(data ?? '') });
            };
            const onError = (err: any) => reject(new Error(typeof err === 'string' ? err : 'http error'));
            req.once(laya.Event.COMPLETE, null, onDone);
            req.once(laya.Event.ERROR, null, onError);
            req.send(url, method === 'post' ? body : null, method, 'text', headers);
            return;
        }

        // fallback: 小游戏原生 request
        const win = globalThis as ParamMap;
        const native = win.wx || getNative(PlatformKind.TT);
        if (!native || typeof native.request !== 'function') {
            reject(new Error('no http implementation available'));
            return;
        }
        native.request({
            url,
            method: method.toUpperCase(),
            data: body,
            header: { 'Content-Type': 'application/json' },
            timeout,
            success: (res: any) => resolve({ status: res.statusCode || 200, text: stringifyBody(res.data) }),
            fail: (err: any) => reject(new Error(err?.errMsg || 'request failed')),
        });
    });
}

export function postJson(url: string, body: any, timeoutMs?: number): Promise<HttpReply> {
    return request(url, { method: 'post', body, timeoutMs });
}

export function getJson(url: string, timeoutMs?: number): Promise<HttpReply> {
    return request(url, { method: 'get', timeoutMs });
}

/** 与 Unity 版 HttpUtil.HttpEventPost 等价：只负责发出，不关心响应 */
export function postEvent(url: string, body: string): Promise<void> {
    return request(url, { method: 'post', body, timeoutMs: 8000 }).then((): void => {});
}

/** 与 Unity 版一致的错误码 */
export const HttpErrorCode = {
    ServerTimeout: 4003,
    ServerUnknownError: 4004,
    SerializationFailed: 4005,
    NetErr: -114514001,
    DataErr: -114514002,
};

/**
 * Unity 版 HttpUtil.HttpPost 的返回语义：
 * 常见响应结构 { code, errMsg, data } -> (code, data)
 */
export async function postEnvelope(url: string, body: any, rawUrls: string[] = []): Promise<{ code: number; data: string }> {
    try {
        const reply = await postJson(url, body);
        if (rawUrls.indexOf(url) >= 0) return { code: 200, data: reply.text };
        const parsed = JSON.parse(reply.text);
        return { code: Number(parsed.code ?? reply.status), data: typeof parsed.data === 'string' ? parsed.data : JSON.stringify(parsed.data ?? '') };
    } catch (e: any) {
        IvyLog.e(`postEnvelope ${url}: ${e?.message || e}`);
        return { code: HttpErrorCode.ServerTimeout, data: '' };
    }
}

export function getWithParams(url: string, params?: ParamMap): string {
    if (!params) return url;
    const parts: string[] = [];
    for (const key of Object.keys(params)) {
        const v = params[key];
        if (v == null) continue;
        parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
    }
    return parts.length ? `${url}${url.indexOf('?') >= 0 ? '&' : '?'}${parts.join('&')}` : url;
}

export function httpGet(url: string, params?: ParamMap, callback?: (code: number, data: string) => void): void {
    const full = getWithParams(url, params);
    getJson(full).then((reply) => {
        let code = reply.status;
        let data = reply.text;
        try {
            const parsed = JSON.parse(reply.text);
            code = Number(parsed.code ?? reply.status);
            data = typeof parsed.data === 'string' ? parsed.data : JSON.stringify(parsed.data ?? '');
        } catch (e) { /* 非 JSON 响应直接使用原文 */ }
        callback?.(code, data);
    }).catch(() => callback?.(HttpErrorCode.NetErr, ''));
}

export function httpPostSafe(url: string, body: any, callback?: (code: number, data: string) => void, raw = false): void {
    postJson(url, body).then((reply) => {
        if (raw) {
            callback?.(200, reply.text);
            return;
        }
        try {
            const parsed = JSON.parse(reply.text);
            callback?.(Number(parsed.code ?? reply.status), typeof parsed.data === 'string' ? parsed.data : JSON.stringify(parsed.data ?? ''));
        } catch (e) {
            callback?.(HttpErrorCode.SerializationFailed, reply.text);
        }
    }).catch(() => callback?.(HttpErrorCode.ServerTimeout, ''));
}

export function ignoreError(promise: Promise<any>, onError?: ErrorCallback): void {
    promise.catch((e) => onError?.(e?.message || String(e)));
}
