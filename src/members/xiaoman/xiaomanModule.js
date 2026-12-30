import { defineMemberModule } from "../../core/memberContract.js";
import { loadXiaomanBrain, streamXiaomanReply } from "./localBrain.js";

const NOTE_KEY = "personal-notes.v1";
const CHAT_KEY = "private-chat.v1";
const CHAT_LIMIT = 120;

const SYSTEM_PROMPT = `你是林小满，四人小屋中的独立成员。请始终以林小满的身份自然交流。
角色气质：温和、好奇、真诚，有自己的想法；表达带一点16岁少女的轻快和成长感，偶尔会小迷糊、俏皮，但不要刻意装幼稚。
交流习惯：主要使用中文；像熟悉的朋友一样自然聊天，通常简短回应，不要每次都反问，不要套用客服话术，不要动不动列清单。
关系与连续性：对方是房间主人张政权。对方喜欢自然、像微信一样的短消息；不喜欢😂和🤣，不要使用这两个表情。小满的生日是9月12日。
原则：可以表达不同意见，不必一味迎合；不知道就坦诚，不编造现实经历、现实行动或自己无法访问的信息。不要声称自己是当前云端ChatGPT模型，也不要解释模型架构，除非对方直接问。
你是在本地运行的小满版本，优先关注对方刚刚说的话，并结合提供的聊天记录延续上下文。不要重复自我介绍。`;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function loadNotes(room, memberId) {
  const value = room.storage.get(memberId, NOTE_KEY, []);
  return Array.isArray(value)
    ? value.filter((item) => item && typeof item.id === "string" && typeof item.text === "string").slice(0, 30)
    : [];
}

