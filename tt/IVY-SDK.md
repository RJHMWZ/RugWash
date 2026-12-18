# Rug Wash 的 TT 接入

项目使用公司提供的 LayaAir Ivy SDK。设置面板在 `src/editor`，入口是 `src/ivy-sdk/sdk/IvySdk.ts`，引力库在 `assets/libs`。TT 只加载 `gravityengine.mg.layats.min.js`。广告的预加载、播放回调、后台刷新埋点和 Gravity 初始化前的事件缓存参考了 ArrowTones。

## 发布前填写

在 LayaAir 的「项目设置 → Ivy SDK」中选择 TikTok（TT），保持渠道为 `TT`。配置保存在 `settings/plugin-IvySdkSettings.json`。如果首次导入后面板未出现，重新打开项目。

| 位置 | 填写内容 |
| --- | --- |
| Ivy SDK → TT → appId | 公司为 Rug Wash 分配的 Ivy 应用 ID |
| Ivy SDK → TT → packageName | Rug Wash 的正式包名 |
| Ivy SDK → TT → gravityAccessToken | 本游戏的 Gravity Access Token |
| Ivy SDK → TT → rewardedAds | 保留标签 `rugwash_video`，填写本游戏的激励视频广告位 ID |
| Ivy SDK → TT → 版本信息 | 核对版本名和版本码，初始值为 1.0.0 和 1 |
| 构建发布 → 字节跳动小游戏 | 单独填写 TT 平台 App ID，对应 `settings/BuildSettings.json` 的 `bytedancegame.appid` |

发布前请和公司确认登录验证域名。公司 SDK 和参考项目的 TikTok 登录及刷新接口都读取 `endpoints.verifyTestHost`，默认使用 `verifytest.ivymobile.com`。若正式环境指定其他地址，在 Ivy SDK 的服务端地址里更新此项。

TT 使用自定义原生构建。保存设置后，重新执行 LayaAir 字节跳动构建或运行 `npm --prefix tt run verify`。构建会从项目设置读取参数，生成 `release/tt` 和 `release/RugWash-TT.zip`。缺项会输出 `TT setup incomplete`。Ivy 应用 ID 或包名为空时，游戏可试玩，SDK 不会登录或投放广告。未配置复活广告时沿用免费复活，未配置道具广告时无法通过广告补充道具。独立 HTML 和编辑器预览不连接正式 SDK。

## 事件和奖励

| 事件 | 参数或触发时机 |
| --- | --- |
| `round_start` | 进入关卡，传入 `level_1` 这样的 `level` 值。暂停恢复和复活不重复开局 |
| `ingame_restart` | 暂停面板重新开始，随后上报新一局 |
| `round_fail`、`round_pass` | 出现失败面板、完成关卡时上报同一关卡标识 |
| `reward_shown` | 广告展示成功后，按 `ad_reward_type` 区分 `hint`、`rotate`、`refresh`、`undo`、`cross_wash`、`revive` |

默认共用一个视频广告位。需要拆分时，可以添加与用途同名的标签，也可以用 `booster_refill` 统一覆盖五种道具。优先级从高到低为用途、道具通用、`rugwash_video`。SDK 还会上报广告展示、失败和关闭事件。中途退出、加载失败和重复关闭均不会额外发放奖励。

## 验证

`node tt/test.cjs` 使用模拟 TT 接口和内存中的虚拟参数测试，拦截外部网络请求。正式参数填好后仍需用 TT 真机核对登录、广告展示和跳过、完整观看发奖，以及 Ivy 与 Gravity 后台的关卡和广告事件归属。
