import { CV_ALLOWED_EXTENSIONS } from '~/utils/constants';
import { CV_MAX_FILE_SIZE } from '~/pages/profile/constants';

/** Kiểm tra file CV chọn từ máy: chỉ nhận .pdf, .docx và tối đa 5MB. */
export function validateCvFile(file) {
  if (!file) return { valid: false, error: 'Vui lòng chọn file CV (.pdf hoặc .docx).' };

  const name = String(file.name || '').toLowerCase();
  const hasValidExt = CV_ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext));
  if (!hasValidExt) {
    return { valid: false, error: 'Chỉ chấp nhận file định dạng .pdf hoặc .docx.' };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'File CV rỗng, vui lòng chọn file hợp lệ.' };
  }

  if (file.size > CV_MAX_FILE_SIZE) {
    return { valid: false, error: 'Dung lượng file CV vượt quá giới hạn 5MB.' };
  }

  return { valid: true, error: null };
}
