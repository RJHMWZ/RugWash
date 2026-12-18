/**
 * LayaAir 3.x 运行时桥接层。
 * 只依赖 LayaAir 3 在全局暴露的 Laya 命名空间，不引入类型定义，
 * 因而本插件既可直接放进 LayaAir IDE 工程，也可独立用 tsc 编译。
 */
import { PlatformKind } from './Types';

type AnyObject = Record<string, any>;

export function getLaya(): any {
    return (globalThis as AnyObject).Laya || undefined;
}

export function getGlobalWindow(): any {
    const laya = getLaya();
    return (laya && laya.Browser && laya.Browser.window) || globalThis;
}

/** 小游戏平台原生对象：wx / tt */
export function getNative(kind: PlatformKind): any {
    const win = getGlobalWindow();
    if (kind === PlatformKind.WX) return win.wx || (globalThis as AnyObject).wx;
    if (kind === PlatformKind.TT) return win.TTMinis?.game || win.TTMINIS?.game || win.tt || (globalThis as AnyObject).tt || win.jssdk;
    if (kind === PlatformKind.DY) return win.tt || (globalThis as AnyObject).tt;
    return undefined;
}

export function isWXMiniGame(): boolean {
    const browser = getLaya()?.Browser;
    if (browser?.onWXMiniGame) return true;
    return !!getGlobalWindow().wx;
}

export function isTTMiniGame(): boolean {
    const browser = getLaya()?.Browser;
    if (browser?.onTTMiniGame) return true;
    return !!getGlobalWindow().tt;
}

/** 自动探测平台。抖音与 TikTok 共用 tt 全局对象，需由配置 channel 区分。 */
export function detectPlatformKind(channelHint?: string): PlatformKind {
    if (isWXMiniGame()) return PlatformKind.WX;
    if (isTTMiniGame()) {
        const channel = (channelHint || '').toLowerCase();
        return channel === 'tt' || channel === 'tiktok' ? PlatformKind.TT : PlatformKind.DY;
    }
    return PlatformKind.BROWSER;
}

export function nowMs(): number {
    return Date.now();
}

export function frameNow(): number {
    const timer = getLaya()?.timer;
    return timer ? timer.currTime : Date.now();
}

export interface TimerHandle {
    /** Laya.timer.clear(caller, method) 所需的 caller */
    caller: any;
    method: Function;
    /** browser fallback 的 id */
    id?: any;
}

export function delay(ms: number, callback: () => void): TimerHandle {
    const timer = getLaya()?.timer;
    if (timer) {
        const caller = {};
        const method = () => callback();
        timer.once(ms, caller, method);
        return { caller, method };
    }
    return { caller: null, method: callback, id: setTimeout(callback, ms) };
}

export function cancelDelay(handle: TimerHandle): void {
    if (!handle) return;
    const timer = getLaya()?.timer;
    if (timer && handle.method) timer.clear(handle.caller, handle.method);
    else if (handle.id != null) clearTimeout(handle.id);
}

export function frameLoop(callback: () => void): TimerHandle {
    const timer = getLaya()?.timer;
    if (timer) {
        const caller = {};
        const method = () => callback();
        timer.frameLoop(1, caller, method);
        return { caller, method };
    }
    return { caller: null, method: callback, id: setInterval(callback, 16) };
}

export function clearFrameLoop(handle: TimerHandle): void {
    if (!handle) return;
    const timer = getLaya()?.timer;
    if (timer && handle.method) timer.clear(handle.caller, handle.method);
    else if (handle.id != null) clearInterval(handle.id);
}

/** 异步任务队列：Laya.timer 不可用时使用微任务轮询 */
export function nextTick(callback: () => void): void {
    if (typeof queueMicrotask === 'function') queueMicrotask(callback);
    else Promise.resolve().then(callback);
}
