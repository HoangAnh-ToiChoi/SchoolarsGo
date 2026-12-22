# Lỗi dữ liệu học bổng phát hiện khi soạn goldset chatbot

## Phạm vi

- Nguồn: bản xuất công khai bảng `scholarships` ngày 21/12/2026 (111 bản ghi, 96 bản `is_active`), dùng để soạn goldset chatbot RAG. Không có dữ liệu người dùng.
- Phát hiện từ: mục "Dữ liệu cần sửa" của `chatbot/eval/goldset.review.md` (repo chatbot) và cảnh báo của `chatbot/eval/checkGoldset.py` (lần chạy 22/12: 143 câu, 0 lỗi, 10 cảnh báo).
- **Tài liệu này KHÔNG sửa DB production.** Chỉ ghi lại để nhóm dữ liệu sửa theo quy trình bình thường.
- **Giá trị trong bảng là từ dữ liệu xuất, phần lớn CHƯA đối chiếu trang chính thức.** Chỉ Axel Adler đã đối chiếu trang gu.se (22/12). Trước khi sửa, đối chiếu từng dòng với trang của đơn vị cấp: `source_url` hiện chỉ là trang tổng hợp (scholars4dev, scholarshipscorner…), không phải nguồn gốc.

### Nơi sửa đề xuất

| Loại lỗi | Sửa ở |
|---|---|
| Hạn / bậc / tài trợ / nước của một bản ghi | Trang admin học bổng (sửa tay sau khi đối chiếu trang chính thức) |
| Trùng bản ghi cùng chương trình | Trang admin (giữ một bản, tắt bản còn lại); về lâu dài khử trùng trong ingestion (`backend/src/ingestion/`) |
| Tóm tắt của năm cũ | Ingestion: kéo lại từ nguồn mới hoặc bỏ tóm tắt khi năm trong tóm tắt cũ hơn năm của `deadline` |
| Bài không phải học bổng | Ingestion (`filter.js`): bỏ ngay lúc kéo; bản đã có thì tắt ở trang admin |
| Cột đơn vị cấp bị cắt | Ingestion (`extract.js` / `aiExtract.js` / `toRow.js`): trích `provider` sai chỗ |
| `application_url` trống | Ingestion: chưa trích link chính thức |

### Mức độ

- **Cao**: sai hạn nộp hoặc làm học bổng còn mở bị ẩn / học bổng đã đóng hiện như còn mở; người dùng có thể lỡ hạn.
- **Trung bình**: sai bậc học, phạm vi tài trợ, nước, điều kiện; trùng bản ghi; bài không phải học bổng hiện như học bổng.
- **Thấp**: tóm tắt cũ nhưng cột đúng, cột hiển thị phụ bị cắt, nghi trùng cần kiểm.

## Bảng lỗi

Sắp theo nhóm: hạn nộp → bậc / tài trợ / nước → trùng bản ghi → tóm tắt năm cũ → không phải học bổng → đơn vị cấp → link chính thức.

