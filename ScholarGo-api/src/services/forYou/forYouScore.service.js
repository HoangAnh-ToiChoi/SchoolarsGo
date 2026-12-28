import { canonicalCountry, canonicalCoverage, isSameCountry } from '~/utils/scholarship/scholarshipVocabulary.js';
import { fieldMatch } from '~/utils/recommend/fieldMatch.js';
import { similarity } from '~/utils/recommend/textSimilarity.js';
import { FIELD_MATCH_SCORES } from '~/constants/fieldTaxonomy.js';
import {
  FOR_YOU_GROUP_WEIGHTS, FOR_YOU_CLICK_MAX_SHARE, FOR_YOU_CLICK_FULL_POINTS, FOR_YOU_CV_BASE_SHARE,
  FOR_YOU_CV_WEIGHTS, FOR_YOU_PROFILE_WEIGHTS, FOR_YOU_REASON_MIN, FOR_YOU_COVERAGE_LABELS,
} from '~/constants/forYou.js';

const GROUPS = Object.keys(FOR_YOU_GROUP_WEIGHTS);

/**
 * Chấm độ hợp giữa một người và một học bổng (hàm thuần, không gọi DB): nền từ CV + hồ sơ khai tay,
 * sở thích từ click 30 ngày (4 nhóm: nước, tiền, trường, điều kiện). forYou.service dùng để xếp hạng.
 */
