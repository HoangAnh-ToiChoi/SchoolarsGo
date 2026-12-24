import { AppError, scholarship as scholarshipErrors } from '~/constants/errors.js';
import { CRITERION, STATUS, OVERALL, CERTIFICATE, DEGREE_LABELS, ELIGIBILITY_TEXT } from '~/constants/eligibility.js';
import { RECOMMEND_ANY_DEGREE, RECOMMEND_TRUSTED_DEGREE_SOURCES } from '~/constants/recommend.js';
import { toGpa4, toIelts, certificateKey } from '~/utils/eligibility/eligibility.js';
import { extractIeltsScore } from '~/utils/helpers.js';
import { vnToday } from '~/utils/deadline.js';
import profileModel from '~/models/profile/profile.model.js';
import scholarshipModel from '~/models/scholarship/scholarship.model.js';

/**
 * Xét 5 điều kiện cứng của học bổng với hồ sơ: bậc học, GPA, IELTS, quốc tịch, tuổi tối đa.
 * evaluate() là hàm thuần (không gọi DB) để recommend.service dùng lại khi bỏ học bổng có tiêu chí `fail`.
 * `unknown` không loại học bổng: học bổng không ghi yêu cầu, bậc học (kể cả "mọi bậc học") từ nguồn chưa tin, hoặc hồ sơ thiếu giá trị.
 */
class EligibilityService {
  async checkScholarship(userId, scholarshipId) {
    const [scholarship, profile] = await Promise.all([
      scholarshipModel.findEligibilityById(scholarshipId),
      profileModel.findEligibilityByUserId(userId),
    ]);

    if (!scholarship) throw new AppError(scholarshipErrors.NOT_FOUND);

    // Chưa có hồ sơ thì xét như hồ sơ rỗng: tiêu chí nào học bổng có ghi yêu cầu đều "Chưa rõ"
    return this.evaluate(profile ?? {}, scholarship, vnToday());
  }

  /** profile, scholarship: bản ghi thô (cột trong ELIGIBILITY_*_COLUMNS). today: 'YYYY-MM-DD' theo giờ Việt Nam. */
  evaluate(profile, scholarship, today) {
    const checks = [
      this.#degree(profile, scholarship),
      this.#gpa(profile, scholarship),
      this.#ielts(profile, scholarship),
      this.#nationality(profile, scholarship),
      this.#maxAge(profile, scholarship, today),
    ];

    return { overall: this.#overall(checks), checks };
  }

  #overall(checks) {
    const statuses = checks.map(check => check.status);

    if (statuses.includes(STATUS.FAIL)) return OVERALL.INELIGIBLE;
    if (statuses.includes(STATUS.UNKNOWN)) return OVERALL.UNKNOWN;

    return OVERALL.ELIGIBLE;
  }

