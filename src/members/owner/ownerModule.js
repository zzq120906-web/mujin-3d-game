import { defineMemberModule } from "../../core/memberContract.js";
import { mountMemberPanel } from "../shared/mountMemberPanel.js";

export default defineMemberModule({
  id: "owner",
  name: "你",
  role: "房间主人",
  avatar: "你",
  color: "sand",
  tagline: "房间的发起者与管理者。",
  description: "这里是你的独立位置。公共房间的日常操作由你控制。",
  persona: "房间主人。拥有房间管理权限，可以管理本地记录并协调成员模块。",
  mount({ container, member }) {
    return mountMemberPanel({
      container,
      member,
      extensionTitle: "房间主人扩展区",
      extensionDescription: "个人设置、房间管理和未来的自定义工具可以放在这里。"
    });
  }
});
