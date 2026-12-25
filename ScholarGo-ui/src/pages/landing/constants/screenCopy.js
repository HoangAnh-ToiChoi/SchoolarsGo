// Chữ của từng màn. title là phần thường, accent là cụm nghiêng đỏ duy nhất của tiêu đề (quy ước 5.6).
// step là số thứ tự chặng (màn 1–5 là một chuỗi bước nên có đánh số).
export const SCREEN_COPY = {
  'mo-dau': {
    label: 'Nền tảng học bổng cho sinh viên Việt Nam',
    title: 'Học bổng đang bay quanh bạn.',
    accent: 'Bắt lấy cái hợp nhất.',
    body: 'ScholarsGo gom học bổng từ khắp nơi về một chỗ, gợi ý cái hợp với hồ sơ của bạn và nhắc trước khi hết hạn.',
  },
  'tim-hoc-bong': {
    step: 1,
    label: 'Tìm & lọc',
    title: 'Học bổng nằm rải rác ở trăm nơi.',
    accent: 'Giờ chỉ cần một ô tìm.',
    body: 'Gõ điều bạn muốn, bật vài bộ lọc. Học bổng từ web trường, đại sứ quán, các nhóm chia sẻ đã được gom về và cập nhật mỗi ngày.',
  },
  'goi-y-ai': {
    step: 2,
    label: 'Gợi ý AI',
    title: 'Không cần đọc hết.',
    accent: 'AI chọn sẵn cái hợp với bạn.',
    body: 'Điền GPA, chứng chỉ, nơi muốn đi một lần. ScholarsGo chấm độ phù hợp cho từng học bổng và nói rõ vì sao nó hợp.',
  },
  'so-sanh': {
    step: 3,
    label: 'So sánh',
    title: 'Phân vân giữa vài cái?',
    accent: 'Đặt cạnh nhau là rõ.',
    body: 'Chọn tối đa 3 học bổng đã lưu. Bảng so sánh xếp từng tiêu chí thẳng hàng và tô sẵn ô có lợi nhất cho bạn.',
  },
  'nhac-han': {
    step: 4,
    label: 'Nhắc hạn & theo dõi đơn',
    title: 'Không còn cảnh',
    accent: 'nhớ ra thì đã hết hạn.',
    body: 'Mọi hạn nộp hiện trên một lịch. Gần hạn, ScholarsGo gửi email nhắc. Từng đơn đi từ Đã lưu tới Đã nộp, nhìn là biết đang ở đâu.',
  },
  'hoi-ai': {
    step: 5,
    label: 'Hỏi AI',
    title: 'Học bổng tiếp theo',
    accent: 'có tên bạn.',
    body: 'Có gì chưa rõ thì hỏi, AI trả lời dựa trên học bổng thật trong hệ thống. Tạo tài khoản miễn phí để lưu, so sánh và nhận nhắc hạn.',
  },
};

// Nguồn rải rác ở màn 1 (vị trí theo % khung demo)
export const SCATTER_SOURCES = [
  { label: 'Web trường', x: 4, y: 6 },
  { label: 'Nhóm Facebook', x: 38, y: 0 },
  { label: 'Đại sứ quán', x: 72, y: 8 },
  { label: 'Email', x: 2, y: 88 },
  { label: 'Diễn đàn', x: 40, y: 94 },
  { label: 'Bài báo', x: 76, y: 86 },
];

export const SEARCH_DEMO = { query: 'du học Nhật', filters: ['Thạc sĩ', 'GPA ≥ 3.2', 'Toàn phần', 'Còn hạn'], activeFilters: 2 };
