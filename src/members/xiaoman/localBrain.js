export const XIAOMAN_MODEL_ID = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
let engine = null;
let enginePromise = null;
const progressListeners = new Set();

export async function loadXiaomanBrain(onProgress) {
  if (engine) return engine;
  if (typeof navigator === "undefined" || !navigator.gpu) {
    throw new Error("当前浏览器没有可用的 WebGPU，暂时不能在本设备本地运行小满。请尝试最新版 Chrome 或 Edge。");
  }

  if (typeof onProgress === "function") progressListeners.add(onProgress);

  if (!enginePromise) {
    enginePromise = (async () => {
      let phase = "加载本地推理引擎";
      try {
        const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
        phase = "下载模型文件并初始化 GPU";
        const instance = await CreateMLCEngine(XIAOMAN_MODEL_ID, {
          initProgressCallback(report) {
            for (const listener of progressListeners) {
              try { listener({ ...report, phase }); } catch (error) { console.warn("[xiaoman] Progress listener failed:", error); }
            }
          }
        });
        engine = instance;
        return instance;
      } catch (error) {
        const detail = error?.message || String(error);
        const diagnostic = new Error(`${phase}失败：${detail}`);
        diagnostic.cause = error;
        throw diagnostic;
      }
    })().catch((error) => {
      enginePromise = null;
      throw error;
    });
  }

  try {
    return await enginePromise;
  } finally {
    if (typeof onProgress === "function") progressListeners.delete(onProgress);
  }
}

export async function streamXiaomanReply(messages, onToken) {
  const activeEngine = await loadXiaomanBrain();
  const stream = await activeEngine.chat.completions.create({
    messages,
    stream: true,
    temperature: 0.82,
    top_p: 0.9,
    max_tokens: 260,
    frequency_penalty: 0.25
  });

  let answer = "";
  for await (const chunk of stream) {
    const token = chunk.choices?.[0]?.delta?.content ?? "";
    if (!token) continue;
    answer += token;
    onToken?.(token);
  }
  return answer.trim();
}
