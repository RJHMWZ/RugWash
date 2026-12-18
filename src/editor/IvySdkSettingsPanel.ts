/**
 * IvyMiniGame SDK - LayaAir 3.x IDE 插件
 *
 * 把 PlatformConfig / 广告位 / 商品表 / 服务端地址做成 IDE「项目设置」里的可视化面板。
 * 配置通过 contributeToPlayerConfig 写入运行时 Laya.PlayerConfig.IvySdkSettings。
 *
 * 本文件只运行在编辑器 UI 进程：不要引用 Laya 引擎类型，也不要被业务代码 import。
 */

import { DEFAULT_ENDPOINTS } from '../ivy-sdk/core/Context';
import { DEFAULT_FEATURES } from '../ivy-sdk/core/Types';

const SETTINGS_NAME = 'IvySdkSettings';
const SETTINGS_TYPE = 'IvySdkSettingsType';

const AD_TYPE = 'IvySdkAdConfig';
const PRODUCT_TYPE = 'IvySdkProduct';
const ENDPOINTS_TYPE = 'IvySdkServerEndpoints';
const PLATFORM_TYPE = 'IvySdkPlatformConfig';
const FEATURES_TYPE = 'IvySdkFeatures';

const adType: IEditor.FTypeDescriptor = {
    name: AD_TYPE,
    structLike: true,
    caption: '广告位',
    properties: [
        { name: 'tag', type: 'string', caption: '标签', default: 'main', prompt: '业务代码展示广告时传入的 tag' },
        { name: 'adUnitId', type: 'string', caption: '广告位 ID', default: '' },
        { name: 'adIntervals', type: 'number', caption: '展示间隔(秒)', default: 0 },
    ],
};

const productType: IEditor.FTypeDescriptor = {
    name: PRODUCT_TYPE,
    structLike: true,
    caption: '支付商品',
    properties: [
        { name: 'payId', type: 'string', caption: '支付 ID', default: '' },
        { name: 'name', type: 'string', caption: '名称', default: '' },
        { name: 'skuId', type: 'string', caption: 'SKU', default: '' },
        { name: 'price', type: 'string', caption: '价格(元)', default: '0' },
        { name: 'currency', type: 'string', caption: '币种', default: 'CNY' },
        { name: 'amount', type: 'number', caption: '价格(分)', default: 1 },
        { name: 'desc', type: 'string', caption: '描述', default: '' },
        { name: 'imageUrl', type: 'string', caption: '图标地址', default: '' },
    ],
};

const endpointsType: IEditor.FTypeDescriptor = {
    name: ENDPOINTS_TYPE,
    structLike: true,
    caption: '服务端地址',
    properties: [
        { name: 'cloudFunctionList', type: 'string', caption: '云函数列表', default: DEFAULT_ENDPOINTS.cloudFunctionList },
        { name: 'verifyHost', type: 'string', caption: '会话校验', default: DEFAULT_ENDPOINTS.verifyHost },
        { name: 'verifyTestHost', type: 'string', caption: '会话校验(测试)', default: DEFAULT_ENDPOINTS.verifyTestHost },
        { name: 'configHost', type: 'string', caption: '远程配置', default: DEFAULT_ENDPOINTS.configHost },
        { name: 'trackHost', type: 'string', caption: '埋点上报', default: DEFAULT_ENDPOINTS.trackHost },
        { name: 'archiveHost', type: 'string', caption: '云存档', default: DEFAULT_ENDPOINTS.archiveHost },
        { name: 'payNotifyUrl', type: 'string', caption: '支付回调', default: DEFAULT_ENDPOINTS.payNotifyUrl },
        {
            name: 'revisitRewardApi', type: 'string', caption: '复访奖励接口', default: DEFAULT_ENDPOINTS.revisitRewardApi,
            tips: 'TikTok 复访奖励发奖接口，需返回 GRANTED_NOW / ALREADY_GRANTED；留空时用本地记录模拟幂等',
        },
    ],
};

