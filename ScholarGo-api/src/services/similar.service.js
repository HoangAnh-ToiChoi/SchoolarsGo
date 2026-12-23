import { AppError, scholarship as scholarshipErrors } from '~/constants/errors.js';
import {
  RANK_SOURCE, SIMILAR_LIMIT, SIMILAR_CANDIDATE_LIMIT, SIMILAR_CACHE_MS, SIMILAR_RULES_CACHE_MS, SIMILAR_CACHE_MAX,
} from '~/constants/rank.js';
import { toRankItem } from '~/utils/rankPayload.js';
import scholarshipModel from '~/models/scholarship.model.js';
import rankClient from '~/services/rankClient.js';

/**
 * "Học bổng tương tự" ở trang chi tiết (B13): dịch vụ AI so nội dung (/v1/similar).
 * AI lỗi thì dùng luật: cùng nước, cùng bậc học, cùng ngành. Kết quả AI giữ trong bộ nhớ 1 giờ theo id
 * vì route công khai và mỗi lần gọi AI tốn một request ra ngoài; kết quả luật giữ 5 phút. Nhiều request cùng id lúc
 * cache trống dùng chung một lượt tính (không gọi AI nhiều lần).
 */
class SimilarService {
  #cache = new Map();
  #inFlight = new Map();

  async getSimilar(rawId, now = Date.now()) {
    // UUID hoa / thường là một: khóa cache chung, không cho tạo nhiều khóa cho cùng học bổng để đẩy cache ra
    const scholarshipId = rawId.toLowerCase();
    // Luôn kiểm học bổng còn mở trước khi dùng cache: admin vừa tắt thì 404 ngay, không chờ cache hết hạn
    const source = await scholarshipModel.findSimilarSource(scholarshipId);
    if (!source) throw new AppError(scholarshipErrors.NOT_FOUND);

    const cached = this.#fromCache(scholarshipId, now);
    if (cached) return cached;

    const running = this.#inFlight.get(scholarshipId);
    if (running) return running;

    const task = this.#compute(source, scholarshipId, now);
    this.#inFlight.set(scholarshipId, task);
    try {
      return await task;
    } finally {
      this.#inFlight.delete(scholarshipId);
    }
  }

  async #compute(source, scholarshipId, now) {
    const candidates = await scholarshipModel.findSimilarCandidates(scholarshipId, SIMILAR_CANDIDATE_LIMIT);
    const aiIds = await this.#idsByAi(source, candidates);
    const ids = aiIds ?? this.#idsByRules(source, candidates);
    const cards = await scholarshipModel.findCardsByIds(ids);

    const result = { items: this.#inOrder(cards, ids), source: aiIds ? RANK_SOURCE.AI : RANK_SOURCE.RULES };
    this.#remember(scholarshipId, result, now + (aiIds ? SIMILAR_CACHE_MS : SIMILAR_RULES_CACHE_MS));

    return result;
  }

  async #idsByAi(source, candidates) {
    if (candidates.length === 0) return null;

    const item = toRankItem(source);
    const others = candidates.map(candidate => toRankItem(candidate));
    const response = await rankClient.similar(item, others, { limit: SIMILAR_LIMIT });

    return response ? response.results.map(result => result.id) : null;
  }

  // Dự phòng: mỗi điểm chung cộng 1, cùng điểm thì giữ thứ tự liên quan của DB (sort ổn định)
  #idsByRules(source, candidates) {
    const scored = candidates.map(candidate => ({ id: candidate.id, points: this.#sharedPoints(source, candidate) }));
    const related = scored.filter(entry => entry.points > 0);
    const sorted = related.sort((a, b) => b.points - a.points);

    return sorted.slice(0, SIMILAR_LIMIT).map(entry => entry.id);
  }

  #sharedPoints(source, candidate) {
    const sameCountry = Boolean(source.country) && candidate.country === source.country;
    const sameDegree = Boolean(source.degree) && candidate.degree === source.degree;
    const sameField = Boolean(source.field_of_study) && candidate.field_of_study === source.field_of_study;

    return Number(sameCountry) + Number(sameDegree) + Number(sameField);
  }

  #inOrder(cards, ids) {
    const byId = new Map(cards.map(card => [card.id, card]));
    return ids.filter(id => byId.has(id)).map(id => byId.get(id));
  }

  #fromCache(scholarshipId, now) {
    const entry = this.#cache.get(scholarshipId);
    if (!entry || now > entry.expiresAt) return null;

    return entry.value;
  }

  // Map giữ thứ tự thêm vào: đầy thì bỏ mục cũ nhất để bộ nhớ không tăng mãi
  #remember(scholarshipId, value, expiresAt) {
    if (this.#cache.size >= SIMILAR_CACHE_MAX) {
      const oldest = this.#cache.keys().next().value;
      this.#cache.delete(oldest);
    }

    this.#cache.delete(scholarshipId);
    this.#cache.set(scholarshipId, { expiresAt, value });
  }
}

export default new SimilarService();
