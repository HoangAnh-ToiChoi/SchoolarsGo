export const CHAT_QUERY_KEYS = Object.freeze({
  status: ['chatAi', 'status'],
  conversations: ['chatAi', 'conversations'],
  conversation: (id) => ['chatAi', 'conversation', id],
});

// Backend cache /health 60 giây (ngrok free giới hạn request): hỏi lại sớm hơn cũng chỉ nhận kết quả cũ
export const STATUS_STALE_MS = 60 * 1000;
