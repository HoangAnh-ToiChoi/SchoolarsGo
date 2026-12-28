import { getJsonModel } from '~/services/gemini.service.js';
import cvTextService from '~/services/cv/cvText.service.js';
import documentService from '~/services/document/document.service.js';
import removeContactInfo from '~/utils/cv/removeContactInfo.js';
import keepBirthYearOnly from '~/utils/cv/keepBirthYearOnly.js';
import withTimeout from '~/utils/withTimeout.js';
import { toGpa4 } from '~/utils/eligibility/eligibility.js';
import { isProduction } from '~/configs/app.config.js';
import { CV_PROMPT } from '~/constants/cvPrompt.js';
import { CV_AI_TIMEOUT_MS, CV_DOCUMENT_TYPE, CV_GENERATION_CONFIG, CV_TAG_OPEN, CV_TAG_CLOSE } from '~/constants/cv.js';
import { PROFILE_STORED_GPA_SCALE } from '~/constants/profile.js';
import { AppError, cv as cvErrors } from '~/constants/errors.js';
import { cvDraftSchema } from '~/validations/cv/cvDraft.validation.js';
import profileModel from '~/models/profile/profile.model.js';

class CvExtractService {
  /**
   * Đọc CV bằng AI rồi ghi thẳng vào hồ sơ (không còn bước xác nhận bản nháp).
   * Trường AI không đọc được giữ giá trị cũ; lĩnh vực + kỹ năng luôn ghi đè theo CV mới nhất.
   * File được lưu vào tài liệu của người dùng để đơn ứng tuyển gắn lại, không phải tải lần hai.
   */
  async extract(userId, file) {
    if (!file) throw new AppError(cvErrors.MISSING_FILE);

    const text = await cvTextService.extract(file.buffer);
    const yearOnly = keepBirthYearOnly(text);
    const safeText = removeContactInfo(yearOnly);

    const raw = await this.#askGemini(this.#buildPrompt(safeText));
    const extracted = this.#toExtracted(this.#parseDraft(raw));
    this.#logForDev(raw, extracted);

    const profile = await profileModel.saveCvExtract(userId, this.#toProfileUpdates(extracted));
    const document = await this.#keepFile(userId, file);
    return { profile, extracted, document };
  }

  // Hồ sơ đã ghi xong: lưu file lỗi thì trả null, không báo hỏng cả lượt đọc
  async #keepFile(userId, file) {
    try {
      return await documentService.upload(userId, CV_DOCUMENT_TYPE, file);
    } catch (err) {
      console.warn('[CV] Đã đọc CV nhưng không lưu được file:', err.message);
      return null;
    }
  }

  // Bỏ thẻ <cv> trong chữ CV để người viết CV không đóng thẻ sớm rồi chèn hướng dẫn
  #buildPrompt(text) {
    const withoutOpen = text.replaceAll(CV_TAG_OPEN, '');
    const content = withoutOpen.replaceAll(CV_TAG_CLOSE, '');
    return `${CV_PROMPT}\n${CV_TAG_OPEN}\n${content}\n${CV_TAG_CLOSE}`;
  }

  async #askGemini(prompt) {
    const model = getJsonModel(CV_GENERATION_CONFIG);
    if (!model) throw new AppError(cvErrors.AI_UNAVAILABLE);

    const answer = model.generateContent(prompt, { timeoutMs: CV_AI_TIMEOUT_MS, retryOverload: true });
    const result = await withTimeout(answer, CV_AI_TIMEOUT_MS, cvErrors.AI_TIMEOUT);
    return result.response.text();
  }

  // JSON hỏng → SyntaxError, errorHandle.controller (#aiBadResponseError) đổi thành 502. Sai khuôn thì ném thẳng AppError
  #parseDraft(raw) {
    const parsed = cvDraftSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) throw new AppError(cvErrors.AI_BAD_RESPONSE);
    // Dừng trước khi ghi: thực đơn, hóa đơn… mà ghi tiếp thì lĩnh vực và kỹ năng cũ trong hồ sơ bị xóa rỗng
    if (parsed.data.is_cv === false) throw new AppError(cvErrors.NOT_CV);
    return parsed.data;
  }

  #toExtracted(parsed) {
    const gpa4 = toGpa4(parsed.gpa, parsed.gpa_scale);

    return {
      gpa: gpa4 ?? undefined,
      certificates: parsed.certificates,
      birth_year: parsed.birth_year,
      current_degree: parsed.current_degree,
      major: parsed.major,
      experience: parsed.experience,
      fields: parsed.fields ?? [],
      skills: parsed.skills ?? [],
    };
  }

  // Chỉ trường có giá trị mới ghi (undefined bị bỏ để không xóa dữ liệu cũ). GPA đã quy về thang 4
  #toProfileUpdates(extracted) {
    const { fields, skills, ...profileFields } = extracted;
    const present = Object.entries(profileFields).filter(([, value]) => value !== undefined);
    const updates = Object.fromEntries(present);
    if (updates.gpa !== undefined) updates.gpa_scale = PROFILE_STORED_GPA_SCALE;

    return { ...updates, cv_fields: fields, cv_skills: skills };
  }

  // Môi trường dev: in câu trả lời gốc của Gemini và phần đã ghi để kiểm AI trích đúng chưa. Chữ CV đã bị che liên hệ trước khi gửi
  #logForDev(raw, extracted) {
    if (isProduction()) return;

    console.info('[CV] Gemini trả về (gốc):', raw);
    console.info('[CV] Sau kiểm tra, ghi vào hồ sơ:', JSON.stringify(extracted, null, 2));
  }
}

export default new CvExtractService();
