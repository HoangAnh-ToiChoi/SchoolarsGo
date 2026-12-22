# 2026-12-21 · Colab + Hugging Face + Qdrant · Encode bge-m3 và nạp Qdrant

| Mục | Giá trị |
|---|---|
| Thời gian | Colab đẩy vector lúc 20:21:52 giờ VN · laptop kéo về + nạp lúc ~20:25 (nạp 2,5 s) |
| Notebook / script | `chatbot/notebooks/encode.ipynb` (`hub pull` → `encode` → `hub push`), laptop `hub pull` + `load` · nhánh `feat/chatbotPart1` commit `d8d481c`–`08ecb32` |
| Runtime | Colab Pro, GPU T4 (15 GB), RAM 12,7 GB · laptop M2 8 GB, Docker Qdrant v1.20.4 |
| Model | `BAAI/bge-m3` · revision `5617a9f61b028005a4858fdac845db406aefb181` · FlagEmbedding, max 1024 token |
| Dữ liệu | dataset `<tài-khoản-hf>/scholarsgoRag` (riêng tư) commit `5e29b819` · 149 chunk (89 keyInfo + 60 summary) |
| Tham số chính | batch 64 · vector dense chuẩn hóa L2 · sparse = lexical weights của bge-m3 |

## Ảnh

Ảnh do người dùng chụp trên Colab, chỉ chứa output notebook. Không dùng ảnh bảng Colab Secrets (lộ một phần token).

### 1. Lỗi lần chạy đầu: `SecretNotFoundError`

![Ô đọc Colab Secrets báo SecretNotFoundError](images/2026-12-21-colab-encodeLoad-01.png)

- `userdata.get("HF_TOKEN")` không tìm thấy secret: cột Tên trong Colab Secrets bị điền nhầm link dataset. Sửa tên thành `HF_TOKEN`, thêm `HF_DATASET_REPO`, bật quyền truy cập.

### 2. Chạy lại trên tab notebook cũ

![encode 0/149 và hub push không có thay đổi](images/2026-12-21-colab-encodeLoad-02.png)

- `Đã encode 0/149 chunk bằng BAAI/bge-m3@5617a9f61b02`: 149 chunk đã có vector đúng nội dung và encoder nên bỏ qua (chạy tiếp được, đúng thiết kế).
- `hub push`: "No files have been modified since last commit": tab Colab còn bản notebook chưa có ô `encodeQueries`.

### 3. Encode 10 câu truy vấn thử và đẩy lên dataset

![encodeQueries 10 câu và hub push 4/4 file](images/2026-12-21-colab-encodeLoad-03.png)

- `Đã encode 10 câu → .data/queries.parquet`; `hub push` commit 4/4 file (59,6 kB tải lên) → dataset commit `e7e6aabf` (20:32 giờ VN).

Phần kiểm trên laptop dưới đây là output dòng lệnh.

## Kết quả

| Chỉ số | Giá trị |
|---|---|
| `vectors.parquet` | 980 KB, 149 dòng, khớp 149/149 chunk theo `textHash` |
| Encoder ghi trong file | `BAAI/bge-m3@5617a9f61b02` (đúng revision ghim) |
| Dense | 1024 chiều, chuẩn L2 = 1,000000 ở mọi dòng |
| Sparse | trung bình 70 token khác 0 (min 44, max 113) |
| Qdrant `scholarsgo` | 149 điểm, trạng thái green, `dense` 1024 Cosine + `sparse`, payload index `country`, `degree`, `kind`, `scholarshipId` |
| RAM Docker sau nạp | Qdrant 148 MiB / 768 MiB · Postgres 29 MiB / 384 MiB |

## Nhận xét

- Pipeline Colab → HF → laptop → Qdrant chạy thông lần đầu sau khi sửa Colab Secrets (lỗi `SecretNotFoundError` do cột Tên điền nhầm link dataset).
- Truy vấn thử chưa chạy: laptop không tải bge-m3 nên câu hỏi phải encode trên Colab. Đã thêm ô `encodeQueries` (commit `6824ae5`); chạy lại notebook thì `encode` bỏ qua 149 chunk đã có, chỉ encode 10 câu trong `eval/smokeQueries.txt` rồi đẩy `queries.parquet`.
- Chưa kiểm lệch laptop ↔ Colab (`compare`, < 1e-3) vì laptop không encode; làm khi có máy encode thứ hai hoặc chạy notebook hai lần.

