import { createEventBus } from "./createEventBus.js";

const MESSAGE_KEY = "four-person-room.messages.v1";
const MESSAGE_LIMIT = 1500;

function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "msg-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
}

function readMessages() {
  try {
    const raw = localStorage.getItem(MESSAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) =>
      item &&
      typeof item.id === "string" &&
      typeof item.senderId === "string" &&
      typeof item.text === "string"
    ).slice(-MESSAGE_LIMIT);
  } catch (error) {
    console.warn("[room] Message history could not be read:", error);
    return [];
  }
}

export function createRoomRuntime(members, options = {}) {
  const memberIds = new Set(members.map((member) => member.id));
  const events = createEventBus();
  let messages = readMessages();

  function persist() {
    try {
      localStorage.setItem(MESSAGE_KEY, JSON.stringify(messages));
      return true;
    } catch (error) {
      console.error("[room] Message history could not be saved:", error);
      options.notify?.("本地保存失败，请检查浏览器存储空间。");
      return false;
    }
  }

  function addMessage({ senderId, text } = {}) {
    if (!memberIds.has(senderId)) {
      throw new Error("Unknown message sender: " + String(senderId));
    }

    const content = String(text ?? "").trim();
    if (!content) return null;
    if (content.length > 24000) {
      throw new Error("单条消息不能超过 24000 个字符。");
    }

    const message = {
      id: createId(),
      senderId,
      text: content,
      createdAt: new Date().toISOString()
    };

    messages = [...messages, message].slice(-MESSAGE_LIMIT);
    persist();
    events.emit("message:add", { ...message });
    events.emit("room:change", { type: "message:add", message: { ...message } });
    return { ...message };
  }

  function clearMessages() {
    messages = [];
    persist();
    events.emit("message:clear", null);
    events.emit("room:change", { type: "message:clear" });
  }

  const storage = Object.freeze({
    get(memberId, key, fallback = null) {
      if (!memberIds.has(memberId)) throw new Error("Unknown member storage namespace.");
      try {
        const raw = localStorage.getItem("four-person-room.member." + memberId + "." + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (error) {
        console.warn("[room] Member storage read failed:", memberId, key, error);
        return fallback;
      }
    },

    set(memberId, key, value) {
      if (!memberIds.has(memberId)) throw new Error("Unknown member storage namespace.");
      try {
        localStorage.setItem(
          "four-person-room.member." + memberId + "." + key,
          JSON.stringify(value)
        );
        return true;
      } catch (error) {
        console.error("[room] Member storage write failed:", memberId, key, error);
        return false;
      }
    },

    remove(memberId, key) {
      if (!memberIds.has(memberId)) throw new Error("Unknown member storage namespace.");
      localStorage.removeItem("four-person-room.member." + memberId + "." + key);
    }
  });

  return Object.freeze({
    getMessages() {
      return messages.map((message) => ({ ...message }));
    },
    addMessage,
    clearMessages,
    on: events.on,
    emit: events.emit,
    notify(message) {
      options.notify?.(String(message ?? ""));
    },
    storage
  });
}
