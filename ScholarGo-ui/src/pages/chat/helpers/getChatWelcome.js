import {
  AI_OFF_NOTE,
  AI_WELCOME,
  BASIC_QUESTIONS,
  BASIC_SCHOLARSHIP_QUESTIONS,
  BASIC_SCHOLARSHIP_WELCOME,
  BASIC_WELCOME,
  ENABLE_AI_NOTE,
  SCHOLARSHIP_QUESTIONS,
  SUGGESTED_QUESTIONS,
  WELCOME_TITLE,
} from '~/pages/chat/constants';

/** Màn chào của hội thoại chưa có tin. `mode` từ getAssistantMode; `scholarship` = học bổng đang hỏi riêng (nếu có). */
export function getChatWelcome({ mode, scholarship }) {
  const title = scholarship ? `Hỏi về ${scholarship.title}` : WELCOME_TITLE;
  if (!mode.isBasic) {
    return { title, description: AI_WELCOME, questions: scholarship ? SCHOLARSHIP_QUESTIONS : SUGGESTED_QUESTIONS };
  }

  const ability = scholarship ? BASIC_SCHOLARSHIP_WELCOME : BASIC_WELCOME;
  return {
    title,
    description: mode.canEnable ? `${ability} ${ENABLE_AI_NOTE}` : `${AI_OFF_NOTE} ${ability}`,
    questions: scholarship ? BASIC_SCHOLARSHIP_QUESTIONS : BASIC_QUESTIONS,
  };
}
