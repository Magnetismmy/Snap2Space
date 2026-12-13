<div align="center">

<img src="public/logo.svg" width="58" alt="Snap2Space">

# Snap2Space

**先走进店里，再决定怎么装。**<br>
**Walk through your next space before you build it.**

[中文介绍](#中文介绍) · [English](#english) · [快速启动 / Quick start](#quick-start) · [Agent Skill](skills/snap2space/SKILL.md) · [SceneJSON](docs/scene.schema.json)

![Version](https://img.shields.io/badge/version-0.1.0-f26b32) ![Engine](https://img.shields.io/badge/3D-Three.js-242724) ![Workflow](https://img.shields.io/badge/workflow-local--first-58785b)

</div>

![Snap2Space 实际编辑界面 · The salon demo running in Snap2Space](docs/screenshots/studio.png)

## 中文介绍

**门口放前台会不会挡路？三把理发椅之间够不够宽？** 在 Snap2Space 里摆好家具，切到漫游视角，从顾客的高度看一遍。复制一份方案，把等候区从窗边挪到入口，马上就能比较两种布局。

Snap2Space 是一款轻量级 Web 室内建模与软装预演工具。为小店主、空间设计师、装修团队和想自己试装的业主打造。首版内置一间 48 m² 的理发工作室，打开就能改。**手动建模无需账号、模型 API Key 或大型模型包。**

| 从一张平面图开始 | 以顾客的视角走一遍 |
| --- | --- |
| ![平面布局](docs/screenshots/plan.png) | ![第一人称漫游](docs/screenshots/walk.png) |
| 拖动墙面、顶点和家具，检查布局。 | WASD 或方向键移动，拖动环视。手机端可使用屏幕方向键。 |

### 试一次真实的改店流程

1. **建空间。** 点击左上角项目名，新建矩形或 L 型房间。进入平面图调整轮廓，选墙加门窗。知道一面墙的实测长度，就能校准整个方案的比例。
2. **试摆家具。** 从 21 个内置组件中选择理发椅、镜台、前台、展示架、沙发或绿植。拖动落位，旋转、缩放、替换，锁定满意的对象。也可导入本地 GLB 或资源内嵌的 glTF。
3. **换个风格。** 复制方案 A，用橡木、微水泥或色卡试搭方案 B。选中墙面，从现场照片拖选四角，矫正透视后贴回墙上。
4. **带客户看。** 从鸟瞰切到第一人称，导出当前视角的高清 PNG。清单可以导出 CSV，附地面、扣除门窗后的净墙面积和家具数量。

### 用自己的视觉 Agent 建房

网页不调用模型服务。你可以将照片、标注户型图、草图和风格参考图分房间导入，再让具备视觉和文件读写能力的外部 Agent 估算轮廓、开口、材质与家具位置。

1. 点击 **导入素材**，为图片选择类型，填写需求。在 **修改意见** 中保存后续建议。
2. 将工程关联到本机空目录，或导出完整 ZIP 并解压。把该目录作为 Agent 工作区，发送以下指令。

> 请阅读 skills/snap2space/SKILL.md，查看当前房间的所有素材和待处理意见。保留锁定对象，估算缺失尺寸，生成候选方案，并说明哪些尺寸建议实测。

3. 在 **修改意见 → 读取 Agent 提案** 中查看候选场景。目录模式也需要手动读取。确认后应用，或放弃并保留原方案。旧修订的提案会被拒绝。

浏览器仅处理本地项目。外部 Agent 是否上传素材、如何收费，由你选用的工具及配置决定。请在交给 Agent 前检查图片中的个人信息。

<a id="quick-start"></a>
## Quick start

使用 Node.js 22.18+ 或 24 LTS 和 npm。推荐桌面 Chrome / Edge，需 WebGL 2。<br>
Use Node.js 22.18+ or 24 LTS with npm. Desktop Chrome or Edge with WebGL 2 is recommended.

```bash
git clone https://github.com/Magnetismmy/Snap2Space.git
cd Snap2Space
npm ci
npm run dev
```

打开 / Open **[http://127.0.0.1:5180](http://127.0.0.1:5180)**, or use the URL printed by Vite.

| Command | 用途 / Purpose |
| --- | --- |
| `npm run build` | 类型检查与静态构建 / Type-check and build the static site in `dist/` |
| `npm run preview` | 预览生产构建 / Preview the production build |
| `npm test` | 几何和协议测试 / Geometry and schema tests |
| `npm run test:ui` | 本机需启动开发服务器和安装 Chrome / Browser checks with Chrome and the dev server running on port 5180 |

**手机游览**　将 `dist/` 放到可访问的静态站点，或在可信局域网中运行 `npm run preview -- --host 0.0.0.0` 并打开终端显示的 Network 地址。手机与电脑的草稿独立，使用 ZIP 传递方案。仅在可信网络中开启局域网预览，结束后按 Ctrl+C。

**保存提示**　浏览器会自动保存最近工程的草稿。切换设备或清理浏览器数据前请导出完整 ZIP。独立 JSON 仅保存素材路径。目录模式需要支持 File System Access 的浏览器和安全上下文，重新打开网页后可以从项目菜单重新打开目录。

## English

Imagine showing a client two layouts while you are still discussing the brief. **Snap2Space** lets you move the reception desk, swap a sofa for a pair of chairs, and walk in from the entrance to see what changed. Start with the built-in 48 m² salon or shape a room of your own. The editor runs in a browser with no account, API key, or external asset pack required.

### Design a space you can walk through

- **Sketch the shell.** Start with a rectangle or an L-shaped room. Drag vertices and walls, cut doors and windows, and calibrate the layout with one measured length.
- **Furnish in 3D.** Place, rotate, resize, replace and lock objects from 21 built-in presets. Import a GLB or a self-contained glTF when you have a product model.
- **Try the actual finish.** Apply a material swatch or mark four corners on a wall photo to correct perspective and use it as a texture.
- **Compare and present.** Duplicate a variant, switch between floor plan, orbit and first-person views, then export a high-resolution PNG and CSV takeoff with net wall area, floor area and furniture counts.

The current interface is in Chinese. Click the project name to manage rooms. Use **平面图** for plan editing, **3D 鸟瞰** to orbit, and **漫游** to walk with WASD, arrow keys or touch controls. Drag to look around. **导出** opens the export menu.

### Bring your own visual agent

Add photos, sketches, plans and style references under **导入素材**. Leave feedback under **修改意见**. Save the project to an empty folder, or export and unpack the ZIP. Open that folder with a vision-capable agent that can read and write files.

> Read skills/snap2space/SKILL.md. Review all room references and pending feedback. Preserve locked objects, estimate missing dimensions and write a proposal. Flag the measurements I should verify on site.

Use **修改意见 → 读取 Agent 提案** to preview the result. Accept or discard the proposal. The editor checks revision numbers and protects locked objects. The web app makes no model requests. Your agent's privacy settings and usage charges apply separately.

### Files, deployment and scope

- Browser drafts are local to the current browser and origin. Back up the full ZIP before clearing storage or moving between devices. Standalone SceneJSON references assets by path.
- Deploy `dist/` to a static host. For a phone walkthrough on a trusted LAN, run `npm run preview -- --host 0.0.0.0` after building, open the Network URL, then import the ZIP. Stop the server with Ctrl+C when done.
- Each room is independent. Shared walls across rooms, continuous multi-room walkthroughs, survey-grade reconstruction and construction drawings are outside this release. Dimensions inferred from images need on-site verification.

### 技术与协议 / Inside the project

Preact · TypeScript · Three.js · SVG · IndexedDB · Vite

[Architecture](docs/architecture.md) · [Schema](docs/scene.schema.json) · [Example](docs/salon.json) · [Agent instructions](skills/snap2space/SKILL.md) · [Sculta model recipes](models/README.md)

Some bundled assets were generated with [Sculta](https://github.com/wrong-nebula/sculta). Its CLI is optional and only needed to rebuild those assets. The runtime also includes procedural furniture and textures.

**使用边界**　首版按独立房间编辑，暂不支持跨房间共墙及连续漫游。图片推理和面积清单用于方案沟通，施工和采购前请现场复尺。
