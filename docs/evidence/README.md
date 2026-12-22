# Minh chứng chatbot RAG

Ảnh chụp màn hình + ghi chú cho mỗi lần chạy có số liệu: encode, trích `programs`, Contextual Retrieval, huấn luyện LoRA (Colab), eval và ablation, đo RAM / độ trễ trên M2, và ảnh từng platform. Thiết kế: `docs/plans/ragChatbot.md`.

## Quy ước

- Mỗi lần chạy = **một file ghi chú** `YYYY-MM-DD-<platform>-<việc>.md` (chép từ `_template.md`) + ảnh trong `images/` cùng tiền tố, đánh số `-01.png`, `-02.png`…
- Chụp đủ: cấu hình (cell tham số, `nvidia-smi` / runtime), quá trình (log, biểu đồ loss), kết quả (bảng số), thời gian chạy.
- **Che trước khi lưu:** token Hugging Face / Groq / Langfuse, `x-internal-key`, email, IP công khai, URL ngrok, dữ liệu người dùng thật. Ảnh lộ khóa thì xóa ảnh và đổi khóa.
- Số liệu ghi trong file ghi chú phải khớp với số trong ảnh; số dùng trong báo cáo đồ án lấy từ đây.
- Eval luôn ghi tag snapshot dữ liệu (`snapshot-YYYY-MM-DD`) và revision model, để chạy lại được.

## Nhật ký thay đổi (bắt buộc)

Người dùng yêu cầu 22/12/2026: mọi thay đổi trong **tiền xử lý dữ liệu, gán nhãn, training** (và truy xuất / đánh giá) phải lưu kết quả và con số vào file DOCX.

- Mỗi mục trong `changeLog.json` và mỗi lượt kiểm thử trong `testRuns.json` phải có `phase` (khóa ở `PHASES` của `buildPhases.py`).
- Mỗi thay đổi = một mục trong `changeLog.json`, rồi dựng lại DOCX **trong cùng đợt commit**. Không sửa tay file DOCX.
- Đủ trường: ngày giờ, giai đoạn, thay đổi, lý do, số trước, số sau, số mẫu, dữ liệu / tag, tham số, commit, file kết quả, trạng thái, nhận xét.
- Không còn bằng chứng (commit, log, file) thì ghi "không có số liệu", không suy ra.
- Trạng thái: `Đã đo` · `Tạm thời` · `Đo khi máy swap` · `Không hợp lệ` · `Chưa chạy`.

## Báo cáo .docx

`scholarsgoChatbotEvidence.docx` gom sơ đồ (`diagrams/`), ảnh (`images/`) và số liệu thành một file nộp đồ án. Dựng lại sau mỗi lần chạy có số liệu:

```bash
cd docs/evidence
uv run --with matplotlib python diagrams/diagrams.py diagrams   # chỉ khi sơ đồ đổi
uv run --with python-docx python buildReport.py
uv run --with python-docx python buildPhases.py   # mỗi phase một file trong phases/
```

Mỗi lượt trích dữ liệu làm giàu (`chatbot/notebooks/enrich.ipynb`) theo đúng thứ tự, xong mới chạy lượt sau:

1. Notebook tải về `pilotOutput-<mã lượt>-p<prompt>.json` (giữ trên máy, có câu trích của bên thứ ba) và `….score.json` (chỉ số đếm).
2. Chép file `….score.json` vào `chatbot/eval/results/enrich/` trên nhánh `feat/dataEnrichment`, commit.
3. Thêm một mục vào `changeLog.json`.
4. `python3 collectNumbers.py ~/sgChatbot/chatbot/eval ~/sgDataEnrichment/chatbot/eval`, dựng lại DOCX, commit, push.

Thêm ảnh minh chứng: chép ảnh vào `images/`, thêm một mục vào `EVIDENCE` trong `buildReport.py` (ghi chú dưới ảnh: ngày giờ, notebook / commit, việc, GPU, model / revision, snapshot, tham số, số liệu, thời gian, nhận xét), hoặc điền mục khung ở `PLACEHOLDERS`. Chỉ ghi số đã đo.

## Platform cần có ảnh

| Platform | Ảnh nên có |
|---|---|
| Colab | GPU/runtime, cấu hình, log, loss, kết quả encode / trích / LoRA |
| Hugging Face | Dataset và repo model riêng tư: danh sách file, commit, tag snapshot |
| Laptop M2 | Activity Monitor (RAM), bảng độ trễ từng bước, `ollama ps` |
| Qdrant | Collection: số điểm, vector `dense` + `sparse`, payload index |
| Langfuse | Trace một câu hỏi (đã che PII): các bước understand → retrieve → rerank → generate |
| Eval / Groq | Bảng hit@5, MRR@10, recall@20, faithfulness, tỷ lệ từ chối đúng; bảng ablation |
| GitHub Actions | Lần chạy CI xanh (job Chatbot), lần chạy Release + smoke test |
| Web `/chat` | Câu trả lời có trích nguồn `[n]`, câu nối tiếp, chế độ cơ bản khi laptop tắt |

## Nhật ký

