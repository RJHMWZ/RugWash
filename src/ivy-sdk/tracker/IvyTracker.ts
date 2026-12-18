/** Ivy 事件上报：批量缓存 + GZIP/Base64 + 定时上传 */
import { ParamMap } from '../core/Types';
import { SDKContext } from '../core/Context';
import { gzipBase64 } from '../core/Utils';
import { postEvent } from '../core/Http';
import { delay, TimerHandle } from '../core/LayaRuntime';
import { IvyLog } from '../core/Logger';

const BATCH_SIZE = 20;
const UPLOAD_INTERVAL = 10000;
const RETRY_INTERVAL = 10000;

/** 补零到 2 位 */
function pad2(value: number): string {
    return value < 10 ? '0' + value : String(value);
}

/** 补零到 3 位（毫秒） */
function pad3(value: number): string {
    return value < 10 ? '00' + value : value < 100 ? '0' + value : String(value);
}

/** yyyy-MM-dd（UTC） */
function formatUtcDate(date: Date): string {
    return date.getUTCFullYear() + '-' +
        pad2(date.getUTCMonth() + 1) + '-' +
        pad2(date.getUTCDate());
}

/** yyyy-MM-dd（本地时区） */
function formatLocalDate(date: Date): string {
    return date.getFullYear() + '-' +
        pad2(date.getMonth() + 1) + '-' +
        pad2(date.getDate());
}

/** yyyy-MM-dd HH:mm:ss.SSS（UTC） */
function formatUtcDateTime(date: Date): string {
    return formatUtcDate(date) + ' ' +
        pad2(date.getUTCHours()) + ':' +
        pad2(date.getUTCMinutes()) + ':' +
        pad2(date.getUTCSeconds()) + '.' +
        pad3(date.getUTCMilliseconds());
}

class TrackerImpl {
    private queue: ParamMap[] = [];
    private commonParams: ParamMap = {};
    private initialized = false;
    private uploading = false;
    private lastFailedAt = 0;
    private timer: TimerHandle | null = null;
    lastError = '';

    get pendingCount(): number {
        return this.queue.length;
    }

    init(): void {
        if (this.initialized) return;
        this.initialized = true;
        this.refreshCommonParams();
        this.schedule();
    }

    private refreshCommonParams(): void {
        this.commonParams = {};
        const kind = SDKContext.platform?.kind;
        const config = SDKContext.getPlatformConfig(kind);
        if (config) {
            this.commonParams.app_version = config.versionName;
            this.commonParams.app_version_code = config.versionCode;
            this.commonParams.package_name = config.packageName;
            this.commonParams.app_id = config.appId;
        }
        const info = SDKContext.platform?.getSystemInfo?.() || {};
        if (info.model) this.commonParams.sdk_model = info.model;
        if (info.platform) this.commonParams.platform = info.platform;
        if (info.language) this.commonParams.language_code = info.language;
    }

    private schedule(): void {
        if (this.timer) return;
        this.timer = delay(UPLOAD_INTERVAL, () => {
            this.timer = null;
            this.tryUpload(true);
            this.schedule();
        });
    }

    report(eventKey: string, params: ParamMap): void {
        if (!eventKey) return;
        if (!this.initialized) this.init();
        const dict: ParamMap = Object.assign({}, params || {}, this.commonParams);
        dict.role_id = SDKContext.roleId;
        dict.appsflyer_id = SDKContext.roleId;
        const user = SDKContext.platform?.me?.();
        if (user?.open_id) dict.open_id = user.open_id;
        if (user?.union_id) dict.union_id = user.union_id;

        const now = new Date();
        dict.st = Math.floor(now.getTime() / 1000);
        dict.event_name = eventKey;

        // yyyy-MM-dd，UTC+0
        dict.created_date = formatUtcDate(now);
        // yyyy-MM-dd，本地时区
        dict.created_date_local = formatLocalDate(now);
        // yyyy-MM-dd HH:mm:ss.SSS，UTC+0
        dict.event_time = formatUtcDateTime(now);

        this.queue.push(dict);
        this.tryUpload(false);
    }

    flush(): void {
        this.tryUpload(true);
    }

    private tryUpload(force: boolean): void {
        if (!this.initialized || this.uploading || this.queue.length === 0) return;
        if (this.lastFailedAt && Date.now() - this.lastFailedAt < RETRY_INTERVAL) return;
        if (!force && this.queue.length < BATCH_SIZE) return;

        this.uploading = true;
        const batch = this.queue.splice(0, BATCH_SIZE);
        const payload = gzipBase64(JSON.stringify(batch));
        const url = SDKContext.endpoints.trackHost;
        postEvent(url, payload).then(() => {
            this.lastFailedAt = 0;
            this.lastError = '';
            this.uploading = false;
            this.tryUpload(false);
        }).catch((e: any) => {
            this.queue.unshift(...batch);
            this.lastFailedAt = Date.now();
            this.lastError = e?.message || 'upload failed';
            IvyLog.w(`IvyTracker upload failed: ${this.lastError}`);
            this.uploading = false;
        });
    }
}

export const IvyTracker = new TrackerImpl();
