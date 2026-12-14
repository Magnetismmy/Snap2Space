# 门与通道

kind 为 door 时先判断是通道还是有门扇。保留用户已有的门型和开度。不要给 window 写门扇字段。按以下示例增补开口字段，未标注的尺寸以米计。旧工程未填 doorType 时，宽度大于 1.25 米默认双开，否则单开。门扇默认关闭，空通道需显式填 passage。

- 单开门：`"doorType":"single","hinge":"left","swing":"in","angleDeg":0,"doorFinish":"oak"`。面向墙面从室内判断左右。铰链 left 或 right，开向 in 或 out。
- 双开门：`"doorType":"double","swing":"in","angleDeg":90`。每扇占一半。两种平开门角度 0–90，0 表示关闭。
- 双轨推拉门：`"doorType":"sliding","slideTo":"left","openPercent":100,"doorFinish":"glass"`。slideTo 为收拢侧 left 或 right，完全开启仅约一半净宽。
- 卷帘门：`"doorType":"roller","openPercent":100`。上卷，顶部留卷箱。推拉和卷帘开度 0–100，100 为全开。仅门洞用 `"doorType":"passage"`。
- doorFinish 选 oak、walnut、white、glass。所有门型都在室内侧预留门洞全宽 × clearanceM 的通道，默认 0.6，可设 0.3–2。内开门一律按完全打开预留 90° 扇区，单开半径为整门宽，双开为一半。推拉、卷帘、仅门洞没有扇区。外开门额外核对室外净空，不凭空补邻室。避免家具或另一扇门挡住门口，已有冲突写入备注。脚本和网页通过 scripts/doors.mjs 共享检查逻辑。
