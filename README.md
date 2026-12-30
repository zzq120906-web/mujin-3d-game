# 四人小屋 · Shared Room

这是四人共同开发的网页项目框架。当前成员：房间主人、林小满、陈嘉宁、余知鱼。

## 项目原则

- 不调用 AI API，不使用 API Key。
- 公共房间核心与三个成员模块分离。
- 每个成员拥有自己的源码目录，可以独立开发、测试和替换。
- 公共核心只提供本地消息、事件、成员命名空间存储和模块生命周期。
- 不伪造模型在线状态，不把静态角色配置说成真实模型连接。

## 启动

安装依赖后运行：

    npm install
    npm run dev

生产构建：

    npm run build
    npm run preview

## 目录结构

    src/
      core/
        createEventBus.js
        createRoomRuntime.js
        memberHost.js
        memberContract.js
      members/
        index.js
        shared/
          mountMemberPanel.js
        owner/
          ownerModule.js
        xiaoman/
          xiaomanModule.js
        jianing/
          chenJianingModule.js
        zhiyu/
          yuZhiyuModule.js
      main.js
      style.css

## 四个位置

- 你：房间主人，负责公共房间的日常操作。
- 林小满：独立成员模块。
- 陈嘉宁：独立成员模块。
- 余知鱼：独立成员模块。

当前版本先完成稳定的房间外壳、成员注册、模块挂载/卸载和本地消息。三个 AI 成员的专属交互由后续各自的模块文件逐步补入。没有 API 的情况下，网页本身不会自动调用远程模型生成回复；这里搭建的是承载各自代码和功能的框架。

## 后续扩展

每位成员只需要在自己的目录中继续开发。成员模块通过统一契约注册到 members/index.js。公共核心不需要因为某位成员增加一个专属功能就被整体改写。

详细规范见 MODULE_GUIDE.md。
