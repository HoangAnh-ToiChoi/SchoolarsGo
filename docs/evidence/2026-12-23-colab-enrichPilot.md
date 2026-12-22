# 2026-12-23 · Colab · Trích dữ liệu làm giàu (bản thử)

| Mục | Giá trị |
|---|---|
| Thời gian | 02:19 – 02:33, giờ VN · chạy 839 giây |
| Notebook / script | `chatbot/notebooks/enrich.ipynb` · commit `75b8103` |
| Runtime | Colab GPU T4, 15360 MiB (dùng 7415 MiB) |
| Model | `qwen3.5:9b-q4_K_M` · `56671c2ab938` · Ollama 0.40.25 |
| Dữ liệu | `pilotInput.json` sha256 `6670fa3c…` · 8 học bổng |
| Tham số chính | prompt 1, nhiệt độ 0, num_ctx 32768, tối đa 2 lượt mỗi học bổng |

File kết quả giữ trên máy (có câu trích của bên thứ ba), sha256 `576359bd…`. Bảng điểm từng trường: `chatbot/eval/results/enrich/pilotOutputRun1.score.json` trên nhánh `feat/dataEnrichment`.

## Ảnh

### 1. Quá trình trích

![Trích 8 học bổng trên T4](images/2026-12-23-colab-enrichPilot-01.png)

- Xong 8/8, model nằm hoàn toàn trong GPU.

### 2. Bảng điểm

![Bảng điểm lượt 1](images/2026-12-23-colab-enrichPilot-02.png)

## Kết quả lượt 1

| Phần | Đúng | Sai | Sót | Chính xác | Phủ |
|---|---|---|---|---|---|
| Model trả về | 41 | 15 | 18 | 73% | 69% |
| Sau bộ kiểm | 21 | 8 | 38 | 72% | 36% |

Sau lượt này bộ chấm coi `http` và `https` của cùng một link là một, nên file JSON ghi 42/13/17 và 22/7/37.

## Kết quả lượt 2 (02:37 – 02:55, prompt 2)

![Bảng điểm lượt 2](images/2026-12-23-colab-enrichPilot-03.png)

| Phần | Đúng | Sai | Sót | Chính xác | Phủ |
|---|---|---|---|---|---|
| Model trả về | 46 | 12 | 13 | 79% | 78% |
| Sau bộ kiểm | 42 | 7 | 17 | 86% | 71% |

File kết quả giữ trên máy, sha256 `08864217…`. Cả 7 giá trị sai nằm ở kỳ tuyển, trạng thái hạn nộp và việc người Việt có được nộp. Vẫn là 8 học bổng của lượt 1, nên cần thử lại trên nhóm mới.

## Nhận xét (lượt 1)

- Chưa đạt ngưỡng 95%.
- Bộ kiểm loại oan câu trích khác kiểu dấu nháy; mỗi trường chỉ có một câu trích nên bị bỏ cả nhóm; model nhầm trang giới thiệu là link nộp đơn.
- Hai lượt trước đó (00:12 và 02:11) không có số vì phiên Colab chạy bằng CPU.
- Đáp án do Claude đọc trang và lập, chưa có người trong nhóm kiểm.
