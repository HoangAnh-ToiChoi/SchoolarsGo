import {
  BASIC_REASON_LABEL,
  METRIC_ANSWER_BY_LABEL,
  METRIC_DEFAULT_DATA_LABEL,
  METRIC_INTENT_LABEL,
  METRIC_MISSING,
  METRIC_MODE_LABEL,
  METRIC_RERANK_LABEL,
  METRICS_TITLE,
} from '~/pages/chat/constants';

import { formatCount, toCountText } from './formatCount';
import { formatDuration, toDurationText } from './formatDuration';
import { getAnswerBy } from './getAnswerBy';
import { getChatbotMetricGroups } from './getChatbotMetricGroups';
import { isCount, isMeasured } from './isMeasured';
import { isObject } from './isObject';
import { pickLabel } from './pickLabel';

const SERVER_TIME_LABEL = 'Từ lúc nhận câu hỏi tới khi đủ câu trả lời (chưa tính bước lưu sau đó)';

const row = (label, value) => ({ label, value });
const hasTokenCounts = (chatbot) => isCount(chatbot?.tokensIn) && isCount(chatbot?.tokensOut);

// Tên model và bản dữ liệu là hai chuỗi duy nhất của server được in nguyên văn (chữ thường, không thành link, key hay class)
function toName(value) {
  return typeof value === 'string' && value !== '' ? value : METRIC_MISSING.unknown;
}

function toTurnRows(entry, chatbot) {
  const mode = row('Chế độ', pickLabel(METRIC_MODE_LABEL, entry.mode));
  if (entry.mode === 'basic') return [mode, row('Lý do', pickLabel(BASIC_REASON_LABEL, entry.reason))];
  if (entry.mode !== 'ai') return [mode];

  const intent = row('Phân loại câu hỏi', pickLabel(METRIC_INTENT_LABEL, entry.intent));
  if (!chatbot) return [mode, intent, row('Số đo của chatbot', METRIC_MISSING.noChatbot)];

  return [
    mode,
    intent,
    row('Câu trả lời do', pickLabel(METRIC_ANSWER_BY_LABEL, getAnswerBy(chatbot, entry.intent))),
    row('Model LLM chatbot đang dùng', toName(chatbot.model)),
    row('Xếp hạng lại', pickLabel(METRIC_RERANK_LABEL, chatbot.rerank)),
    // Chuỗi rỗng là bộ dữ liệu mặc định của chatbot; thiếu hoặc sai kiểu mới là chưa rõ
    row('Bản dữ liệu', chatbot.dataVersion === '' ? METRIC_DEFAULT_DATA_LABEL : toName(chatbot.dataVersion)),
  ];
}

function toServerRows(entry) {
  // Express đếm sau khi đã lọc thẻ: đúng số thẻ trang nhận được, không phải số chatbot gửi đi. Gọi là "thẻ tài liệu":
  // câu trả lời không trích thẻ nào thì các thẻ hiện dưới "Tài liệu liên quan", không phải "Nguồn" của câu trả lời
  const cards = row('Thẻ tài liệu gửi kèm câu trả lời', toCountText(entry.sources));
  if (entry.mode !== 'basic') return [row(SERVER_TIME_LABEL, toDurationText(entry.serverMs)), cards];
  return [
    // Laptop tắt hoặc bận thì Express chờ hết hạn rồi mới chuyển chế độ cơ bản: số này gồm cả quãng chờ đó
    row(`${SERVER_TIME_LABEL}, gồm thời gian chờ trợ lý AI nếu có`, toDurationText(entry.serverMs)),
    row('Riêng tra cứu theo luật', toDurationText(entry.basicMs)),
    cards,
  ];
}

// Dòng tóm tắt chỉ ghép từ số có thật: phần nào không có thì bỏ, không thay bằng số khác
function toSummary(entry, chatbot) {
  const waited = entry.clientMs?.total;
  const parts = [
    METRICS_TITLE,
    isMeasured(waited) ? formatDuration(waited, { brief: true }) : null,
    isCount(entry.sources) ? `${formatCount(entry.sources)} thẻ tài liệu` : null,
    hasTokenCounts(chatbot) ? `${formatCount(chatbot.tokensIn + chatbot.tokensOut)} token` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/**
 * Một mục của kho số đo (helpers/addTurnMetrics, mẫu contracts/chat/turnMetricsPage.json kèm `intent` và `clientMs`) →
 * `{ summary, groups: [{ title, rows: [{ label, value }], note }] }` cho bảng "Số đo lượt này". Mỗi nhóm ghi rõ lớp nào đo:
 * trình duyệt, máy chủ web (Express) hay chatbot; `note` (hoặc null) là một dòng giải thích cách đọc số của nhóm đó.
 * Không bịa số: giá trị thiếu, null hoặc sai kiểu thành chữ (METRIC_MISSING), số 0 thật vẫn là 0. Không có mục → null.
 */
export function getTurnMetricsView(entry) {
  if (!isObject(entry)) return null;

  const chatbot = entry.mode === 'ai' && isObject(entry.chatbot) ? entry.chatbot : null;
  const groups = [
    { title: 'Lượt này', rows: toTurnRows(entry, chatbot), note: null },
    {
      title: 'Thời gian trình duyệt đo',
      rows: [
        row('Cả lượt, từ lúc gửi tới khi xong', toDurationText(entry.clientMs?.total)),
        row('Tới chữ đầu tiên', toDurationText(entry.clientMs?.firstToken)),
      ],
      note: null,
    },
    { title: 'Máy chủ web (Express) đo', rows: toServerRows(entry), note: null },
    ...(chatbot ? getChatbotMetricGroups(chatbot, entry.intent) : []),
  ];

  return { summary: toSummary(entry, chatbot), groups };
}
