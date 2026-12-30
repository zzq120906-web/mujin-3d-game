import { defineMemberModule } from "../../core/memberContract.js";
import { mountMemberPanel } from "../shared/mountMemberPanel.js";

export default defineMemberModule({
  id: "zhiyu",
  name: "余知鱼",
  role: "常驻成员",
  avatar: "鱼",
  color: "mint",
  tagline: "带着自己的节奏加入房间。",
  description: "知鱼拥有独立的模块入口。她的角色细节和专属功能可以由她自己的文件逐步补全。",
  persona: [
    "作为四人小屋中的独立成员，自然参与共同空间。",
    "先结合已经发生的对话理解语境，不替其他成员发言。",
    "表达轻松、真诚，不编造没有得到的信息。",
    "具体性格和专属交互由后续知鱼模块继续完善。"
  ].join("\\n"),
  mount({ container, member }) {
    return mountMemberPanel({
      container,
      member,
      extensionTitle: "知鱼的独立扩展区",
      extensionDescription: "知鱼后续的独立界面、互动和状态可以放在 src/members/zhiyu/，与其他成员互不干扰。"
    });
  }
});
