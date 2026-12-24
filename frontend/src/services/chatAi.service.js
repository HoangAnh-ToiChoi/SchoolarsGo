import api, { REFRESHABLE_CODES } from '~/utils/apiClient';
import { API_BASE_URL } from '~/utils/constants';
import { readSseStream } from '~/utils/sse';

async function readErrorBody(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// Cùng dạng lỗi apiClient trả (Error kèm status, code) để hook đọc một kiểu
function toRequestError(response, body) {
  const message = body?.message || 'Không gửi được câu hỏi, vui lòng thử lại.';
  return Object.assign(new Error(message), { status: response.status, code: body?.code, details: body?.errors });
}

async function postMessage(body, signal) {
  return fetch(`${API_BASE_URL}/chatAi/messages`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal,
  });
}

/**
 * Gửi một câu hỏi và gọi `onEvent(event, data)` cho từng sự kiện SSE (mode, queue, step, token, sources, metrics, error, done).
 * fetch không qua interceptor của apiClient: access token hết hạn (401) thì gọi /auth/me để apiClient tự làm mới
 * phiên (hoặc đăng xuất), rồi gửi lại đúng một lần.
 */
async function streamMessage({ body, signal, onEvent }) {
  // Bản demo (GitHub Pages) không có máy chủ: phát câu trả lời minh họa ở cùng lớp với fetch + SSE
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    const { streamDemoMessage } = await import('~/utils/demo/demoChatAi');
    return streamDemoMessage({ body, signal, onEvent });
  }
  let response = await postMessage(body, signal);
  if (response.status === 401) {
    const error = await readErrorBody(response);
    if (!REFRESHABLE_CODES.includes(error?.code)) throw toRequestError(response, error);
    await api.get('/auth/me');
    response = await postMessage(body, signal);
  }
  if (!response.ok || !response.body) throw toRequestError(response, await readErrorBody(response));

  for await (const { event, data } of readSseStream(response.body)) onEvent(event, data);
}

// Chatbot RAG (/chatAi): trạng thái + đồng ý, hội thoại, gửi tin dạng SSE
export const chatAiService = {
  getStatus: () => api.get('/chatAi/status'),
  // chat: false = rút lại đồng ý
  saveConsent: ({ chat, shareQuestions }) => api.put('/chatAi/consent', { chat, shareQuestions }),
  getConversations: () => api.get('/chatAi/conversations'),
  getConversation: (id) => api.get(`/chatAi/conversations/${encodeURIComponent(id)}`),
  deleteConversation: (id) => api.delete(`/chatAi/conversations/${encodeURIComponent(id)}`),
  streamMessage,
};
