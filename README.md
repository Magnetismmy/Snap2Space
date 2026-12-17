<div align="center">

<img src="public/logo.svg" width="58" alt="Snap2Space">

# Snap2Space

**先走进店里，再决定怎么装。**<br>
**Walk through your next space before you build it.**

[中文介绍](#中文介绍) · [English](#english) · [快速启动 / Quick start](#quick-start) · [Agent Skill](skills/snap2space/SKILL.md) · [SceneJSON](docs/scene.schema.json)

![Version](https://img.shields.io/badge/version-0.1.0-f26b32) ![Engine](https://img.shields.io/badge/3D-Three.js-242724) ![Workflow](https://img.shields.io/badge/workflow-local--first-58785b)

</div>

| 云庭 · Hotel lobby | 深焙 · Coffee house |
| --- | --- |
| ![Ring chandelier and stone reception desk](public/samples/hotel.webp) | ![Walnut counter and pendants](public/samples/cafe.webp) |
| **留白 · Contemporary gallery** | **木序 · Salon** |
| ![Sculpture and daylight](public/samples/gallery.webp) | ![Salon mirrors and chairs](public/samples/salon.webp) |

*高画质漫游实拍 · Captured in the browser with high quality enabled.*

## 中文介绍

**门口放前台会不会挡路？三把理发椅之间够不够宽？** 在 Snap2Space 里摆好家具，切到漫游视角，从顾客的高度看一遍。复制一份方案，把等候区从窗边挪到入口，马上就能比较两种布局。

Snap2Space 是一款轻量级 Web 室内建模与软装预演工具。为小店主、空间设计师、装修团队和想自己试装的业主打造。在酒店大堂、街角咖啡馆、当代艺廊与理发工作室中选择一间，点击「复制后编辑」即可试装。样板方案 A 保持只读。**手动建模无需账号、模型 API Key 或大型模型包。**

| 从一张平面图开始 | 以顾客的视角走一遍 |
| --- | --- |
| ![平面布局](docs/screenshots/plan.png) | ![第一人称漫游](docs/screenshots/walk.png) |
| 拖动墙面、顶点和家具，检查布局。 | WASD 或方向键移动，拖动环视。手机端可使用屏幕方向键。 |

### 已经有 JSON？直接打开场景

点击顶部 **导入场景**，选择文件、拖放文件或点 **粘贴 JSON 文本 → 识别并导入**。也可以把一个 JSON 文件直接拖到画布上。

- **完整 SceneJSON** 会添加为新房间，保留原方案。
- **Agent 提案** 会在原方案中预览，点「接受提案」后生效。关联目录后可直接读取最新提案。
- **完整 ZIP** 会切换工程，请先备份当前草稿。`project.json` 是索引，请通过项目菜单打开它所在的目录。

### 最近更新

| 想解决的问题 | 在工作台里试一试 |
| --- | --- |
| 吧台设备和木家具看起来真实吗？ | 打开「深焙」，近看双头咖啡机的拉丝钢板、压力表和蒸汽管。桌椅与展示架改用直边板件，瓶身、瓶颈和瓶盖分开建模。 |
| 小房间还能放下餐桌吗？ | 添加家具时先按原尺寸试放，再尝试旋转 90°。空间不足时等比缩小并提示比例。自动摆放避开门前预留区，仍无空位会提示。 |
| 开门会碰到柜子吗？ | 在平面图检查开门扇区和通道，红色表示冲突。切到漫游，点门查看开合。 |
| 怎样保留客户确认的布局？ | 点击顶部「锁定场景」。锁定随方案保存，仍可游览、截图和临时试光。点击「已锁定」解锁，或直接复制出可编辑的新方案。 |
| 大堂和展厅连起来是什么效果？ | 在「拼接」里载入大堂和艺廊，进入整体预览，打开高画质观察接触阴影和间接光。 |

| 双头咖啡机 · Espresso machine | 展示架 · Display shelf | 餐桌 · Dining table | 餐椅 · Dining chair |
| --- | --- | --- | --- |
| ![双头咖啡机](public/thumbs/espresso.webp) | ![展示架](public/thumbs/shelf.webp) | ![餐桌](public/thumbs/table.webp) | ![餐椅](public/thumbs/chair.webp) |

**锁定与备份**　对象锁只保护选中的家具、墙或门窗。场景锁保护当前房间的当前方案，其他方案仍可编辑。自动保存继续运行。要保留一份独立备份，请导出完整 ZIP。智能缩放后的家具尺寸用于试摆，购买前请对照商品规格。

### 试一次真实的改店流程

1. **建空间。** 点击左上角项目名，新建矩形或 L 型房间。进入平面图调整轮廓，选墙加门窗。知道一面墙的实测长度，就能校准整个方案的比例。
2. **试摆家具。** 从 41 个内置组件中选择理发椅、镜台、前台、展示架、沙发或绿植。拖动落位，旋转、缩放、替换，锁定满意的对象。也可导入本地 GLB 或资源内嵌的 glTF。
3. **换个风格。** 复制方案 A，用橡木、微水泥或色卡试搭方案 B。选中墙面，从现场照片拖选四角，矫正透视后贴回墙上。
4. **带客户看。** 从鸟瞰切到第一人称，导出当前视角的高清 PNG。清单可以导出 CSV，附地面、扣除门窗后的净墙面积和家具数量。

### 先留出开门空间

选墙点 **加门**，或从右侧 **门与通道** 选中已有门。支持单开、双开、双轨推拉、卷帘和仅门洞。平开门可指定铰链位置和内外开，推拉门可向左或向右收拢，卷帘门按开启百分比上卷。漫游中点门切换开关。平面图中的扇形按完全开启的 90° 保留，虚线框表示室内通道（默认 0.6 米，可调）。家具自动落位会避开两者，手动摆放允许覆盖并标红。外开时请自行核对门外的净空。漫游不受门扇阻挡，净空提示用于布置参考。

### 从大堂走进艺廊

点 **拼接 → 载入大堂＋艺廊 → 整体预览 → 漫游**。从大堂中央按 S 后退经过门洞，即可进入艺廊。也可以在拼接面板加入自己项目里的独立房间，拖动、旋转、切换方案，选择两端的门后点 **对接门洞**。绿色圆点代表连通。用完整 ZIP 转移拼接布局。

**高画质** 可在鸟瞰和漫游中切换。它结合深度遮蔽、接触阴影和单次屏幕空间间接光。效果取决于画面中的可见物体与设备性能，低功耗设备可随时关掉。

### 看材质随光线变化

鸟瞰或漫游时点 **光照**。可在自然日光、暖光客厅、商铺中性光、明亮工作灯、夜间氛围之间切换，再调整日光、室内灯、色温和曝光。可编辑方案会保存光照设置。只读样板和已锁定场景中的调光仅供预览。木材、织物、皮革和石材的颜色变化与凹凸由浏览器生成。灯光用于视觉比较，不能替代实测色样或照度计算。

### 用自己的视觉 Agent 建房

网页不调用模型服务。你可以将照片、标注户型图、草图和风格参考图分房间导入，再让具备视觉和文件读写能力的外部 Agent 估算轮廓、开口、材质与家具位置。

1. 点击 **导入素材**，为图片选择类型，填写需求。在 **修改意见** 中保存后续建议。
2. 点击左上角房间名 → **选择工程目录**。含 project.json 的目录自动打开，选空目录后可选择「新建空白工程」或「另存当前工程」，取消不会写入。绑定后约每 3 秒及切回窗口时检查工程、已引用图片与当前方案提案。把新照片放进工程的 inbox，在「导入素材 → 目录图片」中确认导入。编辑和磁盘同时变化时会暂停同步，先导出 ZIP 保留草稿。重开浏览器若权限过期，点项目菜单中的「重新连接」。也可导出完整 ZIP 并解压。
3. 在项目菜单的 Agent 提案中复制带房间 ID 的指令。使用本机 Vite 启动时，源码目录的 `node tools/current-project.mjs` 检查最近登记的同步目标。默认尝试用户主目录下 Snap2Space-Private 内的同名子目录、源码目录及建模测试下的同名子目录。其他位置请在「Agent 定位」粘贴一次绝对路径。本机登记使用已忽略的 snap2space-current.local，仅包含路径提示、当前方案标识和时间。静态站可复制指令并手动指定目录。

> 请读 skills/snap2space/SKILL.md，先检查当前方案是否锁定。若可编辑，请查看全部素材和待处理意见，保留锁定对象，核对门前净空和家具尺寸，生成候选提案。标明估算尺寸、缩放过的家具和需要复尺的位置。

建模、门窗、家具和提案校验是主文件中的必读内容。普通单房任务只需一份操作说明。全景切分、多房间拼接和自定义配方各有一份专项指南，目录工程和 ZIP 均附带。

4. 在 **修改意见 → 读取 Agent 提案** 中查看候选场景。绑定目录后会自动列出匹配当前版本的提案，解压 ZIP 的用户选择「手动导入提案 JSON」。确认后应用或放弃。锁定、解锁或继续编辑会改变修订号，旧提案需基于最新方案重新生成。

**分层推演**　「拼接」中按楼层检查门洞。漫游进入标记的楼梯平台后，可用「上楼」或「下楼」到达相邻平台。层间切换使用起点跳转。运行 `node skills/snap2space/scripts/validate.mjs --layout` 检查工程中的连接与独立区域。

**批量和标注**　项目菜单可将当前方案复制为独立房间。上传前选「加入当前房间」或「一图一间」，再选普通或全景。「一图一间」和多张全景先进入「导入前检查」。用上一张、下一张或文件名列表切换，移除选错的图片。全景可直接标墙角，也可跳过。切换时暂存标注，取消或关闭会丢弃本批草稿。确认后才按文件名创建房间或加入当前房间。

点图添加竖线，拖到两墙交界附近。上下圆点分别标出墙顶和墙脚，允许画外延伸 8%。不确定的端点留空。导入后仍可点「标注墙角」修改。[切分工具](skills/snap2space/scripts/pano_views.py) 会保留原坐标并标出复核范围，具体方法见[全景指南](skills/snap2space/references/panorama.md)。

**选家具或造新款**　先查 [41 件内置家具与默认尺寸](skills/snap2space/references/catalog.json)。需要新款时，让 Agent 读工程中的 [Skill](skills/snap2space/SKILL.md) 并复制 [JSON 样例](skills/snap2space/references/bench.json)。从工程根目录运行 `node skills/snap2space/scripts/furniture.mjs furniture.json --propose` 可检查配方、计算尺寸并生成候选方案。脚本按配方原尺寸寻找地面空位。要使用网页智能缩放，可从模型库右上角直接导入家具 JSON。旧工程请先用新版网页重新导出 ZIP，以取得更新后的脚本。

**素材隐私**　请把项目目录、照片、提案和导出的 ZIP 放在源码仓库之外，避免意外提交到 Git。浏览器仅处理本地项目。外部 Agent 是否上传素材、如何收费，由你选用的工具及配置决定。请在交给 Agent 前检查图片中的个人信息。

<a id="quick-start"></a>
## Quick start

使用 Node.js 22.18+ 或 24 LTS 和 npm。推荐桌面 Chrome / Edge，需 WebGL 2。<br>
Use Node.js 22.18+ or 24 LTS with npm. Desktop Chrome or Edge with WebGL 2 is recommended.

### Windows 托盘启动

从源码构建时，在根目录运行 `npm ci`，再用 PowerShell 7 执行 `pwsh -NoProfile -File .\tools\tray\build.ps1`，生成根目录的 `Snap2Space.exe`。程序需要同目录的源码、依赖和本机 Node.js。重新编译前先退出托盘。

双击 EXE 自动启动本机服务并打开网页。右下角橙色图标表示网页可访问，双击打开网页，右键可复制网址、启动或停止服务。关闭网页后服务仍运行。选择「停止服务并退出」会关闭托盘启动的服务。

如果已有服务，托盘会显示「运行中（外部启动）」。此时「退出托盘」会保留服务。要停止旧版启动器的服务，请点「停止服务」并核对进程号，或在原窗口按 Ctrl+C。

移动或删除房间工程前，等网页显示「已同步目录」，再关闭绑定此目录的网页。停止服务不会关闭已加载的网页。移动源码目录前还需停止服务并退出托盘。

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
| `npm test` | 几何、协议与提案评分器自检 / Geometry, schema and evaluator tests |
| `npm run test:ui` | 本机需启动开发服务器和安装 Chrome / Browser checks with Chrome and the dev server running on port 5180 |
| `npm run test:panorama` | 全景标注、一图一间、目录同步、冲突保护与工程往返，测试自行启动临时服务 |
| `npm run test:doors` | 门型、净空与漫游 / Door controls and walkthrough checks |
| `node tests/fixtures-ui.mjs` | 场景锁与家具预览 / Scene lock and furniture preview checks |

[开发测试与 Agent 评测 / Testing and agent evaluation](docs/testing.md) · 离线工程、统一任务与验收记录 / Offline fixtures, tasks and evaluation sheets. 这三项浏览器测试命令均需 Chrome 和本地开发服务器。All three browser checks require Chrome and the dev server on port 5180.

**手机游览**　将 `dist/` 放到可访问的静态站点，或在可信局域网中运行 `npm run preview -- --host 0.0.0.0` 并打开终端显示的 Network 地址。手机与电脑的草稿独立，使用 ZIP 传递方案。仅在可信网络中开启局域网预览，结束后按 Ctrl+C。

**保存提示**　浏览器会自动保存最近工程的草稿。切换设备或清理浏览器数据前请导出完整 ZIP。独立 JSON 仅保存素材路径。目录模式需要支持 File System Access 的浏览器和安全上下文，重新打开网页后可以从项目菜单重新打开目录。

## English

Imagine showing a client two layouts while you are still discussing the brief. **Snap2Space** lets you move the reception desk, swap a sofa for a pair of chairs, and walk in from the entrance to see what changed. Visit the hotel lobby, coffee house, gallery or salon. Each showcase protects variant A. Click **复制后编辑** to start your own copy. The editor runs in a browser with no account, API key, or external asset pack required.

### Already have JSON?

Click **导入场景** (Import scene) in the header. Choose or drop a file, or use **粘贴 JSON 文本 → 识别并导入** to paste the output directly. You can also drop a single JSON file onto the canvas.

- A standalone SceneJSON opens as a new room alongside the original.
- An agent proposal opens for review in its original variant. Click **接受提案** to apply it. Linked folders also support reading the latest matching proposal.
- A full ZIP switches projects. Back up your draft first. For a `project.json` index, open its containing folder from the project menu.

### What's new

| Question | Try it in the editor |
| --- | --- |
| How will the counter look up close? | Visit the coffee house to inspect the twin-group espresso machine, brushed steel panels, pressure gauge and steam wands. Tables, chairs and shelves now have straight-cut boards. Bottles have distinct necks and caps. |
| Will a table fit in a tight space? | Add a piece at full size. The editor tries a 90° turn before scaling it proportionally and reporting the percentage. It avoids door clearances and warns if no position is available. Verify the final dimensions against product specifications. |
| Will a cabinet block the door? | Check the swing and approach in plan view. Conflicts appear in red. Click a door in walk mode to see it open. |
| How do I keep an approved layout intact? | Click **锁定场景** in the header. The lock persists for this variant, including after a reload. Walk, take screenshots or preview lighting. Click **已锁定** to unlock or duplicate the variant for editing. |
| Can clients walk from the lobby to the gallery? | Load the example under **拼接**, enter the combined view and enable **高画质** to see contact shadows and indirect light. |

An object lock protects one item, wall or opening. A scene lock protects the current room variant. Autosave continues in both cases. Export a full ZIP for an independent backup.

### Design a space you can walk through

- **Sketch the shell.** Start with a rectangle or an L-shaped room. Drag vertices and walls, cut doors and windows, and calibrate the layout with one measured length.
- **Furnish in 3D.** Place, rotate, resize, replace and lock objects from 41 built-in presets. Import a GLB or a self-contained glTF when you have a product model.
- **Try the actual finish.** Apply a material swatch or mark four corners on a wall photo to correct perspective and use it as a texture.
- **Compare and present.** Duplicate a variant, switch between floor plan, orbit and first-person views, then export a high-resolution PNG and CSV takeoff with net wall area, floor area and furniture counts.

The current interface is in Chinese. Click the project name to manage rooms. Use **平面图** for plan editing, **3D 鸟瞰** to orbit, and **漫游** to walk with WASD, arrow keys or touch controls. Drag to look around. **导出** opens the export menu.

### Check the door swing

Select a wall and click **加门**. Choose a single or double swing door, a two-track sliding door, a rolling shutter or a clear opening. Click a door in walk mode to open or close it. The plan reserves the full 90° sweep and a configurable indoor approach of 0.6 m by default, even when closed. Automatic placement avoids these zones. Manual conflicts appear in red. Outside clearance needs a separate check. Doors do not block the camera.

### Walk between rooms

Open **拼接** to arrange rooms on one floor, select their variants and align doors with **对接门洞**. **载入大堂＋艺廊** loads a connected example. Choose **整体预览** then **漫游** to walk through matched openings. The full ZIP preserves the assembly. **高画质** toggles screen-space occlusion, contact shadows and approximate one-bounce indirect light.

### Preview finishes and lighting

Open **光照** in orbit or walk mode to choose daylight, warm living room, neutral retail, bright task or evening lighting. Daylight, lamp output, color temperature and exposure are saved per editable variant. Lighting changes in locked variants and read-only showcases are temporary. Procedural grain and surface detail run locally. Use the preview for visual comparisons. Verify illuminance on site.

### Bring your own visual agent

Add photos, sketches, plans and style references under **导入素材**. Leave feedback under **修改意见**. Choose a project folder to open an existing project or select an empty directory to start a blank project or save a copy. Alternatively, export and unpack the ZIP. Open that folder with a vision-capable agent that can read and write files.

> Read skills/snap2space/SKILL.md. Check the scene lock first. If editable, review all room references and pending feedback. Preserve locked objects, check door clearance and write a proposal. List estimated dimensions, scaled items and measurements to verify on site.

Use **修改意见 → 读取 Agent 提案** to preview the result. Read from the linked folder or choose **手动导入提案 JSON** for an unpacked ZIP. Accept or discard the preview. Editing, locking or unlocking changes the revision, so regenerate stale proposals against the latest scene. The web app makes no model requests. Your agent's privacy settings and usage charges apply separately.

Check the [built-in catalog and dimensions in meters](skills/snap2space/references/catalog.json) first. For custom furniture, an agent can copy the [bench recipe](skills/snap2space/references/bench.json) and run `node skills/snap2space/scripts/furniture.mjs furniture.json --propose` from the exported project folder. The helper validates parts and looks for floor space at the original size. To use automatic scaling, import the recipe directly from the furniture library. Re-export older projects to pick up the updated skill.

### Files, deployment and scope

- Keep personal photos, project folders, proposals and ZIP backups outside the source repository to avoid accidental Git commits. Linked folders require a secure context and a browser with File System Access support.
- Browser drafts are local to the current browser and origin. Back up the full ZIP before clearing storage or moving between devices. Standalone SceneJSON references assets by path.
- Deploy `dist/` to a static host. For a phone walkthrough on a trusted LAN, run `npm run preview -- --host 0.0.0.0` after building, open the Network URL, then import the ZIP. Stop the server with Ctrl+C when done.
- Edit each room separately. Assemblies support same-level walkthroughs with aligned doors, without merging wall geometry or generating construction drawings. Dimensions inferred from images need on-site verification.

### 技术与协议 / Inside the project

Preact · TypeScript · Three.js · SVG · IndexedDB · Vite

[Architecture](docs/architecture.md) · [Schema](docs/scene.schema.json) · [Example](docs/salon.json) · [Agent instructions](skills/snap2space/SKILL.md) · [Sculta model recipes](models/README.md)

Some bundled assets were generated with [Sculta](https://github.com/wrong-nebula/sculta). Its CLI is optional and only needed to rebuild those assets. The runtime also includes procedural furniture and textures.

**使用边界**　房间独立编辑，在同一楼层拼接。各房间保留自己的墙体和层高。图片推理和面积清单用于方案沟通，施工和采购前请现场复尺。

### 署名与第三方许可 / Credits

© 2026 Magnetismmy & Astra. Third-party work retains its original terms.

- [Sheen Chair](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair) © 2020 Wayfair, LLC, Eric Chadwick · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- [Glam Velvet Sofa](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa) © 2021 Wayfair, LLC, Eric Chadwick · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

以上两款模型经过量化、压缩和材质重建，原贴图、灯光和标签未使用。许可说明见 [第三方声明](public/NOTICE.txt) 或应用内「关于该项目」。

Meshes were quantized, compressed and re-materialized. Original textures, lighting and labels are omitted. See [notices](public/NOTICE.txt) and [packing tool](tools/pack-seating.mjs). The in-app credits are under **关于该项目**.
