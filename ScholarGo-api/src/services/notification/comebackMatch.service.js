import {
  COMEBACK_FIELD_SIMILARITY, COMEBACK_HABIT_MIN, COMEBACK_PHRASE_MIN_LENGTH, COMEBACK_PROFILE_MIN,
} from '~/constants/notificationMatching.js';
import { ANY_DEGREE } from '~/constants/scholarshipVocabulary.js';
import { canonicalCoverage, degreeSatisfies, isSameCountry, normalizeSpelling } from '~/utils/scholarship/scholarshipVocabulary.js';
import { similarity } from '~/utils/recommend/textSimilarity.js';

/**
 * Luật 10 tiêu chí của mail mời quay lại (hàm thuần, không gọi DB):
 *   Thói quen (thứ người dùng bấm nhiều nhất 30 ngày): nước, ngành, bậc, mức tài trợ, trường / đơn vị cấp. Cần khớp 3/5.
 *   Hồ sơ: nước, ngành, bậc mong muốn + lĩnh vực, kỹ năng trong CV. Cần khớp 2/5.
 * Chưa có đủ mục thì đòi ít hơn: thói quen cần quá nửa số mục đang có, hồ sơ cần một nửa số mục đã khai.
 * Học bổng không ghi thông tin nào thì coi như không khớp tiêu chí đó.
 */
class ComebackMatchService {
  /** `context` = kết quả forYouService.buildUserContext. Trả { matched, habitCount, score (0–1), passed, reason }. */
  match(context, scholarship) {
    const habits = this.#habitChecks(context.interests, scholarship);
    const profile = this.#profileChecks(context, scholarship);
    const habitCount = this.#count(habits);
    const profileCount = this.#count(profile);

    const matched = habitCount + profileCount;
    const total = habits.length + profile.length;
    const passed = habitCount >= this.#habitMin(habits.length) && profileCount >= this.#profileMin(profile.length);
    return { matched, habitCount, score: total > 0 ? matched / total : 0, passed, reason: `Khớp ${matched}/${total} tiêu chí` };
  }

  // Mỗi tiêu chí một giá trị true / false; người dùng chưa có thói quen ở mục nào thì không đưa mục đó vào
  #habitChecks({ groups, fields }, scholarship) {
    const country = this.#top(groups.country);
    const field = this.#top(fields);
    const degree = this.#top(groups.condition, ANY_DEGREE.toLowerCase());
    const coverage = this.#top(groups.coverage);
    const school = this.#top(groups.school);

    const checks = [];
    if (country) checks.push(isSameCountry(scholarship.country, country));
    if (field) checks.push(this.#sameField(scholarship, field));
    if (degree) checks.push(this.#sameDegree(scholarship, degree));
    if (coverage) checks.push(this.#coverageKey(scholarship.coverage) === this.#coverageKey(coverage));
    if (school) checks.push(this.#schoolKey(scholarship) === school);
    return checks;
  }

  // Chỉ xét phần hồ sơ người dùng đã khai: chưa có CV hay mục tiêu nào thì mảng rỗng, chỉ còn thói quen quyết định
  #profileChecks({ profile, hasCv }, scholarship) {
    const { target_country: country, target_major: major, target_degree: degree } = profile;
    const fields = hasCv ? profile.cv_fields : [];
    const skills = hasCv ? profile.cv_skills : [];

    const checks = [];
    if (country) checks.push(isSameCountry(scholarship.country, country));
    if (major) checks.push(this.#sameField(scholarship, major));
    if (degree && degree !== ANY_DEGREE) checks.push(degreeSatisfies(scholarship.degree, degree));
    if (fields.length > 0) checks.push(fields.some(field => this.#sameField(scholarship, field)));
    if (skills.length > 0) checks.push(this.#mentionsSkill(scholarship, skills));
    return checks;
  }

  // Quá nửa số mục thói quen đang có: người chỉ tìm "Nhật thạc sĩ" có 2 mục thì cần khớp cả 2.
  // Không có thói quen nào vẫn đòi 1 nên không bao giờ đạt
  #habitMin(known) {
    return Math.min(COMEBACK_HABIT_MIN, Math.floor(known / 2) + 1);
  }

  // Khai ít thì đòi ít: cần khớp một nửa số tiêu chí đã khai, tối đa COMEBACK_PROFILE_MIN
  #profileMin(declared) {
    return Math.min(COMEBACK_PROFILE_MIN, Math.ceil(declared / 2));
  }

  #count(checks) {
    return checks.filter(Boolean).length;
  }

  // Giá trị nhiều điểm nhất trong nhóm; bị "Không quan tâm" kéo xuống 0 hoặc âm thì không còn là thói quen
  #top(map, ignoredKey = null) {
    let best = null;
    let bestPoints = 0;
    for (const [key, points] of map) {
      if (key === ignoredKey || points <= bestPoints) continue;
      best = key;
      bestPoints = points;
    }
    return best;
  }

  // Khớp khi học bổng ghi đúng tên ngành, hoặc hai ngành cùng nhóm nghĩa (IT ~ Computer Science)
  #sameField(scholarship, wanted) {
    const field = scholarship.field_of_study;
    if (!field) return false;
    if (this.#containsPhrase(field, wanted)) return true;
    return similarity(wanted, field) >= COMEBACK_FIELD_SIMILARITY;
  }

  // Khóa thói quen là chữ thường; học bổng nhận mọi bậc thì hợp với bậc nào cũng được
  #sameDegree(scholarship, degreeKey) {
    const degree = String(scholarship.degree || '').toLowerCase();
    return degree === degreeKey || scholarship.degree === ANY_DEGREE;
  }

  #coverageKey(coverage) {
    return canonicalCoverage(coverage) ?? String(coverage || '').trim().toLowerCase();
  }

  // Cùng cách lấy với lúc gom thói quen (forYouScore.buildInterests): chưa ghi trường thì dùng đơn vị cấp
  #schoolKey(scholarship) {
    const school = scholarship.university || scholarship.provider;
    return String(school || '').trim().toLowerCase();
  }

  #mentionsSkill(scholarship, skills) {
    const text = [scholarship.title, scholarship.field_of_study, scholarship.summary].filter(Boolean).join(' ');
    return skills.some(skill => this.#containsPhrase(text, skill));
  }

  // So nguyên từ, không so mẩu chữ nằm trong từ khác. Cụm quá ngắn ("IT", "C++" còn "c") chỉ nhận khi trùng cả ô,
  // không thì đại từ "it" trong câu cũng thành ngành IT
  #containsPhrase(text, phrase) {
    const wanted = normalizeSpelling(phrase);
    const haystack = normalizeSpelling(text);
    if (wanted.length < COMEBACK_PHRASE_MIN_LENGTH) return wanted !== '' && haystack === wanted;
    return ` ${haystack} `.includes(` ${wanted} `);
  }
}

export default new ComebackMatchService();
