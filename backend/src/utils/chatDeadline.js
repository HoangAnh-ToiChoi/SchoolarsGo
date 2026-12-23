import { CHAT_AI_WAIT } from '~/constants/chat.js';

/**
 * Hai hạn chờ của một lượt gọi laptop, quá hạn thì gọi `onExpire`:
 * - im lặng: không có byte nào (kể cả ping), laptop đã mất;
 * - không tiến triển: còn ping nhưng trước chữ đầu tiên quá `totalMs` từ lúc gửi (hoặc từ lần cuối đổi vị trí, rời hàng đợi), sau chữ đầu
 *   tiên thì quá `totalMs` không có sự kiện mới.
 * Mốc các hạn chờ: CHAT_AI_WAIT.
 */
function createChatDeadline(onExpire, limits = CHAT_AI_WAIT) {
  const startedAt = performance.now();
  let hasText = false;
  let inQueue = false;
  let silence = setTimeout(onExpire, limits.startMs);
  const progress = setTimeout(onExpire, limits.totalMs);

  function getSilenceMs() {
    if (hasText) return limits.textGapMs;
    const elapsed = performance.now() - startedAt;
    if (elapsed > limits.earlyMs) return limits.gapMs;
    return Math.max(limits.startMs - elapsed, limits.earlyGapMs);
  }

  function restartSilence() {
    clearTimeout(silence);
    silence = setTimeout(onExpire, getSilenceMs());
  }

  return {
    onByte: restartSilence,
    onEvent(event, isText) {
      // Chữ đầu tiên: byte của nó vừa đặt hạn ngắn (trước khi biết là chữ), đặt lại hạn dài
      const isFirstText = isText && !hasText;
      hasText ||= isText;
      if (isFirstText) restartSilence();
      // Mỗi lần đổi vị trí trong hàng đợi thì tính lại từ đầu. `step` không tính lại, kẻo mỗi bước lại thêm 30 s
      if (hasText || inQueue || event === 'queue') progress.refresh();
      inQueue = event === 'queue';
    },
    clear() {
      clearTimeout(silence);
      clearTimeout(progress);
    },
  };
}

export default createChatDeadline;
