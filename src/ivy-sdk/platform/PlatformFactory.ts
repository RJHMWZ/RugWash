import { detectPlatformKind } from '../core/LayaRuntime';
import { BasePlatform } from './BasePlatform';
import { BrowserPlatform } from './BrowserPlatform';
import { DouyinPlatform } from './DouyinPlatform';
import { TikTokPlatform } from './TikTokPlatform';
import { WeChatPlatform } from './WeChatPlatform';
import { IPlatform, PlatformConfig, PlatformKind } from '../core/Types';

/**
 * 编译期平台裁剪开关，由「项目设置 -> 脚本编译 -> 宏定义」注入。
 * 取值：all / wx / dy / tt / browser。
 * 未配置时按 all 处理，保证直接运行与自定义打包都可用。
 */
declare const IVY_SDK_PLATFORM: string;

export function createPlatform(kind: PlatformKind, config?: PlatformConfig): IPlatform {
    switch (kind) {
        case PlatformKind.WX:
            if (typeof IVY_SDK_PLATFORM === 'undefined' || IVY_SDK_PLATFORM === 'all' || IVY_SDK_PLATFORM === 'wx') {
                return new WeChatPlatform(config);
            }
            break;
        case PlatformKind.DY:
            if (typeof IVY_SDK_PLATFORM === 'undefined' || IVY_SDK_PLATFORM === 'all' || IVY_SDK_PLATFORM === 'dy') {
                return new DouyinPlatform(config);
            }
            break;
        case PlatformKind.TT:
            if (typeof IVY_SDK_PLATFORM === 'undefined' || IVY_SDK_PLATFORM === 'all' || IVY_SDK_PLATFORM === 'tt') {
                return new TikTokPlatform(config);
            }
            break;
        default:
            break;
    }
    // 未被裁剪的平台回落浏览器实现；构建期应只会命中保留的平台
    return new BrowserPlatform(config);
}

export function resolvePlatformKind(force?: PlatformKind, channelHint?: string): PlatformKind {
    return force || detectPlatformKind(channelHint);
}

/** 供广告层复用具体平台实例的方法 */
export type TypedPlatform = BasePlatform & IPlatform;
