# ayn · Je t'aime tant

个人纪念站点。首页是一道口令门：**输入名字 → 名字化作星尘大字 → 化蝶飞走 → 进入完整页面**。

## 打开

双击 `index.html` 即可，或起一个静态服务：

```
python -m http.server 8123
```

口令按 SHA-256 摘要校验，源码里没有明文。`crypto.subtle` 只在 https / localhost 下可用，`file://` 和 `http://192.168.x.x` 会自动走 `js/app.js` 里的纯 JS 实现，所以手机直接开文件也能解锁。

## 解锁过场（约 18.3 秒）

能取到 WebGL 就播 Three.js 粒子蝶（桌面、手机同一套，透明叠在页面上）。生成期间**翅膀不扇动**：等翅面、翅脉、轮廓都长齐了才起振、起飞。

| 时间 | 画面 |
| --- | --- |
| 0 – 3.2 s | 星尘汇聚成粒子名字，停留呼吸 |
| 3.2 – 5.5 s | 粒子炸开飞向翅位，蝴蝶萌发 |
| 5.5 – 8.6 s | 翅面由翅根向外填满，身体与触角亮起 |
| 8.0 – 9.4 s | 翅脉与轮廓边缘逐层描出（蝶仍静止） |
| 9.4 – 9.9 s | 成形后轻轻一振翅 |
| 9.9 – 14.6 s | 起飞绕飞，画面尺寸只涨不缩 |
| 14.6 – 18.3 s | 抬头爬升，边飞边逐层散成星尘，散尽的同时页面展开 |

取不到 WebGL（老浏览器、被策略关掉）就**不放动画**，也不下载 Three.js，口令正确后直接展开页面。当前状态见 `window.__butterflyEngine`（`'3d'` 或 `'none'`）。渲染缓冲跟随视口比例，桌面长边 2560、手机 1440 且像素比封顶 1.5。

## 文件

- `index.html` / `love.html` — 首页与心形页
- `css/style.css` — 样式
- `js/data.js` — 文案、时间线、口令摘要
- `js/app.js` — 首页逻辑：口令、打字、年份切换、过场接线
- `js/fx.js` — 氛围特效：流星、心形绽放、心电、心跳拼图
- `js/butterfly3d.js` — 粒子蝶过场（时间轴常量在文件顶部）
- `js/butterfly-stage.js` — 可用性判定与统一入口，不支持则返回 `null`
- `images/fixated.jpg` — 首页背景
- `vendor/three.min.js` — Three.js r160

## 致谢与许可

本项目代码以 [MIT](LICENSE) 协议开源。粒子蝶移植自开源项目 [cjhgit/mengdie](https://github.com/cjhgit/mengdie)；Three.js r160（MIT）。完整署名与第三方授权文本见 [`LICENSES.md`](LICENSES.md)。
