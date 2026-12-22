# 2026-12-21 · Laptop M2 + Supabase + Hugging Face · Xuất học bổng và làm sạch, chunk

| Mục | Giá trị |
|---|---|
| Thời gian | 19:54 – 20:05 giờ VN · export 1 s, prepare 2,3 s |
| Notebook / script | `backend/scripts/exportScholarships.js`, `python -m chatbot.cli prepare`, `python -m chatbot.cli hub push` · nhánh `feat/chatbotPart1` commit `d8d481c` |
| Runtime | MacBook M2 8 GB |
| Model | Chưa dùng (encode làm trên Colab, lần chạy sau) |
| Dữ liệu | DB production (Supabase, chỉ đọc, chỉ cột công khai) · 111 học bổng → 60 chunk · `cleanVersion` 1 |
| Tham số chính | lọc còn mở theo `onlyOpen` (ngày VN 2026-12-21) · khối tối thiểu 50 ký tự · cần duyệt khi < 200 ký tự hoặc < 20 % bản gốc · chunk tối đa 1 200 ký tự |

Lệnh (chuỗi kết nối nằm trong `backend/.env.cloud`, không ghi ra đây):

```bash
cd backend && node scripts/exportScholarships.js --env=<.env.cloud> --allow-remote --out=../chatbot/.data/scholarships.jsonl
cd chatbot && uv run python -m chatbot.cli prepare --in .data/scholarships.jsonl
uv run --env-file .env python -m chatbot.cli hub push
```

## Ảnh

Chưa có ảnh: lần này chạy từ phiên Claude Code không có màn hình terminal để chụp, và log export có tên host DB. Số liệu dưới đây chép từ output đã che host. Lần encode trên Colab sẽ có ảnh (GPU, log, kết quả) và ảnh trang dataset Hugging Face.

## Kết quả

| Chỉ số | Giá trị | So với lần trước |
|---|---|---|
| Học bổng xuất ra | 111 | lần đầu |
| Đang mở (`is_active` và hạn ≥ hôm nay giờ VN) | 89 | |
| Đã đóng | 22 (15 bị tắt, 7 quá hạn) | |
| Cần duyệt (`needs_review`) | 29 (cả 29 không có chữ nào ở 4 cột nội dung) | |
| Trùng nội dung | 0 | |
| Vào chỉ mục | 60 học bổng | |
| Chunk | 60 (60 học bổng, 0 cẩm nang vì 5 bài còn trống) | |
| Độ dài chunk (ký tự) | trung bình 477 · trung vị 480 · min 304 · max 614 | |
| Cột có dữ liệu | `summary` 82/111 (trung bình 376 ký tự) · `eligibility`, `requirements`, `benefits` 0/111 | |
| Văn bản bị `clean()` sửa | 0/82 (dữ liệu đã qua bộ kéo học bổng, không còn HTML, entity, NFD, emoji, dòng rác) | |
| Nguồn | opportunitiesforyouth.org 34 · scholarshiproar.com 29 · scholars4dev.com 26 · scholarshipscorner.website 15 · scholarshipregion.com 7 | |
| Quốc gia nhiều chunk nhất | United Kingdom 12 · International 11 · Sweden 9 · Australia 6 · Japan 4 | |
| Dataset HF | `<tài-khoản-hf>/scholarsgoRag` riêng tư · commit `ce62c56b` · `chunks.parquet`, `prepare.report.json` | |

Ví dụ trước / sau làm sạch: cả 82 bản tóm tắt không đổi sau `clean()`, nên trước = sau. Ví dụ (rút gọn):

1. Cambridge International Scholarships: "2027-2028 Cambridge International Scholarships are open to non-EU international students from around the world. The scholarships are towards a PhD Degree…"
2. Australia Research Training Program (RTP) Scholarships: "2026/2027 Australia Research Training Program (RTP) are open to domestic and international students. The scholarships are towards a Masters by Research…"
3. McCain Global Leaders Program 2026 (Fully Funded): "The McCain Global Leaders Program 2026 is looking for individuals working on global thematic and technical focus areas of their region…"

