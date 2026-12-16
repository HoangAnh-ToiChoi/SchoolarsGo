export const HERO_COPY = {
  eyebrow: 'Dành cho sinh viên Việt Nam săn học bổng trong nước & quốc tế',
  title: 'Tìm đúng học bổng phù hợp, biết rõ mình đủ điều kiện hay chưa',
  description:
    'ScholarsGo tổng hợp học bổng đang mở về một nơi, tự điền hồ sơ từ CV trong vài chục giây, chấm độ phù hợp kèm lý do cụ thể và nhắc hạn nộp để bạn không bỏ lỡ cơ hội.',
  primaryCta: 'Bắt đầu miễn phí',
  secondaryCta: 'Khám phá học bổng',
  authenticatedCta: 'Vào trang học bổng',
};

export const TRUST_CUES = [
  'Miễn phí cho sinh viên',
  'Đọc CV PDF / DOCX tự động',
  'Đối chiếu tiêu chí Đạt · Thiếu · Chưa rõ',
  'Nhắc hạn & báo học bổng mới',
];

export const SHOWCASE_TABS = [
  {
    id: 'recommend',
    label: 'Gợi ý kèm lý do',
    windowTitle: 'Gợi ý cho bạn · Hồ sơ Thạc sĩ Khoa học máy tính',
    statusBadge: 'Phân tích AI',
    summary: 'Chỉ liệt kê học bổng bạn đủ điều kiện cơ bản và giải thích rõ vì sao phù hợp.',
    items: [
      {
        title: 'MEXT Research Student Scholarship',
        meta: 'Nhật Bản · Toàn phần · Còn 12 ngày',
        deadlineTone: 'soon',
        score: '91%',
        reasons: [
          'GPA 3.75/4.0 vượt mức tối thiểu 3.0 của chương trình',
          'Khớp quốc gia mục tiêu Nhật Bản và ngành Khoa học máy tính',
        ],
      },
      {
        title: 'Australia Awards Scholarship',
        meta: 'Úc · Toàn phần · Còn 45 ngày',
        deadlineTone: 'open',
        score: '84%',
        reasons: [
          'IELTS 7.5 vượt chuẩn tối thiểu 6.5 cho bậc Thạc sĩ',
          'Hồ sơ công dân Việt Nam thuộc danh sách quốc gia hợp lệ',
        ],
      },
    ],
  },
  {
    id: 'cv',
    label: 'Điền nhanh từ CV',
    windowTitle: 'Xác nhận thông tin đọc từ NguyenMinhAnh_CV.pdf',
    statusBadge: 'Đã ẩn thông tin liên hệ',
    summary: 'So sánh từng trường trước khi lưu — email và số điện thoại được xóa trước khi gửi AI.',
    rows: [
      { field: 'GPA (thang 4.0)', current: '3.20', extracted: '3.75', selected: true },
      { field: 'Chứng chỉ tiếng Anh', current: 'IELTS 6.5', extracted: 'IELTS 7.5', selected: true },
      { field: 'Ngành hiện tại', current: 'Công nghệ thông tin', extracted: 'Khoa học máy tính', selected: true },
      { field: 'Kinh nghiệm nghiên cứu', current: 'Chưa điền', extracted: '1 năm lab AI & hệ thống phân tán', selected: false },
    ],
  },
  {
    id: 'eligibility',
    label: 'Đủ điều kiện & Theo dõi',
    windowTitle: 'MEXT Research Student · Kiểm tra điều kiện',
    statusBadge: 'Đủ điều kiện cơ bản',
    summary: 'Không còn mất hàng giờ đọc điều kiện tiếng Anh rồi mới phát hiện lệch GPA hoặc độ tuổi.',
    checks: [
      { label: 'GPA tối thiểu 3.0/4.0', detail: 'Hồ sơ của bạn: 3.75/4.0', status: 'pass', statusText: 'Đạt' },
      { label: 'Chứng chỉ IELTS từ 6.5', detail: 'Hồ sơ của bạn: IELTS 7.5', status: 'pass', statusText: 'Đạt' },
      { label: 'Quốc tịch Việt Nam & dưới 35 tuổi', detail: 'Khớp điều kiện chương trình', status: 'pass', statusText: 'Đạt' },
      { label: 'Đề cương nghiên cứu (Research Plan)', detail: 'Chưa đánh dấu hoàn tất trong đơn', status: 'pending', statusText: 'Cần chuẩn bị' },
    ],
    alertNote: 'Đang bật theo dõi: Thạc sĩ · Nhật Bản · Toàn phần — tự động báo qua chuông khi có đợt mở mới.',
  },
];
