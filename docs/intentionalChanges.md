# Thay đổi hành vi có chủ ý

Danh sách thay đổi hành vi (API, dữ liệu, giao diện) mà nhóm đã xác nhận là cố ý. Khi so hành vi trước và sau một đợt refactor hay một tính năng, khác biệt nằm trong bảng này không tính là hồi quy; khác biệt ngoài bảng thì coi là hồi quy cho tới khi chứng minh ngược lại.

**Cách thêm:** mỗi PR đổi hành vi thêm một dòng ở cuối bảng, mã đánh số tiếp (không dùng lại mã cũ), cột "Commit" ghi hash commit gây ra thay đổi. Mô tả API chi tiết vẫn nằm ở `docs/api.md`.

| Mã | Thay đổi | Commit |
|---|---|---|
| C01 | Chat và gợi ý không gọi LLM; gợi ý không còn trường `ai_reason` do LLM viết | |
| C02 | Chat giới hạn số và độ dài tin nhắn | |
| C03 | Tìm kiếm có dấu phẩy / ngoặc không còn 500 | |
| C04 | Lọc `min_gpa` / `min_ielts` giữ học bổng không yêu cầu | |
| C05 | Upload kiểm byte đầu, lưu MIME theo nội dung; bucket private, `file_url` là link ký; xóa tài liệu xóa file | |
| C06 | Học bổng admin sửa / ẩn không bị bộ kéo ghi đè; khóa chống trùng mới | |
| C07 | Email chữ thường; rate limit tách theo route, đăng nhập theo IP + email | |
| C08 | checklist ≤ 50 mục / ≤ 300 ký tự, `documents_used` ≤ 20 và của chính mình, note ≤ 2000, JSON ≤ 1 MB (413), không tạo đơn cho học bổng tắt | |
| C09 | `/api/health` ping DB (503 khi mất DB), body bọc theo `res.success` | |
| C10 | Hồ sơ nhận GPA thang 4 / 5 / 10, lưu quy về 4 | |
| C11 | Admin: `?status` có tác dụng, thống kê 7 trạng thái, thiếu country / degree → 400, PATCH rỗng → 400 | |
| C12 | Admin học bổng nhận amount số, deadline YYYY-MM-DD, language, coverage, summary, requirements | |
| C13 | Gợi ý chặn theo bậc học (chỉ khi nguồn tin cậy), quốc tịch, tuổi | |
| C14 | Hạn nộp ISO có múi giờ tính theo ngày Asia/Ho_Chi_Minh | |
| C15 | id sai dạng UUID ở đường dẫn trả 400 thay vì 404 | |
| C16 | FE: xóa cache khi đổi người dùng; chặn open redirect; ErrorBoundary tự hết lỗi khi đổi trang | |
| C17 | Thời hạn access token giữ 15 phút (không đổi) | |
| C18 | Gợi ý đọc `min_gpa` / `min_ielts` qua `::float8` (số thật thay vì chuỗi `"0.00"`): giá trị 0 không còn tính là yêu cầu, lý do hiện "3" thay vì "3.00" | 5ec639e |
| C19 | Gemini bị hủy do quá giờ đặt tên `AiTimeoutError`; `resolveError` trả 504 `AI_TIMEOUT` thay vì 500 | 5ec639e |
| C20 | `POST /auth/forgotPassword` thêm `forgotPasswordIpLimiter`: 20 lần / giờ / IP ở production (dev 1000 / phút), đứng trước limiter theo email | 341f6ae |
| C21 | Upload tài liệu: `type` không có trong bảng loại bị 400; multipart (tài liệu và CV) tối đa 5 field, 1024 byte mỗi field, tên field 100, 6 phần; vượt thì 400 `UPLOAD_LIMIT_EXCEEDED` | 341f6ae |
| C22 | Migration 015 chỉ đổi chữ thường email không trùng (không kể hoa / thường) với tài khoản khác, nhóm trùng giữ nguyên; `migrate.js` giữ khóa advisory theo transaction (chờ tối đa 5 phút) và in `RAISE WARNING` | 341f6ae |
| C23 | Nâng zod 3 → 4: văn bản mặc định trong `errors[].message` đổi (vd. "Required" → "Invalid input: expected string, received undefined"); status, `error`, `field` giữ nguyên; FE không đọc trường này | e296c97 |
| C24 | Gợi ý đọc `summary` thay `description` khi chấm semantic (điểm mẫu 0.4167 → 0.7997) | 91fefb1 |
| C25 | Route mới `GET /api/notifications/channel` (realtime): cần đăng nhập, trả `{ topic }`; không đăng nhập 401 | 8f63b6d |
| C26 | TOEFL iBT → IELTS theo bảng ETS (94–101 → 7.0, 79–93 → 6.5, 46–59 → 5.5…) thay bảng cũ trong `extractIeltsScore` (94 → 7.5, 79 → 7…): điểm gợi ý theo luật của người khai "TOEFL iBT …" ở `english_level` đổi theo. Bộ lọc `min_ielts` mà chat tự lấy từ `english_level` của hồ sơ (khi câu hỏi không nêu điểm) cũng đổi theo bảng này. Thêm bảng TOEIC → IELTS (cận dưới). Chỉ quy đổi tên chứng chỉ khớp chính xác (IELTS / IELTS Academic, TOEFL / TOEFL iBT, TOEIC / TOEIC L&R / TOEIC Listening & Reading); TOEIC Speaking, TOEFL ITP… không quy đổi. TOEFL ≤ 6 (có thể là thang 1–6) không quy đổi, kể cả trong `english_level` nên cũng không tạo bộ lọc chat. Một nơi quy đổi: `constants/eligibility.js`. Nhóm duyệt 2026-12-01 | 6940f08, 9aa4360 |
| C27 | Route mới `GET /api/scholarships/:id/eligibility`: cần đăng nhập; 400 khi id không phải UUID; 404 khi học bổng không có / đã tắt / hết hạn. Bậc học (kể cả "Mọi bậc học") chỉ `pass` / `fail` khi `degree_source` thuộc nguồn tin cậy, nguồn khác trả `unknown` kèm "(chưa chắc, xem bài gốc)"; lọc gợi ý không đổi | b3509d1, 9aa4360 |
| C28 | Admin tạo / sửa học bổng nhận `eligible_nationalities` (mã ISO 2 chữ, chữ hoa, bỏ trùng; mảng rỗng lưu NULL = chưa rõ) và `max_age` (10–100, `null` để xóa); `PUT /api/profile` nhận `nationality: null`, `birth_year: null` để xóa giá trị. Mã quốc tịch admin nhập phải có trong ISO 3166-1 alpha-2 (`UK` tự đổi thành `GB`), sai → 400. `PUT /api/profile` nhận thêm `gpa: null`, `target_degree: null`; điểm chứng chỉ kiểm theo thang của loại (IELTS 0–9, TOEFL 0–120, TOEIC 0–990, loại khác 0–120): TOEIC trên 120 nay được nhận, "IELTS Academic" trên 9 bị 400. Bản nháp CV (`POST /api/profile/cv`) chỉ bỏ riêng chứng chỉ sai thay vì bỏ cả danh sách | dc0d20d, a0e1d6f, 4bfd7c5, 9aa4360 |
| C29 | FE: "% hồ sơ hoàn thiện" (trang chủ, dashboard, trang hồ sơ) tính 7 trường, thêm quốc tịch và năm sinh: hồ sơ thiếu hai trường này thấy % thấp hơn (vd. đủ 5 trường cũ → 71%). Ngưỡng chặn gợi ý 30% của backend là luật riêng, không đổi | c83209a |

C01–C17 được nhóm xác nhận trong đợt kiểm định sau refactor; C18–C25 xác nhận ngày 2026-11-30.
