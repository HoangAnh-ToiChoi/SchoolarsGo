import { AppError, scholarship as scholarshipErrors } from '~/constants/errors.js';
import { FOR_YOU_WINDOW_DAYS } from '~/constants/forYou.js';
import { addDays, vnToday } from '~/utils/deadline.js';
import interactionModel from '~/models/interaction.model.js';
import scholarshipModel from '~/models/scholarship.model.js';

class InteractionService {
  /** Ghi một lượt mở trang chi tiết (mỗi ngày giờ VN tối đa một lượt mỗi học bổng). Học bổng không còn mở → 404. */
  async recordView(userId, scholarshipId) {
    const scholarship = await scholarshipModel.findEligibilityById(scholarshipId);
    if (!scholarship) throw new AppError(scholarshipErrors.NOT_FOUND);

    await interactionModel.insertView(userId, scholarshipId, vnToday());
  }

  /** Xóa lượt xem ngoài cửa sổ 30 ngày (cá nhân hóa không dùng tới nữa). Trả số dòng đã xóa. */
  async removeOldViews() {
    const firstKeptDay = addDays(vnToday(), 1 - FOR_YOU_WINDOW_DAYS);
    return interactionModel.deleteViewsBefore(firstKeptDay);
  }
}

export default new InteractionService();
