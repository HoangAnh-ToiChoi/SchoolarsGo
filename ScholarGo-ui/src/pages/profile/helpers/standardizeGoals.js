import { STUDY_GOAL_FIELDS } from '~/pages/profile/constants';

import { findOption } from './findOption';

/** Mong muốn đã lưu kiểu gõ tay ("Nhật", "CNTT") → tên chuẩn để so được với học bổng. Chỉ trả ô cần đổi. */
export function standardizeGoals(profile) {
  const chipFields = STUDY_GOAL_FIELDS.filter(({ type }) => type === 'chips');
  const entries = chipFields.map(({ key, options }) => [key, findOption(options, profile?.[key])?.value]);

  return Object.fromEntries(entries.filter(([key, value]) => value && value !== profile[key]));
}
