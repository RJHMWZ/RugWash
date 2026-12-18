/**
 * TikTok 托管复访奖励。
 *
 * 平台负责入口外露、任务引导与资格判断（getRevisitMissionReward），
 * 游戏服务端按场景冷却幂等发奖，且仅在本次新发放（GRANTED_NOW）时调用
 * reportMissionRewardGranted 展示原生到账 Toast。
 * 未配置「复访奖励接口」时用本地记录模拟服务端幂等，便于联调。
 */
import { SDKContext } from '../core/Context';
import { postJson } from '../core/Http';
import { IvyLog } from '../core/Logger';
import { RevisitMissionInfo, RevisitRewardResult, RevisitRewardScene } from '../core/Types';
import { EventTracker } from '../tracker/EventTracker';

/** 侧边栏复访冷却：14 天（与服务端约定一致） */
const REVISIT_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
const STORAGE_PREFIX = 'ivy_revisit_reward_';

let checking = false;
let watching = false;
let watchCallback: ((result: RevisitRewardResult) => void) | null = null;

function storageKey(scene: RevisitRewardScene): string {
    return `${STORAGE_PREFIX}${scene}`;
}

/** 服务端返回 { status: 'GRANTED_NOW' | 'ALREADY_GRANTED' }，兼容 success/granted 简写 */
function parseStatus(text: string): 'GRANTED_NOW' | 'ALREADY_GRANTED' | 'FAILED' {
    try {
        const parsed = JSON.parse(text);
        const status = parsed?.status ?? parsed?.data?.status;
        if (status === 'GRANTED_NOW' || status === 'ALREADY_GRANTED') return status;
        if (parsed?.success === true || parsed?.granted === true) return 'GRANTED_NOW';
        return 'FAILED';
    } catch (e) {
        const plain = (text || '').trim();
        if (plain === 'GRANTED_NOW' || plain === 'ALREADY_GRANTED') return plain;
        const lower = plain.toLowerCase();
        return lower === 'ok' || lower === 'true' ? 'GRANTED_NOW' : 'FAILED';
    }
}

export const RevisitReward = {
    /** 本地记录是否仍在冷却期（仅在未接服务端时使用） */
    isClaimed(scene: RevisitRewardScene): boolean {
        const platform = SDKContext.platform;
        const raw = platform?.getLocalStringSync(storageKey(scene), '') || '';
        if (!raw) return false;
        // 桌面奖励仅发一次
        if (scene === 'ADD_TO_DESKTOP') return true;
        const time = Number(raw);
        return !!time && Date.now() - time < REVISIT_COOLDOWN_MS;
    },

    /** 查询平台资格，只查询不发奖 */
    query(callback?: (info: RevisitMissionInfo) => void): void {
        const platform = SDKContext.platform;
        const fn = platform?.getRevisitMissionReward;
        if (!platform || !fn) {
            callback?.({ canReceiveReward: false, rewardScene: '' });
            return;
        }
        fn.call(platform, (info) => callback?.(info || { canReceiveReward: false, rewardScene: '' }));
    },

    /**
     * 冷启动与每次回到前台调用：查询 → 服务端/本地幂等发奖 → 仅在本次新发放时上报到账。
     */
    check(callback?: (result: RevisitRewardResult) => void): void {
        if (checking) return;
        checking = true;

        const finish = (result: RevisitRewardResult) => {
            checking = false;
            if (result.status !== 'NONE') {
                EventTracker.trackEvent('sdk_revisit_reward', {
                    reward_scene: result.scene || '',
                    status: result.status,
                    source: result.source,
                });
            }
            callback?.(result);
        };

        const platform = SDKContext.platform;
        if (!platform) {
            finish({ scene: '', canReceive: false, status: 'NONE', granted: false, source: 'none' });
            return;
        }

        RevisitReward.query((info) => {
            if (!info.canReceiveReward || !info.rewardScene) {
                finish({
                    scene: info.rewardScene || '', canReceive: info.canReceiveReward,
                    status: 'NONE', granted: false, source: 'none',
                });
                return;
            }
            const scene = info.rewardScene;
            const api = SDKContext.endpoints.revisitRewardApi;
            if (!api) {
                grantLocally(scene, finish);
                return;
            }
            const config = SDKContext.getPlatformConfig();
            postJson(api, {
                app_id: config?.appId || '',
                open_id: platform.me()?.open_id || '',
                uid: platform.me()?.open_id || '',
                role_id: SDKContext.roleId,
                platform: platform.kind,
                reward_scene: scene,
                version: config?.versionName || '',
            }).then((reply) => {
                if (reply.status < 200 || reply.status >= 300) {
                    IvyLog.w(`revisit reward http ${reply.status}: ${reply.text}`);
                    finish({ scene, canReceive: true, status: 'FAILED', granted: false, source: 'none' });
                    return;
                }
                const status = parseStatus(reply.text);
                if (status === 'ALREADY_GRANTED') {
                    finish({ scene, canReceive: true, status, granted: false, source: 'server' });
                    return;
                }
                if (status === 'FAILED') {
                    IvyLog.w(`revisit reward rejected: ${reply.text}`);
                    finish({ scene, canReceive: true, status, granted: false, source: 'none' });
                    return;
                }
                // 仅本次新发放时通知客户端展示到账 Toast
                reportGranted(scene, 'server', finish);
            }).catch((e: any) => {
                IvyLog.w(`revisit reward failed: ${e?.message || e}`);
                finish({ scene, canReceive: true, status: 'FAILED', granted: false, source: 'none' });
            });
        });
    },

    /** 注册单一 onShow 监听并立即检查一次（TikTok 冷启动 + 每次回到前台） */
    start(callback?: (result: RevisitRewardResult) => void): void {
        if (callback) watchCallback = callback;
        if (watching) return;
        watching = true;
        SDKContext.platform?.onShow(() => {
            if (watchCallback) RevisitReward.check(watchCallback);
            else RevisitReward.check();
        });
        RevisitReward.check(callback);
    },
};

/** 未配置服务端接口：用本地记录模拟 14 天 / 仅一次 的幂等规则 */
function grantLocally(scene: RevisitRewardScene, finish: (result: RevisitRewardResult) => void): void {
    if (RevisitReward.isClaimed(scene)) {
        finish({ scene, canReceive: true, status: 'ALREADY_GRANTED', granted: false, source: 'local' });
        return;
    }
    SDKContext.platform?.setLocalString(storageKey(scene), String(Date.now()));
    reportGranted(scene, 'local', finish);
}

/** 调用平台到账上报；奖励已发放，上报失败也返回 GRANTED_NOW */
function reportGranted(scene: RevisitRewardScene, source: 'server' | 'local',
    finish: (result: RevisitRewardResult) => void): void {
    const done = () => finish({ scene, canReceive: true, status: 'GRANTED_NOW', granted: true, source });
    const platform = SDKContext.platform;
    const report = platform?.reportMissionRewardGranted;
    if (!platform || !report) {
        done();
        return;
    }
    report.call(platform, done);
}
