// Chatbot RAG trên laptop (qua ngrok) và khóa route nội bộ cho laptop. Hàm, không phải hằng số, để test đổi env được

function getChatbotConfig() {
  const url = (process.env.CHATBOT_URL || '').replace(/\/+$/, '');
  const key = process.env.CHATBOT_KEY || '';

  // Thiếu URL hoặc khóa thì coi như laptop tắt: /chatAi trả lời bằng chế độ cơ bản
  return { url, key, enabled: Boolean(url) && Boolean(key) };
}

// Khóa riêng cho /internal/*: khác CHATBOT_KEY để lộ một khóa không mở được chiều kia
const INTERNAL_KEY_MIN_LENGTH = 32;

// Khóa ngắn hoặc trùng CHATBOT_KEY coi như chưa đặt (route nội bộ luôn 401): tránh bị dò khóa
function getInternalKey() {
  const key = process.env.INTERNAL_KEY || '';
  if (key.length < INTERNAL_KEY_MIN_LENGTH || key === process.env.CHATBOT_KEY) return '';
  return key;
}

export { getChatbotConfig, getInternalKey };
