/** 远程配置：带本地缓存兜底 */
import { SDKContext } from '../core/Context';
import { ParamMap, PlatformKind } from '../core/Types';
import { postJson } from '../core/Http';
import { jsonPath } from '../core/Utils';
import { IvyLog } from '../core/Logger';

const CACHE_KEY = 'remote_config';

class RemoteConfigImpl {
    private config: ParamMap | null = null;

    init(): void {
        if (!SDKContext.features.remoteConfig) return;
        const platform = SDKContext.platform;
        if (!platform) return;
        const cached = platform.kind === PlatformKind.DY || platform.kind === PlatformKind.TT
            ? (platform.loadCachedData?.(CACHE_KEY) || '')
            : platform.getLocalStringSync(CACHE_KEY, '');
        if (cached) {
            try {
                this.config = JSON.parse(cached);
                IvyLog.d('remote config loaded from cache');
            } catch (e) { /* ignore */ }
        }
        this.load();
    }

    private load(): void {
        const platform = SDKContext.platform;
        const cfg = SDKContext.getPlatformConfig();
        if (!platform || !cfg) return;
        const roleId = SDKContext.roleId;
        postJson(SDKContext.endpoints.configHost, {
            app_id: cfg.appId,
            user_id: roleId,
            app_version: Number(cfg.versionCode) || 0,
            af_id: roleId,
            bundleId: cfg.packageName,
            debug: cfg.debug ? 1 : 0,
        }, 15000).then((reply) => {
            if (reply.status !== 200) return;
            const parsed = JSON.parse(reply.text);
            if (!parsed.data) return;
            this.config = typeof parsed.data === 'string' ? JSON.parse(parsed.data) : parsed.data;
            const json = JSON.stringify(this.config);
            if (platform.kind === PlatformKind.DY || platform.kind === PlatformKind.TT) {
                platform.cacheData?.(CACHE_KEY, json);
            } else {
                platform.setLocalString(CACHE_KEY, json);
            }
        }).catch((e: any) => IvyLog.d(`remote config failed: ${e?.message || e}`));
    }

    get<T>(path: string, defaultValue: T): T {
        if (!SDKContext.features.remoteConfig || !this.config) return defaultValue;
        const value = jsonPath(this.config, path);
        return value === undefined || value === null ? defaultValue : (value as T);
    }

    getString(path: string, defaultValue = ''): string {
        const value = this.get<any>(path, defaultValue);
        return typeof value === 'string' ? value : JSON.stringify(value);
    }

    getInt(path: string, defaultValue = 0): number {
        return Number(this.get<any>(path, defaultValue)) || 0;
    }

    getLong(path: string, defaultValue = 0): number {
        return Number(this.get<any>(path, defaultValue)) || 0;
    }

    getDouble(path: string, defaultValue = 0): number {
        return Number(this.get<any>(path, defaultValue)) || 0;
    }

    getBool(path: string, defaultValue = false): boolean {
        const value = this.get<any>(path, defaultValue);
        return typeof value === 'boolean' ? value : String(value) === 'true' || value === 1;
    }

    hasKey(path: string): boolean {
        return SDKContext.features.remoteConfig && !!this.config && jsonPath(this.config, path) !== undefined;
    }
}

export const RemoteConfig = new RemoteConfigImpl();
