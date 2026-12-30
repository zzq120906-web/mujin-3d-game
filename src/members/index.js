import ownerModule from "./owner/ownerModule.js";
import xiaomanModule from "./xiaoman/xiaomanModule.js";
import chenJianingModule from "./jianing/chenJianingModule.js";
import yuZhiyuModule from "./zhiyu/yuZhiyuModule.js";

export const members = Object.freeze([
  ownerModule,
  xiaomanModule,
  chenJianingModule,
  yuZhiyuModule
]);

const ids = new Set(members.map((member) => member.id));
if (ids.size !== members.length) {
  throw new Error("Every member module must have a unique id.");
}

export function getMember(memberId) {
  return members.find((member) => member.id === memberId) ?? ownerModule;
}
