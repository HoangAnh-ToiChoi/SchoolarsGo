// Bản nháp câu trả lời đang stream: dựng dần từ các sự kiện SSE của POST /chatAi/messages
export function createDraft() {
  return { mode: null, queuePosition: null, step: null, content: '', sources: [], error: null, done: null };
}

/** Áp một sự kiện SSE lên bản nháp, trả bản nháp mới (không sửa bản cũ). Sự kiện lạ → giữ nguyên. */
export function applyChatEvent(draft, event, data) {
  switch (event) {
    case 'mode':
      return { ...draft, mode: data };
    case 'queue':
      return { ...draft, queuePosition: data?.position ?? null };
    case 'step':
      return { ...draft, step: data, queuePosition: null };
    case 'token':
      return typeof data === 'string' ? { ...draft, content: draft.content + data, queuePosition: null } : draft;
    case 'sources':
      return { ...draft, sources: Array.isArray(data) ? data : [] };
    case 'error':
      return { ...draft, error: { code: data?.code ?? null, message: data?.message ?? null } };
    case 'done':
      return { ...draft, done: data ?? {} };
    default:
      return draft;
  }
}
