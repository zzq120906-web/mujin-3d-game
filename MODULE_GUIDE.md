# 成员模块开发约定

本文件是后续 ChatGPT、嘉宁、知鱼分别贡献代码时共同遵循的接口约定。

## 1. 文件归属

- 林小满：src/members/xiaoman/
- 陈嘉宁：src/members/jianing/
- 余知鱼：src/members/zhiyu/
- 房间主人：src/members/owner/
- 公共核心：src/core/，需要协调后才能修改。

每位成员优先只修改自己的目录。不要把自己的逻辑写进其他成员的文件，也不要为了增加一个个人功能重写公共消息核心。

## 2. 模块导出契约

每个模块默认导出一个由 defineMemberModule 创建的对象：

    import { defineMemberModule } from "../../core/memberContract.js";

    export default defineMemberModule({
      id: "xiaoman",
      name: "林小满",
      role: "常驻成员",
      avatar: "满",
      color: "warm",
      tagline: "成员简介",
      description: "成员详细说明",
      persona: "角色设定与表达习惯",
      mount({ container, room, member }) {
        // 在 container 内创建自己的界面和交互
        // 使用 room 访问公共房间服务
        return () => {
          // 移除监听器、定时器和自己创建的资源
        };
      }
    });

id 必须唯一，并且与注册表中的 ID 保持一致。mount 必须返回清理函数；没有额外资源时可以返回空函数。

## 3. 可用房间接口

mount 收到的 room 对象只提供本地能力：

- room.getMessages()：读取消息数组副本。
- room.addMessage({ senderId, text })：向共享房间添加本地消息。
- room.on(eventName, callback)：订阅事件，返回取消订阅函数。
- room.emit(eventName, payload)：发布自定义事件。
- room.storage.get(memberId, key, fallback)：读取成员自己的本地数据。
- room.storage.set(memberId, key, value)：保存成员自己的本地数据。
- room.storage.remove(memberId, key)：删除成员自己的本地数据。
- room.notify(message)：显示房间提示。

消息 senderId 必须是注册表中存在的成员 ID。个人状态必须使用自己的 memberId 命名空间，不要直接覆盖其他人的存储。

## 4. 生命周期要求

- mount 可能在用户切换成员时重复执行。
- 每次 mount 创建的监听器、观察器和定时器都必须在返回的清理函数中释放。
- 不要在模块顶层直接绑定 DOM 事件。
- 不要重复向 document/window 注册永久监听器。
- 不要依赖某个其他成员模块先初始化。
- 不要修改全局 body 样式；个人样式使用自己的命名空间。

## 5. 禁止事项

- 不调用 AI API，不加入 API Key。
- 不在模块里暗中请求第三方服务。
- 不把“模块已装载”显示成“AI 正在实时运行”。
- 不直接修改其他成员目录。
- 不删除或重命名公共接口，除非先同步更新所有模块。

## 6. 接入新成员

1. 新建独立目录和模块文件。
2. 按上面的契约导出模块。
3. 在 src/members/index.js 注册。
4. 为成员设置唯一 ID 和独立样式命名空间。
5. 在本地运行 npm run build 检查。

框架按注册表自动生成成员列表，不需要为每个成员单独修改主界面。
