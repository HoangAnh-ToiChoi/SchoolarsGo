// Hằng số của cá nhân hóa danh sách học bổng (forYou.service, forYouScore.service, interaction.service)

// GET /forYou: mặc định 10 học bổng hợp nhất (đứng đầu trang Khám phá), tối đa 20
const FOR_YOU_DEFAULT_LIMIT = 10;
const FOR_YOU_MAX_LIMIT = 20;

// Số học bổng còn mở (theo bộ lọc, điểm liên quan cao trước) đem ra chấm mỗi lần
const FOR_YOU_POOL = 400;

// Chỉ tính hành động trong 30 ngày gần nhất; job xóa lượt xem cũ hơn mốc này
const FOR_YOU_WINDOW_DAYS = 30;
// Hành động phai theo thời gian: điểm giảm một nửa sau mỗi 7 ngày (hôm nay 1, tuần trước 0.5, hai tuần trước 0.25)
const FOR_YOU_HALF_LIFE_DAYS = 7;

// Điểm mỗi hành động: mở trang chi tiết (mỗi ngày một lượt), tìm "Nhật" / "thạc sĩ" (mỗi tổ hợp mỗi ngày một lượt), lưu,
// tạo đơn; bấm "Không quan tâm" ở chuông là điểm âm (kéo các giá trị của học bổng đó xuống)
const FOR_YOU_ACTION_POINTS = Object.freeze({ view: 1, search: 1, save: 3, apply: 5, dismiss: -3 });
// Cột lượt tìm: giá trị chuẩn đã nhận ra từ từ khóa + ngày tìm (để phai theo thời gian)
const FOR_YOU_SEARCH_COLUMNS = 'searched_on, countries, degrees, coverages';

// Trọng số mặc định 4 nhóm sở thích (cộng = 1). Mỗi người được chỉnh thêm theo độ tập trung click trong nhóm
const FOR_YOU_GROUP_WEIGHTS = Object.freeze({ country: 0.35, coverage: 0.25, school: 0.2, condition: 0.2 });

// Click chiếm tối đa 60% điểm, tăng dần tới đủ 10 điểm click; phần còn lại là nền (CV + hồ sơ khai tay).
// Chưa có CV lẫn mục tiêu khai tay thì nền luôn 0: click chiếm hết
const FOR_YOU_CLICK_MAX_SHARE = 0.6;
const FOR_YOU_CLICK_FULL_POINTS = 10;

// Có CV: nền = 70% CV + 30% hồ sơ khai tay (CV không cho biết nước muốn đến). Không có CV: nền = hồ sơ
const FOR_YOU_CV_BASE_SHARE = 0.7;
// Điểm CV: lĩnh vực nặng hơn kỹ năng
const FOR_YOU_CV_WEIGHTS = Object.freeze({ field: 0.6, skill: 0.4 });
// Điểm hồ sơ khai tay: nước muốn đến, ngành muốn học, bậc muốn học
const FOR_YOU_PROFILE_WEIGHTS = Object.freeze({ country: 0.4, major: 0.4, degree: 0.2 });

// Dưới ngưỡng này coi như không liên quan, không đưa lên đầu
const FOR_YOU_MIN_SCORE = 0.05;
// Lý do gợi ý chỉ lấy tín hiệu đủ mạnh
const FOR_YOU_REASON_MIN = 0.3;

// Nhãn tiếng Việt của mức tài trợ (cột coverage đã chuẩn hóa) trong câu lý do gợi ý
const FOR_YOU_COVERAGE_LABELS = Object.freeze({
  Full: 'toàn phần', Partial: 'bán phần', Tuition: 'học phí', Stipend: 'sinh hoạt phí', Accommodation: 'chỗ ở',
});

// Cột đem chấm: điều kiện cứng (eligibilityService) + cột so sở thích + chữ so với kỹ năng CV
const FOR_YOU_CANDIDATE_COLUMNS =
  'id, title, provider, university, country, coverage, degree, degree_source, field_of_study, summary, ' +
  'min_gpa, min_ielts, eligible_nationalities, max_age';
// Cột học bổng đi kèm mỗi hành động (lượt xem / đã lưu / đơn) để biết người dùng quan tâm giá trị nào
const FOR_YOU_SIGNAL_COLUMNS = 'id, country, coverage, university, provider, degree, field_of_study';
// Cột hồ sơ: xét điều kiện + mục tiêu khai tay + lĩnh vực / kỹ năng từ CV
const FOR_YOU_PROFILE_COLUMNS =
  'gpa, english_level, certificates, target_degree, nationality, birth_year, target_country, target_major, ' +
  'cv_fields, cv_skills, cv_updated_at';

export {
  FOR_YOU_DEFAULT_LIMIT, FOR_YOU_MAX_LIMIT, FOR_YOU_POOL, FOR_YOU_WINDOW_DAYS, FOR_YOU_HALF_LIFE_DAYS, FOR_YOU_ACTION_POINTS,
  FOR_YOU_GROUP_WEIGHTS, FOR_YOU_CLICK_MAX_SHARE, FOR_YOU_CLICK_FULL_POINTS, FOR_YOU_CV_BASE_SHARE,
  FOR_YOU_CV_WEIGHTS, FOR_YOU_PROFILE_WEIGHTS, FOR_YOU_MIN_SCORE, FOR_YOU_REASON_MIN, FOR_YOU_COVERAGE_LABELS,
  FOR_YOU_CANDIDATE_COLUMNS, FOR_YOU_SIGNAL_COLUMNS, FOR_YOU_PROFILE_COLUMNS, FOR_YOU_SEARCH_COLUMNS,
};
