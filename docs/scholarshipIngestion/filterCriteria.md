# Tiêu chí lọc học bổng

Áp dụng cho mọi nguồn trong [sources.md](./sources.md). Mỗi bài đi qua 3 giai đoạn theo thứ tự:
**loại ngay → chấm điểm → chuẩn hoá và chống trùng**.

Mục tiêu: sinh viên Việt Nam mở trang ra chỉ thấy học bổng còn hạn, đúng loại, có thể xin được.

## 1. Loại ngay (không lưu vào database)

Chạy theo hai giai đoạn, chỉ dùng luật chữ (không gọi AI) để tiết kiệm hạn mức Gemini:

- **Giai đoạn 1** (chỉ cần tiêu đề, link, chuyên mục): R5, R6, R1. Chạy trước khi trích xuất thông tin.
- **Giai đoạn 2** (cần hạn nộp và nội dung đã trích xuất): R2, R3, R4.

Mã nguồn: `ScholarGo-api/src/ingestion/filter.js` (luật và từ khoá nằm cùng file).

| Mã | Điều kiện loại | Cách kiểm tra |
|---|---|---|
| R1 | Không phải học bổng cho sinh viên | (a) Chuyên mục là `jobs`, `internships`, `conferences`, `competitions`, `events`... (b) Tiêu đề chứa `job`, `vacancy`, `hiring`, `conference`, `internship`, `contest`... trừ khi tiêu đề cũng có `scholarship`/`fellowship`/`funded`. (c) **Bài hướng dẫn, danh sách**: "How to apply...", "Top 10...", "8 Asian Countries With...", "List of..."; đuôi `\| How To Apply` không tính. (d) **Tài trợ cho tổ chức/dự án**: `challenge`, `call for proposals`, `research grant`, `fund for`, `grants for NGOs/startups...`. Nhóm (c) và (d) không có ngoại lệ "scholarship" |
| R2 | Đã hết hạn | Ngày hạn nộp trước hôm nay giờ VN (hạn là hôm nay vẫn nhận; luật chung ở `ScholarGo-api/src/utils/deadline.js`) |
| R3 | Bài cũ, không rõ hạn | Không có hạn nộp và bài đăng cách đây hơn 12 tháng |
| R4 | Loại trừ người Việt | Nội dung nêu chỉ dành cho khu vực khác: `Africans only`, `EU/EEA citizens`, `US citizens`, `UK residents`, `Commonwealth citizens only`; hoặc ghi rõ "not open to applicants from Vietnam". Nhóm đó đi kèm "all other countries", "international students" thì không loại |
| R5 | Thiếu link bài | Không có `link` dạng `https://...` hợp lệ |
| R6 | Rác, quảng cáo | Tiêu đề ngắn hơn 9 ký tự, hoặc chứa từ cờ bạc, quảng cáo |

Danh sách từ khoá của R1, R4, R6 để thành hằng số trong một file riêng, sửa không cần đụng logic.

## 2. Chấm điểm (không loại, chỉ xếp thứ tự hiển thị)

| Tiêu chí | Điểm |
|---|---|
| Nhắc rõ `Vietnam` | +35 |
| Nhắc `ASEAN` hoặc `Southeast Asia` | +20 |
| Nhắc `Asia`, `Asian`, `developing countries` | +10 |
| Mở cho `all nationalities`, `international students` | +5 |
| Còn hạn trên 30 ngày | +10 |
| Biết rõ cả nước đến học và bậc học | +10 |
| Không rõ hạn | −10 |
| Chuyên mục chỉ gồm vùng khác (không có Việt Nam, ĐNÁ, châu Á) | −20 |

Tối đa lý thuyết 90 nên điểm không chạm trần. Bài nhắc đích danh Việt Nam + Đông Nam Á + còn hạn + đủ thông tin ≈ 85;
bài chung chung cho sinh viên quốc tế ≈ 15–30. Trọng số nằm ở `POINTS` trong `ScholarGo-api/src/ingestion/score.js`.

