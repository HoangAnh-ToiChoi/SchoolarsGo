import { getFrontendUrl } from '~/configs/app.config.js';
import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { DIGEST_WINDOW_DAYS, DIGEST_MAX_EMAILS, DIGEST_MAX_PER_GROUP, DIGEST_SUBJECT } from '~/constants/digest.js';
import { OUTBOX_KIND } from '~/constants/emailOutbox.js';
import { NOTIFICATION_CHANNEL } from '~/constants/notificationPreference.js';
import { SIMULATION_SKIP } from '~/constants/notificationPipeline.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { DAY_MS } from '~/constants/time.js';
import { chunk } from '~/utils/chunk.js';
import { vnToday, vnWeekStart } from '~/utils/deadline.js';
import { buildDigestMail } from '~/utils/digestMail.js';
import { createSingleFlight } from '~/utils/singleFlight.js';
import { createUnsubscribeToken, readUnsubscribeToken } from '~/utils/unsubscribeToken.js';
import digestModel from '~/models/digest.model.js';
import emailOutboxService from '~/services/emailOutbox.service.js';
import notificationPreferenceService from '~/services/notificationPreference.service.js';

const GROUP_BY_LEVEL = Object.freeze({ [MATCH_LEVEL.FILTER]: 'filter', [MATCH_LEVEL.PROFILE]: 'profile', [MATCH_LEVEL.INTEREST]: 'interest' });

/**
 * Email tóm tắt hằng tuần (8h sáng thứ Hai): mỗi người một email, 3 nhóm theo mức, CHỈ gồm loại người dùng chọn kênh
 * "gom mail thứ Hai". Giành quyền (đánh dấu digest_sent_at có điều kiện) rồi xếp vào hàng đợi email_outbox; worker
 * gửi và tự thử lại khi lỗi. dedupe_key theo tuần: chạy lại cùng tuần không xếp trùng.
 */
class WeeklyDigestService {
  #flight = createSingleFlight();

  /** Trong một tiến trình, lần gọi chồng dùng chung lượt đang chạy. */
  async sendWeeklyDigest({ now = new Date() } = {}) {
    return this.#flight.run('digest', () => this.#run(now));
  }