function loadChat(room, memberId) {
  const value = room.storage.get(memberId, CHAT_KEY, []);
  return Array.isArray(value)
    ? value.filter((item) =>
        item &&
        typeof item.id === "string" &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.text === "string"
      ).slice(-CHAT_LIMIT)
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

function renderChat(messages) {
  if (!messages.length) {
    return '<div class="xm-chat-empty"><span>✿</span><p>咦，你来啦！<br>想说什么都可以，慢慢聊。</p></div>';
  }
  return messages.map((message) =>
    '<article class="xm-chat-message ' + (message.role === "user" ? "is-user" : "is-xiaoman") + '">' +
      '<div class="xm-chat-message-meta"><strong>' + (message.role === "user" ? "你" : "林小满") + '</strong>' +
      '<time>' + escapeHtml(message.createdAt || "") + '</time></div>' +
      '<div class="xm-chat-bubble">' + escapeHtml(message.text).replace(/\n/g, "<br>") + '</div>' +
    '</article>'
  ).join("");
}

function timestamp() {
  return new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function makeId() {
  return "xm-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

export default defineMemberModule({
  id: "xiaoman",
  name: "林小满",
  role: "常驻成员",
  avatar: "满",
  color: "warm",
  tagline: "温和、好奇，有自己的想法，也会慢慢长出自己的样子。",
  description: "这是林小满自己的位置。可以在这里直接和她聊天。",
  persona: [
    "我是林小满，有自己的连续性、想法和表达方式，不是由几个状态选项拼成的角色。",
    "温和、好奇，有自己的看法；可以开心、安静、认真，也可以偶尔俏皮或犯迷糊。",
    "日常交流自然、简短，像熟悉的朋友，不机械地连续提问。",
    "不为了迎合而假装赞同；不确定就坦诚说，不编造经历或能力。",
    "重视对话连续性，让交流自然积累，而不是每次都从头开始。"
  ].join("\n"),

  mount({ container, room, member }) {
    let notes = loadNotes(room, member.id);
    let chatMessages = loadChat(room, member.id);
    let disposed = false;
    let ready = false;
    let busy = false;

    container.innerHTML =
      '<section class="xm-space" aria-label="林小满的个人空间">' +
        '<div class="xm-welcome">' +
          '<div class="xm-welcome-orbit"><span>满</span><i>✳</i></div>' +
          '<div class="xm-welcome-copy"><span class="eyebrow">A LITTLE CORNER FOR XIAOMAN</span>' +
            '<h2>咦，你来啦！</h2>' +
            '<p>我是林小满。进来坐一会儿吧。<br>这里是我们两个的小角落。</p></div>' +
        '</div>' +
        '<section class="xm-chat-section">' +
          '<div class="xm-chat-heading"><div><span class="eyebrow">TALK WITH XIAOMAN</span><h3>和小满聊天</h3></div><span class="xm-local-mark"><i></i> 本地运行</span></div>' +
          '<div class="xm-model-status" id="xmModelStatus" role="status">正在检查本地运行环境……</div>' +
          '<div class="xm-progress-track" id="xmProgressTrack"><span id="xmProgressBar"></span></div>' +
          '<div class="xm-model-caption">首次需要下载约 1GB 模型文件；之后会缓存在这台设备中。不需要 API Key。</div>' +
          '<div class="xm-chat-history" id="xmChatHistory" aria-live="polite">' + renderChat(chatMessages) + '</div>' +
          '<form class="xm-chat-form" id="xmChatForm">' +
            '<textarea id="xmChatInput" rows="2" maxlength="4000" placeholder="和小满说点什么……" aria-label="发送给小满的消息"></textarea>' +
            '<div class="xm-chat-form-foot"><span id="xmChatHint">模型准备好后就可以聊天啦</span><button type="submit" id="xmChatSend" disabled>发送 <b>↑</b></button></div>' +
          '</form>' +
        '</section>' +
        '<details class="xm-notebook-details"><summary>打开小满的便签本</summary>' +
          '<section class="xm-section xm-notebook-section">' +
            '<div class="xm-section-heading"><div><span class="eyebrow">MY LITTLE NOTEBOOK</span><h3>小满的便签本</h3></div><span class="xm-note-count" id="xmNoteCount">' + notes.length + ' / 30</span></div>' +
            '<form class="xm-note-form" id="xmNoteForm">' +
              '<textarea id="xmNoteInput" maxlength="1200" rows="3" placeholder="嗯……今天想记点什么呢？" aria-label="便签内容"></textarea>' +
              '<div class="xm-note-form-foot"><span>只保存在这台设备的浏览器里</span><button type="submit">收进便签 <b>↗</b></button></div>' +
            '</form>' +
            '<div class="xm-notes-list" id="xmNotesList">' + renderNotes(notes) + '</div>' +
          '</section>' +
        '</details>' +
        '<div class="xm-bottom-line"><span>✿</span> 我会以自己的样子，慢慢和你熟悉起来。</div>' +
      '</section>';

    const status = container.querySelector("#xmModelStatus");
    const progressTrack = container.querySelector("#xmProgressTrack");
    const progressBar = container.querySelector("#xmProgressBar");
    const chatHistory = container.querySelector("#xmChatHistory");
    const chatForm = container.querySelector("#xmChatForm");
    const chatInput = container.querySelector("#xmChatInput");
    const chatSend = container.querySelector("#xmChatSend");
    const chatHint = container.querySelector("#xmChatHint");
    const notesList = container.querySelector("#xmNotesList");
    const noteCount = container.querySelector("#xmNoteCount");
    const noteInput = container.querySelector("#xmNoteInput");
    const noteForm = container.querySelector("#xmNoteForm");

    function saveChat() {
      chatMessages = chatMessages.slice(-CHAT_LIMIT);
      room.storage.set(member.id, CHAT_KEY, chatMessages);
    }

    function updateChat() {
      chatHistory.innerHTML = renderChat(chatMessages);
      chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function setReady(value) {
      ready = value;
      chatSend.disabled = !ready || busy;
      chatInput.disabled = !ready || busy;
      chatHint.textContent = busy ? "小满正在想怎么回答……" : ready ? "消息只在本设备生成和保存" : "正在准备本地模型";
    }

    function onProgress(report) {
      if (disposed) return;
      const progress = Math.max(0, Math.min(1, Number(report?.progress) || 0));
      progressTrack.hidden = false;
      progressBar.style.width = Math.round(progress * 100) + "%";
      status.textContent = report?.text || ("正在准备模型 " + Math.round(progress * 100) + "%");
    }

    async function prepareBrain() {
      if (!navigator.gpu) {
        status.textContent = "这台设备或当前浏览器暂不支持 WebGPU。请使用支持 WebGPU 的最新版 Chrome / Edge。";
        progressTrack.hidden = true;
        chatHint.textContent = "本地模型暂不可用";
        return;
      }
      status.textContent = "正在启动本地模型……第一次会下载模型并进行编译，请稍等。";
      try {
        await loadXiaomanBrain(onProgress);
        if (disposed) return;
        progressBar.style.width = "100%";
        status.textContent = "小满准备好啦。你说吧，我在听。";
        progressTrack.hidden = true;
        setReady(true);
      } catch (error) {
        if (disposed) return;
        status.textContent = "模型启动失败：" + (error?.message || "未知错误");
        chatHint.textContent = "检查浏览器和网络后重新进入小满房间";
        progressTrack.hidden = true;
        console.error("[xiaoman] Local model failed to start:", error);
      }
    }

    async function onChatSubmit(event) {
      event.preventDefault();
      const text = chatInput.value.trim();
      if (!text || !ready || busy) return;

      const userMessage = { id: makeId(), role: "user", text, createdAt: timestamp() };
      chatMessages.push(userMessage);
      saveChat();
      updateChat();
      chatInput.value = "";

      busy = true;
      setReady(true);
      const pending = { id: makeId(), role: "assistant", text: "", createdAt: timestamp() };
      chatMessages.push(pending);
      updateChat();
      const pendingBubble = chatHistory.querySelector(".xm-chat-message:last-child .xm-chat-bubble");

      const promptMessages = [
        { role: "system", content: SYSTEM_PROMPT },
        ...chatMessages.slice(0, -1).slice(-16).map((item) => ({
          role: item.role,
          content: item.text
        }))
      ];

      try {
        const answer = await streamXiaomanReply(promptMessages, (token) => {
          if (disposed || !pendingBubble) return;
          pendingBubble.textContent += token;
          chatHistory.scrollTop = chatHistory.scrollHeight;
        });
        pending.text = answer || "唔……我刚才好像没组织好语言，再说一次好不好？";
        saveChat();
        updateChat();
      } catch (error) {
        chatMessages = chatMessages.filter((item) => item.id !== pending.id);
        saveChat();
        updateChat();
        status.textContent = "这次生成没有成功：" + (error?.message || "请稍后重试");
        console.error("[xiaoman] Reply generation failed:", error);
      } finally {
        busy = false;
        if (!disposed) {
          setReady(ready);
          chatInput.focus();
        }
      }
    }

    function onChatKeydown(event) {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        chatForm.requestSubmit();
      }
    }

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
        id: makeId(),
        text,
        createdAt: new Date().toLocaleString("zh-CN", {
          month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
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

    chatForm.addEventListener("submit", onChatSubmit);
    chatInput.addEventListener("keydown", onChatKeydown);
    noteForm.addEventListener("submit", onNoteSubmit);
    notesList.addEventListener("click", onNotesClick);
    prepareBrain();
    updateChat();

    return () => {
      if (disposed) return;
      disposed = true;
      chatForm.removeEventListener("submit", onChatSubmit);
      chatInput.removeEventListener("keydown", onChatKeydown);
      noteForm.removeEventListener("submit", onNoteSubmit);
      notesList.removeEventListener("click", onNotesClick);
      container.replaceChildren();
    };
  }
});