| id | Học bổng | Cột sai | Giá trị hiện tại | Giá trị trong tóm tắt / nguồn khác | Mức độ | Gợi ý sửa | Đã đối chiếu trang chính thức? |
|---|---|---|---|---|---|---|---|
| `27c48e32` | The University of Gothenburg Axel Adler Scholarships | `deadline` | 28/02/2027 | Trang gu.se: 15/01/2027 hạn nộp đơn chương trình; 01/02/2027 hạn phí + giấy tờ; khoảng 10/02/2027 trường gửi email hướng dẫn nộp đơn học bổng; không ghi ngày đóng đơn học bổng. Tóm tắt (scholars4dev): 10/02/2027 | Cao | Đặt hạn theo mốc nộp đơn chương trình 15/01/2027 (hoặc để trống + ghi chú các mốc), bỏ 28/02/2027 | Có (gu.se, 22/12) |
| `56929c68` | Maastricht University NL-High Potential Scholarships | `deadline` | 10/12/2026 (đã quá hạn, bị coi là đóng) | Tóm tắt: "Deadline is 1 February 2027" | Cao | Đối chiếu trang trường; nếu đúng 01/02/2027 thì sửa hạn — học bổng có thể đang bị ẩn nhầm | chưa |
| `014a6b27`, `eac13d2b`, `3bb73b8f` | Swedish Institute SI Scholarship for Global Professionals (3 bản ghi) | `deadline` + trùng | 15/01/2027, 15/01/2027, 24/02/2027 | Cùng một chương trình, hạn khác nhau giữa các bản ghi | Cao | Đối chiếu trang SI, giữ một bản ghi với hạn đúng, tắt hai bản còn lại | chưa |
| `f01fa8bb`, `3c3a0a6e` | Swedish Institute (Pioneering) Women in STEM (2 bản ghi) | `deadline` + trùng | 15/01/2027, 24/02/2027 | Cùng một chương trình, hạn khác nhau | Cao | Như trên: giữ một bản ghi, hạn theo trang SI | chưa |
| `120faea7` | Swiss Government Excellence Scholarships for Foreign Students | `deadline` | 31/12/2026 | Tóm tắt: hạn tùy nước, khoảng tháng 9–11/2026 | Cao | Hạn khác nhau theo nước: để trống hoặc ghi chú "tùy nước" thay vì một ngày | chưa |
| `5af2daf9` | University of Sydney International Stipend Scholarship (USYDIS) | `deadline` / `summary` | 18/12/2026 | Tóm tắt chỉ nêu hạn năm 2025 (12/09/2025, 19/12/2025) | Cao | Đối chiếu trang trường cho kỳ 2027; cập nhật tóm tắt | chưa |
| `0178c8c5` | VU Amsterdam Fellowship Programme for International Students | `deadline` / `summary` | 01/12/2026 (đã đóng) | Tóm tắt: hạn nhập học 01/12/2025, hạn học bổng 01/02/2026 cho khóa 9/2026 | Cao | Đối chiếu trang trường cho khóa 9/2027; có thể hạn học bổng là 01/02/2027 (đang bị ẩn nhầm) | chưa |
| `8a5e1162` | International Scholars Program at University of British Columbia | `deadline` | 01/12/2026 (đã đóng) | Tóm tắt: 15/11/2026 và 01/12/2026 (hai mốc) | Thấp | Ghi rõ mốc nào là hạn học bổng; hiện cột khớp một trong hai mốc | chưa |
| `079c9184` | Australia Research Training Program (RTP) Scholarships | `degree`, `deadline` | `degree` = Master, hạn trống | Tóm tắt gồm cả tiến sĩ; hạn khoảng tháng 4–10/2026 tùy trường | Trung bình | Bậc gồm Master + PhD (nghiên cứu); hạn tùy trường | chưa |
| `bb85181d` | Global Futures Scholarships (University of Manchester) | `coverage` | Full | Tóm tắt: hơn 350 suất bán phần theo thành tích | Trung bình | Đổi `coverage` thành bán phần | chưa |
| `4910f6f1` | McCain Global Leaders Program 2026 | `country` | Vietnam | Chương trình quốc tế của McCain Institute | Trung bình | Đối chiếu nơi tổ chức; nhiều khả năng là International / United States | chưa |
| `9080d4ca` | Global Korea Scholarship FAQs 2026 | `min_gpa` | 4 (trên thang 4.0) | Bài FAQ, nghi trích nhầm | Trung bình | Bỏ `min_gpa` hoặc lấy theo trang GKS; xem lại bản ghi có phải học bổng hay bài FAQ | chưa |
| `4f92b34f` | KOICA Scholarship Program 2027 in South Korea | `degree` | Master | Tóm tắt của chính bản ghi: "a Master's or PhD degree" | Trung bình | Bậc gồm Master + PhD (cột chỉ chứa một bậc: cần cột nhiều bậc, hoặc `Any`). Lọc bậc PhD hiện làm mất học bổng này | chưa |
| `9080d4ca` | Global Korea Scholarship FAQs 2026 | `degree` | Master | Tóm tắt của chính bản ghi: "supports master's, PhD, and research students" | Trung bình | Như trên | chưa |
| `8ec9534b`, `d85b014a` | Oxford Weidenfeld-Hoffmann Scholarship and Leadership Programme (2 bản ghi) | trùng | Cùng hạn 31/12/2026; `d85b014a` có tóm tắt cũ (khóa bắt đầu 9/2026), `coverage` trống | — | Trung bình | Giữ `8ec9534b`, tắt `d85b014a` | chưa |
| `16ac8375`, `d9ac5bb3` | Manaaki New Zealand Scholarships 2027 / Lincoln University Scholarships 2027 | nghi trùng | Hạn trống / 01/06/2027 | Script đánh dấu nghi trùng (cùng nước, tên gần) | Thấp | Kiểm có phải hai chương trình khác nhau không; khác thì bỏ qua | chưa |
| `4705c10f` | Danish Government Scholarships for Non-EU Students | `summary` | Tóm tắt năm 2024–2025 | — | Thấp | Kéo lại tóm tắt cho năm 2027 | chưa |
| `725150bc` | Glasgow International Leadership Scholarships | `summary` | Tóm tắt năm 2024–2025 | — | Thấp | Kéo lại tóm tắt | chưa |
| `859d383f` | KTH Scholarships | `summary` | Tóm tắt: "will open on 1 December 2024"; cột hạn 15/01/2027 | — | Thấp | Kéo lại tóm tắt; hạn cột khớp chu kỳ mới | chưa |
| `0bd5f62b`, `3aee3766`, `5df8d74b`, `755447c9`, `e44c49de` | Fully Funded Scholarships for African / Nigerian / Indian / Kenyan / Ugandan Students 2027 | toàn bản ghi | Bài tổng hợp nhiều học bổng; `provider` = "Fully Funded" (hoặc câu bị cắt); bản Nigerian ghi `min_ielts` = 8 | — | Trung bình | Tắt / bỏ khỏi bảng; thêm luật lọc tiêu đề trong ingestion. Chatbot đã lọc (bộ lọc `scope_filter`, 22/12) nhưng DB production vẫn còn | chưa |
| `7c9f9414`, `837390e7`, `9377ffe5`, `aa640c25` | Hướng dẫn visa Úc (2 bài), Harmony in Diversity Fund, SOUTHMOD Training Course | toàn bản ghi | Hướng dẫn visa / quỹ cho tổ chức / khóa học nằm trong bảng `scholarships` | — | Trung bình | Tắt / bỏ; lọc trong ingestion. Chatbot đã lọc nhưng DB production vẫn còn | chưa |
| `014a6b27`, `062ee683`, `2622aad5`, `8da4b73b`, `c03745a0`, `95bb5fad`, `90efef57`, `b37cd592` | Nhiều học bổng (SI Global Professionals, Marconi, Simmons Kotzen, UWA, Hungarian Government, MINARET, Guillaume Dupaix, Wedu) | `provider` | Bị cắt giữa câu, ví dụ "al Psychology (53580)", "and their translations", "Funding", "s: Eligible Swedish universities…" | — | Thấp | Sửa trích `provider` trong ingestion; sửa tay các bản đang hiển thị | chưa |
| — (cả 111) | Mọi học bổng | `application_url` | Trống ở cả 111 bản ghi; `source_url` chỉ là trang tổng hợp | — | Trung bình | Ingestion trích link chính thức của đơn vị cấp; admin bổ sung cho học bổng còn mở | chưa |

## Đếm theo mức độ

| Mức độ | Số dòng |
|---|---|
| Cao | 7 |
| Trung bình | 10 |
| Thấp | 6 |
| **Tổng** | 23 |