## Nhận xét

- Dữ liệu production mỏng: chỉ có `summary` (tiếng Anh, ~480 ký tự), không có điều kiện / hồ sơ / quyền lợi. RAG chỉ trả lời được câu tổng quát; câu về GPA, IELTS, hạn phải đi nhánh SQL trên các cột có cấu trúc.
- 29 học bổng đang mở không có chữ nào ở 4 cột nội dung nên bị `needs_review`, chưa vào chỉ mục.
- `clean()` không sửa gì trên dữ liệu thật; test hồi quy trên fixture giả vẫn giữ để chặn rác khi crawl `programs` (Phần 4).
- Một số tiêu đề còn đuôi SEO (ví dụ "… | Study in UK | 140 Scholarships"), chưa xử lý.
- Tiếp theo: encode trên Colab (GPU T4), kéo `vectors.parquet` về, nạp Qdrant, 10 truy vấn thử.

## Lần chạy 2 · thêm chunk "Thông tin chính" (20:15 giờ VN)

Cùng file xuất ở lần 1 (không đọc lại DB). Code: `feat/chatbotPart1` commit `08ecb32` (`data/key_info.py`). Lệnh: `prepare` rồi `hub push`.

| Chỉ số | Lần 2 | Lần 1 |
|---|---|---|
| Học bổng vào chỉ mục | 89 (60 đủ chữ + 29 `needs_review` chỉ có "Thông tin chính") | 60 |
| Chunk | 149 = 89 `#keyInfo` + 60 `#summary` | 60 |
| Độ dài `#keyInfo` (ký tự) | TB 458 · min 330 · max 675 | — |
| Độ dài mọi chunk (ký tự) | TB 466 · min 304 · max 675 | TB 477 · min 304 · max 614 |
| `removeScholarshipIds` | 22 (chỉ học bổng đã đóng) | 51 |
| Dataset HF | `<tài-khoản-hf>/scholarsgoRag` riêng tư · commit `ac4ed360` | `ce62c56b` |

Cột có cấu trúc trong 89 học bổng đang mở: `provider`, `country`, `degree`, `language` 89 · `coverage` 66 · `deadline` 39 · `min_ielts` 12 · `min_gpa` 5 · `amount`, `university`, `field_of_study`, `intake` 0. `provider` dài hơn 80 ký tự (câu mô tả cào lẫn vào) ở 23 học bổng: bỏ khỏi chunk.

Ví dụ `#keyInfo` (dữ liệu công khai):

```
National University of Singapore Scholarships 2027 for International Students › Thông tin chính

Học bổng: National University of Singapore Scholarships 2027 for International Students
Đơn vị cấp: National University of Singapore
Quốc gia: Singapore
Bậc học: Mọi bậc học (Any)
Hạn nộp: chưa công bố
Ngôn ngữ giảng dạy: English
GPA tối thiểu: 3.5/4.0
IELTS tối thiểu: 6
Phạm vi tài trợ: Toàn phần (Full)
Nguồn: https://scholarshiproar.com/national-university-of-singapore-scholarships/
```

```
KTH Scholarships › Thông tin chính

Học bổng: KTH Scholarships
Đơn vị cấp: KTH Royal Institute of Technology in Sweden
Quốc gia: Sweden
Bậc học: Thạc sĩ (Master)
Hạn nộp: 15/01/2027 (nhận hồ sơ tới hết ngày, giờ Việt Nam)
Ngôn ngữ giảng dạy: English
Nguồn: https://www.scholars4dev.com/kth-tuition-fee-waivers-for-non-eu-students/
```

Nhận xét: 50/89 học bổng mở không có hạn (`deadline` NULL), `min_gpa` / `min_ielts` rất thưa: nhánh SQL sẽ thường trả "chưa có thông tin" cho câu hỏi con số. Nên bổ sung dữ liệu ở bộ kéo học bổng hoặc ở Phần 4 (crawl `programs`).
