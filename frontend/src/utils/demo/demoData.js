// Dữ liệu minh họa cho bản demo trên GitHub Pages (không có backend).
// Hạn nộp tính tương đối theo ngày hiện tại để nhãn màu luôn đủ 3 mức.
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString();

export const DEMO_USER = {
  id: 'demo-user',
  full_name: 'Hoàng Anh',
  email: 'demo@scholarsgo.vn',
  role: 'user',
};

export const DEMO_PROFILE = {
  gpa: 3.4,
  english_level: 'IELTS 6.5',
  target_country: 'Nhật Bản',
  target_major: null,
  target_degree: 'Master',
};

export const DEMO_SCHOLARSHIPS = [
  // d1 đủ mọi trường để demo trang chi tiết đầy đủ; d2 và d12 thiếu dữ liệu để demo phần bị ẩn
  {
    id: 'd1',
    slug: 'chevening-scholarship',
    title: 'Chevening Scholarship',
    provider: 'Chính phủ Vương quốc Anh',
    country: 'UK',
    degree: 'Master',
    coverage: 'Full',
    deadline: inDays(5),
    intake: '09/2027',
    language: 'English',
    field_of_study: 'Chính sách công, Kinh tế, Khoa học dữ liệu',
    min_gpa: 3.0,
    min_ielts: 6.5,
    amount: 45000,
    currency: 'USD',
    description:
      'Chevening là chương trình học bổng toàn cầu của Chính phủ Anh, dành cho người có tiềm năng lãnh đạo, học một năm thạc sĩ tại Anh. Ứng viên chọn 3 khóa học khác nhau và nộp hồ sơ trực tuyến trên trang chính thức.',
    benefits:
      '- Toàn bộ học phí chương trình thạc sĩ\n- Trợ cấp sinh hoạt hằng tháng\n- Vé máy bay khứ hồi hạng phổ thông\n- Trợ cấp visa và chi phí khi đến Anh',
    eligibility:
      '- Quốc tịch Việt Nam, cam kết về nước ít nhất 2 năm\n- Đã tốt nghiệp đại học\n- Tối thiểu 2 năm kinh nghiệm làm việc',
    requirements: '- CV\n- Bài luận (4 bài)\n- Bảng điểm đại học\n- 2 thư giới thiệu\n- Chứng chỉ IELTS\n- Hộ chiếu',
    application_url: 'https://www.chevening.org/scholarships/',
    source: 'chevening.org',
    source_url: 'https://www.chevening.org/scholarship/vietnam/',
  },
  // Đủ dữ liệu để 9 bộ lọc đều thấy tác dụng: d10 nhận mọi bậc (Any), vài học bổng không đặt GPA / IELTS
  { id: 'd2', slug: 'hoc-bong-vallet', title: 'Học bổng Vallet', provider: 'Quỹ Rencontres du Vietnam', country: 'Vietnam', degree: 'Bachelor', coverage: 'Partial', deadline: inDays(9), language: 'Vietnamese', field_of_study: 'Toán học, Vật lý, Tin học', min_gpa: 3.2, min_ielts: null, amount: 1500, currency: 'USD' },
  { id: 'd3', slug: 'daad-epos', title: 'DAAD EPOS', provider: 'Cơ quan Trao đổi Hàn lâm Đức', country: 'Germany', degree: 'Master', coverage: 'Full', deadline: inDays(24), language: 'English', field_of_study: 'Kinh tế phát triển, Kỹ thuật, Y tế công cộng', min_gpa: 2.8, min_ielts: 6.5, amount: 30000, currency: 'USD' },
  { id: 'd4', slug: 'toshiba-foundation', title: 'Toshiba Foundation', provider: 'Quỹ Toshiba', country: 'Vietnam', degree: 'Bachelor', coverage: 'Partial', deadline: inDays(29), language: 'Vietnamese', field_of_study: 'Kỹ thuật, Công nghệ thông tin', min_gpa: 3.0, min_ielts: null, amount: 1200, currency: 'USD' },
  { id: 'd5', slug: 'mext-research-student', title: 'MEXT Research Student', provider: 'Bộ Giáo dục Nhật Bản', country: 'Japan', degree: 'Master', coverage: 'Full', deadline: inDays(44), language: 'Japanese', field_of_study: 'Kỹ thuật, Khoa học tự nhiên, Khoa học xã hội', min_gpa: 3.0, min_ielts: null, amount: 35000, currency: 'USD' },
  { id: 'd6', slug: 'australia-awards', title: 'Australia Awards', provider: 'Chính phủ Úc', country: 'Australia', degree: 'Master', coverage: 'Full', deadline: inDays(87), language: 'English', field_of_study: 'Nông nghiệp, Giáo dục, Y tế công cộng', min_gpa: null, min_ielts: 6.5, amount: 60000, currency: 'USD' },
  { id: 'd7', slug: 'global-korea-scholarship', title: 'Global Korea Scholarship', provider: 'Chính phủ Hàn Quốc', country: 'South Korea', degree: 'Bachelor', coverage: 'Full', deadline: inDays(114), language: 'Korean', field_of_study: 'Kỹ thuật, Kinh doanh, Khoa học dữ liệu', min_gpa: 2.8, min_ielts: null, amount: 20000, currency: 'USD' },
  { id: 'd8', slug: 'fulbright-vietnam', title: 'Fulbright Vietnam', provider: 'Chính phủ Hoa Kỳ', country: 'USA', degree: 'Master', coverage: 'Full', deadline: inDays(62), language: 'English', field_of_study: 'Khoa học xã hội, Khoa học dữ liệu, Luật', min_gpa: 3.0, min_ielts: 7.0, amount: 50000, currency: 'USD' },
  { id: 'd9', slug: 'eiffel-excellence', title: 'Eiffel Excellence', provider: 'Bộ Ngoại giao Pháp', country: 'France', degree: 'PhD', coverage: 'Full', deadline: inDays(18), language: 'French', field_of_study: 'Kỹ thuật, Luật, Kinh tế', min_gpa: 3.5, min_ielts: null, amount: 25000, currency: 'USD' },
  { id: 'd10', slug: 'commonwealth-scholarship', title: 'Commonwealth Scholarship', provider: 'Ủy ban Học bổng Khối Thịnh vượng chung', country: 'UK', degree: 'Any', coverage: 'Full', deadline: inDays(21), language: 'English', field_of_study: 'Phát triển bền vững, Y tế công cộng', min_gpa: null, min_ielts: 6.5, amount: 40000, currency: 'USD' },
  { id: 'd11', slug: 'great-scholarships', title: 'GREAT Scholarships', provider: 'British Council', country: 'UK', degree: 'Master', coverage: 'Partial', deadline: inDays(48), language: 'English', field_of_study: 'Kỹ thuật, Kinh doanh', min_gpa: null, min_ielts: 6.5, amount: 13000, currency: 'USD' },
  {
    id: 'd12',
    slug: 'hoc-bong-thap-sang-uoc-mo',
    title: 'Học bổng Thắp sáng ước mơ',
    provider: 'Quỹ Khuyến học Việt Nam',
    country: 'Vietnam',
    degree: 'Bachelor',
    coverage: 'Partial',
    deadline: null,
    language: 'Vietnamese',
    summary: 'Học bổng dành cho sinh viên năm nhất có hoàn cảnh khó khăn, thành tích học tập tốt. Hạn nộp sẽ được công bố trên bài đăng gốc.',
    source: 'khuyenhoc.vn',
    source_url: 'https://example.org/hoc-bong-thap-sang-uoc-mo',
  },
];

