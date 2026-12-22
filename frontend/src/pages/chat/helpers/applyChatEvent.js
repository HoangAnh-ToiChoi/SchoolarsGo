// Bản nháp câu trả lời đang stream: dựng dần từ các sự kiện SSE của POST /chatAi/messages
export function createDraft() {
  return { mode: null, basicReason: null, queuePosition: null, step: null, content: '', sources: [], error: null, done: null };
}

// `mode` là chuỗi ("ai", bản cũ "basic") hoặc { mode: 'basic', reason } khi Express kèm lý do chế độ cơ bản
function readMode(data) {
  if (typeof data === 'string') return { mode: data, basicReason: null };
  return { mode: data?.mode ?? null, basicReason: typeof data?.reason === 'string' ? data.reason : null };
}

/** Áp một sự kiện SSE lên bản nháp, trả bản nháp mới (không sửa bản cũ). Sự kiện lạ → giữ nguyên. */
export function applyChatEvent(draft, event, data) {
  switch (event) {
    case 'mode':
      return { ...draft, ...readMode(data) };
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
