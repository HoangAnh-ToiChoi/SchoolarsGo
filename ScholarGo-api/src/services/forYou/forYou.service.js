import { OVERALL } from '~/constants/eligibility.js';
import {
  FOR_YOU_POOL, FOR_YOU_WINDOW_DAYS, FOR_YOU_HALF_LIFE_DAYS, FOR_YOU_ACTION_POINTS, FOR_YOU_MIN_SCORE,
} from '~/constants/forYou.js';
import { ANY_DEGREE } from '~/constants/scholarshipVocabulary.js';
import { addDays, daysBetween, toVnDate, vnToday } from '~/utils/deadline.js';
import forYouModel from '~/models/forYou/forYou.model.js';
import scholarshipModel from '~/models/scholarship/scholarship.model.js';
import eligibilityService from '~/services/eligibility/eligibility.service.js';
import forYouScoreService from '~/services/forYou/forYouScore.service.js';

// Hồ sơ trống (chưa tạo) vẫn chấm được: chỉ còn click
const EMPTY_PROFILE = Object.freeze({ cv_fields: [], cv_skills: [], cv_updated_at: null, certificates: [] });

class ForYouService {
  /**
   * Học bổng hợp người dùng nhất trong bộ lọc hiện tại, để FE đặt lên đầu trang Khám phá (kiểu YouTube).
   * Loại học bổng trượt điều kiện cứng và học bổng đã lưu / đã tạo đơn. Không có tín hiệu nào → danh sách rỗng.
   */
  async getForYou(userId, { limit, ...filters }) {
    const [context, candidates] = await Promise.all([
      this.buildUserContext(userId),
      forYouModel.findCandidates(filters, FOR_YOU_POOL),
    ]);

    const ranked = this.#rank(context, this.eligibleCandidates(context, candidates));
    const items = await this.#toCards(ranked.slice(0, limit));
    return { items, meta: { has_cv: context.hasCv, total: items.length } };
  }

  /**
   * Ngữ cảnh của một người (mail mời quay lại cũng dùng, nhưng so theo luật riêng ở notification/comebackMatch.service): hồ sơ, sở thích từ
   * hành vi 30 ngày (phai theo thời gian, "Không quan tâm" là điểm âm), học bổng đã lưu / có đơn,
   * học bổng đã mở xem trong 30 ngày đó (`viewedIds`: chỉ mail mời quay lại dùng để loại, trang Khám phá vẫn hiện).
   * `scoredAt`: tính 30 ngày và độ phai của hành vi tới lúc này (mail mời quay lại truyền lúc người đó rời web).
   */
  async buildUserContext(userId, now = new Date(), { scoredAt = now } = {}) {
    const today = vnToday(now);
    const scoredDay = vnToday(scoredAt);
    const sinceDay = addDays(scoredDay, 1 - FOR_YOU_WINDOW_DAYS);
    const sinceIso = `${sinceDay}T00:00:00+07:00`;

    const [profile, views, searches, saved, applications, dismissed, takenIds] = await Promise.all([
      forYouModel.findProfile(userId),
      forYouModel.findViewsSince(userId, sinceDay),
      forYouModel.findSearchesSince(userId, sinceDay),
      forYouModel.findSavedSince(userId, sinceIso),
      forYouModel.findApplicationsSince(userId, sinceIso),
      forYouModel.findDismissedSince(userId, sinceIso),
      forYouModel.findTakenScholarshipIds(userId),
    ]);

    const context = this.#buildContext(profile, { views, searches, saved, applications, dismissed }, scoredDay);
    const viewedIds = new Set(views.map(row => row.scholarships?.id));
    return { ...context, takenIds: new Set(takenIds), viewedIds, today };
  }

