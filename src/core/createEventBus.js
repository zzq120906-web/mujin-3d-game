export function createEventBus() {
  const listeners = new Map();

  function on(eventName, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Event callback must be a function.");
    }

    const bucket = listeners.get(eventName) ?? new Set();
    bucket.add(callback);
    listeners.set(eventName, bucket);

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      bucket.delete(callback);
      if (bucket.size === 0) listeners.delete(eventName);
    };
  }

  function emit(eventName, payload) {
    const bucket = listeners.get(eventName);
    if (!bucket) return;

    for (const callback of [...bucket]) {
      try {
        callback(payload);
      } catch (error) {
        console.error("[room:event]", eventName, error);
      }
    }
  }

  function clear() {
    listeners.clear();
  }

  return Object.freeze({ on, emit, clear });
}
