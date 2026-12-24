# 回到开元 · 洛阳理工学院开元校区 3D 校园漫游

**回到开元（Back to Kaiyuan）V1.0** 是一个纯前端、零后端的 3D 校园漫游网页：用 Three.js 程序化搭建洛阳理工学院开元校区的道路、楼宇、水系、操场与龙祥街，支持步行、骑行、驾车与航拍等出行方式，可在四季与多种天气之间切换，也可以走进图书馆、教学 A 楼与子衿餐厅的室内，或者打开校园地图规划路线、跟随推荐路线自动导览。

[![Version](https://img.shields.io/badge/version-V1.0-9a5964?style=flat-square)](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus)
[![Three.js](https://img.shields.io/badge/Three.js-0.179.1-111111?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-7.x-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/license-MIT-386e58?style=flat-square)](LICENSE)
[![Static](https://img.shields.io/badge/deploy-pure%20static-2f7d6b?style=flat-square)](#-快速开始)
[![Online](https://img.shields.io/badge/demo-online%20%F0%9F%9A%80-2ea44f?style=flat-square)](https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/)

> 🕹️ **在线体验 3D 校园**：<https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/>
> 🎬 **在线观看巡航视频**：<https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/media/cruise.mp4>

---

## 🎬 巡航演示视频

95 秒航拍巡航实拍（1280×672 · H.264 · 30 fps · 带声音），俯瞰图书馆、湖区、教学楼群、田径场与球场：

<p align="center">
  <a href="https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/media/cruise.mp4" title="点击在线播放巡航演示视频">
    <img src="docs/media/cruise-poster.jpg" alt="巡航演示视频封面 · 点击在线播放" width="100%">
  </a>
</p>

- ▶️ **在线观看（点击封面即可直接播放）**：<https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/media/cruise.mp4>
- ⬇️ 下载原片（约 18 MB，MP4 / H.264 + AAC）：[docs/media/cruise.mp4](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus/raw/main/docs/media/cruise.mp4)
- 🖼️ 视频封面：[docs/media/cruise-poster.jpg](docs/media/cruise-poster.jpg)
- 📄 仓库内文件页：[docs/media/cruise.mp4](docs/media/cruise.mp4)

> 视频托管在项目的在线演示站（GitHub Pages，`gh-pages` 分支）上，服务端返回 `video/mp4` 并支持 Range 分段加载，在浏览器中打开链接即可在线播放、拖动进度与全屏，无需下载。MP4 已做 `faststart` 处理，桌面与移动端浏览器均可直接观看。

---

## 📦 直接下载

| 资源 | 内容 | 大小 | 链接 |
| --- | --- | --- | --- |
| **在线体验（免下载）** | GitHub Pages 托管的完整 3D 校园 | — | **[🕹️ 打开在线版](https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/)** |
| **整个仓库（ZIP）** | 全部源码、素材、文档、构建产物与演示视频 | 约 24 MB | **[⬇️ LIT-Kaiyuan-Campus-main.zip](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus/archive/refs/heads/main.zip)** |
| 单文件离线版 | `Kaiyuan-V1.0.html`：所有脚本、样式、贴图、字体与声音都内嵌在一个 HTML 中，**双击即可离线漫游** | 约 2.6 MB | [下载 Kaiyuan-V1.0.html](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus/raw/main/Kaiyuan-V1.0.html) |
| 网页部署包 | `Kaiyuan-V1.0-web.zip`：`dist/` 目录的压缩包，解压后放到任意静态服务器即可上线 | 约 1.8 MB | [下载 Kaiyuan-V1.0-web.zip](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus/raw/main/Kaiyuan-V1.0-web.zip) |
| 巡航演示视频 | `docs/media/cruise.mp4` | 约 18 MB | [下载 cruise.mp4](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus/raw/main/docs/media/cruise.mp4) |

> 也可以使用 GitHub 页面右上角的 **Code → Download ZIP** 获取整仓压缩包，或执行：
> `git clone https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus.git`

---

## ✨ 项目简介

「回到开元」希望把开元校区的空间记忆装进一个浏览器标签页里：没有安装包、没有账号、没有后端数据库，打开网页就能从东大门走进校园，在九九广场与图书馆之间穿行，去龙祥街夜市转一圈，或者切换成航拍镜头从空中看遍四季与天气的变化。

- **纯静态、零依赖服务端**：构建产物只包含 HTML、JS、CSS、图片、字体与离线清单，可放在任何支持 HTTPS 的静态托管上。
- **程序化 3D 场景**：校园建筑、道路、桥梁、水系、操场与植被全部由代码与轻量素材实时搭建，不依赖动辄数十 MB 的外部模型。
- **两种体验节奏**：地面上是带导航、室内与交通方式的第一/第三人称漫游；空中是自由、环绕、俯拍与自动巡航四种航拍镜头。
- **可离线**：既可以在站内一键下载「离线校园」交给 Service Worker 缓存，也可以直接使用内嵌全部资源的单文件版 `Kaiyuan-V1.0.html`。
- **完整的界面与声音**：封面、HUD、小地图、路线规划、摄影模式、四季明信片与实时合成的原创背景音乐都在项目内实现。

---

## 🧭 功能特性

### 1. 校园漫游与出行方式
- 5 种出行方式：**步行、自行车、电动车、驾车、航拍**，可用数字键 `1`–`5` 或底部工具栏切换。
- 地面移动区分步行与车辆：步行可奔跑、跳跃；自行车 / 电动车 / 驾车各有不同的限速、加速与转向手感，并统一受建筑与不可通行区域约束；切换方式时若当前位置不可通行，会自动移到最近道路。
- 校园角色与视角：男生 / 女生两种形象，支持**第三人称**与**第一人称**切换（`V`）。

### 2. 航拍与巡航
- 4 种镜头：**自由飞行、环绕目标、俯拍、巡航**。
- **巡航**模式沿预设样条航线自动飞行，镜头始终对准图书馆、教学 A 楼、餐厅、田径场等地标，适合作为演示与导览。
- 航拍状态下实时显示高度与速度遥测，飞行范围限制在校园可飞区域内，靠近楼宇时会自动抬升越过屋顶。

### 3. 地图、路线规划与推荐路线
- 校园地图：查看兴趣点、拾取起点与终点，一键生成通行路线。
- 导航：地面引导箭头 + 小地图 + 目的地距离提示，支持**「自动带路」**（`R`）沿路线自动前进，手动移动即可接管。
- 6 条推荐路线（地图面板 → 推荐路线）：
  - **初见洛理**：东大门 → 九九广场 → 图书馆
  - **龙祥街夜市**：西门 → 龙祥街夜市 → 龙祥街
  - **上课路上**：琇苑一号公寓 → 实验 A 楼 → 教学 A 楼（电动车）
  - **湖畔漫步**：大明湖 → 大明桥 → 新月湖
  - **青春日常**：子衿餐厅 → 琇苑篮球场 → 东田径场
  - **云上开元**：图书馆 → 教学 A 楼 → 琇苑餐厅 → 东田径场（航拍巡航）

### 4. 室内场景
- 走近以下建筑的入口按 `F` 即可进入一层室内：
  - **图书馆**：自然科学书库（一）等区域，参考馆方平面示意图布置。
  - **教学 A 楼**：教室空间。
  - **子衿餐厅**：就餐区。

### 5. 四季、天气与时间
- 4 个季节：春日、夏日、秋日、冬日（植被、色调与光照随之变化）。
- 7 种天气：晴天、多云、阴天、小雨、大雨、雾天、降雪。
- 时间滑块（00:00–24:00）、自动昼夜循环开关，以及 5 组一键预设：春日清晨、盛夏午后、金秋黄昏、雨夜校园、初雪开元。

### 6. 其他体验
- **摄影模式**（`P`）：隐藏界面、缩放焦距、拍摄当前画面，并可生成「**四季明信片**」PNG 导出。
- **原创声音**：使用 Web Audio API 实时合成的八小节旋律与环境音，会随出行方式、室内外与速度变化；支持一键开关与音量调节。
- **画质分档**：流畅 / 标准 / 高清 / 极致四档，按设备性能默认选择，渲染分辨率与像素比自适应。
- **本地存档**：漫游位置、偏好设置保存在浏览器 `localStorage`，再次打开可「继续漫游」。
- **离线校园**：在 HTTPS 或 localhost 下，可从站点内下载全部资源到 Service Worker 缓存，断网后继续访问。
- **响应式界面**：桌面端键鼠 + 移动端虚拟摇杆与触控按钮。

---

## 🎮 操作说明

| 按键 / 操作 | 功能 |
| --- | --- |
| `W` `A` `S` `D` / 方向键 | 移动、驾驶或飞行 |
| 鼠标 / 触屏拖动画面 | 转动视角 |
| `Shift` | 奔跑 / 加速（航拍为加速飞行） |
| `空格` | 跳跃（步行）/ 刹车（车辆） |
| `Q` / `E` | 航拍下降 / 上升 |
| `1` – `5` | 切换出行方式：步行 / 自行车 / 电动车 / 驾车 / 航拍 |
| `V` | 切换第一 / 第三人称；航拍下切换俯拍 |
| `F` | 上车、下车，或进出建筑 |
| `R` | 开启 / 暂停「自动带路」 |
| `M` | 打开 / 关闭校园地图 |
| `O` | 环境设置（季节、天气、时间） |
| `P` | 进入 / 退出摄影模式 |
| `H` | 隐藏 / 显示界面 |
| `Esc` | 关闭面板 / 打开设置 |

> 手机端：左下摇杆移动，右侧按钮负责跳跃/刹车与升降。

---

## 🚀 快速开始

### 方式一：不装任何环境，直接体验
1. 下载 [Kaiyuan-V1.0.html](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus/raw/main/Kaiyuan-V1.0.html)；
2. 双击用 Chrome / Edge / Firefox 等现代浏览器打开，即可离线漫游。

### 方式二：在线访问或自行部署网页版
- **在线版**：<https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/>。由仓库的 `gh-pages` 分支（`dist/` 构建产物 + `media/` 演示视频）通过 GitHub Pages 发布，巡航视频也托管在同一站点：<https://george-evans-lab.github.io/LIT-Kaiyuan-Campus/media/cruise.mp4>。
- **自行部署**：
  1. 下载 [Kaiyuan-V1.0-web.zip](https://github.com/George-Evans-lab/LIT-Kaiyuan-Campus/raw/main/Kaiyuan-V1.0-web.zip) 并解压（内容即 `dist/` 目录），或直接使用仓库内的 `dist/`；
  2. 将文件放到任意静态托管（Nginx、对象存储、GitHub Pages、Vercel、Netlify 等）；
  3. 通过 **HTTPS** 访问站点即可完整体验（含「离线校园」下载）。本地预览可用 `npx serve dist` 或 `python -m http.server`。

> 注意：`dist/index.html` 使用 ES Module，直接以 `file://` 双击会被浏览器模块跨域策略拦截；需要单文件离线体验请使用方式一的 `Kaiyuan-V1.0.html`。

### 方式三：本地开发

环境要求：Node.js ≥ 20.19（或 ≥ 22.12），推荐使用 pnpm（仓库内含 `pnpm-lock.yaml`）。

```bash
pnpm install        # 安装依赖（也可使用 npm install）
pnpm dev            # 启动开发服务器（默认 http://127.0.0.1:5173）
pnpm build          # 构建 dist/，并生成离线清单 dist/offline-files.json 与 dist/sw.js
pnpm preview        # 预览构建产物
pnpm standalone     # 重新生成单文件离线版 Kaiyuan-V1.0.html
node scripts/check-campus.mjs   # 可选：运行场景几何、命名、镜头与南门建模自检
```

> 浏览器需支持 **WebGL 2** 并开启硬件加速；若设备不支持，页面会给出提示并保留地图入口。

---

## 🧱 技术栈

| 层次 | 选型 | 说明 |
| --- | --- | --- |
| 3D 渲染 | [Three.js](https://threejs.org/) 0.179.1 | WebGL 2 实时渲染；程序化几何、实例化网格、方向光阴影与自定义材质 |
| 构建工具 | [Vite](https://vite.dev/) 7 + pnpm | 开发服务器、产物构建、`three` 单独分包 |
| 图标 | [Lucide](https://lucide.dev/) 0.539.0 | 界面与 HUD 图标 |
| 交互 | 原生 DOM + Pointer Events | 键鼠、触控摇杆、按钮长按统一为同一份输入采样 |
| 声音 | Web Audio API | 原创旋律与环境音实时合成，无外部音频文件 |
| 地图/小地图 | Canvas 2D | 校园平面图、路线、导航箭头与实时定位 |
| 离线 | Service Worker + Cache API | 构建期生成资源清单，支持一键缓存与离线访问 |
| 存档 | localStorage | 漫游位置、视角与偏好设置 |
| 自检 | Node.js + `playwright-core`（开发依赖） | 场景几何与镜头断言、页面验证 |

整个项目**没有后端、没有数据库、没有第三方统计或在线接口**，除首次加载静态资源外不产生任何网络请求。

---

## 📁 目录结构

```text
.
├─ index.html                  # 页面骨架：首页、3D 视口、弹窗、加载层、HUD 挂载点
├─ src/
│  ├─ main.js                  # 入口：首页/面板/流程调度、设置项与本地存档
│  ├─ game.js                  # 游戏主循环、场景切换、渲染管线与交互动作
│  ├─ world.js                 # 场景装配；world-*.js 分别负责楼宇、地面、南北片区、街景与细节
│  ├─ atlas.js                 # 校园数据：建筑、道路、兴趣点、室内入口与可通行区域
│  ├─ gates.js / street.js     # 校门、龙祥街商业街等特色节点建模
│  ├─ atmosphere.js            # 天空、昼夜、四季、天气与光照
│  ├─ flight.js                # 航拍飞行与 自由/环绕/俯拍/巡航 四类镜头
│  ├─ controls.js              # 键鼠、触控与摇杆输入
│  ├─ movement.js / navigation.js / path.js / guidance.js   # 地面移动、寻路、自动带路与地面指引
│  ├─ map.js / map-draw.js / minimap.js                     # 校园地图、路线规划面板、小地图
│  ├─ interior.js              # 图书馆、教学 A 楼、子衿餐厅室内场景
│  ├─ actors.js                # 行人、车辆等动态角色
│  ├─ trips.js                 # 出行方式、推荐路线、季节天气与预设
│  ├─ audio.js                 # 实时合成的原创旋律与环境音
│  ├─ photo.js                 # 摄影模式与四季明信片导出
│  ├─ hud.js / cover.js / icons.js / asset.js / offline.js  # HUD、封面全景、图标、资源路径、离线缓存
│  └─ *.css                    # 基础、HUD、面板、地图样式
├─ public/                     # 静态素材：校徽、封面、门楼裁切图、字体与许可文本
├─ scripts/
│  ├─ offline-sw.js            # Service Worker：离线缓存与请求拦截
│  ├─ offline.mjs              # 构建后生成 dist/offline-files.json 与 dist/sw.js
│  ├─ standalone.mjs           # 内嵌全部资源，生成单文件离线版 Kaiyuan-V1.0.html
│  └─ check-campus.mjs         # 几何、命名、航拍镜头与南门建模自检
├─ dist/                       # 构建产物：可直接部署的静态站点
├─ docs/
│  ├─ campus-references.md     # 场景还原的参考资料与现场记录
│  └─ media/                   # cruise.mp4（巡航演示视频）与 cruise-poster.jpg（封面）
├─ gh-pages（远端分支）         # 在线演示站：dist/ 构建产物 + media/ 视频，由 GitHub Pages 托管
├─ Kaiyuan-V1.0.html           # 单文件离线版（约 2.6 MB）
├─ Kaiyuan-V1.0-web.zip        # 网页部署包（dist/ 的压缩包）
├─ package.json / pnpm-lock.yaml / pnpm-workspace.yaml
├─ vite.config.js
├─ LICENSE                     # MIT License
└─ README.md
```

---

## 🗺️ 场景与还原说明

- 道路与楼宇的大体布局、建筑命名参照洛阳理工学院官方发布的[校区示意图](https://www.lit.edu.cn/xxgk/xqsyt.htm)与公开航拍影像；图书馆一层参考馆方[楼层平面示意图](https://www.lit.edu.cn/tsg/info/1273/14008.htm)。
- 东门、南门、北门、龙祥街商业街等节点结合公开报道、校方公告与实景资料做了风格化还原；南门的匾额与屋脊徽饰裁切自项目方提供的南门实景照片。
- 更完整的参考来源记录见 [`docs/campus-references.md`](docs/campus-references.md)。
- 校园为虚拟场景，**建筑细节、距离、交通规则、教室与餐厅内景均为简化或虚构**，仅用于漫游体验，实地出行请以校内现行标识为准。
- 本项目为个人作品，与洛阳理工学院及其下属单位无关，未获校方授权或背书。

---

## 📜 许可与致谢

- 项目代码以 [MIT License](LICENSE) 开源。
- 校名、校徽、校方网站影像归原权利人所有；Unsplash 影像遵循 [Unsplash License](https://unsplash.com/license)；随项目分发的字体（Zhi Mang Xing、Cinzel）遵循 SIL Open Font License 1.1；Three.js（MIT）、Lucide（ISC）遵循各自开源许可。
- 完整素材来源、版权归属与许可证全文见 [`public/credits.txt`](public/credits.txt)、[`public/OFL-ink.txt`](public/OFL-ink.txt) 与 [`public/OFL-cinzel.txt`](public/OFL-cinzel.txt)。使用或再发布本项目中的第三方素材前，请先确认原权利人的授权范围。

---

<p align="center"><sub>回到开元 · Back to Kaiyuan · V1.0 · 愿每一次打开，都像回到当年下课后的那条路。</sub></p>