class ForYouScoreService {
  #key(value) {
    return String(value || '').trim().toLowerCase();
  }

  // Giá trị của học bổng trong từng nhóm. Điều kiện = bậc học (ngành so riêng bằng độ giống chữ)
  #groupValues(scholarship) {
    const country = canonicalCountry(scholarship.country) ?? scholarship.country;
    const coverage = canonicalCoverage(scholarship.coverage) ?? scholarship.coverage;
    const school = scholarship.university || scholarship.provider;

    return { country: this.#key(country), coverage: this.#key(coverage), school: this.#key(school), condition: this.#key(scholarship.degree) };
  }

  #addPoints(map, key, points) {
    if (!key) return;
    map.set(key, (map.get(key) || 0) + points);
  }

  /** Gom hành vi thành điểm theo giá trị của từng nhóm. `signals` = [{ points, scholarship }]; điểm âm = "Không quan tâm". */
  buildInterests(signals) {
    const groups = Object.fromEntries(GROUPS.map(group => [group, new Map()]));
    const fields = new Map();
    let totalPoints = 0;

    for (const { points, scholarship } of signals) {
      if (!scholarship) continue;
      const values = this.#groupValues(scholarship);
      GROUPS.forEach(group => this.#addPoints(groups[group], values[group], points));
      this.#addPoints(fields, scholarship.field_of_study, points);
      // Chỉ hành vi tích cực mới tính là "đủ dữ liệu"; điểm âm chỉ kéo giá trị xuống
      totalPoints += Math.max(0, points);
    }

    return { groups, fields, totalPoints };
  }

  #maxPoints(map) {
    return Math.max(0, ...map.values());
  }

  #concentration(map) {
    const total = [...map.values()].reduce((sum, points) => sum + Math.max(0, points), 0);
    return total > 0 ? this.#maxPoints(map) / total : 0;
  }

  /** Trọng số nhóm của riêng người này: click dồn vào một giá trị (toàn học bổng Nhật) thì nhóm đó nặng lên. */
  groupWeights(interests) {
    const raw = GROUPS.map(group => FOR_YOU_GROUP_WEIGHTS[group] * (0.5 + this.#concentration(interests.groups[group])));
    const total = raw.reduce((sum, weight) => sum + weight, 0);

    return Object.fromEntries(GROUPS.map((group, index) => [group, raw[index] / total]));
  }

  /** Phần click được chiếm: 0 khi chưa click, tăng dần tới 60% khi đủ điểm. Không có nền (CV / mục tiêu) thì click chiếm hết. */
  clickShare(interests, hasBase = true) {
    if (!hasBase) return interests.totalPoints > 0 ? 1 : 0;

    const progress = Math.min(1, interests.totalPoints / FOR_YOU_CLICK_FULL_POINTS);
    return FOR_YOU_CLICK_MAX_SHARE * progress;
  }

  #share(map, key) {
    const max = this.#maxPoints(map);
    return max > 0 ? (map.get(key) || 0) / max : 0;
  }

  #fieldShare(fields, fieldOfStudy) {
    const max = this.#maxPoints(fields);
    if (!max || !fieldOfStudy) return 0;

    const shares = [...fields].map(([field, points]) => similarity(field, fieldOfStudy) * (points / max));
    return Math.max(0, ...shares);
  }

  #clickFit(context, scholarship) {
    const values = this.#groupValues(scholarship);
    const shares = Object.fromEntries(GROUPS.map(group => [group, this.#share(context.interests.groups[group], values[group])]));
    const fieldShare = this.#fieldShare(context.interests.fields, scholarship.field_of_study);
    shares.condition = (shares.condition + fieldShare) / 2;

    const parts = GROUPS.map(group => ({ group, value: context.weights[group] * shares[group], share: shares[group] }));
    const score = parts.reduce((sum, part) => sum + part.value, 0);
    return { score, parts };
  }

  #cvFit(profile, scholarship) {
    const fieldText = scholarship.field_of_study || scholarship.title;
    // Lĩnh vực đầu là ngành thật trong CV, các mục sau là ngành gần AI thêm vào: tối đa bằng điểm ngành gần
    const fieldScores = profile.cv_fields.map((field, index) => {
      const score = fieldMatch(field, fieldText);
      return { field, score: index === 0 ? score : Math.min(score, FIELD_MATCH_SCORES.near) };
    });
    const best = fieldScores.reduce((top, item) => (item.score > top.score ? item : top), { field: null, score: 0 });

    const scholarshipText = [scholarship.title, scholarship.field_of_study, scholarship.summary].filter(Boolean).join(' ');
    const skill = similarity(profile.cv_skills.join(' '), scholarshipText);

    const score = FOR_YOU_CV_WEIGHTS.field * best.score + FOR_YOU_CV_WEIGHTS.skill * skill;
    return { score, field: best.field, fieldScore: best.score };
  }

  #profileFit(profile, scholarship) {
    const country = profile.target_country && isSameCountry(scholarship.country, profile.target_country) ? 1 : 0;
    const major = fieldMatch(profile.target_major, scholarship.field_of_study);
    const degree = profile.target_degree && profile.target_degree === scholarship.degree ? 1 : 0;

    const weights = FOR_YOU_PROFILE_WEIGHTS;
    const score = weights.country * country + weights.major * major + weights.degree * degree;
    return { score, country, major };
  }

  #clickReason(part, scholarship) {
    if (part.group === 'country') return `Vì bạn quan tâm học bổng ở ${scholarship.country}`;
    if (part.group === 'coverage') return `Vì bạn quan tâm học bổng ${FOR_YOU_COVERAGE_LABELS[scholarship.coverage] ?? scholarship.coverage}`;
    if (part.group === 'school') return `Vì bạn hay xem học bổng của ${scholarship.university || scholarship.provider}`;
    return `Giống các học bổng bậc ${scholarship.degree} bạn hay xem`;
  }

  #baseReason(cv, profileFit, profile, scholarship) {
    if (cv && cv.fieldScore >= FOR_YOU_REASON_MIN) return `Hợp lĩnh vực ${cv.field} trong CV của bạn`;
    if (profileFit.country) return `Đúng nước bạn muốn đến (${scholarship.country})`;
    if (profileFit.major >= FOR_YOU_REASON_MIN) return `Hợp ngành ${profile.target_major} bạn muốn học`;
    return null;
  }

  // Lý do lấy từ phần đóng góp lớn nhất: click mạnh hơn nền thì nói theo click, ngược lại theo CV / hồ sơ
  #reason(context, scholarship, parts) {
    const { click, cv, profileFit, base } = parts;
    const strongest = click.parts.reduce((top, part) => (part.value > top.value ? part : top), click.parts[0]);
    const clickWeighted = context.clickShare * click.score;
    const baseWeighted = (1 - context.clickShare) * base;

    const clickReason = strongest.share >= FOR_YOU_REASON_MIN ? this.#clickReason(strongest, scholarship) : null;
    const baseReason = this.#baseReason(cv, profileFit, context.profile, scholarship);
    return clickWeighted >= baseWeighted ? clickReason ?? baseReason : baseReason ?? clickReason;
  }

  /** Điểm cuối (0–1) + một câu lý do ngắn. `context` = { profile, hasCv, interests, weights, clickShare }. */
  score(context, scholarship) {
    const cv = context.hasCv ? this.#cvFit(context.profile, scholarship) : null;
    const profileFit = this.#profileFit(context.profile, scholarship);
    const base = cv ? FOR_YOU_CV_BASE_SHARE * cv.score + (1 - FOR_YOU_CV_BASE_SHARE) * profileFit.score : profileFit.score;
    const click = this.#clickFit(context, scholarship);

    const score = (1 - context.clickShare) * base + context.clickShare * click.score;
    const reason = this.#reason(context, scholarship, { click, cv, profileFit, base });
    return { score: Math.min(1, Math.max(0, score)), reason };
  }
}

export default new ForYouScoreService();
