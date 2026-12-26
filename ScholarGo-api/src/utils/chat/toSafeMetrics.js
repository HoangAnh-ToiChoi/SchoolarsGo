import {
  CHAT_AI_METRIC_FOUND,
  CHAT_AI_METRIC_MAX,
  CHAT_AI_METRIC_NAME,
  CHAT_AI_METRIC_RERANKS,
  CHAT_AI_METRIC_STAGES,
  CHAT_AI_METRIC_WRITERS,
} from '~/constants/chat.js';
import toDay from '~/utils/chat/toDay.js';

// Thiếu, sai kiểu hoặc ngoài khoảng → null: trang chat để trống chứ không hiện số 0. NaN và vô hạn không qua được hai phép so
function toNumber(value, max) {
  const isValid = typeof value === 'number' && value >= 0 && value <= max;
  return isValid ? value : null;
}

function toMs(value) {
  return toNumber(value, CHAT_AI_METRIC_MAX.ms);
}

// Số token, số tài liệu là số đếm: số lẻ là dữ liệu hỏng
function toCount(value) {
  const count = toNumber(value, CHAT_AI_METRIC_MAX.count);
  return Number.isInteger(count) ? count : null;
}

function toName(value) {
  const isShort = typeof value === 'string' && value.length <= CHAT_AI_METRIC_MAX.name;
  return isShort && CHAT_AI_METRIC_NAME.test(value) ? value : null;
}

// Chuỗi rỗng là bản dữ liệu mặc định của chatbot, khác với "không rõ" (null)
function toDataVersion(value) {
  return value === '' ? '' : toName(value);
}

function toChoice(value, choices) {
  return choices.includes(value) ? value : null;
}

// Chỉ giữ các khóa đã biết có giá trị hợp lệ
function pick(source, keys, toValue) {
  const entries = keys.map(key => [key, toValue(source?.[key])]);
  const kept = entries.filter(([, value]) => value !== null);
  return Object.fromEntries(kept);
}

/** Số đo một lượt do chatbot gửi (sự kiện `metrics`, mẫu contracts/chat/turnMetrics.json) → phần an toàn để gửi FE. Không phải object → null. */
function toSafeMetrics(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const costUsd = toNumber(data.costUsd, CHAT_AI_METRIC_MAX.usd);

  return {
    latencyMs: pick(data.latencyMs, CHAT_AI_METRIC_STAGES, toMs),
    tokensIn: toCount(data.tokensIn),
    tokensOut: toCount(data.tokensOut),
    costUsd,
    // Ngày của bảng giá chỉ có nghĩa khi có chi phí
    priceDate: costUsd === null ? null : toDay(data.priceDate),
    found: pick(data.found, CHAT_AI_METRIC_FOUND, toCount),
    answerBy: toChoice(data.answerBy, CHAT_AI_METRIC_WRITERS),
    model: toName(data.model),
    rerank: toChoice(data.rerank, CHAT_AI_METRIC_RERANKS),
    dataVersion: toDataVersion(data.dataVersion),
  };
}

export default toSafeMetrics;
