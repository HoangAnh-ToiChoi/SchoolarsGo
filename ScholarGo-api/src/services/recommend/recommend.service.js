import { AppError, recommend as recommendErrors } from '~/constants/errors.js';
import { OVERALL } from '~/constants/eligibility.js';
import { RANK_SOURCE, RECOMMEND_RANK_POOL } from '~/constants/rank.js';
import { extractIeltsScore } from '~/utils/helpers.js';
import { vnToday } from '~/utils/deadline.js';
import { toRankItem, toRankProfile } from '~/utils/recommend/rankPayload.js';
import recommendModel from '~/models/recommend/recommend.model.js';
import recommendMatchService from '~/services/recommend/recommendMatch.service.js';
import eligibilityService from '~/services/eligibility/eligibility.service.js';
import rankClient from '~/services/recommend/rankClient.js';
import {
  RECOMMEND_CORE_PROFILE_FIELDS,
  RECOMMEND_SUPPORTING_PROFILE_FIELDS,
  RECOMMEND_MIN_COMPLETENESS,
  RECOMMEND_MIN_MATCH_SCORE,
} from '~/constants/recommend.js';

class RecommendService {
  #normalizeProfile(profile) {
    return {
      ...profile,
      gpa: profile.gpa ? Number(profile.gpa) : null,
      ielts_score: extractIeltsScore(profile.english_level),
      document_count: Number(profile.document_count || 0),
      document_types: Array.isArray(profile.document_types) ? profile.document_types : [],
      intent_summary: [
        profile.target_major,
        profile.target_degree,
        profile.target_country,
        profile.target_intake,
        profile.bio,
      ].filter(Boolean).join(' '),
    };
  }

  #getProfileReadiness(profile) {
    const missingCore = RECOMMEND_CORE_PROFILE_FIELDS.filter(field => !profile[field]);
    const missingSupporting = RECOMMEND_SUPPORTING_PROFILE_FIELDS.filter(field => {
      if (field === 'document_count') return !profile.document_count;
      return !profile[field];
    });

    const coreCompleteness = (RECOMMEND_CORE_PROFILE_FIELDS.length - missingCore.length) / RECOMMEND_CORE_PROFILE_FIELDS.length;
    const supportingCompleteness =
      (RECOMMEND_SUPPORTING_PROFILE_FIELDS.length - missingSupporting.length) / RECOMMEND_SUPPORTING_PROFILE_FIELDS.length;
    const completeness = coreCompleteness * 0.75 + supportingCompleteness * 0.25;
    const confidence = completeness >= 0.82 ? 'high' : completeness >= 0.55 ? 'medium' : 'low';

    return {
      completeness,
      confidence,
      missing: missingCore,
      supporting_missing: missingSupporting,
      core_completeness: Number(coreCompleteness.toFixed(4)),
      supporting_completeness: Number(supportingCompleteness.toFixed(4)),
      document_count: profile.document_count || 0,
    };
  }

  #buildRecommendation(profile, readiness, scholarship) {
    const rule = recommendMatchService.ruleFit(profile, scholarship);
    const semantic = recommendMatchService.semanticFit(profile, scholarship);
    const score = Math.min(1, rule.score * 0.45 + semantic.score * 0.55);
    const reasons = [...rule.reasons];

    if (semantic.reason && !reasons.includes(semantic.reason)) {
      reasons.push(semantic.reason);
    }

    return {
      scholarship,
      match_score: Number(score.toFixed(4)),
      rule_score: Number(rule.score.toFixed(4)),
      semantic_score: Number(semantic.score.toFixed(4)),
      confidence: readiness.confidence,
      profile_gaps: readiness.missing,
      profile_enrichment_gaps: readiness.supporting_missing,
      profile_readiness: {
        overall: Number(readiness.completeness.toFixed(4)),
        core: readiness.core_completeness,
        supporting: readiness.supporting_completeness,
      },
      supporting_signals: {
        document_count: readiness.document_count,
        document_types: profile.document_types,
        has_bio: Boolean(profile.bio),
        has_target_intake: Boolean(profile.target_intake),
      },
      eligibility_blockers: rule.blockers,
      score_breakdown: {
        ...rule.breakdown,
        semantic: semantic.signals,
      },
      semantic_reason: semantic.reason,
      reasons,
      version: 'semantic_v2',
    };
  }

  // Bước 3: thay bản chấm điểm (cột nhẹ) bằng bản ghi hiển thị, giữ đúng thứ tự xếp hạng
  async #attachDetails(ranked) {
    const ids = ranked.map(item => item.scholarship.id);
    const details = await recommendModel.findByIds(ids);
    const byId = new Map(details.map(row => [row.id, row]));

    return ranked
      .filter(item => byId.has(item.scholarship.id))
      .map(item => ({ ...item, scholarship: byId.get(item.scholarship.id) }));
  }

  // Học bổng chắc chắn không đủ điều kiện (có tiêu chí "Thiếu") thì không gợi ý; "Chưa rõ" vẫn giữ
  #isNotIneligible(profile, scholarship, today) {
    const { overall } = eligibilityService.evaluate(profile, scholarship, today);
    return overall !== OVERALL.INELIGIBLE;
  }

  // Bước AI (B9): chấm lại các ứng viên đầu bảng theo luật. AI lỗi → null, nơi gọi giữ thứ tự theo luật
  async #rankWithAi(profile, byRules, topN) {
    const pool = byRules.slice(0, RECOMMEND_RANK_POOL);
    const items = pool.map(item => toRankItem(item.scholarship, { withRequirements: true }));
    const response = await rankClient.rank(toRankProfile(profile), items, { limit: topN, explain: true });
    if (!response) return null;

    const byId = new Map(pool.map(item => [item.scholarship.id, item]));
    const known = response.results.filter(result => byId.has(result.id));
    return known.map(result => this.#withAiScore(byId.get(result.id), result, response.model));
  }

  #withAiScore(item, result, model) {
    const aiReasons = (result.reasons ?? []).map(reason => reason.text);
    const reasons = aiReasons.length > 0 ? aiReasons : item.reasons;

    return { ...item, match_score: result.score, reasons, match_source: RANK_SOURCE.AI, version: `rank_v1:${model}` };
  }

  #withRulesSource(item) {
    return { ...item, match_source: RANK_SOURCE.RULES };
  }

  /** Mỗi phần tử có `match_source`: `ai` (dịch vụ /rank chấm) hoặc `rules` (dự phòng theo luật). */
  async recommend(userId, topN = 10) {
    const rawProfile = await recommendModel.findProfileByUserId(userId);
    const profile = rawProfile ? this.#normalizeProfile(rawProfile) : null;
    if (!profile) throw new AppError(recommendErrors.PROFILE_REQUIRED);

    const readiness = this.#getProfileReadiness(profile);
    if (readiness.completeness < RECOMMEND_MIN_COMPLETENESS) {
      throw new AppError(recommendErrors.PROFILE_INCOMPLETE);
    }

    const candidates = await recommendModel.findCandidates();
    const today = vnToday();
    const byRules = candidates
      .filter(scholarship => this.#isNotIneligible(profile, scholarship, today))
      .map(scholarship => this.#buildRecommendation(profile, readiness, scholarship))
      .filter(item => item.eligibility_blockers.length === 0)
      .filter(item => item.match_score > RECOMMEND_MIN_MATCH_SCORE)
      .sort((a, b) => b.match_score - a.match_score);

    // Chỉ gửi hồ sơ sang dịch vụ AI khi người dùng đã đồng ý (profiles.ai_consent); chưa đồng ý thì chấm theo luật
    const canUseAi = profile.ai_consent === true && byRules.length > 0;
    const byAi = canUseAi ? await this.#rankWithAi(profile, byRules, topN) : null;
    const byRulesTop = byRules.slice(0, topN);
    const ranked = byAi ?? byRulesTop.map(item => this.#withRulesSource(item));

    return this.#attachDetails(ranked);
  }
}

export default new RecommendService();