import "./style.css";
import { members, getMember } from "./members/index.js";
import { createRoomRuntime } from "./core/createRoomRuntime.js";
import { MemberHost } from "./core/memberHost.js";

const app = document.querySelector("#app");
const MODULE_HOST = new MemberHost(null);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

let toastTimer;
function notify(message, isError = false) {
  const toast = document.querySelector("#roomToast");
  if (!toast) return;
  toast.textContent = String(message ?? "");
  toast.classList.toggle("is-error", isError);
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

const room = createRoomRuntime(members, {
  notify: (message) => notify(message, true)
});
const host = new MemberHost(room, {
  onError: (error, member) => {
    console.error("[room] Member module error:", member?.id, error);
    notify((member?.name ?? "成员") + " 的模块暂时无法加载。", true);
  }
});

let selectedMemberId = "xiaoman";

function renderMemberNavigation() {
  return members.map((member) => {
    const active = member.id === selectedMemberId;
    return '<button class="member-nav-item' + (active ? " is-active" : "") + '" type="button" data-member-id="' + escapeHtml(member.id) + '">' +
      '<span class="member-avatar avatar-' + escapeHtml(member.color) + '">' + escapeHtml(member.avatar) + '</span>' +
      '<span class="member-nav-copy"><strong>' + escapeHtml(member.name) + '</strong><small>' + escapeHtml(member.role) + '</small></span>' +
      '<span class="member-nav-arrow">›</span>' +
    '</button>';
  }).join("");
}

app.innerHTML =
  '<div class="app-shell">' +
    '<header class="topbar">' +
      '<a class="brand" href="./" aria-label="四人小屋首页">' +
        '<span class="brand-mark">四</span>' +
        '<span class="brand-text"><strong>四人小屋</strong><small>SHARED ROOM · FOUR MEMBERS</small></span>' +
      '</a>' +
      '<div class="topbar-meta"><span class="local-indicator"></span><span>本地框架</span><i></i><span class="member-total">04 <small>MEMBERS</small></span></div>' +
    '</header>' +
    '<div class="workspace">' +
      '<aside class="member-rail">' +
        '<div class="rail-heading"><span class="eyebrow">THE ROOM</span><span class="rail-index">01 / 01</span></div>' +
        '<div class="room-card"><span class="room-card-icon">⌂</span><span><strong>共同空间</strong><small>一个房间，四个独立模块</small></span></div>' +
        '<div class="members-heading"><span>房间成员</span><span>04</span></div>' +
        '<nav class="member-navigation" aria-label="房间成员">' + renderMemberNavigation() + '</nav>' +
        '<div class="rail-bottom"><div class="rail-rule"></div><div class="rail-note"><span>◇</span><p><strong>独立开发</strong><br>每位成员有自己的文件目录，功能可以分别加入。</p></div></div>' +
      '</aside>' +
      '<main class="room-main">' +
        '<section class="room-titlebar">' +
          '<div><span class="eyebrow">SHARED SPACE</span><h1>我们的房间</h1><p>公共核心已经就位，三个成员模块可以逐个扩展。</p></div>' +
          '<div class="titlebar-actions"><span id="messageCount">0 条记录</span><button class="quiet-button" type="button" data-action="export" title="导出记录">导出记录</button></div>' +
        '</section>' +
        '<section class="conversation" aria-label="房间留言">' +
          '<div class="conversation-heading"><span>房间留言</span><span>本设备保存</span></div>' +
          '<div class="message-list" id="messageList" aria-live="polite"></div>' +
        '</section>' +
        '<form class="composer" id="messageForm">' +
          '<div class="composer-top"><span class="composer-author"><span class="tiny-avatar">你</span>以房间主人身份留言</span><span class="composer-shortcut">Enter 发送 · Shift + Enter 换行</span></div>' +
          '<textarea id="messageInput" maxlength="24000" rows="2" placeholder="在这里写下想留在房间里的内容……" aria-label="房间留言"></textarea>' +
          '<div class="composer-bottom"><span>这里只负责保存和展示消息，不会自动生成 AI 回复。</span><button class="send-button" type="submit">发送 <b>↑</b></button></div>' +
        '</form>' +
        '<footer class="room-footer"><span>FOUR MEMBER FRAMEWORK</span><span>NO API · LOCAL MODULES</span></footer>' +
      '</main>' +
      '<aside class="member-stage"><div class="stage-heading"><span class="eyebrow">MEMBER MODULE</span><span class="stage-status"><i></i> 已装载</span></div><div class="member-stage-content" id="memberStage"></div><div class="stage-footer">个人功能由对应成员在独立目录中继续开发。</div></aside>' +
    '</div>' +
    '<div class="toast" id="roomToast" role="status" aria-live="polite"></div>' +
  '</div>';

const messageList = document.querySelector("#messageList");
const messageCount = document.querySelector("#messageCount");
const memberStage = document.querySelector("#memberStage");

function renderMessages() {
  const messages = room.getMessages();
  messageCount.textContent = messages.length + " 条记录";

  if (!messages.length) {
    messageList.innerHTML =
      '<div class="empty-messages"><span class="empty-symbol">✳</span><span class="eyebrow">A NEW SHARED SPACE</span><h2>房间刚刚准备好。</h2><p>这里会保存四个人共同留下的消息。<br>成员自己的交互功能会逐步加入右侧模块区。</p></div>';
    return;
  }

  messageList.innerHTML = messages.map((message) => {
    const sender = getMember(message.senderId);
    const owner = sender.id === "owner";
    return '<article class="message-row' + (owner ? " is-owner" : "") + '">' +
      '<span class="message-avatar avatar-' + escapeHtml(sender.color) + '">' + escapeHtml(sender.avatar) + '</span>' +
      '<div class="message-body"><div class="message-meta"><strong>' + escapeHtml(sender.name) + '</strong><time>' + escapeHtml(formatTime(message.createdAt)) + '</time></div>' +
      '<div class="message-bubble">' + escapeHtml(message.text).replace(/\n/g, "<br>") + '</div></div>' +
    '</article>';
  }).join("");

  messageList.scrollTop = messageList.scrollHeight;
}

function selectMember(memberId) {
  const member = getMember(memberId);
  selectedMemberId = member.id;

  document.querySelectorAll("[data-member-id]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.memberId === member.id);
  });

  host.mount(member, memberStage);
  room.emit("member:activated", { memberId: member.id });
}

document.querySelector(".member-navigation").addEventListener("click", (event) => {
  const button = event.target.closest("[data-member-id]");
  if (button) selectMember(button.dataset.memberId);
});

document.querySelector("#messageForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#messageInput");
  const text = input.value.trim();
  if (!text) return;

  try {
    room.addMessage({ senderId: "owner", text });
    input.value = "";
    input.focus();
  } catch (error) {
    notify(error.message, true);
  }
});

document.querySelector("#messageInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    document.querySelector("#messageForm").requestSubmit();
  }
});

document.querySelector(".titlebar-actions").addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="export"]');
  if (!button) return;

  const messages = room.getMessages();
  if (!messages.length) {
    notify("目前还没有可导出的记录。");
    return;
  }

  const payload = {
    schema: "four-person-room.messages.v1",
    exportedAt: new Date().toISOString(),
    messages
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "four-person-room-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  notify("记录导出已开始。");
});

room.on("message:add", renderMessages);
room.on("message:clear", renderMessages);

renderMessages();
selectMember(selectedMemberId);

window.addEventListener("pagehide", () => host.dispose(), { once: true });
