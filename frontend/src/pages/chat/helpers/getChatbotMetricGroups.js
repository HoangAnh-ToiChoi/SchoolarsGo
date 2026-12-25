import {
  METRIC_ANSWERS_WITHOUT_LLM,
  METRIC_FOUND,
  METRIC_MISSING,
  METRIC_NOTE,
  METRIC_PARALLEL_INTENTS,
  METRIC_RERANK_STEP_FALLBACK_LABEL,
  METRIC_RERANK_STEP_LABEL,
  METRIC_STEPS,
  METRIC_WRITE_FALLBACK_LABEL,
  METRIC_WRITE_LABEL,
} from '~/pages/chat/constants';

import { formatCount, toCountText } from './formatCount';
import { formatDay } from './formatDay';
import { formatDuration, toDurationText } from './formatDuration';
import { formatUsd } from './formatUsd';
import { getAnswerBy } from './getAnswerBy';
import { isCount, isMeasured } from './isMeasured';
import { pickLabel } from './pickLabel';

const row = (label, value) => ({ label, value });

// Bước không có độ trễ: phân biệt "không chạy ở lượt này" với "có chạy mà không có số"
function toStepDuration({ key, always }, chatbot) {
  const ms = chatbot.latencyMs?.[key];
  if (isMeasured(ms)) return formatDuration(ms);
  // Bước tra cứu có trả về tài liệu tức là đã chạy
  return always || isCount(chatbot.found?.[key]) ? METRIC_MISSING.notMeasured : METRIC_MISSING.notRun;
}

function toFoundCount(key, chatbot) {
  const count = chatbot.found?.[key];
  if (isCount(count)) return formatCount(count);
  return isMeasured(chatbot.latencyMs?.[key]) ? METRIC_MISSING.notMeasured : METRIC_MISSING.notRun;
}

// Câu soạn sẵn không qua bước viết nên không có số của bước đó; mọi câu khác thiếu số là chưa đo được
function toWriteMissing(answerBy) {
  return answerBy === 'canned' ? METRIC_MISSING.canned : METRIC_MISSING.notMeasured;
}

function toCost(chatbot) {
  const hasTokens = isCount(chatbot.tokensIn) && isCount(chatbot.tokensOut);
  // Có số token mà không có chi phí: model không nằm trong bảng giá của chatbot
  if (!isMeasured(chatbot.costUsd)) return hasTokens ? METRIC_MISSING.noPrice : METRIC_MISSING.notMeasured;

  const day = formatDay(chatbot.priceDate);
  return `khoảng ${formatUsd(chatbot.costUsd)} (${day ? `bảng giá ngày ${day}` : METRIC_MISSING.noPriceDate})`;
}

function toTimeGroup(chatbot, intent, answerBy, rerankLabel) {
  const { latencyMs } = chatbot;
  const writeMs = latencyMs?.generate;
  const isParallel = METRIC_PARALLEL_INTENTS.includes(intent) && isMeasured(latencyMs?.sql) && isMeasured(latencyMs?.rag);

  return {
    title: 'Thời gian chatbot đo',
    rows: [
      row('Cả lượt, gồm chờ hàng đợi', toDurationText(latencyMs?.total)),
      row('Tới chữ đầu tiên, gồm chờ hàng đợi', toDurationText(latencyMs?.firstToken)),
      ...METRIC_STEPS.map((step) => row(step.label, toStepDuration(step, chatbot))),
      row(rerankLabel.time, toStepDuration({ key: 'rerank', always: false }, chatbot)),
      row(
        pickLabel(METRIC_WRITE_LABEL, answerBy, METRIC_WRITE_FALLBACK_LABEL),
        isMeasured(writeMs) ? formatDuration(writeMs) : toWriteMissing(answerBy)
      ),
    ],
    note: isParallel ? METRIC_NOTE.parallel : null,
  };
}

function toFoundGroup(chatbot, answerBy, rerankLabel) {
  const handed = chatbot.found?.context;

  return {
    title: 'Số tài liệu chatbot đếm',
    rows: [
      ...METRIC_FOUND.map(({ key, label }) => row(label, toFoundCount(key, chatbot))),
      row(rerankLabel.found, toFoundCount('rerank', chatbot)),
      row('Đưa vào bước viết câu trả lời', isCount(handed) ? formatCount(handed) : toWriteMissing(answerBy)),
    ],
    note: null,
  };
}

function toTokenGroup(chatbot, answerBy) {
  return {
    title: 'Token do API của model báo, cộng mọi lần gọi trong lượt',
    rows: [
      row('Token vào', toCountText(chatbot.tokensIn)),
      row('Token ra', toCountText(chatbot.tokensOut)),
      row('Chi phí ước tính', toCost(chatbot)),
    ],
    note: METRIC_ANSWERS_WITHOUT_LLM.includes(answerBy) ? METRIC_NOTE.understandTokens : null,
  };
}

/**
 * Ba nhóm số của chatbot trong bảng "Số đo lượt này": thời gian từng bước, số tài liệu, token. `chatbot` là phần `chatbot` của
 * sự kiện `metrics` (mẫu contracts/chat/turnMetrics.json), `intent` lấy từ sự kiện `done`.
 * Nhãn theo đúng việc đã chạy ở lượt đó: bước sau tìm tài liệu là "xếp hạng lại" hay chỉ "cắt bớt" tùy `rerank`, bước viết là của
 * model hay của code tùy `answerBy`. Số thiếu thành chữ, không thành 0.
 */
export function getChatbotMetricGroups(chatbot, intent) {
  const answerBy = getAnswerBy(chatbot, intent);
  const rerankLabel = pickLabel(METRIC_RERANK_STEP_LABEL, chatbot.rerank, METRIC_RERANK_STEP_FALLBACK_LABEL);

  return [
    toTimeGroup(chatbot, intent, answerBy, rerankLabel),
    toFoundGroup(chatbot, answerBy, rerankLabel),
    toTokenGroup(chatbot, answerBy),
  ];
}
