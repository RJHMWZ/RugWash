/** 主线程任务队列，替代 Unity 版 OperatorDispatcher（每帧限量 + 限时） */
import { clearFrameLoop, delay, frameLoop, TimerHandle } from './LayaRuntime';
import { IvyLog } from './Logger';

class MainThreadQueue {
    private static _instance: MainThreadQueue;
    static get instance(): MainThreadQueue {
        if (!this._instance) this._instance = new MainThreadQueue();
        return this._instance;
    }

    private queue: Array<() => void> = [];
    private handle: TimerHandle | null = null;
    private readonly maxPerFrame = 50;
    private readonly maxMsPerFrame = 25;

    private ensureRunning(): void {
        if (this.handle) return;
        this.handle = frameLoop(() => this.tick());
    }

    private tick(): void {
        const start = Date.now();
        for (let i = 0; i < this.maxPerFrame; i++) {
            if (Date.now() - start > this.maxMsPerFrame) break;
            const action = this.queue.shift();
            if (!action) break;
            try {
                action();
            } catch (e: any) {
                IvyLog.w(`queued action failed: ${e?.message || e}`);
            }
        }
        if (this.queue.length === 0 && this.handle) {
            clearFrameLoop(this.handle);
            this.handle = null;
        }
    }

    add(action: () => void): void {
        if (!action) return;
        this.queue.push(action);
        this.ensureRunning();
    }

    isAllSaved(): boolean {
        return this.queue.length === 0;
    }
}

/** 支持 delay/cancel，兼容旧代码 */
export class Scheduler {
    static add(action: () => void): void {
        MainThreadQueue.instance.add(action);
    }

    static isAllSaved(): boolean {
        return MainThreadQueue.instance.isAllSaved();
    }

    static delay(ms: number, callback: () => void): TimerHandle {
        return delay(ms, callback);
    }
}