const featuresType: IEditor.FTypeDescriptor = {
    name: FEATURES_TYPE,
    structLike: true,
    caption: '功能开关',
    properties: [
        { name: 'ads', type: 'boolean', caption: '广告', default: DEFAULT_FEATURES.ads },
        { name: 'payment', type: 'boolean', caption: '支付', default: DEFAULT_FEATURES.payment },
        { name: 'analytics', type: 'boolean', caption: '事件打点（Ivy + 平台）', default: DEFAULT_FEATURES.analytics },
        { name: 'cloudSave', type: 'boolean', caption: '云存档', default: DEFAULT_FEATURES.cloudSave },
        { name: 'remoteConfig', type: 'boolean', caption: '远程配置', default: DEFAULT_FEATURES.remoteConfig },
        { name: 'gravity', type: 'boolean', caption: '引力引擎', default: DEFAULT_FEATURES.gravity },
        { name: 'attribution', type: 'boolean', caption: '买量归因（微信 ADQ/Ocean）', default: DEFAULT_FEATURES.attribution },
    ],
};

const platformType: IEditor.FTypeDescriptor = {
    name: PLATFORM_TYPE,
    structLike: true,
    caption: '平台配置',
    properties: [
        {
            name: 'enable', type: 'boolean', caption: '启用该平台', default: false,
            catalog: 'basic', catalogCaption: '基础信息', catalogOrder: 1,
            tips: '仅「运行平台」留空（自动探测）时生效；已选定运行平台时会被自动覆盖',
        },
        { name: 'appName', type: 'string', caption: '应用名称', default: '', catalog: 'basic' },
        { name: 'appId', type: 'string', caption: 'AppID', default: '', catalog: 'basic' },
        { name: 'channel', type: 'string', caption: '渠道', default: '', catalog: 'basic', prompt: 'WX / DY / TT / BROWSER' },

        {
            name: 'versionCode', type: 'string', caption: '版本码', default: '1',
            catalog: 'version', catalogCaption: '版本信息', catalogOrder: 2,
        },
        { name: 'versionName', type: 'string', caption: '版本名', default: '1.0.0', catalog: 'version' },
        { name: 'packageName', type: 'string', caption: '包名', default: '', catalog: 'version' },
        { name: 'debug', type: 'boolean', caption: '调试模式', default: false, catalog: 'version' },

        {
            name: 'miMasterAppId', type: 'string', caption: '米大师 AppID', default: '',
            catalog: 'pay', catalogCaption: '支付与追踪', catalogOrder: 3,
            tips: '微信 Android 米大师支付使用',
        },
        {
            name: 'gravityAccessToken', type: 'string', caption: '引力 Access Token', default: '',
            password: true, catalog: 'pay',
            tips: '不要提交到公开仓库；留空则不启用引力引擎',
        },

        {
            name: 'bannerAds', type: [AD_TYPE], caption: 'Banner 广告位', default: [],
            catalog: 'ads', catalogCaption: '广告位', catalogOrder: 4,
        },
        { name: 'interstitialAds', type: [AD_TYPE], caption: '插屏广告位', default: [], catalog: 'ads' },
        { name: 'rewardedAds', type: [AD_TYPE], caption: '激励视频广告位', default: [], catalog: 'ads' },
    ],
};

