import { getFrontendUrl } from '~/configs/app.config.js';
import { isMailConfigured, sendMail } from '~/configs/nodemailer.js';
import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import {
  DIGEST_WINDOW_DAYS, DIGEST_MAX_EMAILS, DIGEST_SEND_CONCURRENCY, DIGEST_MAX_PER_GROUP, DIGEST_SUBJECT,
} from '~/constants/digest.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { vnToday } from '~/utils/deadline.js';
import { buildDigestMail } from '~/utils/digestMail.js';
import { createUnsubscribeToken, readUnsubscribeToken } from '~/utils/unsubscribeToken.js';
import digestModel from '~/models/digest.model.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Email tóm tắt hằng tuần (B11): mỗi người một email gồm 2 nhóm "Khớp theo dõi" (mức 1) và "Hợp hồ sơ" (mức 2).
 * Không có học bổng còn mở thì không gửi. Giành quyền gửi (đánh dấu digest_sent_at có điều kiện) TRƯỚC khi gửi, nên
 * chạy nhiều server không gửi trùng; gửi lỗi thì trả lại quyền để lượt sau gửi lại.
 */
class WeeklyDigestService {
  #running = null;

  /** Trong một tiến trình, lần gọi chồng dùng chung lượt đang chạy. */
  async sendWeeklyDigest({ now = new Date() } = {}) {
    if (this.#running) return this.#running;

    this.#running = this.#run(now);
    try {
      return await this.#running;
    } finally {
      this.#running = null;
    }
  }

  async #run(now) {
    // Chưa cấu hình mail thì không đánh dấu gì: cấu hình xong lượt sau gửi đủ
    if (!isMailConfigured()) return { users: 0, sent: 0, skipped: 'mail chưa cấu hình' };

    const since = new Date(now.getTime() - DIGEST_WINDOW_DAYS * DAY_MS).toISOString();
    const rows = await digestModel.findPending(since);
    const byUser = this.#groupByUser(rows);
    const userIds = [...byUser.keys()].slice(0, DIGEST_MAX_EMAILS);
    const optedOut = await this.#findOptedOut(userIds);

    const claimedAt = now.toISOString();
    const today = vnToday(now);
    let sent = 0;
    // Gửi theo nhóm nhỏ (await trong vòng lặp có chủ ý: giới hạn số kết nối Gmail cùng lúc)
    for (const group of this.#chunk(userIds, DIGEST_SEND_CONCURRENCY)) {
      const results = await Promise.all(group.map(userId => this.#handleUser(byUser.get(userId), optedOut.has(userId), today, claimedAt)));
      sent += results.filter(Boolean).length;
    }

    return { users: userIds.length, sent };
  }

  // Một người: giành quyền trước. Tắt email / không còn học bổng mở thì giữ dấu đã giành (không gửi). Trả true khi đã gửi
  async #handleUser(rows, isOptedOut, today, claimedAt) {
    const claimed = new Set(await this.#claim(rows.map(row => row.id), claimedAt));
    if (claimed.size === 0) return false;

    const mine = rows.filter(row => claimed.has(row.id));
    const { user_id: userId, users } = mine[0];
    const groups = this.#buildGroups(mine, today);
    const isEmpty = groups.filter.length === 0 && groups.profile.length === 0;
    if (isOptedOut || isEmpty || !users?.email) return false;

    const sent = await this.#send(userId, users, groups);
    if (!sent) await this.#release([...claimed], claimedAt);
    return sent;
  }

  // try/catch có chủ ý: một người gửi lỗi (hộp thư sai, Gmail từ chối) không chặn người khác; không ghi địa chỉ ra log
  async #send(userId, { email, full_name: name }, groups) {
    const unsubscribeUrl = this.#unsubscribeUrl(userId);
    const { html, text } = buildDigestMail({ name, ...groups, frontendUrl: getFrontendUrl(), unsubscribeUrl });
    // RFC 8058: Gmail / Outlook hiện nút "Hủy đăng ký" ngay đầu thư, bấm là gửi POST tới link (không cần mở trang)
    const headers = { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
    try {
      return await sendMail({ to: email, subject: DIGEST_SUBJECT, html, text, headers });
    } catch (err) {
      console.warn('[Digest] Gửi một email thất bại, lượt sau gửi lại:', err.code ?? err.message);
      return false;
    }
  }

  // Bỏ học bổng đã tắt / quá hạn, mỗi học bổng một lần (đã ở mức 1 thì không lặp ở mức 2)
  #buildGroups(rows, today) {
    const seen = new Set();
    const groups = { filter: [], profile: [] };
    for (const row of rows) {
      const scholarship = row.scholarships;
      if (!this.#isOpen(scholarship, today) || seen.has(scholarship.id)) continue;

      seen.add(scholarship.id);
      const target = row.match_level === MATCH_LEVEL.PROFILE ? groups.profile : groups.filter;
      if (target.length < DIGEST_MAX_PER_GROUP) target.push(scholarship);
    }

    return groups;
  }

  #isOpen(scholarship, today) {
    if (!scholarship || scholarship.is_active === false) return false;
    const deadlineDay = scholarship.deadline ? String(scholarship.deadline).slice(0, 10) : null;
    return deadlineDay === null || deadlineDay >= today;
  }

  // Mức 1 đứng trước mức 2 để một học bổng có cả hai mức luôn vào nhóm "Khớp theo dõi"
  #groupByUser(rows) {
    const sorted = [...rows].sort((a, b) => (a.match_level ?? 1) - (b.match_level ?? 1));
    const byUser = new Map();
    for (const row of sorted) {
      const list = byUser.get(row.user_id) ?? [];
      list.push(row);
      byUser.set(row.user_id, list);
    }

    return byUser;
  }

  async #findOptedOut(userIds) {
    const parts = this.#chunk(userIds, ALERT_ID_CHUNK);
    const results = await Promise.all(parts.map(part => digestModel.findOptedOut(part)));
    return new Set(results.flat());
  }

  // Link đi qua FRONTEND_URL/api: Vercel (production) và Vite (local) đều chuyển /api về backend
  #unsubscribeUrl(userId) {
    const token = createUnsubscribeToken(userId);
    return `${getFrontendUrl()}/api/digest/unsubscribe?token=${encodeURIComponent(token)}`;
  }

  async #claim(ids, claimedAt) {
    const parts = this.#chunk(ids, ALERT_ID_CHUNK);
    const results = await Promise.all(parts.map(part => digestModel.claim(part, claimedAt)));
    return results.flat();
  }

  async #release(ids, claimedAt) {
    const parts = this.#chunk(ids, ALERT_ID_CHUNK);
    await Promise.all(parts.map(part => digestModel.release(part, claimedAt)));
  }

  /** Link hủy trong email: token đúng thì tắt email tóm tắt. Trả true khi đã tắt (token sai / không có hồ sơ → false). */
  async unsubscribe(token) {
    const userId = readUnsubscribeToken(token);
    if (!userId) return false;

    return digestModel.disableDigest(userId);
  }

  #chunk(items, size) {
    const parts = [];
    for (let start = 0; start < items.length; start += size) {
      parts.push(items.slice(start, start + size));
    }

    return parts;
  }
}

export default new WeeklyDigestService();