  #check(criterion, status, need, have) {
    return { criterion, status, need, have };
  }

  // Yêu cầu / giá trị bằng 0 hoặc không ghi coi như không có (C18: min_gpa 0 không phải yêu cầu)
  #positiveOrNull(value) {
    const number = Number(value);
    return number > 0 ? number : null;
  }

  #atLeast(have, need) {
    if (need === null || have === null) return STATUS.UNKNOWN;
    return have >= need ? STATUS.PASS : STATUS.FAIL;
  }

  // 3 → "3.0", 3.25 → "3.25": giống cách ghi trên bảng điểm / chứng chỉ
  #formatScore(value) {
    const hundredths = Math.round(value * 100);
    const decimals = hundredths % 10 === 0 ? 1 : 2;
    return value.toFixed(decimals);
  }

  #degreeLabel(value) {
    if (!value) return null;
    return DEGREE_LABELS[value] ?? value;
  }

  // Bậc học đủ tin (R20) mới được báo "Đạt" / "Thiếu"; bậc đoán từ thân bài / AI (kể cả "mọi bậc học") chỉ là "Chưa rõ"
  #degree(profile, scholarship) {
    const required = scholarship.degree || null;
    const label = this.#degreeLabel(required);
    const trusted = RECOMMEND_TRUSTED_DEGREE_SOURCES.includes(scholarship.degree_source);
    const unsure = required !== null && !trusted;
    const need = unsure ? ELIGIBILITY_TEXT.untrustedDegree(label) : label;

    const status = this.#degreeStatus(profile.target_degree, required, trusted);

    return this.#check(CRITERION.DEGREE, status, need, this.#degreeLabel(profile.target_degree));
  }

  #degreeStatus(target, required, trusted) {
    if (!required) return STATUS.UNKNOWN;
    if (required === RECOMMEND_ANY_DEGREE) return trusted ? STATUS.PASS : STATUS.UNKNOWN;
    if (!target) return STATUS.UNKNOWN;
    if (target === required || target === RECOMMEND_ANY_DEGREE) return STATUS.PASS;
    return trusted ? STATUS.FAIL : STATUS.UNKNOWN;
  }

  // profiles.gpa đã lưu theo thang 4 (profile.service quy đổi trước khi lưu)
  #gpa(profile, scholarship) {
    const required = this.#positiveOrNull(scholarship.min_gpa);
    const gpa4 = toGpa4(profile.gpa);
    const need = required === null ? null : ELIGIBILITY_TEXT.gpa(this.#formatScore(required));
    const have = gpa4 === null ? null : ELIGIBILITY_TEXT.gpa(this.#formatScore(gpa4));

    return this.#check(CRITERION.GPA, this.#atLeast(gpa4, required), need, have);
  }

  #ielts(profile, scholarship) {
    const required = this.#positiveOrNull(scholarship.min_ielts);
    const best = this.#bestEnglish(profile);
    const need = required === null ? null : this.#formatScore(required);
    const status = this.#atLeast(best.ielts, required);

    return this.#check(CRITERION.IELTS, status, need, best.text);
  }

  // Điểm IELTS cao nhất của hồ sơ: từ chứng chỉ (IELTS / TOEFL / TOEIC đã quy đổi) hoặc chữ english_level ("IELTS 7.0")
  #bestEnglish(profile) {
    const scores = this.#englishScores(profile);
    const values = scores.map(score => score.ielts);
    const highest = Math.max(...values);

    return scores.find(score => score.ielts === highest) ?? { ielts: null, text: null };
  }

  #englishScores(profile) {
    const certificates = Array.isArray(profile.certificates) ? profile.certificates : [];
    const scores = certificates.map(certificate => this.#certificateScore(certificate));

    const fromText = extractIeltsScore(profile.english_level);
    if (fromText !== null) scores.push({ ielts: fromText, text: this.#formatScore(fromText) });

    return scores.filter(score => score.ielts !== null);
  }

  #certificateScore({ type, score }) {
    const ielts = toIelts(type, score);
    if (ielts === null) return { ielts, text: null };

    const shown = this.#formatScore(ielts);
    const isIelts = certificateKey(type) === CERTIFICATE.IELTS;

    return { ielts, text: isIelts ? shown : ELIGIBILITY_TEXT.convertedIelts(shown, type, score) };
  }

  // Mã quốc gia nhập tay, không có CHECK: so không phân biệt hoa thường
  #nationality(profile, scholarship) {
    const allowed = Array.isArray(scholarship.eligible_nationalities) ? scholarship.eligible_nationalities : [];
    const codes = allowed.map(code => String(code).toUpperCase());
    const have = profile.nationality ? String(profile.nationality).toUpperCase() : null;
    const need = codes.length > 0 ? codes.join(', ') : null;

    return this.#check(CRITERION.NATIONALITY, this.#nationalityStatus(have, codes), need, have);
  }

  #nationalityStatus(have, codes) {
    if (codes.length === 0 || have === null) return STATUS.UNKNOWN;
    return codes.includes(have) ? STATUS.PASS : STATUS.FAIL;
  }

  // Hồ sơ chỉ có năm sinh: tuổi thật là (năm nay - năm sinh) hoặc kém 1 (chưa tới sinh nhật).
  // Chắc chắn quá tuổi mới "Thiếu"; đủ hay không tùy ngày sinh thì "Chưa rõ" (cùng luật recommendMatch #age)
  #maxAge(profile, scholarship, today) {
    const maxAge = this.#positiveOrNull(scholarship.max_age);
    const birthYear = this.#positiveOrNull(profile.birth_year);
    const need = maxAge === null ? null : ELIGIBILITY_TEXT.maxAge(maxAge);
    const have = birthYear === null ? null : ELIGIBILITY_TEXT.birthYear(birthYear);

    return this.#check(CRITERION.MAX_AGE, this.#ageStatus(birthYear, maxAge, today), need, have);
  }

  #ageStatus(birthYear, maxAge, today) {
    if (maxAge === null || birthYear === null) return STATUS.UNKNOWN;

    const oldestAge = Number(today.slice(0, 4)) - birthYear;
    if (oldestAge <= maxAge) return STATUS.PASS;
    return oldestAge - 1 > maxAge ? STATUS.FAIL : STATUS.UNKNOWN;
  }
}

export default new EligibilityService();