const settingsType: IEditor.FTypeDescriptor = {
    name: SETTINGS_TYPE,
    properties: [
        {
            name: 'forcePlatform', type: 'string', caption: '运行平台（互斥选择）', default: '',
            enumSource: [
                { name: '自动探测（推荐）', value: '' },
                { name: '微信小游戏', value: 'wx' },
                { name: '抖音小游戏', value: 'dy' },
                { name: 'TikTok 小游戏', value: 'tt' },
                { name: '浏览器 / 编辑器', value: 'browser' },
            ],
            catalog: 'global', catalogCaption: '全局', catalogOrder: 1,
            tips: '单选：选中后自动启用该平台并关闭其它平台；留空则由运行时按环境自动探测。发布裁剪请在「项目设置-脚本编译-宏定义」设置 IVY_SDK_PLATFORM（all/wx/dy/tt/browser）',
        },
        { name: 'silent', type: 'boolean', caption: '关闭 SDK 日志', default: false, catalog: 'global' },
        { name: 'features', type: FEATURES_TYPE, caption: '功能开关', catalog: 'global' },

        {
            name: 'wx', type: PLATFORM_TYPE, caption: '微信小游戏',
            catalog: 'platforms', catalogCaption: 'PlatformConfig', catalogOrder: 2,
        },
        { name: 'dy', type: PLATFORM_TYPE, caption: '抖音小游戏', catalog: 'platforms' },
        { name: 'tt', type: PLATFORM_TYPE, caption: 'TikTok 小游戏', catalog: 'platforms' },
        { name: 'browser', type: PLATFORM_TYPE, caption: '浏览器 / 编辑器', catalog: 'platforms' },

        {
            name: 'endpoints', type: ENDPOINTS_TYPE, caption: '服务端地址',
            catalog: 'server', catalogCaption: '服务端与商品', catalogOrder: 3,
        },
        { name: 'products', type: [PRODUCT_TYPE], caption: '支付商品表', default: [], catalog: 'server' },
    ],
};

/**
 * 是否已真正注册到 SettingsService。
 *
 * 关键：不能用 Editor.getSettings() 判断。IDE 的实现里，当 settingsService 尚未
 * 创建时 getSettings() 会返回一个 fallback 的 SettingsClient（truthy），
 * 会被误判成"已注册"从而跳过真正的注册，随后报 unsupported settings 且面板空白。
 * 这里直接询问 settingsService 本身，它只查注册表，不会创建 fallback。
 */
function isRegistered(): boolean {
    const svc = (Editor as any).settingsService;
    if (!svc) return false;
    return !!svc.getSettings(SETTINGS_NAME);
}

/**
 * 让 IDE 重新广播 contributeToPlayerConfig 名单。
 *
 * IDE 只在插件加载流程末尾调用一次 SettingsService.checkPluginSettings()，而项目级
 * bundle.editor.js 的注册时机晚于该调用；不补发的话，预览/发布生成的
 * Laya.PlayerConfig 里不会出现 IvySdkSettings，运行时 init() 只能拿到空配置。
 */
function notifyContributeSettings(svc: any): void {
    try {
        svc?.checkPluginSettings?.();
    } catch (e) {
        console.warn('[IvySDK] notify contributeToPlayerConfig failed', e);
    }
}

/**
 * 确保配置类型与设置项已注册。
 *
 * IDE 内置插件的做法是在 @IEditor.onLoad 里同步调用 createSettings，因为那一刻
 * settingsService 已就绪。项目级 bundle.editor.js 的加载早于 onBeginPlay 里创建
 * settingsService，因此这里主动创建服务，并在面板 create() 时兜底。
 */
async function ensureSettings(): Promise<boolean> {
    if (isRegistered()) return true;
    const editor = Editor as any;
    try {
        // 主动创建并等待设置服务，createSettingsService 内部有幂等保护
        let svc = editor.settingsService;
        if (!svc && typeof editor.createSettingsService === 'function') {
            svc = await editor.createSettingsService();
        }
        if (!svc) return false;

        // addTypes 对同名类型是覆盖语义，重复调用安全
        Editor.typeRegistry.addTypes([adType, productType, endpointsType, featuresType, platformType, settingsType]);

        if (!isRegistered()) {
            // 用 IDE 内置设置（PlayerSettings/BuildSettings 等）的同一套机制：
            // SettingsService.enableSettings 同步写入 _registry，不经过 extensionManager
            // 中转，也不依赖 contributeToPlayerConfig 在 options 里的传递路径。
            // 第三个参数 c 是 typeName；location 固定为 project。
            svc.enableSettings(SETTINGS_NAME, {
                location: 'project',
                type: SETTINGS_TYPE,
                fileName: 'plugin-IvySdkSettings',
                contributeToPlayerConfig: true,
            });
        }
        notifyContributeSettings(svc);
        // 场景渲染进程在工程打开后才连上 SettingsService，延迟补发一次确保它收到名单
        setTimeout(() => notifyContributeSettings(svc), 2000);
        const ok = isRegistered();
        console.log('[IvySDK] settings registration:', ok ? 'OK' : 'FAILED', SETTINGS_NAME,
            'type:', svc.getSettingsType?.(SETTINGS_NAME));
        return ok;
    } catch (e) {
        console.warn('[IvySDK] register settings failed', e);
        return false;
    }
}

