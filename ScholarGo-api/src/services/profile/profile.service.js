import { AppError, profile as profileErrors } from '~/constants/errors.js';
import { PROFILE_VALID_DEGREES, PROFILE_ENGLISH_LEVEL_MAX, PROFILE_DEFAULT_GPA_SCALE, PROFILE_STORED_GPA_SCALE } from '~/constants/profile.js';
import { toGpa4 } from '~/utils/eligibility/eligibility.js';
import profileModel from '~/models/profile/profile.model.js';

class ProfileService {
  async getProfile(userId) {
    return profileModel.findByUserId(userId);
  }

  async updateProfile(userId, updates) {
    this.#validateUpdate(updates);
    const normalized = this.#normalizeGpa(updates);
    return profileModel.upsertProfile(userId, normalized);
  }

  // GPA thang 5 / 10 quy về thang 4 trước khi lưu (R33): cột gpa có CHECK 0–4, gợi ý so với min_gpa thang 4.
  // null = người dùng xóa GPA: ghi NULL, giữ nguyên gpa_scale
  #normalizeGpa(updates) {
    if (updates.gpa === undefined || updates.gpa === null) return updates;

    const scale = updates.gpa_scale || PROFILE_DEFAULT_GPA_SCALE;
    const gpa = toGpa4(parseFloat(updates.gpa), scale);

    return { ...updates, gpa, gpa_scale: PROFILE_STORED_GPA_SCALE };
  }

  // null (xóa giá trị) không cần kiểm
  #validateUpdate(updates) {
    if (updates.gpa !== undefined && updates.gpa !== null) {
      const gpa = parseFloat(updates.gpa);
      if (Number.isNaN(gpa)) throw new AppError(profileErrors.GPA_NOT_NUMBER);
      const maxGpa = updates.gpa_scale || PROFILE_DEFAULT_GPA_SCALE;
      if (gpa < 0 || gpa > maxGpa)
        throw new AppError(profileErrors.gpaOutOfRange(maxGpa));
    }

    if (updates.english_level !== undefined) {
      if (String(updates.english_level).length > PROFILE_ENGLISH_LEVEL_MAX)
        throw new AppError(profileErrors.ENGLISH_LEVEL_TOO_LONG);
    }

    if (updates.target_degree !== undefined && updates.target_degree !== null) {
      if (!PROFILE_VALID_DEGREES.includes(updates.target_degree))
        throw new AppError(profileErrors.INVALID_DEGREE);
    }
  }
}

export default new ProfileService();