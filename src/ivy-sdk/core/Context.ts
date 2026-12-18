/** 全局运行上下文，避免 services / platform / sdk 之间循环依赖 */
import {
    DEFAULT_FEATURES, FeatureSwitches, IPlatform, PlatformConfig, PlatformKind, SDKConfig, ServerEndpoints,
} from './Types';

export const DEFAULT_ENDPOINTS: ServerEndpoints = {
    cloudFunctionList: 'https://service-0knqzyio-1259425184.gz.apigw.tencentcs.com/api/list',
    verifyHost: 'https://verify.ivymobile.com/api/external/v1',
    verifyTestHost: 'https://verifytest.ivymobile.com/api/external/v1',
    configHost: 'https://gameconfig.ivymobile.com/api/external/v1/distribution/remote_config/edata',
    trackHost: 'https://ev.ivymobile.com/track/event',
    archiveHost: 'https://save-tc.ivymobile.cn/v1/archive',
    payNotifyUrl: 'https://service-00fjnzs0-1259425184.gz.tencentapigw.cn/pay/dyNotify',
    // 留空：复访奖励只写本地记录；接入服务端后填写校验/发奖接口
    revisitRewardApi: 'https://ttgift.ivymobile.com/api/v1/reward/grant',
};

let sdkConfig: SDKConfig | null = null;
let platform: IPlatform | null = null;
let roleId = '';

export const SDKContext = {
    get config(): SDKConfig | null {
        return sdkConfig;
    },
    setConfig(value: SDKConfig): void {
        sdkConfig = value;
    },
    get platform(): IPlatform | null {
        return platform;
    },
    setPlatform(value: IPlatform): void {
        platform = value;
    },
    get roleId(): string {
        return roleId;
    },
    setRoleId(value: string): void {
        roleId = value;
    },
    get endpoints(): ServerEndpoints {
        return Object.assign({}, DEFAULT_ENDPOINTS, sdkConfig?.endpoints || {});
    },
    get features(): FeatureSwitches {
        return Object.assign({}, DEFAULT_FEATURES, sdkConfig?.features || {});
    },
    getPlatformConfig(kind?: PlatformKind): PlatformConfig | null {
        if (!sdkConfig) return null;
        const key = kind || platform?.kind;
        if (!key) return null;
        return (sdkConfig as any)[key] || null;
    },
};
