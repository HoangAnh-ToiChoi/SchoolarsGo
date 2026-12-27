// Hằng số xét điều kiện học bổng (eligibility.service, utils/eligibility/eligibility.js) và bảng quy đổi điểm.
// Nơi quy đổi duy nhất: xét điều kiện (GET /scholarships/:id/eligibility) và dựng request /v1/rank cùng đọc ở đây.

const CRITERION = Object.freeze({ DEGREE: 'degree', GPA: 'gpa', IELTS: 'ielts', NATIONALITY: 'nationality', MAX_AGE: 'maxAge' });
const STATUS = Object.freeze({ PASS: 'pass', FAIL: 'fail', UNKNOWN: 'unknown' });
const OVERALL = Object.freeze({ ELIGIBLE: 'eligible', INELIGIBLE: 'ineligible', UNKNOWN: 'unknown' });

// Cột evaluate() đọc. Model nào đưa bản ghi vào evaluate() phải SELECT đủ các cột này
const ELIGIBILITY_PROFILE_COLUMNS = 'gpa, english_level, certificates, target_degree, nationality, birth_year';
const ELIGIBILITY_SCHOLARSHIP_COLUMNS = 'id, degree, degree_source, min_gpa, min_ielts, eligible_nationalities, max_age';

// GPA lưu và so theo thang 4 (profiles.gpa có CHECK 0–4, scholarships.min_gpa thang 4). Thang 5 / 10 quy đổi tuyến tính
const GPA4_SCALE = 4;
const GPA4_DECIMALS = 2;

// Loại chứng chỉ có thang điểm riêng. Quy đổi được sang IELTS: chỉ các loại có trong IELTS_EQUIVALENTS
const CERTIFICATE = Object.freeze({ IELTS: 'ielts', TOEFL: 'toefl', TOEIC: 'toeic', GMAT: 'gmat', GRE: 'gre', SAT: 'sat' });

// Tên chứng chỉ (chữ thường, bỏ ký tự ngoài a–z: "TOEFL iBT" → "toeflibt") → loại. Phải khớp chính xác:
// "TOEIC Speaking", "TOEFL ITP", "TOEFL Essentials", "IELTS General" thang hoặc mục đích khác nên không quy đổi
const CERTIFICATE_NAMES = Object.freeze({
  ielts: CERTIFICATE.IELTS,
  ieltsacademic: CERTIFICATE.IELTS,
  toefl: CERTIFICATE.TOEFL,
  toeflibt: CERTIFICATE.TOEFL,
  toeic: CERTIFICATE.TOEIC,
  toeiclr: CERTIFICATE.TOEIC,
  toeiclisteningreading: CERTIFICATE.TOEIC,
  toeiclisteningandreading: CERTIFICATE.TOEIC,
  gmat: CERTIFICATE.GMAT,
  gmatfocus: CERTIFICATE.GMAT,
  gmatfocusedition: CERTIFICATE.GMAT,
  gre: CERTIFICATE.GRE,
  gregeneral: CERTIFICATE.GRE,
  gregeneraltest: CERTIFICATE.GRE,
  sat: CERTIFICATE.SAT,
});

// Điểm tối đa theo loại (kiểm ở PUT /profile và bản nháp CV). Loại khác (PTE, CEFR có điểm…) giữ giới hạn chung 120
const CERTIFICATE_SCORE_MAX = Object.freeze({
  [CERTIFICATE.IELTS]: 9, [CERTIFICATE.TOEFL]: 120, [CERTIFICATE.TOEIC]: 990,
  [CERTIFICATE.GMAT]: 805, [CERTIFICATE.GRE]: 340, [CERTIFICATE.SAT]: 1600,
});
const CERTIFICATE_OTHER_SCORE_MAX = 120;
const IELTS_MAX_SCORE = CERTIFICATE_SCORE_MAX[CERTIFICATE.IELTS];
const CERTIFICATE_SCORE_MESSAGE = 'Điểm chứng chỉ ngoài thang: IELTS 0–9 (bắt buộc có điểm), TOEFL 0–120, TOEIC 0–990, GMAT 0–805, GRE 0–340, SAT 0–1600, loại khác 0–120';

// TOEFL iBT từ 2026 có thêm thang 1–6: điểm ≤ 6 không biết thuộc thang nào nên không quy đổi ("Chưa rõ")
const TOEFL_BAND_SCALE_MAX = 6;

// Bảng quy đổi sang IELTS: bands = [điểm tối thiểu, IELTS tương đương], xếp giảm dần. Điểm ngoài thang → không quy đổi
const IELTS_EQUIVALENTS = Object.freeze({
  // TOEFL iBT (0–120): bảng so sánh ETS công bố
  [CERTIFICATE.TOEFL]: Object.freeze({
    max: CERTIFICATE_SCORE_MAX[CERTIFICATE.TOEFL],
    bands: [[118, 9], [115, 8.5], [110, 8], [102, 7.5], [94, 7], [79, 6.5], [60, 6], [46, 5.5], [35, 5], [32, 4.5], [0, 4]],
  }),
  // TOEIC Listening & Reading (10–990): không có bảng chính thức; lấy cận dưới bảng phổ biến để không báo "Đạt" nhầm
  [CERTIFICATE.TOEIC]: Object.freeze({
    max: CERTIFICATE_SCORE_MAX[CERTIFICATE.TOEIC],
    bands: [[905, 7.5], [785, 6.5], [605, 5], [405, 4], [10, 3]],
  }),
});

// Chữ hiển thị need / have (tiếng Việt)
const DEGREE_LABELS = Object.freeze({ Bachelor: 'Đại học', Master: 'Thạc sĩ', PhD: 'Tiến sĩ', Any: 'Mọi bậc học' });
const ELIGIBILITY_TEXT = Object.freeze({
  untrustedDegree: label => `${label} (chưa chắc, xem bài gốc)`,
  gpa: score => `${score}/4`,
  convertedIelts: (ielts, type, score) => `${ielts} (quy đổi từ ${type} ${score})`,
  maxAge: age => `tối đa ${age} tuổi`,
  birthYear: year => `sinh năm ${year}`,
});

export {
  CRITERION, STATUS, OVERALL,
  ELIGIBILITY_PROFILE_COLUMNS, ELIGIBILITY_SCHOLARSHIP_COLUMNS,
  GPA4_SCALE, GPA4_DECIMALS, CERTIFICATE, CERTIFICATE_NAMES, CERTIFICATE_SCORE_MAX, CERTIFICATE_OTHER_SCORE_MAX,
  CERTIFICATE_SCORE_MESSAGE, IELTS_MAX_SCORE, TOEFL_BAND_SCALE_MAX, IELTS_EQUIVALENTS,
  DEGREE_LABELS, ELIGIBILITY_TEXT,
};
