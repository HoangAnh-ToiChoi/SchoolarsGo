// Chatbot RAG trên laptop (qua ngrok) và khóa route nội bộ cho laptop. Hàm, không phải hằng số, để test đổi env được

function getChatbotConfig() {
  const url = (process.env.CHATBOT_URL || '').replace(/\/+$/, '');
  const key = process.env.CHATBOT_KEY || '';

  // Thiếu URL hoặc khóa thì coi như laptop tắt: /chatAi trả lời bằng chế độ cơ bản
  return { url, key, enabled: Boolean(url) && Boolean(key) };
}

// Khóa riêng cho /internal/*: khác CHATBOT_KEY để lộ một khóa không mở được chiều kia
function getInternalKey() {
  return process.env.INTERNAL_KEY || '';
}

export { getChatbotConfig, getInternalKey };
