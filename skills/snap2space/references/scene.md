# 坐标、开口与对象引用

- 结构以 [SceneJSON Schema](scene.schema.json) 为准。米制，Y 向上，顶视 +X 向右、+Z 向下，墙按顺时针排列，最后一面自动闭合。每面由 startXZ 到下一起点，至少 0.1 m，避免自交。洞口 centerM 为沿墙起点量至中心的米数，sillM 为离地高度。门从地面开始。校验宽高、交叠和墙内边界。材质可复用工程已有 id，或使用 paint、wood、tile、paper、cement、slat 与十六进制颜色。
- 所有对象和材质 id 唯一，字母开头，避免 floor、ceiling。仅引用已有本地素材。仅使用 [尺寸表](catalog.json) 中的内置 prefab 或当前方案存在的自定义配方。保留已有外部模型及其引用。
