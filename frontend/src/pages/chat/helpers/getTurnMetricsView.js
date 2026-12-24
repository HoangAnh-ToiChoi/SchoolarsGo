import {
  BASIC_REASON_LABEL,
  METRIC_CANNED_INTENTS,
  METRIC_FOUND,
  METRIC_INTENT_LABEL,
  METRIC_MISSING,
  METRIC_MODE_LABEL,
  METRIC_RERANK_LABEL,
  METRIC_STEPS,
  METRICS_TITLE,
} from '~/pages/chat/constants';

import { formatCount, formatDuration, formatUsd, isMeasured } from './formatMetric';

const row = (label, value) => ({ label, value });
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value !== '';
// Chỉ nhận khóa đã biết của bảng nhãn: giá trị lạ từ server không bao giờ được in nguyên văn
const pick = (labels, key) => (typeof key === 'string' && Object.hasOwn(labels, key) ? labels[key] : null);
const toDuration = (ms) => (isMeasured(ms) ? formatDuration(ms) : METRIC_MISSING.notMeasured);
const toCount = (value) => (isMeasured(value) ? formatCount(value) : METRIC_MISSING.notMeasured);
const toName = (value) => (isText(value) ? value : METRIC_MISSING.unknown);
const hasTokenCounts = (chatbot) => isMeasured(chatbot?.tokensIn) && isMeasured(chatbot?.tokensOut);

// Bước không có độ trễ: phân biệt "không chạy ở lượt này" với "có chạy mà không có số"
function toStepDuration(step, chatbot, intent) {
  const ms = chatbot.latencyMs?.[step];
  if (isMeasured(ms)) return formatDuration(ms);
  // Lượt nào chatbot cũng phải hiểu câu hỏi; bước tra cứu có trả về tài liệu tức là đã chạy
  if (step === 'understand' || isMeasured(chatbot.found?.[step])) return METRIC_MISSING.notMeasured;
  if (step !== 'generate') return METRIC_MISSING.notRun;
  // Câu chào và câu ngoài phạm vi dùng câu soạn sẵn; mọi loại câu hỏi khác đều qua bước viết
  return METRIC_CANNED_INTENTS.includes(intent) ? METRIC_MISSING.canned : METRIC_MISSING.notMeasured;
}

function toFoundCount(step, chatbot) {
  const count = chatbot.found?.[step];
  if (isMeasured(count)) return formatCount(count);
  return isMeasured(chatbot.latencyMs?.[step]) ? METRIC_MISSING.notMeasured : METRIC_MISSING.notRun;
}

function toCost(chatbot) {
  if (isMeasured(chatbot.costUsd)) return `khoảng ${formatUsd(chatbot.costUsd)}`;
  // Có số token mà không có chi phí: model không nằm trong bảng giá của chatbot
  return hasTokenCounts(chatbot) ? METRIC_MISSING.noPrice : METRIC_MISSING.notMeasured;
}

function toTurnRows(entry, chatbot) {
  const mode = row('Chế độ', pick(METRIC_MODE_LABEL, entry.mode) ?? METRIC_MISSING.unknown);
  if (entry.mode === 'basic') return [mode, row('Lý do', pick(BASIC_REASON_LABEL, entry.reason) ?? METRIC_MISSING.unknown)];
  if (entry.mode !== 'ai') return [mode];

  const intent = row('Phân loại câu hỏi', pick(METRIC_INTENT_LABEL, entry.intent) ?? METRIC_MISSING.unknown);
  if (!chatbot) return [mode, intent, row('Số đo của chatbot', METRIC_MISSING.noChatbot)];

  return [
    mode,
    intent,
    row('Model LLM', toName(chatbot.model)),
    row('Xếp hạng lại', pick(METRIC_RERANK_LABEL, chatbot.rerank) ?? METRIC_MISSING.unknown),
    row('Bản dữ liệu', toName(chatbot.dataVersion)),
  ];
}

function toServerRows(entry) {
  if (entry.mode !== 'basic') return [row('Tới khi đủ câu trả lời', toDuration(entry.serverMs))];
  return [
    // Laptop tắt hoặc bận thì Express chờ hết hạn rồi mới chuyển chế độ cơ bản: số này gồm cả quãng chờ đó
    row('Tới khi đủ câu trả lời, gồm thời gian chờ trợ lý AI nếu có', toDuration(entry.serverMs)),
    row('Riêng tra cứu theo luật', toDuration(entry.basicMs)),
  ];
}

function toChatbotGroups(chatbot, intent) {
  return [
    {
      title: 'Thời gian chatbot đo',
      rows: [
        row('Cả lượt, gồm chờ hàng đợi', toDuration(chatbot.latencyMs?.total)),
        row('Tới chữ đầu tiên', toDuration(chatbot.latencyMs?.firstToken)),
        ...METRIC_STEPS.map(({ key, label }) => row(label, toStepDuration(key, chatbot, intent))),
      ],
    },
    {
      title: 'Số tài liệu chatbot đếm',
      rows: [
        ...METRIC_FOUND.map(({ key, label }) => row(label, toFoundCount(key, chatbot))),
        row('Thẻ nguồn gửi kèm câu trả lời', toCount(chatbot.sources)),
      ],
    },
    {
      title: 'Token do API của model báo, cộng mọi lần gọi trong lượt',
      rows: [
        row('Token vào', toCount(chatbot.tokensIn)),
        row('Token ra', toCount(chatbot.tokensOut)),
        row('Chi phí ước tính', toCost(chatbot)),
      ],
    },
  ];
}

// Dòng tóm tắt chỉ ghép từ số có thật: phần nào không có thì bỏ, không thay bằng số khác
function toSummary(entry, chatbot) {
  const waited = entry.clientMs?.total;
  const parts = [
    METRICS_TITLE,
    isMeasured(waited) ? formatDuration(waited, { brief: true }) : null,
    isMeasured(chatbot?.sources) ? `${formatCount(chatbot.sources)} nguồn` : null,
    hasTokenCounts(chatbot) ? `${formatCount(chatbot.tokensIn + chatbot.tokensOut)} token` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/**
 * Một mục của kho số đo (helpers/addTurnMetrics) → `{ summary, groups: [{ title, rows: [{ label, value }] }] }` cho bảng
 * "Số đo lượt này". Mỗi nhóm ghi rõ lớp nào đo: trình duyệt, máy chủ web (Express) hay chatbot.
 * Không bịa số: giá trị thiếu, null hoặc sai kiểu thành chữ (METRIC_MISSING), số 0 thật vẫn là 0. Không có mục → null.
 */
export function getTurnMetricsView(entry) {
  if (!isObject(entry)) return null;

  const chatbot = entry.mode === 'ai' && isObject(entry.chatbot) ? entry.chatbot : null;
  const groups = [
    { title: 'Lượt này', rows: toTurnRows(entry, chatbot) },
    {
      title: 'Thời gian trình duyệt đo',
      rows: [
        row('Cả lượt, từ lúc gửi tới khi xong', toDuration(entry.clientMs?.total)),
        row('Tới chữ đầu tiên', toDuration(entry.clientMs?.firstToken)),
      ],
    },
    { title: 'Thời gian máy chủ web (Express) đo', rows: toServerRows(entry) },
    ...(chatbot ? toChatbotGroups(chatbot, entry.intent) : []),
  ];

  return { summary: toSummary(entry, chatbot), groups };
}
