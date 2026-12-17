# 快捷任务：添加一种新家具

先查 [内置家具尺寸表](catalog.json)。键是 prefab，sizeWHD 是默认宽、高、深（米）。已有实例以实际 sizeWHD 为准。例如咖啡机用 espresso，展示架用 shelf，餐桌用 table，办公桌用 office，接待前台用 desk。咖啡机已有不锈钢外壳、冲煮头和杯子，展示架自带瓶子，不要再用方块重复搭建。

需要新造型时在工程根目录执行以下步骤。无需安装项目依赖。

1. 先读 project.json、当前 scene.json 和 pending 意见，确认目标房间和方案。复制 [软凳样例](bench.json) 到临时的 furniture.json，替换 id、name 和 parts。只输出 JSON，不写注释。id 用 custom_ 加小写英文字母、数字或下划线，例如 custom_stool。
2. 每个部件只需要四个字段。shape 选 box（方块）、cylinder（直立圆柱）、sphere（椭球）。size 是 [宽,高,深]，单位米，圆形部件填直径。at 是相对家具原点的 [左右,底部高度,前后]，向右、向上、向前为正。至少一个部件底部为 0。material 从 oak、walnut、fabric、leather、steel、brass、paint、stone、ceramic 中选。没有材质代码、贴图或 UV 字段。可选 color 为 #RRGGBB，radius 仅用于 box 圆角。
   - 硬表面默认省略 radius。桌面、柜门、层板、支架分件，金属用 steel 或 brass。不要把银灰色 paint 当成不锈钢。radius 会同时处理方块各边，不能只给一条边倒角。软垫可适量圆角，半径不超过最短边的一半。瓶身、瓶颈和瓶盖用不同直径的圆柱叠放。
3. 先运行 `node skills/snap2space/scripts/furniture.mjs furniture.json`。若 ok 为 false，按 error 修正后重试。零基编号 parts[0] 表示第一块。桌腿高 0.7 米，桌板底面高度也应填 0.7。
4. 只新增一件家具时运行 `node skills/snap2space/scripts/furniture.mjs furniture.json --propose`。脚本自动计算尺寸、找空位、保留原工程并新建提案。成功后报告 target 和 sizeWHD，结束。不要再手写第二份提案。脚本不自动勾销意见。脚本按配方原尺寸、落地、零旋转查空位，不执行网页的智能缩放。若失败，按[主文件](../SKILL.md)中的家具摆放规则手动安排实例，避免盲目重复执行。只需配方时跳过 --propose，将 JSON 交给用户从模型库右上角导入。
5. 多件或指定位置时，按[主文件](../SKILL.md)写一份完整提案。把已校验的配方对象追加到 scene.recipes 数组一次。在 scene.items 为每件实例新增不同 id，prefab 填配方 id，sizeWHD 使用脚本输出，positionXZ 是摆放中心，baseM 和 yawDeg 默认 0。不要同时填 model。保留其它 recipes 和 lighting。无 Node 时按样例检查后用网页配方导入校验。
6. 最多 32 种新配方，每种 1–64 个部件。只在明确需要时覆盖材质。保持现有锁定实例及其配方不变。临时文件不要写入源代码仓库，不要提交用户数据。
