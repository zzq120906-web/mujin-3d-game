# 第一人称刀具资源

## 主模型

- 名称：Fixed Blade Survival Knife
- 格式：GLB（内嵌材质和纹理）
- 面数：19,320 triangles
- 许可：CC0 1.0 Universal
- 来源页面：https://mint.gg/free-3d-models/fixed-blade-survival-knife
- 运行时模型地址：`https://cdn.mint.gg/owned-artifacts/92793df8b80d1976e4f40a2d357dfaa13f73c07faf11ad608e0dc3894289d05c`

## 运行时保障

`src/knife.js` 会在刀具挂点上立即创建本地备用刀具网格，因此即使外部网络或 CDN 不可用，玩家也能看到刀具并使用攻击、检视和收刀动作。CC0 GLB 下载成功并通过边界尺寸检查后，才会替换本地网格。

外部模型居中时，中心偏移必须和缩放系数同时相乘；否则模型会被移出第一人称视野。这一点已在加载代码中处理。

## 许可说明

模型页面标注 CC0 1.0 Universal，允许复制、修改、再分发及商业使用，无需署名。原始 GLB 通过 Mint CDN 运行时加载。项目内置备用网格由游戏代码生成，不依赖外部模型。

## 游戏内操作

- 鼠标左键 / 触屏攻击按钮：近战动作
- V / 触屏检视按钮：检视
- G / 触屏收刀按钮：收刀 / 持刀