| Ngày | Platform | Việc | Kết quả chính | Ghi chú |
|---|---|---|---|---|
| 2026-12-21 | Laptop M2 · Supabase · HF | Xuất học bổng production + làm sạch, chunk | 111 học bổng → 89 mở → 60 vào chỉ mục, 60 chunk (TB 477 ký tự); chỉ có `summary` | [ghi chú](2026-12-21-laptop-exportPrepare.md) · dataset `ce62c56b` |
| 2026-12-21 | Laptop M2 · HF | Thêm chunk "Thông tin chính" | 89 học bổng vào chỉ mục, 149 chunk (89 keyInfo + 60 summary), TB 466 ký tự | [ghi chú](2026-12-21-laptop-exportPrepare.md#lần-chạy-2--thêm-chunk-thông-tin-chính-2015-giờ-vn) · dataset `ac4ed360` |
| 2026-12-21 | Colab T4 · HF · Qdrant | Encode bge-m3 + nạp Qdrant | 149 vector 1024 chiều (chuẩn 1,0), sparse TB 70 token; Qdrant 149 điểm, 148 MiB | [ghi chú](2026-12-21-colab-encodeLoad.md) · dataset `5e29b819` |
| 2026-12-21 | Colab T4 · Qdrant | 10 truy vấn thử (hybrid RRF, chưa rerank) | 8/9 câu trong phạm vi có kết quả đúng ở top-3, 6/9 ở top-1; câu ngoài phạm vi điểm ≤ 0,017; Qdrant TB 3,7 ms | [ghi chú](2026-12-21-colab-encodeLoad.md#lần-2--10-truy-vấn-thử-2040-giờ-vn) · dataset `e7e6aabf` |
| 2026-12-21 | Laptop M2 · Ollama · Qdrant | Spike RAM / độ trễ T9 (3 model ≤ 4B Q4) | llama3.2 3b: tới chữ đầu p95 6,9 s, 20 tok/s, swap +0,5 GB (gần đạt); qwen3 4b p95 19,5 s; gemma3 4b p95 45 s, swap +4,4 GB | [ghi chú](2026-12-21-laptop-spikeRam.md) · commit `d35008e` |
| 2026-12-21 | Laptop M2 · Ollama · Qdrant · Postgres | Pipeline live lần đầu (A7, llama3.2 local, không rerank) | 13 lượt không lỗi; tới chữ đầu p50 10 s, understand p50 3,9 s; câu nối tiếp hiểu 2/3 | [ghi chú](2026-12-21-laptop-pipelineLive.md) · commit `36452b0` |
| 2026-12-21 | Laptop M2 · Groq · Qdrant · Postgres | Pipeline live lần 2 (Groq gpt-oss-20b + reranker bge) | 3 lượt đầu tới chữ đầu 1,7–2,2 s; sau đó Groq free 429 → p50 16,5 s; Python 5,0 GB với reranker | [ghi chú](2026-12-21-laptop-pipelineLive.md#lần-2--groq--reranker-2338-giờ-vn) |
| 2026-12-22 | Supabase production | Migration 027 + 028 (/chatAi) | Chỉ 2 migration chờ; áp thành công; RLS bật, cột đồng ý, `client_message_id` có đủ | [ghi chú](2026-12-22-supabase-migration027-028.md) |
| 2026-12-22 | Laptop + ngrok | Tunnel domain tĩnh tới chatbot live | Không ký / ký sai / quá giờ → 401, body 3 MB → 413; SSE qua ngrok chạy từng phần, TTFT ấm 2.0–2.4 s, lạnh 42.7 s | [ghi chú](2026-12-22-laptop-ngrokTunnel.md) |
| 2026-12-22 | Laptop + ngrok · Express/FE/DB local | Chạy thử e2e trang /chat (8 kịch bản) | 8/8 đạt; câu SQL / ngoài phạm vi TTFT 1,2–3,0 s, RAG ấm 29–52 s (rerank + encode, máy swap); người chưa đồng ý không gửi lượt nào tới laptop; SSE qua Vercel/Railway CHƯA kiểm | [ghi chú](2026-12-22-laptop-e2eChatLocal.md) · sửa `d6d905e`, `0a10a99` |
| 2026-12-22 | Laptop | Chẩn đoán độ trễ câu RAG | Encode + rerank 2–29 s tỉ lệ với swap (8 GB, swap 12 GB); Groq 0,9–2,3 s, không 429; câu SQL 1–3 s | [ghi chú](2026-12-22-laptop-ragLatencyRam.md) |
| 2026-12-22 | Laptop | So rerank A (bge 20) / B (none) / C (bge 8) — dừng giữa chừng | Chỉ đo được A trong lúc máy swap nặng (Ollama của claude-mem giữ 2,7 GB): rerank 13–182 s, encode 6–124 s; 7/9 câu thử qua API đi SQL (TTFT p50 2,7 s); Groq 429 khi không nghỉ giữa lượt; B, C chưa đo | [ghi chú](2026-12-22-laptop-rerankCompare.md) · code `e24cd86` |
| 2026-12-22 | Laptop M2 · Groq | Benchmark Phần 3: so reranker trên dev; eval đầy đủ dừng giữa chừng | Dev 42 câu, không LLM: hit@5 none 85,7% · bge 88,1% · bge 8 ứng viên 85,7% (hơn 1 câu, chưa có ý nghĩa), rerank p50 3,1 s; Groq hết 100 lượt / ngày nên mới trả lời 1/47 câu dev, test chưa chạy | [ghi chú](2026-12-22-laptop-evalPart3.md) · code `1d36c14` |
| 2026-12-22 | Laptop M2 | Chat cũ theo luật trên dev; tắt reranker; báo lỗi khi hết hạn mức LLM; nhật ký thay đổi trong DOCX | Chat cũ hit@5 4,8% (2/42), bộ nối khớp 6/6 câu; chatbot 5,1 → 0,7 GB sau khi tắt reranker | [nhật ký](changeLog.json) · code `f5d9d20` |
