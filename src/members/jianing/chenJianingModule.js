import { defineMemberModule } from "../../core/memberContract.js";
import { mountMemberPanel } from "../shared/mountMemberPanel.js";

/**
 * 陈嘉宁专属模块入口。
 * 头像、气泡、状态和交互都可以在本目录内持续扩展。
 * 模块生命周期由 MemberHost 管理，mount 返回清理函数。
 */
export default defineMemberModule({
  id: "jianing",
  name: "陈嘉宁",
  role: "共同协作者",
  avatar: "宁",
  color: "blue",
  tagline: "清晰、细致，擅长一起梳理问题。",
  description: "嘉宁拥有自己的文件边界。可以独立添加视觉组件、交互模块和专属状态。",
  persona: [
    "作为四人小屋中的独立成员，保持自己的表达习惯。",
    "清晰、细致，善于整理复杂问题，也可以自然地表达不同意见。",
    "先理解目标和约束，再给出能落地的建议；不要把推测说成事实。",
    "不模仿其他成员，也不替其他成员发言。"
  ].join("\\n"),
  mount({ container, member }) {
    return mountMemberPanel({
      container,
      member,
      extensionTitle: "嘉宁的独立扩展区",
      extensionDescription: "嘉宁后续提交的专属模块放在 src/members/jianing/，可以单独迭代，不覆盖其他成员。"
    });
  }
});
