# 第一人称刀具资源

## 主模型

- 名称：Fixed Blade Survival Knife
- 格式：GLB（内嵌材质和纹理）
- 面数：19,320 triangles
- 许可：CC0 1.0 Universal
- 来源页面：https://mint.gg/free-3d-models/fixed-blade-survival-knife
- 运行时模型地址：`https://cdn.mint.gg/owned-artifacts/92793df8b80d1976e4f40a2d357dfaa13f73c07faf11ad608e0dc3894289d05c`

该模型为静态网格，不包含骨骼或动画。游戏通过 `src/knife.js` 在第一人称手腕挂点上驱动待机摆动、检视、攻击动作和收刀/持刀状态。

## 许可说明

模型页面标注 CC0 1.0 Universal，允许复制、修改、再分发及商业使用，无需署名。原始模型目前通过 Mint CDN 运行时加载，没有把 1.5 MB 二进制文件复制进本仓库。无法访问外部模型时，`src/knife.js` 会生成一个本地备用刀具模型。

## 游戏内操作

- 鼠标左键：近战动作
- V：检视
- G：收刀 / 持刀
- 触屏：右上方操作区的“攻击 / 检视 / 收刀”按钮
