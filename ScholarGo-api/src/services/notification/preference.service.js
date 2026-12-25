import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { AppError, notification as notificationErrors } from '~/constants/errors.js';
import { MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import {
  DEFAULT_PREFERENCES, NOTIFICATION_CHANNEL, NOTIFICATION_KIND, NOTIFICATION_KINDS,
} from '~/constants/notificationPreference.js';
import { chunk } from '~/utils/chunk.js';
import { readUnsubscribeToken } from '~/utils/notification/unsubscribeToken.js';
import preferenceModel from '~/models/notification/preference.model.js';

const KIND_BY_LEVEL = Object.freeze({
  [MATCH_LEVEL.FILTER]: NOTIFICATION_KIND.FILTER,
  [MATCH_LEVEL.PROFILE]: NOTIFICATION_KIND.PROFILE,
  [MATCH_LEVEL.INTEREST]: NOTIFICATION_KIND.INTEREST,
});
// Link hủy trong mail chỉ dừng mail gợi ý; nhắc hạn là việc người dùng tự đặt nên vẫn gửi
const SUGGESTION_KINDS = Object.freeze([NOTIFICATION_KIND.FILTER, NOTIFICATION_KIND.PROFILE, NOTIFICATION_KIND.INTEREST]);

/**
 * Kênh người dùng chọn cho từng loại thông báo: instant (chuông + mail), bell (chỉ chuông), off (không tạo).
 * Chưa có dòng trong bảng = DEFAULT_PREFERENCES. Mọi nơi tạo / gửi thông báo đều hỏi kênh ở đây.
 */
class PreferenceService {
  async getForUser(userId) {
    const [row, aiConsent] = await Promise.all([
      preferenceModel.findByUser(userId),
      preferenceModel.findAiConsent(userId),
    ]);
    return { ...this.#withDefaults(row), ai_consent: aiConsent };
  }

  /** Đổi một phần kênh. Bật "hợp hồ sơ" khi chưa đồng ý cho AI đọc hồ sơ → 409. */
  async update(userId, changes) {
    const current = await this.getForUser(userId);
    const wantsProfile = changes.profile && changes.profile !== NOTIFICATION_CHANNEL.OFF;
    if (wantsProfile && !current.ai_consent) throw new AppError(notificationErrors.AI_CONSENT_REQUIRED);

    const saved = await preferenceModel.upsert(userId, this.#pickKinds({ ...current, ...changes }));
    return { ...this.#withDefaults(saved), ai_consent: current.ai_consent };
  }

  /** Link hủy trong mail: loại gợi ý nào đang gửi mail thì chuyển sang chỉ chuông. Token sai → false. */
  async unsubscribe(token) {
    const userId = readUnsubscribeToken(token);
    if (!userId) return false;

    const values = this.#withDefaults(await preferenceModel.findByUser(userId));
    for (const kind of SUGGESTION_KINDS) {
      if (values[kind] === NOTIFICATION_CHANNEL.INSTANT) values[kind] = NOTIFICATION_CHANNEL.BELL;
    }
    await preferenceModel.upsert(userId, values);
    return true;
  }

  /** Kênh của nhiều người: Map userId → { deadline, filter, profile, interest } (đã điền mặc định). */
  async channelsFor(userIds) {
    const unique = [...new Set(userIds)];
    const parts = chunk(unique, ALERT_ID_CHUNK);
    const rows = (await Promise.all(parts.map(part => preferenceModel.findByUsers(part)))).flat();
    const byUser = new Map(rows.map(row => [row.user_id, row]));
    return new Map(unique.map(userId => [userId, this.#withDefaults(byUser.get(userId))]));
  }

  /** Người đã bật "hợp hồ sơ" (mặc định tắt nên phải tìm người bật thay vì hỏi từng người). */
  async findProfileMatchUserIds() {
    return preferenceModel.findUserIdsEnabled(NOTIFICATION_KIND.PROFILE, NOTIFICATION_CHANNEL.OFF);
  }

  /** Bỏ các thông báo thuộc loại người dùng đã tắt. */
  async dropMuted(rows) {
    return this.#filterByChannel(rows, channel => channel !== NOTIFICATION_CHANNEL.OFF);
  }

  /** Chỉ giữ các thông báo người dùng muốn nhận cả mail. */
  async keepMailed(rows) {
    return this.#filterByChannel(rows, channel => channel === NOTIFICATION_CHANNEL.INSTANT);
  }

  async #filterByChannel(rows, accepts) {
    const channels = await this.channelsFor(rows.map(row => row.user_id));
    return rows.filter(row => accepts(channels.get(row.user_id)[this.#kindOf(row)]));
  }

  // Loại của một dòng thông báo: nhắc hạn, hoặc theo mức của "học bổng mới"
  #kindOf(row) {
    return row.type === NOTIFICATION_TYPE.DEADLINE ? NOTIFICATION_KIND.DEADLINE : KIND_BY_LEVEL[row.match_level];
  }

  #withDefaults(row) {
    return { ...DEFAULT_PREFERENCES, ...this.#pickKinds(row ?? {}) };
  }

  #pickKinds(values) {
    const present = NOTIFICATION_KINDS.filter(kind => values[kind] !== undefined);
    return Object.fromEntries(present.map(kind => [kind, values[kind]]));
  }
}

export default new PreferenceService();
