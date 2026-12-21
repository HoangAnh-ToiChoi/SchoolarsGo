# 2026-12-21 · Colab + Hugging Face + Qdrant · Encode bge-m3 và nạp Qdrant

| Mục | Giá trị |
|---|---|
| Thời gian | Colab đẩy vector lúc 20:21:52 giờ VN · laptop kéo về + nạp lúc ~20:25 (nạp 2,5 s) |
| Notebook / script | `chatbot/notebooks/encode.ipynb` (`hub pull` → `encode` → `hub push`), laptop `hub pull` + `load` · nhánh `feat/chatbotPart1` commit `d8d481c`–`08ecb32` |
| Runtime | Colab Pro, GPU T4 (15 GB), RAM 12,7 GB · laptop M2 8 GB, Docker Qdrant v1.20.4 |
| Model | `BAAI/bge-m3` · revision `5617a9f61b028005a4858fdac845db406aefb181` · FlagEmbedding, max 1024 token |
| Dữ liệu | dataset `Kundzai/scholarsgoRag` (riêng tư) commit `5e29b819` · 149 chunk (89 keyInfo + 60 summary) |
| Tham số chính | batch 64 · vector dense chuẩn hóa L2 · sparse = lexical weights của bge-m3 |

## Ảnh

Ảnh các ô `nvidia-smi`, `encode`, `hub push` do người dùng chụp trên Colab, thêm vào `images/2026-12-21-colab-encodeLoad-01.png`… (che cột Giá trị của Colab Secrets). Phần kiểm trên laptop dưới đây là output dòng lệnh.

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
