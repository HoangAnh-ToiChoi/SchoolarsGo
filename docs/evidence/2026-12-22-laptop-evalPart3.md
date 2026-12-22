# 2026-12-22 · Laptop · Benchmark Phần 3: so reranker trên dev (xong), eval đầy đủ (dừng vì hết lượt Groq)

| Mục | Giá trị |
|---|---|
| Thời gian | 22/12/2026 18:14 – 18:39 giờ VN |
| Notebook / script | `python -m chatbot.cli eval` (README chatbot, mục Eval) · code `bd36c7f` (đo truy xuất), `1d36c14` (kết quả dev tới lúc dừng) |
| Runtime | MacBook M2 8 GB, bge-m3 và reranker chạy ở hai lệnh riêng; Docker Qdrant + Postgres; chatbot `serve` vẫn mở (~5,1 GB, phần lớn ở swap) |
| Model | bge-m3 `5617a9f61b02` · bge-reranker-v2-m3 `953dc6f6f85a` · trả lời Groq `openai/gpt-oss-20b` (temperature 0,3) · giám khảo Groq `qwen/qwen3.8-27b` (temperature 0, khác họ model trả lời) |
| Dữ liệu | goldset 143 câu đã duyệt (dev 47, test 96), `6ffd3e7` · chỉ mục 136 chunk / 80 học bổng còn mở (ảnh chụp `corpus.json` trong thư mục kết quả) |
| Tham số chính | hybrid RRF k = 60, 20 ứng viên, giữ 5 đoạn; "hôm nay" cố định 22/12/2026 |

Ảnh: không chụp (lượt chạy trên Mac, số thô nằm trong `chatbot/eval/results/`).

## Kết quả 1: có / không reranker, dev, không gọi LLM (`results/devRaw`)

Truy bằng đúng câu người dùng gõ: không viết lại, không lọc, mọi câu đi nhánh RAG. 42 câu có học bổng đúng (47 trừ 5 câu ngoài phạm vi / không có dữ liệu / hết hạn).

| Cấu hình | hit@5 | MRR@10 | recall@5 |
|---|---|---|---|
| none (thứ tự RRF) | 85,7% (36/42) | 0,778 | 84,5% |
| bge, 20 ứng viên | 88,1% (37/42) | 0,800 | 88,1% |
| bge, 8 ứng viên | 85,7% (36/42) | 0,788 | 85,7% |

| Loại câu | Số câu | hit@5 none | hit@5 bge | MRR none | MRR bge |
|---|---|---|---|---|---|
| một học bổng | 18 | 94,4% | 100% | 0,917 | 1,000 |
| lai | 5 | 100% | 100% | 1,000 | 1,000 |
| so sánh | 5 | 100% | 100% | 1,000 | 1,000 |
| danh sách | 7 | 71,4% | 71,4% | 0,548 | 0,500 |
| nối tiếp (không viết lại) | 7 | 57,1% | 57,1% | 0,333 | 0,298 |

- **Không đủ để kết luận reranker tốt hơn** (37/42 so với 36/42). Cấu hình hiện tại vẫn giữ reranker 20 ứng viên.
- bge hơn none đúng 1 câu ở hit@5 (g035); MRR tốt hơn 3 câu, kém hơn 4 câu (sign test p = 1,00): **chưa thấy khác biệt có ý nghĩa** trên 42 câu.
- Thời gian rerank 20 ứng viên: p50 3,1 s, lớn nhất 5,7 s; encode + Qdrant p50 0,08 s. Đo lúc máy vẫn swap (8–10,5 GB) nên số rerank có thể cao hơn máy rảnh. Swap ảnh hưởng thời gian, không ảnh hưởng thứ hạng.

## Kết quả 2: eval đầy đủ trên dev (`results/dev`), CHƯA XONG

| Bước | Xong |
|---|---|
| understand | 22/47 |
| retrieve + rerank | 15/47 |
| trả lời, giám khảo | 1/47 |

Chưa đủ để công bố hit@5, faithfulness, tỉ lệ từ chối và độ trễ của cả hệ thống. **Test chưa chạy câu nào.**

- Groq (header trả về, 22/12): 100 lượt gọi / ngày / model, 8000 token / phút. Mỗi câu cần tối đa 2 lượt `gpt-oss-20b`; hồi 1 lượt mỗi 14,4 phút.
- Kiểm giám khảo bằng 12 câu trả lời biết nhãn (đúng, cố ý sai, từ chối): bản 1 khớp 11/12 (g015 trả danh sách khẳng định rỗng), sửa prompt chấm, bản 2 khớp 12/12 (`results/judgeCheck.json`). Prompt được sửa theo chính bộ 12 câu này nên 12/12 không phải ước lượng độc lập.

## Lỗi đã thấy trên dev

| Câu | Hiện tượng | Nguyên nhân (đã kiểm trong code + dữ liệu) |
|---|---|---|
| g015 (Uppsala Global) | Đi nhánh SQL, trả 5 học bổng khác | `search_query` không lọc được theo tên, chỉ theo nước / bậc / hạn / điểm: lấy 5 học bổng Thụy Điển + International có hạn gần nhất |
| g019 (GKS với KOICA, tiến sĩ) | Không có học bổng đúng trong ứng viên | Lỗi dữ liệu: LLM lọc `degree = PhD`, cột `degree` của cả hai là Master trong khi tóm tắt cùng bản ghi có PhD. Ghi ở `docs/dataIssues.md`, không sửa code; đáp án goldset khớp tóm tắt, giữ nguyên |

