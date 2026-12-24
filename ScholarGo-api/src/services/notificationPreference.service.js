import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { AppError, notification as notificationErrors } from '~/constants/errors.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import {
  DEFAULT_PREFERENCES, NOTIFICATION_CHANNEL, NOTIFICATION_KIND, NOTIFICATION_KINDS,
} from '~/constants/notificationPreference.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { chunk } from '~/utils/chunk.js';
import notificationPreferenceModel from '~/models/notificationPreference.model.js';

const KIND_BY_LEVEL = Object.freeze({
  [MATCH_LEVEL.FILTER]: NOTIFICATION_KIND.FILTER,
  [MATCH_LEVEL.PROFILE]: NOTIFICATION_KIND.PROFILE,
  [MATCH_LEVEL.INTEREST]: NOTIFICATION_KIND.INTEREST,
});

/**
 * Kênh người dùng chọn cho từng loại thông báo (docs/notifications/spec.md 2.1). Không có dòng = DEFAULT_PREFERENCES.
 * Mọi nơi tạo / gửi thông báo hỏi kênh qua đây: off thì không tạo, instant thì gửi mail ngay, digest thì gom thứ Hai.
 */
class NotificationPreferenceService {
  async getForUser(userId) {
    const [row, aiConsent] = await Promise.all([
      notificationPreferenceModel.findByUser(userId),
      notificationPreferenceModel.findAiConsent(userId),
    ]);
    return { ...this.#withDefaults(row), ai_consent: aiConsent };
  }

  /** Đổi một phần kênh. Bật "hợp hồ sơ" khi chưa đồng ý cho AI đọc hồ sơ → 409. */
  async update(userId, changes) {
    const wantsProfile = changes.profile && changes.profile !== NOTIFICATION_CHANNEL.OFF;
    const aiConsent = await notificationPreferenceModel.findAiConsent(userId);
    if (wantsProfile && !aiConsent) throw new AppError(notificationErrors.AI_CONSENT_REQUIRED);

    const current = await notificationPreferenceModel.findByUser(userId);
    const merged = { ...this.#withDefaults(current), ...changes };
    const saved = await notificationPreferenceModel.upsert(userId, this.#pickKinds(merged));
    return { ...this.#withDefaults(saved), ai_consent: aiConsent };
  }

  /** Link hủy trong mail tóm tắt: mọi loại đang "gom mail thứ Hai" chuyển sang "chỉ chuông". Trả true khi đã đổi. */
  async stopDigest(userId) {
    const current = this.#withDefaults(await notificationPreferenceModel.findByUser(userId));
    const changed = Object.fromEntries(NOTIFICATION_KINDS.map(kind => [kind, this.#withoutDigest(current[kind])]));
    await notificationPreferenceModel.upsert(userId, changed);
    return true;
  }

  /** Kênh của nhiều người: Map userId → { deadline, filter, profile, interest } (đã điền mặc định). */
  async channelsFor(userIds) {
    const unique = [...new Set(userIds)];
    const parts = chunk(unique, ALERT_ID_CHUNK);
    const rows = (await Promise.all(parts.map(part => notificationPreferenceModel.findByUsers(part)))).flat();
    const byUser = new Map(rows.map(row => [row.user_id, row]));
    return new Map(unique.map(userId => [userId, this.#withDefaults(byUser.get(userId))]));
  }

  /** Người đã bật một loại mà mặc định đang tắt (hợp hồ sơ). */
  async findEnabledUserIds(kind) {
    return notificationPreferenceModel.findUserIdsEnabled(kind, NOTIFICATION_CHANNEL.OFF);
  }

  /** Loại của một dòng thông báo: nhắc hạn hoặc theo mức của "học bổng mới". */
  kindOf(row) {
    if (row.type === NOTIFICATION_TYPE.DEADLINE) return NOTIFICATION_KIND.DEADLINE;
    return KIND_BY_LEVEL[row.match_level ?? MATCH_LEVEL.FILTER];
  }

  channelOf(channels, row) {
    const prefs = channels.get(row.user_id) ?? DEFAULT_PREFERENCES;
    return prefs[this.kindOf(row)];
  }

  /** Bỏ dòng thuộc loại người dùng đã tắt. */
  async dropMuted(rows) {
    if (rows.length === 0) return rows;

    const channels = await this.channelsFor(rows.map(row => row.user_id));
    return rows.filter(row => this.channelOf(channels, row) !== NOTIFICATION_CHANNEL.OFF);
  }

  #withDefaults(row) {
    return { ...DEFAULT_PREFERENCES, ...this.#pickKinds(row ?? {}) };
  }

  #pickKinds(values) {
    const present = NOTIFICATION_KINDS.filter(kind => values[kind] !== undefined);
    return Object.fromEntries(present.map(kind => [kind, values[kind]]));
  }

  #withoutDigest(channel) {
    return channel === NOTIFICATION_CHANNEL.DIGEST ? NOTIFICATION_CHANNEL.BELL : channel;
  }
}

export default new NotificationPreferenceService();