// IDE 启动阶段轮询，直到设置服务可用并完成注册
(async () => {
    for (let i = 0; i < 80 && !(await ensureSettings()); i++) {
        await new Promise<void>((resolve) => setTimeout(resolve, 100));
    }
})();

/** 与 IDE 内置插件一致，用独立类的 onLoad 钩子再注册一次。 */
class IvySdkSettingsInitializer {
    @IEditor.onLoad
    static async onLoad(): Promise<void> {
        await ensureSettings();
    }
}

/** 已有配置缺少新字段时补默认值，保证面板可见且运行时行为确定。 */
function seedDefaults(data: any): void {
    const endpoints = data.endpoints || (data.endpoints = {});
    for (const key of Object.keys(DEFAULT_ENDPOINTS)) {
        if (endpoints[key] == null || endpoints[key] === '') {
            endpoints[key] = (DEFAULT_ENDPOINTS as any)[key];
        }
    }
    const features = data.features || (data.features = {});
    for (const key of Object.keys(DEFAULT_FEATURES)) {
        if (typeof features[key] !== 'boolean') {
            features[key] = (DEFAULT_FEATURES as any)[key];
        }
    }
}

/** 项目设置 -> Ivy SDK 面板。 */
@IEditor.panel('com.ivymini.game.SdkSettings', {
    usage: 'project-settings',
    title: 'Ivy SDK',
    order: 100,
})
export class IvySdkSettingsPanel extends IEditor.EditorPanel {
    private _inspector: IEditor.InspectorPanel | null = null;

    async create(): Promise<void> {
        // 项目设置页会把 contentPane（即 _panel）挂到页签内容区，
        // 因此必须在任何 await 之前先把 inspector 赋给 _panel，否则页签内容为空。
        const inspector = IEditor.GUIUtils.createInspectorPanel();
        inspector.allowUndo = true;
        this._panel = inspector;
        this._inspector = inspector;

        // 面板创建时兜底注册（此时 settingsService 通常已就绪）
        await ensureSettings();
        // 已注册时 ensureSettings 会提前返回，这里再广播一次，确保渲染进程拿到最新名单
        notifyContributeSettings((Editor as any).settingsService);
        // IDE 在项目脚本加载后可能重建类型注册表；渲染前强制补齐全部嵌套类型
        Editor.typeRegistry.addTypes([adType, productType, endpointsType, featuresType, platformType, settingsType]);
        const registeredTypes: any = (Editor as any).typeRegistry?.types || {};
        console.log('[IvySDK] types ready:',
            'features=', !!registeredTypes[FEATURES_TYPE],
            'platform=', !!registeredTypes[PLATFORM_TYPE],
            'endpoints=', !!registeredTypes[ENDPOINTS_TYPE]);

        const svc = (Editor as any).settingsService;
        const registered = isRegistered();
        console.log('[IvySDK] panel create, registered:', registered,
            'service:', !!svc, 'type:', svc?.getSettingsType?.(SETTINGS_NAME));

        if (registered) {
            const settings = svc.getSettings(SETTINGS_NAME);
            const data = settings.data || (settings.data = {});
            seedDefaults(data);
            // 直接传类型描述符，避免字符串类型名解析失败导致空白
            inspector.inspect(data, settingsType);
        } else {
            // 注册失败时给出可见提示，而不是画一个空白面板
            inspector.inspect({
                hint: 'Ivy SDK 设置未注册成功，请查看控制台 [IvySDK] 日志并重启 IDE。',
            } as any, {
                name: SETTINGS_TYPE,
                properties: [{ name: 'hint', type: 'string', caption: '状态', default: '' }],
            } as IEditor.FTypeDescriptor);
        }
    }
}