Ý định khớp goldset 13/22 câu dev: phần lớn câu hỏi con số về một học bổng nêu tên (goldset ghi `sql`) đi nhánh `rag`. Theo code, nhánh RAG lại là nhánh tìm được theo tên, nên độ chính xác ý định thấp chưa chắc là câu trả lời sai.

## Vì sao nhánh RAG hiện chữ đầu sau 36,7 s

Nguồn: `turn_metrics` (variant `baseline`, 22/12 09:56–11:59) và log `serve`. 14 lượt đi nhánh RAG, 1 lượt lỗi giữa chừng (10:10), số dưới là 13 lượt xong.

| Bước | p50 | Nhỏ nhất – lớn nhất | Tỉ trọng tới chữ đầu |
|---|---|---|---|
| understand (Groq) | 1,4 s | 0,9 – 1,9 s | 3% |
| encode + Qdrant | 14,5 s | 2,1 – 32,5 s | 42% |
| rerank | 16,4 s | 8,9 – 32,2 s | 49% |
| sinh chữ đầu (Groq) + phần còn lại | 1,7 s | tới 3,7 s | 6% |

- **Qdrant không chậm**: hai lượt còn log (11:09, 11:59) có 3 truy vấn trong 0,03–0,1 s; phần encode là 26,4 s và 10,9 s.
- **Không phải chờ hạn mức Groq**: understand và sinh chữ đầu đều dưới 4 s ở mọi lượt; log hai lượt trên không có 429. Các lượt trước 11:08 không còn log và bảng lúc đó chưa ghi số lần 429.
- **Không phải nạp model trong lượt**: model nạp lúc bật server (11:08:14–11:08:40).
- **Nguyên nhân: thiếu RAM.** Cùng phép tính, khi chỉ một model nằm trong tiến trình eval: encode + Qdrant p50 0,08 s, rerank p50 3,1 s. Ba lượt 10:22–10:23 có đo swap trực tiếp: mỗi câu ghi thêm 0,8–4,0 GB ra swap ([ghi chú](2026-12-22-laptop-ragLatencyRam.md)). Các lượt khác không đo swap riêng nên với chúng đây là suy luận từ cùng dấu hiệu.
- Đây là **lượt thử** của nhóm phát triển (kịch bản e2e, chẩn đoán độ trễ, thử tunnel), không phải người dùng thật. Không trùng benchmark: benchmark bắt đầu 18:14.
- Nhánh SQL cùng ngày: chữ đầu p50 2,0 s, p95 2,5 s (5 lượt).

## Sau khi tắt reranker (22/12 18:54–19:36, `results/encodeLatency.json`)

| Điều kiện | Số lượt | embed + truy xuất p50 | p95 | Lớn nhất |
|---|---|---|---|---|
| Liên tiếp | 47 | 0,09 s | 0,39 s | 1,21 s |
| Nghỉ 40 giây | 30 | 1,10 s | 2,01 s | 5,82 s |
| Nghỉ 4 phút | 5 | 3,55 s | 18,65 s | 18,65 s |

- Chưa gồm Groq (hiểu câu hỏi + sinh chữ đầu khoảng 3 s khi còn hạn mức).
- 2/5 lượt sau 4 phút nghỉ vượt 8 s ngay ở bước này. Lượt 18,65 s đi kèm khoảng 3,3 GB đọc lại từ swap, gần bằng cả tiến trình (3,8 GB): bge-m3 bị đẩy ra ổ đĩa khi rảnh.
- Hai bản bge-m3 cùng mở trong lúc đo (chatbot và tiến trình đo), nên số có thể xấu hơn khi chỉ có chatbot.

## Sửa nhánh SQL tìm theo tên (code `ffa4ded`)

So trên dev, ép câu đi nhánh SQL, không gọi Groq: câu có nêu tên học bổng (một học bổng, lai, so sánh; 28 câu) có ít nhất một học bổng đúng trong 5 kết quả: **3/28 → 27/28**. Câu danh sách (7 câu) giữ nguyên 4/7. Câu còn trượt: g034 ("Oxford 2027", chữ "Oxford" có ở nhiều tiêu đề). 22 trong 47 câu dev đã có câu viết lại của LLM và dùng câu đó, còn lại dùng câu gốc. Đây là số của riêng nhánh SQL, chưa phải số cả hệ thống. Luật được viết khi đã nhìn câu dev nên số này lạc quan; test chưa dùng để chỉnh. Bản `serve` đang mở vẫn chạy code cũ.

Lưu ý: khi viết bộ chấm tôi có in các câu hỏi và đáp án của cả hai split để kiểm định dạng. Kết quả chatbot trên test chưa hề có.

## Lượt mốc dev

Chạy nền bằng `evalLoop` từ worktree cố định ở `f39cfde` (pipeline chat giống `bd36c7f`), chừa 20 lượt Groq, mỗi đợt tối đa 8 câu, nghỉ 2 giờ khi hết lượt.

## Nhận xét

- Trên 42 câu dev, reranker thêm ~3 s mỗi câu RAG mà chưa cho lợi ích rõ. Chưa đổi cấu hình: cần eval đầy đủ.
- Việc tiếp theo: xong lượt mốc dev, chạy lại dev với bản sửa, so trước / sau, chốt cấu hình + commit, rồi chạy test một lần.
- Chưa dựng lại `scholarsgoChatbotEvidence.docx`: chờ số cuối.