Học bổng "mở cho mọi quốc tịch" được giữ lại nhưng điểm thấp (quyết định ngày 2026-11-08).

## 3. Chuẩn hoá và chống trùng

| Việc | Quy tắc |
|---|---|
| Hạn nộp không rõ | Lưu `null` (cột `deadline` cho phép NULL từ migration 003). Giao diện hiện "Chưa rõ hạn nộp". **Không dùng ngày giả 2099-01-01.** API vẫn trả học bổng chưa rõ hạn |
| Cách tìm hạn nộp | Dòng `Deadline: …` ở đầu dòng được tin nhất: có ngày thì chỉ dùng ngày đó, kể cả khi đã qua; ghi cả hạn vào trường lẫn hạn học bổng thì lấy ngày của đơn học bổng; ghi `Varies` / `rolling` thì để `null`, không hỏi AI. Ngày AI trả về phải có trong bài mới nhận. Không có dòng đó (hoặc bài gộp nhiều học bổng, mỗi cái một hạn) thì lấy ngày đứng ngay sau từ khoá `deadline`, `apply by`, `applications close`, `hạn nộp`... (cùng dòng, hoặc dòng ngay dưới tiêu đề "Deadline"). Bỏ ngày mở đơn, phỏng vấn, báo kết quả, khai giảng, hạn nhận thư mời / nhập học của trường; ngày không có thật (31/2) hoặc xa quá 3 năm thì bỏ. `04/05/2027` có hai cách đọc nên để AI đọc. Nhiều ngày thì chọn ngày gần nhất còn hạn; chỉ có tháng-năm thì lấy cuối tháng. Kết quả là ngày `'YYYY-MM-DD'` (không phải Date) để pg không lệch theo múi giờ máy chạy; nước và mức tài trợ ghi giá trị chuẩn (`utils/scholarship/scholarshipVocabulary.js`) |
| Nước đến học | Thứ tự tin cậy: nhãn trong bài (`Study in:`, `Host Country:`, `Location of the Opportunity`) → tên nước trong tiêu đề → gợi ý từ chuyên mục (chỉ slug dạng `uk-scholarships`). Không tìm ra, hoặc nhãn nêu nhiều nước, hoặc bài có từ 3 mục "Study in …" khác nước, thì ghi `International`. Lý do: chuyên mục của một số nguồn là vùng đủ điều kiện, không phải nước đến học |
| Làm sạch tiêu đề | Bỏ đuôi `\| Fully Funded`, `\| Study in ...`, `\| Step-by-Step ...` |
| Bậc học | Chỉ `Bachelor`, `Master`, `PhD`, `Any`. Giá trị lạ thì thành `Any`. Bài nhận nhiều bậc là `Any`, không hỏi AI. "Must hold a bachelor's degree" là điều kiện đầu vào, không tính |
| Đơn vị cấp | Nhãn đầu dòng (`Offered by:`, `Host Institution`) → câu "funded by …" → tên tổ chức trong tiêu đề → AI → đầu tiêu đề ("Chevening", chỉ khi AI cũng không biết). Bỏ phần kể thêm ("…, United Kingdom", "… in Sweden", "… since 1988"). Câu văn và nhóm trường chung chung ("Eligible Australian universities") thì bỏ. Tên có link, email, số điện thoại, chữ giữ chỗ (`N/A`) hoặc chỉ xuất hiện trong câu ra lệnh cho AI thì bỏ |
| Ngành | Nhãn `Fields of study:` (lấy cả danh sách mỗi ngành một dòng ngay dưới) → AI. Câu mô tả hoặc "mọi ngành" thì để `null`. Mail gợi ý và trang Khám phá so cột này với CV |
| GPA | Số từ 0 đến 4, ngoài khoảng thì `null` |
| IELTS | Số từ 0 đến 9, ngoài khoảng thì `null` |
| Khoá chống trùng | Tiêu đề đã chuẩn hoá: chữ thường, bỏ năm (`2027`, `2027/2028`), bỏ từ `scholarship(s)`, `program(me)`, bỏ ký tự đặc biệt |
| Trùng giữa các nguồn | Giữ bản của nguồn có ưu tiên cao hơn (xem sources.md) |
| Trùng link | Cùng `source_url` thì coi là một bản ghi |
| Gặp lại bài đã có | Cập nhật hạn nộp, điểm, tóm tắt, nước, đơn vị cấp, ngành (dòng admin đã sửa thì không đụng). Lần này không đọc ra thì giữ giá trị cũ, trừ khi giá trị cũ là câu cụt; tên đơn vị đoán từ tiêu đề không đè tên cũ dùng được. Mô tả ngành cũ được giữ câu đầu nếu có nhắc tên ngành và không phải "mọi ngành". Hạn nộp cũ chỉ được giữ khi lần này không tìm ra hạn mà AI cũng chưa đọc được bài. Bài ghi rõ hạn đã qua thì không thêm mới, nhưng dòng đang có được sửa hạn và đóng lại. Bài nhiều nước thì ghi lại `International`. Chỉ lượt kéo đầy đủ (Chủ nhật 2:00) gặp lại hết bài cũ; lịch 2 giờ và nút của admin là kéo tăng dần |
| Quá hạn | Mỗi đêm đặt `is_active = false`, không xoá |

