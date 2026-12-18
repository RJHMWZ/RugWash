# Rug Wash · TikTok 原生小游戏

在 LayaAir 点击「构建抖音小游戏｜试玩广告」，完成后在 DevTool 选择 `release/bytedancegame`，根目录含 `game.js`、`game.json`、`project.config.json`、`art` 和 `sfx`。提交文件是 `release/RugWash-TT.zip`。不包含 HTML、编辑器、测试、源码映射或调试面板入口。

## 构建

在项目根目录运行。需要 Node.js 22.12 或更高版本、Chrome 和 TikTok 的 `@ttmg/cli`。首次安装或依赖更新后运行 `npm ci --prefix tt`。

```powershell
npm --prefix tt run build
npm --prefix tt run check
npm --prefix tt test
```

- `assets/RugWashTTBuild.ts` 仅在 LayaAir 的 `bytedancegame` 任务中执行，自动调用 `tt/build.cjs`，保留 IDE 的平台配置。编辑器日志应出现 `Native TT build` 和最终字节数。无需修改纹理复选框或额外运行打包命令。
- 构建同步生成 `release/tt` 与提交用 ZIP。仅导入一个小游戏目录，避免将整个 `release` 连同备份和预览一起导入。
- 用 `node tt/test.cjs ../release/bytedancegame` 直接校验编辑器产物，逐一检查原图字节、包体和游戏流程。
- 需要调试按钮时运行 `npm --prefix tt run debug`，输出到 `release/tt-debug` 和 `release/RugWash-TT-debug.zip`。调试包可重置存档，不要提交调试包。
- 主包原始文件总和超过 4 MiB 时构建会中止。使用 `ttmg check --ai --fail-on warning` 检查输出目录。构建和测试不会上传或登录。

## 单文件 HTML

运行 `npm --prefix tt run html` 生成 `release/RugWash.html`，可单独复制并在浏览器离线打开。此版本复用关卡、原图、界面、动画与合成音效。调试入口默认显示在主界面左下角和关卡界面右侧中部。

HTML 版的道具用完后点击加号免费补充，复活无需广告。存档仅保存在当前浏览器中，移动或重命名文件后可能无法读取原来的存档。这个命令不写入 TT 发布目录。

## 实现与验证

`main.js` 用 TT 画布绘制界面、转发触摸、上报首次可交互，读取系统安全区。编辑器与原生端共享 `src/rug-wash` 的关卡、棋盘、道具、清洗渲染、存档和奖励逻辑。TT 版单独绘制面板和排行榜。原生端使用平台本地存储，与浏览器或其他设备不共享存档。

构建只复制当前 40 关使用的 13 张原图，保留原始格式和分辨率。旧地毯和旧地板备用图仍留在源项目。TT 原生入口无需 Laya 运行库与编辑器默认 UI。原 SVG 图标和合成音效由 Chrome 烘焙为 WebP 与 MP3，缓存放在 `temp`，修改界面、音效或构建脚本后自动重新生成。运行阶段使用 TT 的 Canvas 2D、图片和音频 API。音效保持最多 7 路，游戏退到后台会静音并停止请求新帧。

`test.cjs` 用隔离的 TT 接口模拟环境执行打包后的代码，检查触摸、后台暂停、喷水、结算、存档恢复、无空间和复活。测试会解码成品 MP3，检查 120 毫秒窗口的加权响度差、峰值余量和叠加时的音量控制。响度调整在构建时完成，手机端只对同时触发的音效做轻微衰减，未测手机扬声器。真机预览时检查冷启动、低端机长时间游玩、音频、广告回调与刘海屏适配。正式广告位仍需在 `src/rug-wash/rewarded.js` 中配置。平台登录及服务端账号不在此次优化范围内。

[官方包体规则](https://developers.tiktok.com/docs/en/mini-games-manage-packages-and-assets) · [启动优化和可交互上报](https://developers.tiktok.com/docs/en/mini-games-optimize-startup)
