import { guessDocType } from './guessDocType';

/**
 * CV trong hồ sơ cần gắn sẵn vào đơn: `{ index, documentId }`, không có thì null.
 * Chỉ đơn còn chuẩn bị. Dòng CV từng gắn hoặc đã gỡ (có khóa document_id, kể cả null) thì để yên theo ý người dùng.
 */
export function findProfileCv({ status, checklist, documents }) {
  if (status !== 'draft') return null;

  const index = checklist.findIndex((item) => guessDocType(item.item) === 'cv');
  if (index < 0 || checklist[index].document_id !== undefined) return null;

  // Backend trả tài liệu mới nhất trước
  const cv = (documents ?? []).find((doc) => doc.type === 'cv');
  return cv ? { index, documentId: cv.id } : null;
}
