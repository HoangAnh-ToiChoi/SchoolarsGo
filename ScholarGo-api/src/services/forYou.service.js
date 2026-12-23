import { OVERALL } from '~/constants/eligibility.js';
import { FOR_YOU_POOL, FOR_YOU_WINDOW_DAYS, FOR_YOU_ACTION_POINTS, FOR_YOU_MIN_SCORE } from '~/constants/forYou.js';
import { ANY_DEGREE } from '~/constants/scholarshipVocabulary.js';
import { addDays, vnToday } from '~/utils/deadline.js';
import forYouModel from '~/models/forYou.model.js';
import scholarshipModel from '~/models/scholarship.model.js';
import eligibilityService from '~/services/eligibility.service.js';
import forYouScoreService from '~/services/forYouScore.service.js';

// Hồ sơ trống (chưa tạo) vẫn chấm được: chỉ còn click
const EMPTY_PROFILE = Object.freeze({ cv_fields: [], cv_skills: [], cv_updated_at: null, certificates: [] });

class ForYouService {
  /**
   * Học bổng hợp người dùng nhất trong bộ lọc hiện tại, để FE đặt lên đầu trang Khám phá (kiểu YouTube).
   * Loại học bổng trượt điều kiện cứng và học bổng đã lưu / đã tạo đơn. Không có tín hiệu nào → danh sách rỗng.
   */
  async getForYou(userId, { limit, ...filters }) {
    const today = vnToday();
    const sinceDay = addDays(today, 1 - FOR_YOU_WINDOW_DAYS);
    const sinceIso = `${sinceDay}T00:00:00+07:00`;

    const [profile, views, searches, saved, applications, takenIds, candidates] = await Promise.all([
      forYouModel.findProfile(userId),
      forYouModel.findViewsSince(userId, sinceDay),
      forYouModel.findSearchesSince(userId, sinceDay),
      forYouModel.findSavedSince(userId, sinceIso),
      forYouModel.findApplicationsSince(userId, sinceIso),
      forYouModel.findTakenScholarshipIds(userId),
      forYouModel.findCandidates(filters, FOR_YOU_POOL),
    ]);

    const context = this.#buildContext(profile, { views, searches, saved, applications });
    const ranked = this.#rank(context, this.#eligibleCandidates(context.profile, candidates, takenIds, today));
    const items = await this.#toCards(ranked.slice(0, limit));
    return { items, meta: { has_cv: context.hasCv, total: items.length } };
  }

  // Một lượt tìm thành học bổng "ảo" mang giá trị đã nhận ra; tìm nhiều nước một lúc thì chia đều điểm cho từng nước
  #searchSignals(row) {
    const countries = row.countries.length ? row.countries : [null];
    const points = FOR_YOU_ACTION_POINTS.search / countries.length;
    const shared = { degree: row.degrees[0] ?? null, coverage: row.coverages[0] ?? null };

    return countries.map(country => ({ points, scholarship: { ...shared, country } }));
  }

  #toSignals({ views, searches, saved, applications }) {
    const viewSignals = views.map(row => ({ points: FOR_YOU_ACTION_POINTS.view, scholarship: row.scholarships }));
    const searchSignals = searches.flatMap(row => this.#searchSignals(row));
    const savedSignals = saved.map(row => ({ points: FOR_YOU_ACTION_POINTS.save, scholarship: row.scholarships }));
    const applySignals = applications.map(row => ({ points: FOR_YOU_ACTION_POINTS.apply, scholarship: row.scholarships }));

    return [...viewSignals, ...searchSignals, ...savedSignals, ...applySignals];
  }

  #buildContext(rawProfile, actions) {
    const profile = { ...EMPTY_PROFILE, ...rawProfile };
    const hasCv = Boolean(profile.cv_updated_at) && (profile.cv_fields.length > 0 || profile.cv_skills.length > 0);
    const hasBase = hasCv || this.#hasTargets(profile);

    const interests = forYouScoreService.buildInterests(this.#toSignals(actions));
    const weights = forYouScoreService.groupWeights(interests);
    const clickShare = forYouScoreService.clickShare(interests, hasBase);
    return { profile, hasCv, interests, weights, clickShare };
  }

  // Hồ sơ khai tay có mục tiêu nào chấm được không ('Any' = không giới hạn bậc, không cộng điểm bậc nào)
  #hasTargets(profile) {
    const hasDegree = Boolean(profile.target_degree) && profile.target_degree !== ANY_DEGREE;
    return Boolean(profile.target_country) || Boolean(profile.target_major) || hasDegree;
  }

  // Cùng luật với /recommend và chuông báo: chỉ loại khi chắc chắn trượt (thiếu thông tin thì vẫn giữ)
  #eligibleCandidates(profile, candidates, takenIds, today) {
    const taken = new Set(takenIds);
    const fresh = candidates.filter(scholarship => !taken.has(scholarship.id));

    return fresh.filter(scholarship => {
      const { overall } = eligibilityService.evaluate(profile, scholarship, today);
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
