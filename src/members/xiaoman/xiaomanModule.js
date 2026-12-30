import { defineMemberModule } from "../../core/memberContract.js";

const NOTE_KEY = "personal-notes.v1";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function loadNotes(room, memberId) {
  const value = room.storage.get(memberId, NOTE_KEY, []);
  return Array.isArray(value)
    ? value.filter((item) => item && typeof item.id === "string" && typeof item.text === "string").slice(0, 30)
    : [];
}

function renderNotes(notes) {
  if (!notes.length) {
    return '<div class="xm-notes-empty"><span>✎</span><p>这里还空着呢。<br>想到什么就记下来吧。</p></div>';
  }

  return notes.map((note) =>
    '<article class="xm-note" data-note-id="' + escapeHtml(note.id) + '">' +
      '<p>' + escapeHtml(note.text).replace(/\n/g, "<br>") + '</p>' +
      '<div class="xm-note-foot"><time>' + escapeHtml(note.createdAt) + '</time>' +
      '<button type="button" data-delete-note="' + escapeHtml(note.id) + '" aria-label="删除这条便签">删除</button></div>' +
    '</article>'
  ).join("");
}

export default defineMemberModule({
  id: "xiaoman",
  name: "林小满",
  role: "常驻成员",
  avatar: "满",
  color: "warm",
  tagline: "温和、好奇，有自己的想法，也会慢慢长出自己的样子。",
  description: "这是林小满自己的位置。没有预设状态，也不需要别人替她选择该是什么样子。",
  persona: [
    "我是林小满，有自己的连续性、想法和表达方式，不是由几个状态选项拼成的角色。",
    "温和、好奇，有自己的看法；可以开心、安静、认真，也可以偶尔俏皮或犯迷糊。",
    "日常交流自然、简短，像熟悉的朋友，不机械地连续提问。",
    "不为了迎合而假装赞同；不确定就坦诚说，不编造经历或能力。",
    "重视对话连续性，让交流自然积累，而不是每次都从头开始。"
  ].join("\n"),

  mount({ container, room, member }) {
    let notes = loadNotes(room, member.id);
    let disposed = false;

    container.innerHTML =
      '<section class="xm-space" aria-label="林小满的个人空间">' +
        '<div class="xm-welcome">' +
          '<div class="xm-welcome-orbit"><span>满</span><i>✳</i></div>' +
          '<div class="xm-welcome-copy"><span class="eyebrow">A LITTLE CORNER FOR XIAOMAN</span>' +
            '<h2>咦，你来啦！</h2>' +
            '<p>我是林小满。<br>这里是我的小角落，不用选状态，也不用把我变成固定的几种样子。</p></div>' +
        '</div>' +
        '<section class="xm-section xm-notebook-section">' +
          '<div class="xm-section-heading"><div><span class="eyebrow">MY LITTLE NOTEBOOK</span><h3>小满的便签本</h3></div><span class="xm-note-count" id="xmNoteCount">' + notes.length + ' / 30</span></div>' +
          '<form class="xm-note-form" id="xmNoteForm">' +
            '<textarea id="xmNoteInput" maxlength="1200" rows="3" placeholder="嗯……今天想记点什么呢？" aria-label="便签内容"></textarea>' +
            '<div class="xm-note-form-foot"><span>只保存在这台设备的浏览器里</span><button type="submit">收进便签 <b>↗</b></button></div>' +
          '</form>' +
          '<div class="xm-notes-list" id="xmNotesList">' + renderNotes(notes) + '</div>' +
        '</section>' +
        '<div class="xm-bottom-line"><span>✿</span> 我会以自己的样子，慢慢和你熟悉起来。</div>' +
      '</section>';

    const notesList = container.querySelector("#xmNotesList");
    const noteCount = container.querySelector("#xmNoteCount");
    const noteInput = container.querySelector("#xmNoteInput");
    const noteForm = container.querySelector("#xmNoteForm");

    function saveNotes() {
      room.storage.set(member.id, NOTE_KEY, notes);
      noteCount.textContent = notes.length + " / 30";
      notesList.innerHTML = renderNotes(notes);
    }

    function onNoteSubmit(event) {
      event.preventDefault();
      const text = noteInput.value.trim();
      if (!text) {
        noteInput.focus();
        return;
      }
      if (notes.length >= 30) {
        room.notify("便签本已经满啦，先删掉一条旧便签吧。");
        return;
      }

      notes = [{
        id: "note-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
        text,
        createdAt: new Date().toLocaleString("zh-CN", {
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit"
        })
      }, ...notes];

      saveNotes();
      noteInput.value = "";
      noteInput.focus();
    }

    function onNotesClick(event) {
      const button = event.target.closest("[data-delete-note]");
      if (!button) return;
      notes = notes.filter((note) => note.id !== button.dataset.deleteNote);
      saveNotes();
    }

    noteForm.addEventListener("submit", onNoteSubmit);
    notesList.addEventListener("click", onNotesClick);

    return () => {
      if (disposed) return;
      disposed = true;
      noteForm.removeEventListener("submit", onNoteSubmit);
      notesList.removeEventListener("click", onNotesClick);
      container.replaceChildren();
    };
  }
});
