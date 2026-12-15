// Nội dung tĩnh cho landing page giới thiệu ScholarsGo tới khách chưa đăng nhập
export const HERO_CONTENT = {
  eyebrow: 'Nền tảng tìm học bổng cho sinh viên Việt Nam',
  title: 'Tìm đúng học bổng, theo dõi hồ sơ không trễ hạn',
  description:
    'Tổng hợp học bổng du học và trong nước, đối chiếu nhanh điều kiện GPA, IELTS và nhắc hạn nộp hồ sơ tập trung tại một nơi.',
  primaryCta: 'Đăng ký miễn phí',
  secondaryCta: 'Đăng nhập',
  exploreLinkLabel: 'Xem học bổng đang mở',
  exploreHref: '#open-scholarships',
};

export const COMPARE_ITEMS = {
  manual: {
    title: 'Tìm thủ công',
    badge: 'Rời rạc',
    items: [
      'Tin học bổng trôi nhanh qua nhiều nhóm và trang rời rạc, khó kiểm chứng nguồn gốc.',
      'Dễ bỏ sót hạn nộp vì phải tự ghi chú thủ công trên lịch hoặc file cá nhân.',
      'Khó so sánh điều kiện GPA, IELTS và mức tài trợ giữa các học bổng cùng lúc.',
      'Giấy tờ như CV, bảng điểm, SOP và thư giới thiệu dễ thất lạc khi nộp nhiều nơi.',
    ],
  },
  scholarsgo: {
    title: 'Với ScholarsGo',
    badge: 'Tập trung',
    items: [
      'Lọc nhanh học bổng du học và trong nước theo quốc gia, bậc học, ngành và mức hỗ trợ.',
      'Cảnh báo hạn nộp theo mức độ gấp và nhắc lịch tự động trước hạn chót.',
      'Đối chiếu trực tiếp hồ sơ cá nhân với yêu cầu GPA, tiếng Anh và kỳ nhập học.',
      'Quản lý đơn ứng tuyển và checklist giấy tờ từng học bổng trên một giao diện thống nhất.',
    ],
  },
};

export const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Tạo hồ sơ học thuật',
    description:
      'Điền GPA thang 4.0, trình độ tiếng Anh như IELTS cùng quốc gia và ngành học mục tiêu.',
  },
  {
    step: '02',
    title: 'Lọc và so sánh học bổng',
    description:
      'Chọn phạm vi du học hoặc trong nước, đối chiếu điều kiện và đặt các học bổng cạnh nhau.',
  },
  {
    step: '03',
    title: 'Theo dõi đơn và hạn nộp',
    description:
      'Lưu học bổng quan tâm, cập nhật checklist SOP, thư giới thiệu và nhận nhắc hạn kịp thời.',
  },
];

export const PREVIEW_SAMPLE = {
  headerLabel: 'Gợi ý theo hồ sơ mẫu',
  statusLabel: 'Còn 24 ngày',
  scholarshipTitle: 'Học bổng Chính phủ Ireland (GOI-IES)',
  sponsor: 'Higher Education Authority · Ireland',
  country: 'Ireland · Thạc sĩ',
  deadlineLabel: 'Hạn nộp: 24/03',
  matchLabel: 'Phù hợp GPA 3.5+ · IELTS 6.5+',
  progressLabel: 'Tiến độ chuẩn bị hồ sơ',
  progressPercent: 75,
  checklist: [
    { label: 'Bảng điểm và GPA quy đổi 4.0', done: true },
    { label: 'Chứng chỉ IELTS 7.0', done: true },
    { label: 'Bài luận mục tiêu học tập (SOP)', done: true },
    { label: 'Thư giới thiệu học thuật', done: false },
  ],
};
