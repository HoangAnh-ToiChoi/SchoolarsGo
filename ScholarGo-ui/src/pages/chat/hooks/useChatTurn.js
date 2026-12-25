import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { CHAT_QUERY_KEYS, STREAM_BROKEN_MESSAGE } from '~/pages/chat/constants';
import { addTurnMetrics, appendTurnMessages, applyChatEvent, createDraft, getSendErrorMessage, isStatusOutdated } from '~/pages/chat/helpers';
import { chatAiService } from '~/services/chatAi.service';

/**
 * Một lượt hỏi đáp qua SSE. `turn` = câu hỏi + bản nháp đang stream (hoặc gửi hỏng trước khi server lưu);
 * xong lượt thì ghi cả hai tin vào cache hội thoại và bỏ `turn`. `failure` = lỗi + câu hỏi để thử lại.
 */
export function useChatTurn({ conversationId, scholarshipId, onCreated }) {
  const queryClient = useQueryClient();
  const [turn, setTurn] = useState(null);
  const [failure, setFailure] = useState(null);
  const abortRef = useRef(null);
  const createdIdRef = useRef(null);

  // Đổi sang hội thoại khác thì bỏ lượt đang chạy; riêng hội thoại vừa được chính lượt này tạo thì giữ nguyên. Chỉ giữ một
  // lần: sau này quay lại hội thoại đó từ hội thoại khác thì lượt và lỗi đang có là của hội thoại kia
  useEffect(() => {
    const createdId = createdIdRef.current;
    createdIdRef.current = null;
    if (conversationId && conversationId === createdId) return;
    abortRef.current?.abort();
    setTurn(null);
    setFailure(null);
  }, [conversationId, scholarshipId]);

  useEffect(() => () => abortRef.current?.abort(), []);

  /**
   * Hội thoại đang mở mà cache chưa đủ lịch sử (chưa tải xong, đang tải lại, hoặc lần tải trước hỏng): request chưa về đã đọc DB
   * trước khi lượt này được lưu, lúc về sẽ đè mất hai tin vừa ghi. Ghi lượt vào cache để thứ đang hiện không biến mất rồi tải lại
   * ở nền: cache đã có dữ liệu nên `invalidateQueries` tự bỏ request đang chạy và gọi lại. Bản tải lại thiếu lượt này thì nối lại;
   * hội thoại bị xóa trong lúc chờ (cache không còn) thì thôi. Tải lại hỏng thì cache vẫn giữ lượt, khung chat báo còn thiếu tin cũ.
   */
  function finish(question, clientMessageId, draft) {
    const id = draft.done.conversationId ?? conversationId;
    const queryKey = CHAT_QUERY_KEYS.conversation(id);
    const state = queryClient.getQueryState(queryKey);
    const isNew = id !== conversationId;
    const isPartial = !isNew && (!state?.data || state.fetchStatus !== 'idle' || state.isInvalidated);
    const saved = { conversationId: id, isNew, scholarshipId, question, clientMessageId, draft, now: new Date() };
    const conversations = queryClient.getQueryData(CHAT_QUERY_KEYS.conversations);

    queryClient.setQueryData(queryKey, (previous) => appendTurnMessages(previous, { ...saved, conversations }));
    if (isPartial) {
      const reload = queryClient.invalidateQueries({ queryKey });
      reload.then(() => queryClient.setQueryData(queryKey, (reloaded) => reloaded && appendTurnMessages(reloaded, saved)));
    }
    queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversations });
    setTurn(null);
    if (draft.error) setFailure({ question, clientMessageId, message: draft.error.message || STREAM_BROKEN_MESSAGE });
    if (id && isNew) {
      createdIdRef.current = id;
      onCreated(id);
    }
  }

  // Trợ lý vừa bật hoặc vừa tắt: hỏi lại để lời mời, nhãn và gợi ý trên trang khớp với câu trả lời
  function refreshStatus(draft) {
    const status = queryClient.getQueryData(CHAT_QUERY_KEYS.status);
    if (isStatusOutdated(status, draft)) queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.status });
  }

  function fail(question, clientMessageId, draft, message) {
    setTurn({ question, clientMessageId, draft, streaming: false });
    setFailure({ question, clientMessageId, message });
  }

  // clientMessageId: khóa của câu hỏi, giữ nguyên khi thử lại để server không lưu câu hỏi hai lần
  async function send(text, clientMessageId = crypto.randomUUID()) {
    const question = text.trim();
    if (!question || turn?.streaming) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    let draft = createDraft();
    // Trình duyệt tự bấm giờ từ lúc gửi: số này gồm cả đường mạng, khác số Express và chatbot tự đo
    const startedAt = performance.now();
    setFailure(null);
    setTurn({ question, clientMessageId, draft, streaming: true });

    const body = { conversationId, scholarshipId: conversationId ? null : scholarshipId, message: question, clientMessageId };
    const onEvent = (event, data) => {
      draft = applyChatEvent(draft, event, data, performance.now() - startedAt);
      if (event === 'mode') refreshStatus(draft);
      // Server không lưu số đo: giữ theo id tin trả lời để bảng số đo còn đó khi lượt đã thành tin đã lưu
      if (event === 'done') queryClient.setQueryData(CHAT_QUERY_KEYS.turnMetrics, (store) => addTurnMetrics(store, draft));
      setTurn({ question, clientMessageId, draft, streaming: true });
    };

    try {
      await chatAiService.streamMessage({ body, signal: controller.signal, onEvent });
    } catch (err) {
      if (controller.signal.aborted) return;
      fail(question, clientMessageId, draft, draft.content ? STREAM_BROKEN_MESSAGE : getSendErrorMessage(err));
      return;
    }
    if (controller.signal.aborted) return;
    if (!draft.done) {
      fail(question, clientMessageId, draft, draft.error?.message || STREAM_BROKEN_MESSAGE);
      return;
    }
    finish(question, clientMessageId, draft);
  }

  return {
    turn,
    failure,
    isStreaming: Boolean(turn?.streaming),
    send,
    retry: () => failure && send(failure.question, failure.clientMessageId),
  };
}
