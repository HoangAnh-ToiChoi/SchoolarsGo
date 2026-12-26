export const CHAT_QUERY_KEYS = Object.freeze({
  status: ['chatAi', 'status'],
  conversations: ['chatAi', 'conversations'],
  conversation: (id) => ['chatAi', 'conversation', id],
  // Số đo của các lượt đã hỏi trong phiên này, theo id tin trả lời. Chỉ nằm trong cache, không có API nào trả
  turnMetrics: ['chatAi', 'turnMetrics'],
});

// Backend cache /health 60 giây (ngrok free giới hạn request): hỏi lại sớm hơn cũng chỉ nhận kết quả cũ
export const STATUS_STALE_MS = 60 * 1000;
