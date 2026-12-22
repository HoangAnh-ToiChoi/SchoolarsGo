# 2026-12-23 · Colab · Trích nhóm kiểm chứng 10 học bổng mới

| Mục | Giá trị |
|---|---|
| Thời gian | 03:05 – 03:27, giờ VN · trích 1164 giây |
| Notebook / script | `chatbot/notebooks/enrich.ipynb` · commit `b909c70` |
| Runtime | Colab GPU T4 (dùng 7415 MiB) |
| Model | `qwen3.5:9b-q4_K_M` · `56671c2ab938` · Ollama 0.40.25 |
| Dữ liệu | `holdoutInput.json` sha256 `58fae8dd…` · 10 học bổng, chọn ngẫu nhiên có seed 20261223 |
| Tham số chính | prompt 2, nhiệt độ 0, num_ctx 32768, tối đa 2 lượt mỗi học bổng |

Đáp án đọc tay, prompt và bộ kiểm commit ở `b909c70` trước khi chạy. Chạy đúng một lần. File kết quả giữ trên máy, sha256 `e1b1a534…`. Bảng điểm: `chatbot/eval/results/enrich/holdoutOutput-20261223-0305-p2.score.json` trên nhánh `feat/dataEnrichment`.

## Ảnh

![Trích 10 học bổng trên T4](images/2026-12-23-colab-enrichHoldout-01.png)

![Bảng điểm nhóm kiểm chứng](images/2026-12-23-colab-enrichHoldout-02.png)

## Kết quả

| Phần | Đúng | Sai | Sót | Chính xác | Phủ |
|---|---|---|---|---|---|
| Model trả về | 53 | 14 | 10 | 79% | 84% |
| Sau bộ kiểm | 47 | 7 | 16 | 87% | 75% |

## Nhận xét

- Chưa đạt ngưỡng 95%. Hạn nộp đúng 6/6, bộ kiểm loại cả 3 ngày sai mà model đưa ra.
- 7 giá trị sai: bậc học 3, trạng thái hạn nộp 1, người Việt có được nộp 1, GPA 1, link nộp đơn 1.
- Ở lượt 2 của bản thử, bậc học, GPA và link nộp đơn không sai giá trị nào. Nhóm mới cho thấy ba trường này cũng sai, nên cần người duyệt.
- Mức tiền đúng 11/11, IELTS đúng 2/2, kỳ tuyển đúng 6, sót 2.
- Đáp án do Claude đọc trang và lập, người dùng chưa duyệt.