  /**
   * Mô phỏng (trang admin): xếp ngay mail tóm tắt của một người, lấy thông báo 7 ngày qua kể cả đã gửi và không đánh
   * dấu gì, nên bấm lại được và không ảnh hưởng lượt thật sáng thứ Hai.
   */
  async sendPreview(userId, { now = new Date() } = {}) {
    const rows = await digestModel.findRecentForUser(userId, this.#since(now));
    const groups = this.#buildGroups(rows, vnToday(now));
    const counts = { filter: groups.filter.length, profile: groups.profile.length, interest: groups.interest.length };
    const recipient = rows[0]?.users;
    if (this.#isEmpty(groups) || !recipient?.email) return { queued: 0, skipped: SIMULATION_SKIP.EMPTY, ...counts };

    const mail = this.#toMail(userId, recipient, groups, `digestPreview:${userId}:${now.getTime()}`);
    return { queued: await emailOutboxService.enqueue([mail]), skipped: null, ...counts };
  }

  async #run(now) {
    const rows = await digestModel.findPending(this.#since(now));
    const byUser = this.#groupByUser(rows);
    const userIds = [...byUser.keys()].slice(0, DIGEST_MAX_EMAILS);
    const channels = await notificationPreferenceService.channelsFor(userIds);

    const claimedAt = now.toISOString();
    const context = { channels, claimedAt, today: vnToday(now), week: vnWeekStart(now).slice(0, 10) };
    const prepared = await Promise.all(userIds.map(userId => this.#prepareUser(byUser.get(userId), context)));
    const ready = prepared.filter(Boolean);

    const queued = await this.#enqueueOrRelease(ready, claimedAt);
    return { users: userIds.length, queued };
  }

  // Một người: chỉ dòng thuộc loại "gom mail thứ Hai", giành quyền trước. Không còn học bổng mở thì giữ dấu, không gửi
  async #prepareUser(rows, { channels, claimedAt, today, week }) {
    const digestRows = rows.filter(row => notificationPreferenceService.channelOf(channels, row) === NOTIFICATION_CHANNEL.DIGEST);
    const claimed = new Set(await this.#claim(digestRows.map(row => row.id), claimedAt));
    if (claimed.size === 0) return null;

    const mine = digestRows.filter(row => claimed.has(row.id));
    const { user_id: userId, users } = mine[0];
    const groups = this.#buildGroups(mine, today);
    if (this.#isEmpty(groups) || !users?.email) return null;

    return { mail: this.#toMail(userId, users, groups, `digest:${userId}:${week}`), claimedIds: [...claimed] };
  }

  // Xếp hàng lỗi (DB tạm lỗi) thì trả lại quyền để lượt sau làm lại, không ai mất mail tuần này
  async #enqueueOrRelease(ready, claimedAt) {
    try {
      return await emailOutboxService.enqueue(ready.map(item => item.mail));
    } catch (err) {
      await this.#release(ready.flatMap(item => item.claimedIds), claimedAt);
      throw err;
    }
  }

  #toMail(userId, { email, full_name: name }, groups, dedupeKey) {
    const unsubscribeUrl = this.#unsubscribeUrl(userId);
    const { html, text } = buildDigestMail({ name, ...groups, frontendUrl: getFrontendUrl(), unsubscribeUrl });
    // RFC 8058: Gmail / Outlook hiện nút "Hủy đăng ký" ngay đầu thư, bấm là gửi POST tới link (không cần mở trang)
    const headers = { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };

    return { user_id: userId, kind: OUTBOX_KIND.DIGEST, to_email: email, subject: DIGEST_SUBJECT, html, body_text: text, headers, dedupe_key: dedupeKey };
  }

  #since(now) {
    return new Date(now.getTime() - DIGEST_WINDOW_DAYS * DAY_MS).toISOString();
  }

  #isEmpty(groups) {
    return Object.values(groups).every(list => list.length === 0);
  }

  // Mỗi học bổng một lần, vào nhóm của mức nhỏ nhất (rows đã xếp mức tăng dần)
  #buildGroups(rows, today) {
    const seen = new Set();
    const groups = { filter: [], profile: [], interest: [] };
    for (const row of rows) {
      const scholarship = row.scholarships;
      if (!this.#isOpen(scholarship, today) || seen.has(scholarship.id)) continue;

      seen.add(scholarship.id);
      const target = groups[GROUP_BY_LEVEL[row.match_level ?? MATCH_LEVEL.FILTER]];
      if (target.length < DIGEST_MAX_PER_GROUP) target.push(row);
    }

    return groups;
  }

  #isOpen(scholarship, today) {
    if (!scholarship || scholarship.is_active === false) return false;
    const deadlineDay = scholarship.deadline ? String(scholarship.deadline).slice(0, 10) : null;
    return deadlineDay === null || deadlineDay >= today;
  }

  #groupByUser(rows) {
    const sorted = [...rows].sort((a, b) => (a.match_level ?? 1) - (b.match_level ?? 1));
    const byUser = new Map();
    for (const row of sorted) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);

    return byUser;
  }

  // Link đi qua FRONTEND_URL/api: Vercel (production) và Vite (local) đều chuyển /api về backend
  #unsubscribeUrl(userId) {
    const token = createUnsubscribeToken(userId);
    return `${getFrontendUrl()}/api/digest/unsubscribe?token=${encodeURIComponent(token)}`;
  }

  async #claim(ids, claimedAt) {
    const parts = chunk(ids, ALERT_ID_CHUNK);
    const results = await Promise.all(parts.map(part => digestModel.claim(part, claimedAt)));
    return results.flat();
  }

  async #release(ids, claimedAt) {
    const parts = chunk(ids, ALERT_ID_CHUNK);
    await Promise.all(parts.map(part => digestModel.release(part, claimedAt)));
  }

  /** Link hủy trong email: token đúng thì mọi loại đang "gom mail thứ Hai" chuyển sang "chỉ chuông". */
  async unsubscribe(token) {
    const userId = readUnsubscribeToken(token);
    if (!userId) return false;

    return notificationPreferenceService.stopDigest(userId);
  }
}

export default new WeeklyDigestService();