// Kết quả "Bạn có đủ điều kiện?" theo DEMO_PROFILE (Thạc sĩ, GPA 3.4, IELTS 6.5), cùng dạng GET /scholarships/:id/eligibility.
// d1 đạt đủ, d9 thiếu bậc học (Tiến sĩ), học bổng khác dùng bản mặc định "Chưa rõ" (thiếu quốc tịch, tuổi trong hồ sơ)
const check = (criterion, status, need, have) => ({ criterion, status, need, have });
export const DEMO_ELIGIBILITY = {
  d1: {
    overall: 'eligible',
    checks: [
      check('degree', 'pass', 'Thạc sĩ', 'Thạc sĩ'),
      check('gpa', 'pass', '3.0/4', '3.4/4'),
      check('ielts', 'pass', '6.5', '6.5'),
      check('nationality', 'pass', 'VN', 'VN'),
      check('maxAge', 'pass', 'tối đa 35 tuổi', 'sinh năm 2000'),
    ],
  },
  d9: {
    overall: 'ineligible',
    checks: [
      check('degree', 'fail', 'Tiến sĩ', 'Thạc sĩ'),
      check('gpa', 'unknown', null, '3.4/4'),
      check('ielts', 'unknown', null, '6.5'),
      check('nationality', 'unknown', null, null),
      check('maxAge', 'unknown', 'tối đa 30 tuổi', null),
    ],
  },
};
export const DEMO_ELIGIBILITY_DEFAULT = {
  overall: 'unknown',
  checks: [
    check('degree', 'pass', 'Mọi bậc học', 'Thạc sĩ'),
    check('gpa', 'unknown', null, '3.4/4'),
    check('ielts', 'pass', '6.0', '6.5'),
    check('nationality', 'unknown', 'VN', null),
    check('maxAge', 'unknown', null, null),
  ],
};