## Lần 2 · 10 truy vấn thử (20:40 giờ VN)

Câu hỏi: `chatbot/eval/smokeQueries.txt`, encode trên Colab (`queries.parquet`, 10 dòng, `BAAI/bge-m3@5617a9f61b02` khớp chỉ mục). Laptop: `hub pull` (dataset `e7e6aabf`) → `load` → `smokeSearch --limit 3` (hybrid dense + sparse, RRF k = 60, không lọc metadata, không rerank). Code `feat/chatbotPart1` commit `19068e4`.

| # | Câu hỏi | Top-3 (khối) | Đánh giá |
|---|---|---|---|
| 1 | học bổng thạc sĩ ở Thụy Điển | KTH Scholarships · Swedish Institute 2027-2028 · Chalmers IPOET (đều keyInfo) | Đúng 3/3 |
| 2 | học bổng toàn phần ở Singapore | NUS 2027 · NTU Nanyang PhD · Equity Initiative Fellowship (Đông Nam Á) | Đúng 2/3 |
| 3 | học bổng nào chỉ cần IELTS 6.0 | Univ. of Twente (IELTS 6.5) · Australia Student Visa Guide (6.0, không phải học bổng) · Sheffield (6.0) | Đúng 1/3; câu con số nên đi SQL |
| 4 | học bổng có hạn nộp tháng 1 năm 2027 | Seattle Univ. (15/01/2027) · Hungarian Gov. (15/01/2027) · Breakthrough Energy (30/09/2027) | Đúng 2/3; có 18 học bổng hạn tháng 1, nên đi SQL |
| 5 | học bổng tiến sĩ ở Anh | GREAT (thạc sĩ) · Cambridge International (PhD) · Southampton (thạc sĩ) | Đúng 1/3 |
| 6 | Australia Research Training Program là gì | RTP (summary) · RTP (keyInfo) · Griffith PhD (summary) | Đúng |
| 7 | học bổng cho người muốn trở thành lãnh đạo toàn cầu | McCain Global Leaders · UNODC YouthLED · Breakthrough Energy | Đúng |
| 8 | học bổng đại học ở Mỹ | McCain · TechGirls Exchange USA · UNODC | **Sai**: bỏ sót Seattle Univ., Simmons (Bachelor, Mỹ) |
| 9 | cách nấu phở bò ngon (ngoài phạm vi) | Healthy Food Policy Fellowship ×2 · SOUTHMOD | Điểm RRF 0,016–0,017, bằng một nửa các câu khác (0,029–0,033) |
| 10 | fully funded master scholarship in the UK… (tiếng Anh) | GREAT · Glasgow Global Leadership · Manchester Global Futures (summary) | Đúng 3/3 |

| Chỉ số | Giá trị |
|---|---|
| Câu trong phạm vi có ít nhất 1 kết quả đúng ở top-3 | 8/9 |
| Câu đúng ở top-1 | 6/9 (1, 2, 4, 6, 7, 10) |
| Độ trễ truy vấn Qdrant (không tính encode), 100 lượt | TB 3,7 ms · p95 5,7 ms |
| Điểm RRF câu ngoài phạm vi | ≤ 0,017 (chỉ khớp nhánh dense, sparse không có từ chung) |

Nhận xét:

- Chunk "Thông tin chính" là khối được trả về nhiều nhất: câu hỏi tiếng Việt khớp nhãn tiếng Việt (Quốc gia, Bậc học, Hạn nộp) của chunk này, còn `summary` là tiếng Anh.
- Câu có điều kiện con số (IELTS ≤ 6, hạn tháng 1) truy xuất ngữ nghĩa chỉ đúng một phần: đúng thiết kế, các câu này phải đi nhánh SQL (`searchScholarships`).
- Câu 5 và 8 lẫn bậc học: cần lọc metadata `degree` (bước `understand` trích bộ lọc) và rerank. Đo lại sau khi có rerank ở Phần 2.
- Câu ngoài phạm vi có điểm thấp rõ, nhưng định tuyến `outOfScope` vẫn do bước `understand` quyết định, không dựa vào ngưỡng điểm.
- Có bản ghi không phải học bổng trong dữ liệu ("Australia Student Visa Guide 2026"): nên lọc ở bộ kéo học bổng.
- 10 câu này chỉ là truy vấn thử, chưa phải bộ câu hỏi chuẩn (`eval/goldset.jsonl`).
