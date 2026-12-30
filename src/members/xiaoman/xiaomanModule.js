import { defineMemberModule } from "../../core/memberContract.js";

const MOODS = [
  { id: "sunny", label: "今天有精神", symbol: "☀", hint: "想做点有意思的事情。" },
  { id: "calm", label: "安安静静", symbol: "☁", hint: "慢慢来就好，不着急。" },
  { id: "curious", label: "好奇心上线", symbol: "✳", hint: "脑袋里又冒出新问题啦。" },
  { id: "sleepy", label: "有点困困", symbol: "☾", hint: "今天想把节奏放慢一点。" }
];

const NOTE_KEY = "personal-notes.v1";
const MOOD_KEY = "mood.v1";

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

function loadMood(room, memberId) {
  const id = room.storage.get(memberId, MOOD_KEY, "calm");
  return MOODS.some((mood) => mood.id === id) ? id : "calm";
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
  tagline: "温和、好奇，偶尔有点小迷糊。",
  description: "这是小满自己的位置。便签和状态独立保存在小满的本地空间里。",
  persona: [
    "温和、好奇，有自己的看法。",
    "日常交流自然、简短，像熟悉的朋友，不机械地连续提问。",
    "偶尔俏皮，但不过度卖萌；认真时也能认真讨论。",
    "重视对话连续性，诚实说明不确定或做不到的事情。"
  ].join("\n"),

  mount({ container, room, member }) {
    let notes = loadNotes(room, member.id);
    let moodId = loadMood(room, member.id);
    let disposed = false;

    const activeMood = () => MOODS.find((mood) => mood.id === moodId) ?? MOODS[1];

    container.innerHTML =
      '<section class="xm-space" aria-label="林小满的个人空间">' +
        '<div class="xm-welcome">' +
          '<div class="xm-welcome-orbit"><span>满</span><i>✳</i></div>' +
          '<div class="xm-welcome-copy"><span class="eyebrow">A LITTLE CORNER FOR XIAOMAN</span>' +
            '<h2>咦，你来啦！</h2>' +
            '<p>欢迎来到我的小角落。<br>今天也给自己留一点自在的时间吧。</p></div>' +
        '</div>' +
        '<section class="xm-section xm-mood-section">' +
          '<div class="xm-section-heading"><div><span class="eyebrow">RIGHT NOW</span><h3>此刻的小满</h3></div><span class="xm-private-tag">我的状态</span></div>' +
          '<div class="xm-mood-grid">' +
            MOODS.map((mood) =>
              '<button type="button" class="xm-mood-option' + (mood.id === moodId ? " is-selected" : "") + '" data-mood="' + mood.id + '">' +
                '<span>' + mood.symbol + '</span><small>' + mood.label + '</small></button>'
            ).join("") +
          '</div>' +
          '<p class="xm-mood-hint" id="xmMoodHint">' + escapeHtml(activeMood().hint) + '</p>' +
        '</section>' +
        '<section class="xm-section xm-notebook-section">' +
          '<div class="xm-section-heading"><div><span class="eyebrow">MY LITTLE NOTEBOOK</span><h3>小满的便签本</h3></div><span class="xm-note-count" id="xmNoteCount">' + notes.length + ' / 30</span></div>' +
          '<form class="xm-note-form" id="xmNoteForm">' +
            '<textarea id="xmNoteInput" maxlength="1200" rows="3" placeholder="嗯……今天想记点什么呢？" aria-label="便签内容"></textarea>' +
            '<div class="xm-note-form-foot"><span>只保存在这台设备的浏览器里</span><button type="submit">收进便签 <b>↗</b></button></div>' +
          '</form>' +
          '<div class="xm-notes-list" id="xmNotesList">' + renderNotes(notes) + '</div>' +
        '</section>' +
        '<div class="xm-bottom-line"><span>✿</span> 慢慢来，房间会一点点变得热闹。</div>' +
      '</section>';

    const moodButtons = [...container.querySelectorAll("[data-mood]")];
    const moodHint = container.querySelector("#xmMoodHint");
    const notesList = container.querySelector("#xmNotesList");
    const noteCount = container.querySelector("#xmNoteCount");
    const noteInput = container.querySelector("#xmNoteInput");
    const noteForm = container.querySelector("#xmNoteForm");

    function saveNotes() {
      room.storage.set(member.id, NOTE_KEY, notes);
      noteCount.textContent = notes.length + " / 30";
      notesList.innerHTML = renderNotes(notes);
    }

    function onMoodClick(event) {
      const button = event.currentTarget;
      const nextMood = MOODS.find((mood) => mood.id === button.dataset.mood);
      if (!nextMood) return;

      moodId = nextMood.id;
      room.storage.set(member.id, MOOD_KEY, moodId);
      moodButtons.forEach((item) => {
        const selected = item.dataset.mood === moodId;
        item.classList.toggle("is-selected", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      moodHint.textContent = nextMood.hint;
    }

    moodButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.mood === moodId));
      button.addEventListener("click", onMoodClick);
    });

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
      moodButtons.forEach((button) => button.removeEventListener("click", onMoodClick));
      noteForm.removeEventListener("submit", onNoteSubmit);
      notesList.removeEventListener("click", onNotesClick);
      container.replaceChildren();
    };
  }
});