// Đơn ứng tuyển minh họa đủ 3 chặng (chuẩn bị, chờ kết quả, đã có kết quả).
// Học bổng đi kèm ở khóa `scholarships` giống hệt backend (tên bảng Supabase).
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();
const findScholarship = (id) => DEMO_SCHOLARSHIPS.find((s) => s.id === id);
const checklist = (names, doneCount) => names.map((item, i) => ({ item, done: i < doneCount }));
const DOCS = ['CV', 'Bảng điểm', 'Thư giới thiệu', 'Bài luận', 'Chứng chỉ IELTS'];

// Tệp minh họa trong hồ sơ; đơn a1 gắn sẵn CV và bảng điểm vào dòng giấy tờ tương ứng
export const DEMO_DOCUMENTS = [
  { id: 'doc1', type: 'cv', file_name: 'CV_NguyenVanA.pdf', file_url: null, file_size: 182_000, created_at: daysAgo(5) },
  { id: 'doc2', type: 'transcript', file_name: 'BangDiem_HK1-HK6.pdf', file_url: null, file_size: 1_450_000, created_at: daysAgo(4) },
];
const withFiles = (items, files) => items.map((item, i) => (files[i] ? { ...item, document_id: files[i] } : item));

export const DEMO_APPLICATIONS = [
  { id: 'a1', status: 'draft', applied_at: null, checklist: withFiles(checklist(DOCS, 3), ['doc1', 'doc2']), documents_used: ['doc1', 'doc2'], scholarships: findScholarship('d1') },
  { id: 'a2', status: 'draft', applied_at: null, checklist: checklist(DOCS.slice(0, 4), 1), scholarships: findScholarship('d9') },
  { id: 'a3', status: 'under_review', applied_at: daysAgo(12), checklist: checklist(DOCS, 5), scholarships: findScholarship('d2') },
  { id: 'a4', status: 'interview', applied_at: daysAgo(30), checklist: checklist(DOCS.slice(0, 3), 3), scholarships: findScholarship('d6') },
  { id: 'a5', status: 'submitted', applied_at: daysAgo(3), checklist: checklist(DOCS, 5), scholarships: findScholarship('d8') },
  { id: 'a6', status: 'rejected', applied_at: daysAgo(80), checklist: checklist(DOCS.slice(0, 3), 3), scholarships: findScholarship('d7') },
].map((a) => ({ documents_used: [], ...a, notes: null, created_at: a.applied_at ?? daysAgo(2), updated_at: daysAgo(1) }));
