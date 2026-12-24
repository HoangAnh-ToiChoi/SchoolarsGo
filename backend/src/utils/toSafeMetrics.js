import {
  CHAT_AI_METRIC_FOUND,
  CHAT_AI_METRIC_MAX,
  CHAT_AI_METRIC_RERANKS,
  CHAT_AI_METRIC_STAGES,
} from '~/constants/chat.js';

// Tên model / bản dữ liệu: chỉ chữ, số và vài dấu nối, không đưa chữ tự do từ laptop tới người dùng
const NAME = /^[\w.\-/:@]+$/;

// Thiếu, sai kiểu hoặc ngoài khoảng → null: trang chat để trống chứ không hiện số 0
function toNumber(value, max) {
  const isValid = typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
  return isValid ? value : null;
}

function toName(value) {
  const isValid = typeof value === 'string' && value.length <= CHAT_AI_METRIC_MAX.name && NAME.test(value);
  return isValid ? value : null;
}

// Chỉ giữ các khóa đã biết có giá trị hợp lệ
function pickNumbers(source, keys, max) {
  const entries = keys.map(key => [key, toNumber(source?.[key], max)]);
  const kept = entries.filter(([, value]) => value !== null);
  return Object.fromEntries(kept);
}

/** Số đo một lượt do chatbot gửi (sự kiện `metrics`) → phần an toàn để gửi FE. Không phải object → null. */
function toSafeMetrics(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

  return {
    latencyMs: pickNumbers(data.latencyMs, CHAT_AI_METRIC_STAGES, CHAT_AI_METRIC_MAX.ms),
    tokensIn: toNumber(data.tokensIn, CHAT_AI_METRIC_MAX.count),
    tokensOut: toNumber(data.tokensOut, CHAT_AI_METRIC_MAX.count),
    costUsd: toNumber(data.costUsd, CHAT_AI_METRIC_MAX.usd),
    found: pickNumbers(data.found, CHAT_AI_METRIC_FOUND, CHAT_AI_METRIC_MAX.count),
    sources: toNumber(data.sources, CHAT_AI_METRIC_MAX.count),
    model: toName(data.model),
    rerank: CHAT_AI_METRIC_RERANKS.includes(data.rerank) ? data.rerank : null,
    dataVersion: toName(data.dataVersion),
  };
}

export default toSafeMetrics;