  // Hệ số phai: hành động hôm nay = 1, mỗi FOR_YOU_HALF_LIFE_DAYS ngày giảm một nửa
  #decay(day, today) {
    const age = Math.max(0, daysBetween(day, today));
    return 0.5 ** (age / FOR_YOU_HALF_LIFE_DAYS);
  }

  #signal(points, scholarship, day, today) {
    return { points: points * this.#decay(day, today), scholarship };
  }

  // Một lượt tìm thành học bổng "ảo" mang giá trị đã nhận ra; tìm nhiều nước một lúc thì chia đều điểm cho từng nước
  #searchSignals(row, today) {
    const countries = row.countries.length ? row.countries : [null];
    const points = FOR_YOU_ACTION_POINTS.search / countries.length;
    const shared = { degree: row.degrees[0] ?? null, coverage: row.coverages[0] ?? null };

    return countries.map(country => this.#signal(points, { ...shared, country }, row.searched_on, today));
  }

  #toSignals({ views, searches, saved, applications, dismissed }, today) {
    const points = FOR_YOU_ACTION_POINTS;
    const at = row => toVnDate(row.created_at);
    const viewSignals = views.map(row => this.#signal(points.view, row.scholarships, row.viewed_on, today));
    const searchSignals = searches.flatMap(row => this.#searchSignals(row, today));
    const savedSignals = saved.map(row => this.#signal(points.save, row.scholarships, at(row), today));
    const applySignals = applications.map(row => this.#signal(points.apply, row.scholarships, at(row), today));
    const dismissSignals = dismissed.map(row => this.#signal(points.dismiss, row.scholarships, toVnDate(row.dismissed_at), today));

    return [...viewSignals, ...searchSignals, ...savedSignals, ...applySignals, ...dismissSignals];
  }

  #buildContext(rawProfile, actions, today) {
    const profile = { ...EMPTY_PROFILE, ...rawProfile };
    const hasCv = Boolean(profile.cv_updated_at) && (profile.cv_fields.length > 0 || profile.cv_skills.length > 0);
    const hasBase = hasCv || this.#hasTargets(profile);

    const interests = forYouScoreService.buildInterests(this.#toSignals(actions, today));
    const weights = forYouScoreService.groupWeights(interests);
    const clickShare = forYouScoreService.clickShare(interests, hasBase);
    return { profile, hasCv, interests, weights, clickShare };
  }

  // Hồ sơ khai tay có mục tiêu nào chấm được không ('Any' = không giới hạn bậc, không cộng điểm bậc nào)
  #hasTargets(profile) {
    const hasDegree = Boolean(profile.target_degree) && profile.target_degree !== ANY_DEGREE;
    return Boolean(profile.target_country) || Boolean(profile.target_major) || hasDegree;
  }

  /** Cùng luật với /recommend và thông báo mức 2, 3: bỏ học bổng đã lưu / có đơn, chỉ loại khi chắc chắn trượt điều kiện. */
  eligibleCandidates(context, candidates) {
    const fresh = candidates.filter(scholarship => !context.takenIds.has(scholarship.id));

    return fresh.filter(scholarship => {
      const { overall } = eligibilityService.evaluate(context.profile, scholarship, context.today);
      return overall !== OVERALL.INELIGIBLE;
    });
  }

  // Điểm bằng nhau giữ thứ tự gốc (điểm liên quan, hạn gần) vì sort ổn định
  #rank(context, candidates) {
    const scored = candidates.map(scholarship => ({ id: scholarship.id, ...forYouScoreService.score(context, scholarship) }));
    const relevant = scored.filter(item => item.score >= FOR_YOU_MIN_SCORE);

    return relevant.sort((left, right) => right.score - left.score);
  }

  // Bước 3 (CLAUDE.md 4.10): lấy thẻ đầy đủ một lần theo id rồi ghép đúng thứ tự xếp hạng.
  // Học bổng đã lưu bị loại từ trước nên is_saved luôn false
  async #toCards(ranked) {
    const cards = await scholarshipModel.findCardsByIds(ranked.map(item => item.id));
    const byId = new Map(cards.map(card => [card.id, card]));

    const present = ranked.filter(item => byId.has(item.id));
    return present.map(item => ({ ...byId.get(item.id), is_saved: false, score: Number(item.score.toFixed(4)), reason: item.reason }));
  }
}

export default new ForYouService();
