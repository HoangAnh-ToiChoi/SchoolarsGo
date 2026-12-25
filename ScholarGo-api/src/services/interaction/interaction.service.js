import { AppError, scholarship as scholarshipErrors } from '~/constants/errors.js';
import { FOR_YOU_WINDOW_DAYS } from '~/constants/forYou.js';
import { addDays, vnToday } from '~/utils/deadline.js';
import { parseSearch } from '~/utils/scholarship/scholarshipSearch.js';
import interactionModel from '~/models/interaction/interaction.model.js';
import scholarshipModel from '~/models/scholarship/scholarship.model.js';

class InteractionService {
  /** Ghi một lượt mở trang chi tiết (mỗi ngày giờ VN tối đa một lượt mỗi học bổng). Học bổng không còn mở → 404. */
  async recordView(userId, scholarshipId) {
    const scholarship = await scholarshipModel.findEligibilityById(scholarshipId);
    if (!scholarship) throw new AppError(scholarshipErrors.NOT_FOUND);

    await interactionModel.insertView(userId, scholarshipId, vnToday());
  }

  /**
   * Ghi một lượt tìm làm tín hiệu sở thích: chỉ lưu phần nhận ra ("Nhật thạc sĩ" → Japan + Master), không lưu chữ gốc.
   * Từ khóa không có từ vựng nào (tên trường, "Cambridge") thì không ghi.
   */
  async recordSearch(userId, search) {
    const { countries, degrees, coverages } = parseSearch(search);
    if (!countries.length && !degrees.length && !coverages.length) return;

    const groups = [countries, degrees, coverages].map(values => [...values].sort().join(','));
    const termKey = groups.join('|');
    await interactionModel.insertSearch(userId, { term_key: termKey, countries, degrees, coverages }, vnToday());
  }

  /** Xóa lượt xem + lượt tìm ngoài cửa sổ 30 ngày (cá nhân hóa không dùng tới nữa). Trả tổng số dòng đã xóa. */
  async removeOldViews() {
    const firstKeptDay = addDays(vnToday(), 1 - FOR_YOU_WINDOW_DAYS);
    const [views, searches] = await Promise.all([
      interactionModel.deleteViewsBefore(firstKeptDay),
      interactionModel.deleteSearchesBefore(firstKeptDay),
    ]);

    return views + searches;
  }
}

export default new InteractionService();
