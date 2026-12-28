import {
  COMEBACK_FIELD_SIMILARITY, COMEBACK_HABIT_FLOOR, COMEBACK_HABIT_MIN, COMEBACK_PHRASE_MIN_LENGTH, COMEBACK_PROFILE_MIN,
} from '~/constants/notificationMatching.js';
import { ANY_DEGREE, UNKNOWN_COUNTRY } from '~/constants/scholarshipVocabulary.js';
import { canonicalCoverage, degreeSatisfies, isSameCountry, normalizeSpelling } from '~/utils/scholarship/scholarshipVocabulary.js';
import { fieldMatch } from '~/utils/recommend/fieldMatch.js';
import { similarity } from '~/utils/recommend/textSimilarity.js';

/**
 * Luật 10 tiêu chí của mail mời quay lại (hàm thuần, không gọi DB):
 *   Thói quen (thứ người dùng bấm nhiều nhất 30 ngày): nước, ngành, bậc, mức tài trợ, trường / đơn vị cấp. Cần khớp 3/5.
 *   Hồ sơ: nước, ngành, bậc mong muốn + lĩnh vực, kỹ năng trong CV. Cần khớp 2/5.
 * Chưa có đủ mục thì đòi ít hơn: thói quen cần quá nửa số mục đang có, hồ sơ cần một nửa số mục đã khai.
 * Học bổng không ghi ngành (hoặc không rõ nước) thì bỏ qua tiêu chí đó, không tính là trượt: tiêu chí = null.
 * Mức tài trợ và trường không ghi thì vẫn tính là không khớp.
 */
class ComebackMatchService {
  /** `context` = kết quả forYouService.buildUserContext. Trả { matched, habitCount, score (0–1), passed, reason }. */
  match(context, scholarship) {
    const habits = this.#habitChecks(context.interests, scholarship);
    const profile = this.#profileChecks(context, scholarship);
    const habitCount = this.#count(habits);
    const profileCount = this.#count(profile);

    const matched = habitCount + profileCount;
    const total = this.#comparedCount(habits) + this.#comparedCount(profile);
    const passed = habitCount >= this.#habitMin(habits) && profileCount >= this.#profileMin(profile);
    return { matched, habitCount, score: total > 0 ? matched / total : 0, passed, reason: `Khớp ${matched}/${total} tiêu chí` };
  }

  // Mỗi tiêu chí một giá trị true / false / null (học bổng không ghi nên không so được); người dùng chưa có thói quen ở mục nào thì không đưa mục đó vào
  #habitChecks({ groups, fields }, scholarship) {
    const country = this.#top(groups.country, UNKNOWN_COUNTRY.toLowerCase());
    const field = this.#top(fields);
    const degree = this.#top(groups.condition, ANY_DEGREE.toLowerCase());
    const coverage = this.#top(groups.coverage);
    const school = this.#top(groups.school);

    const checks = [];
    if (country) checks.push(this.#sameCountry(scholarship, country));
    if (field) checks.push(this.#similarField(scholarship, field));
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
    if (country) checks.push(this.#sameCountry(scholarship, country));
    if (major) checks.push(this.#sameField(scholarship, major));
    if (degree && degree !== ANY_DEGREE) checks.push(degreeSatisfies(scholarship.degree, degree));
    if (fields.length > 0) checks.push(this.#sameAnyField(scholarship, fields));
    if (skills.length > 0) checks.push(this.#matchesSkill(scholarship, skills));
    return checks;
  }

  // Quá nửa số mục thói quen đang có: người chỉ tìm "Nhật thạc sĩ" có 2 mục thì cần khớp cả 2.
  // Không có thói quen nào vẫn đòi 1 nên không bao giờ đạt
  // Bỏ qua mục trống xong vẫn cần ít nhất 2 mục khớp (người chỉ có 1 thói quen thì 1): học bổng ghi quá sơ sài không được tự đậu
  #habitMin(checks) {
    const compared = this.#comparedCount(checks);
    const majority = Math.min(COMEBACK_HABIT_MIN, Math.floor(compared / 2) + 1);
    const floor = Math.min(COMEBACK_HABIT_FLOOR, checks.length);
    return Math.max(majority, floor);
  }

  // Khai ít thì đòi ít: cần khớp một nửa số tiêu chí đã khai, tối đa COMEBACK_PROFILE_MIN
  #profileMin(checks) {
    return Math.min(COMEBACK_PROFILE_MIN, Math.ceil(this.#comparedCount(checks) / 2));
  }

  #comparedCount(checks) {
    return checks.filter(check => check !== null).length;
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

  #sameCountry(scholarship, wanted) {
    if (!scholarship.country || scholarship.country === UNKNOWN_COUNTRY) return null;
    return isSameCountry(scholarship.country, wanted);
  }

  #sameAnyField(scholarship, fields) {
    if (!scholarship.field_of_study) return null;
    return fields.some(field => this.#sameField(scholarship, field));
  }

  // Bài không ghi ngành thì cũng ít khi nhắc kỹ năng: có nhắc thì tính là khớp, không nhắc thì bỏ qua
  #matchesSkill(scholarship, skills) {
    if (this.#mentionsSkill(scholarship, skills)) return true;
    return scholarship.field_of_study ? false : null;
  }

  // Ngành đã khai: khớp khi học bổng ghi đúng ngành, ngành gần hoặc khối rộng chứa ngành đó (constants/fieldTaxonomy.js)
  #sameField(scholarship, wanted) {
    const field = scholarship.field_of_study;
    if (!field) return null;
    return this.#containsPhrase(field, wanted) || fieldMatch(wanted, field) >= COMEBACK_FIELD_SIMILARITY;
  }

  // Thói quen giữ nguyên chữ của học bổng đã xem ("Science, engineering, law…"), thường cả danh sách nên vẫn so theo chữ:
  // tra bảng ngành thì chỉ cần trùng một mục trong danh sách là thành khớp
  #similarField(scholarship, wanted) {
    const field = scholarship.field_of_study;
    if (!field) return null;
    return this.#containsPhrase(field, wanted) || similarity(wanted, field) >= COMEBACK_FIELD_SIMILARITY;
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
