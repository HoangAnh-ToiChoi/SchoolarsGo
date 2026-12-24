// Bản nháp câu trả lời đang stream: dựng dần từ các sự kiện SSE của POST /chatAi/messages.
// `metrics`: số đo server gửi ngay trước `done`; `clientMs`: trình duyệt tự đo từ lúc gửi câu hỏi (ms), null = chưa đo
export function createDraft() {
  return {
    mode: null,
    basicReason: null,
    queuePosition: null,
    step: null,
    content: '',
    sources: [],
    error: null,
    done: null,
    metrics: null,
    clientMs: { firstToken: null, total: null },
  };
}

// `mode` là chuỗi ("ai", bản cũ "basic") hoặc { mode: 'basic', reason } khi Express kèm lý do chế độ cơ bản
function readMode(data) {
  if (typeof data === 'string') return { mode: data, basicReason: null };
  return { mode: data?.mode ?? null, basicReason: typeof data?.reason === 'string' ? data.reason : null };
}

// Không truyền hoặc sai kiểu → null: bảng số đo ghi "chưa đo được", không ghi 0
function toElapsed(elapsedMs) {
  return typeof elapsedMs === 'number' && Number.isFinite(elapsedMs) && elapsedMs >= 0 ? elapsedMs : null;
}

function addToken(draft, text, elapsedMs) {
  const content = draft.content + text;
  // Mốc "tới chữ đầu tiên": đúng sự kiện làm câu trả lời có chữ nhìn thấy được, không tính khoảng trắng mở đầu
  const isFirstText = draft.content.trim() === '' && content.trim() !== '';
  const clientMs = isFirstText ? { ...draft.clientMs, firstToken: toElapsed(elapsedMs) } : draft.clientMs;
  return { ...draft, content, queuePosition: null, clientMs };
}

/**
 * Áp một sự kiện SSE lên bản nháp, trả bản nháp mới (không sửa bản cũ). Sự kiện lạ → giữ nguyên.
 * `elapsedMs`: số ms từ lúc gửi câu hỏi tới lúc nhận sự kiện này (hook đo bằng performance.now()); bỏ trống thì `clientMs` giữ null.
 */
export function applyChatEvent(draft, event, data, elapsedMs) {
  switch (event) {
    case 'mode':
      return { ...draft, ...readMode(data) };
    case 'queue':
      return { ...draft, queuePosition: data?.position ?? null };
    case 'step':
      return { ...draft, step: data, queuePosition: null };
    case 'token':
      return typeof data === 'string' ? addToken(draft, data, elapsedMs) : draft;
    case 'sources':
      return { ...draft, sources: Array.isArray(data) ? data : [] };
    case 'metrics':
      return { ...draft, metrics: data !== null && typeof data === 'object' && !Array.isArray(data) ? data : null };
    case 'error':
      return { ...draft, error: { code: data?.code ?? null, message: data?.message ?? null } };
    case 'done':
      return { ...draft, done: data ?? {}, clientMs: { ...draft.clientMs, total: toElapsed(elapsedMs) } };
    default:
      return draft;
  }
}
