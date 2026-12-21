import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { CHAT_QUERY_KEYS, STREAM_BROKEN_MESSAGE } from '~/pages/chat/constants';
import { appendTurnMessages, applyChatEvent, createDraft, getSendErrorMessage } from '~/pages/chat/helpers';
import { chatAiService } from '~/services/chatAi.service';

const CONSENT_REQUIRED = 'CHAT_CONSENT_REQUIRED';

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

  // Đổi sang hội thoại khác thì bỏ lượt đang chạy; riêng hội thoại vừa được chính lượt này tạo thì giữ nguyên
  useEffect(() => {
    if (conversationId && conversationId === createdIdRef.current) return;
    abortRef.current?.abort();
    setTurn(null);
    setFailure(null);
  }, [conversationId, scholarshipId]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function finish(question, clientMessageId, draft) {
    const id = draft.done.conversationId ?? conversationId;
    queryClient.setQueryData(CHAT_QUERY_KEYS.conversation(id), (previous) =>
      appendTurnMessages(previous, { conversationId: id, scholarshipId, question, clientMessageId, draft, now: new Date() })
    );
    queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversations });
    setTurn(null);
    if (draft.error) setFailure({ question, clientMessageId, message: draft.error.message || STREAM_BROKEN_MESSAGE });
    if (id && id !== conversationId) {
      createdIdRef.current = id;
      onCreated(id);
    }
  }

  function fail(question, clientMessageId, draft, message) {
    setTurn({ question, draft, streaming: false });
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
    setFailure(null);
    setTurn({ question, draft, streaming: true });

    const body = { conversationId, scholarshipId: conversationId ? null : scholarshipId, message: question, clientMessageId };
    const onEvent = (event, data) => {
      draft = applyChatEvent(draft, event, data);
      setTurn({ question, draft, streaming: true });
    };

    try {
      await chatAiService.streamMessage({ body, signal: controller.signal, onEvent });
    } catch (err) {
      if (controller.signal.aborted) return;
      // Đồng ý đã bị rút / hết phiên bản: tải lại trạng thái để trang hiện lại ô đồng ý
      if (err?.code === CONSENT_REQUIRED) queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.status });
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