## 4. Trường dữ liệu mới

| Cột | Ý nghĩa |
|---|---|
| `source_url` | Link bài đăng gốc, hiện trên giao diện ("Xem bài đăng gốc"). Khác `application_url` (link nộp đơn) |
| `source` | Tên nguồn, ví dụ `scholars4dev` |
| `relevance_score` | Điểm ở mục 2 (0–100). API sắp theo cột này giảm dần, rồi theo hạn nộp |
| `summary` | Đoạn giới thiệu ngắn lấy từ bài đăng, hiện ở mục "Giới thiệu" của trang chi tiết |
| `dedup_key`, `source_priority`, `published_at` | Phục vụ chống trùng và tính độ mới |

Bảng `ingestion_runs` ghi mỗi lượt kéo: số bài lấy về, số bài bị loại theo từng luật, số bài thêm / bỏ qua.

## 5. Quyết định đã chốt

| Ngày | Quyết định |
|---|---|
| 2026-11-08 | Giữ học bổng mở cho mọi quốc tịch, chấm điểm thấp |
| 2026-11-08 | Nhận học bổng chưa rõ hạn nếu bài đăng trong 12 tháng gần nhất |
| 2026-11-08 | Nguồn thứ 5 là scholarshiproar; DAAD làm sau cùng |

## 6. Kết quả lượt kéo đầu tiên (2026-11-08)

| Nguồn | Lấy về | Đạt | Ghi chú |
|---|---|---|---|
| scholars4dev | 74 | 26 | 45 bài hết hạn (R2) |
| scholarshipsCorner | 32 | 15 | |
| opportunitiesForYouth | 137 | 40 | Nhiều bài việc làm, hội nghị bị loại (R1) |
| scholarshipRegion | 22 | 7 | |
| scholarshipRoar | 38 | 31 | |
| **Tổng** | | **119** | 61 bài chưa rõ hạn nộp |

## 7. Việc cần theo dõi

- Phân bố điểm sau khi giảm trọng số (119 bài): 80–100: 1 · 60–79: 16 · 40–59: 38 · 20–39: 48 · 0–19: 16.
- Một nửa học bổng chưa rõ hạn nộp vì bài đăng không ghi ngày theo mẫu thông thường. Gemini được thiết kế để điền bớt: tự bật khi có `GEMINI_API_KEY` trong `ScholarGo-api/.env`.
- Chạy `--dry-run --verbose` định kỳ và đọc tay vài chục bài để kiểm tra R4 (loại nhầm hay sót).
