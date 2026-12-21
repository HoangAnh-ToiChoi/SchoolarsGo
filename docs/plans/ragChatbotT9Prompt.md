# Prompt cho Claude Code: spike RAM / độ trễ (T9, Đợt C)

Dán nguyên khối dưới vào Claude Code trong terminal VS Code, mở ở thư mục `~/sgChatbot` (nhánh `feat/chatbotPart1`).

```text
Làm T9 (spike tuần 1) của chatbot RAG ScholarsGo trong ~/sgChatbot, nhánh feat/chatbotPart1. Trả lời và commit bằng tiếng Việt theo CLAUDE.md.

Đọc trước: ~/sgRagChatbot/docs/plans/ragChatbot.md (khung "Cập nhật 21/12/2026", mục 8 "Ngân sách tài nguyên trên M2 8 GB"), ~/sgRagChatbot/docs/plans/ragChatbotPart1Plan.md (dòng T9), ~/sgRagChatbot/docs/evidence/README.md, chatbot/README.md (mục Quyết định tạm), chatbot/chatbot/factory.py, chatbot/chatbot/cli/llm.py, chatbot/chatbot/retrieval/encoder.py, chatbot/eval/smokeQueries.txt.

Bối cảnh đã có:
- Máy: MacBook M2 8 GB. Ollama 0.40 đã cài, chưa có model. bge-m3 và bge-reranker-v2-m3 CHƯA có trên máy (encode chunk đã làm trên Colab).
- Docker: Qdrant (149 điểm, collection scholarsgo, mem_limit 768m) + Postgres (384m) chạy bằng chatbot/docker-compose.yml.
- chatbot/.env đã có QDRANT_URL, LLM_BASE_URL=http://127.0.0.1:11434/v1. Không in giá trị khóa nào ra màn hình.
- Lệnh có sẵn: `python -m chatbot.cli llm "<câu>"` (in thời gian tới chữ đầu), `smokeSearch`, `search`.

Việc cần làm:
1. Hỏi tôi TRƯỚC KHI tải bất kỳ model nào, liệt kê tên + dung lượng: (a) model Ollama ≤ 4B bản Q4 (đề xuất 2 ứng viên có trên thư viện Ollama, kiểm tên và dung lượng thật bằng tài liệu / `ollama show`, không đoán); (b) bge-m3 (~2,3 GB) và bge-reranker-v2-m3 (~2,3 GB) từ Hugging Face, ghim revision. Tôi đồng ý mới tải.
2. Đặt biến Ollama theo mục 8: OLLAMA_NUM_PARALLEL=1, OLLAMA_MAX_LOADED_MODELS=1, num_ctx 8192, tắt thinking. Ghi lại cách đặt vào chatbot/README.md.
3. Viết lệnh `python -m chatbot.cli spike` (module mới chatbot/chatbot/cli/spike.py, logic đo đặt trong chatbot/chatbot/ — không viết logic trong notebook hay script rời):
   - Tải cùng lúc trong MỘT tiến trình Python: bge-m3 + reranker (MPS, fp16) và gọi Ollama qua LLM_BASE_URL (dùng lại factory, llm/client, retrieval/encoder; thêm reranker thật theo Protocol Reranker trong retrieval/rerank.py).
   - Chạy 20 câu (10 câu trong eval/smokeQueries.txt + 10 câu nối tiếp / câu dài tự viết, lưu vào eval/spikeQueries.txt).
   - Mỗi câu đo riêng: encode câu hỏi, Qdrant hybrid (~20 ứng viên), rerank 20 cặp, prefill + thời gian tới token đầu, tổng thời gian sinh; số token vào / ra nếu Ollama trả về.
   - Đo RAM đỉnh của tiến trình Python, của Ollama (`ollama ps`, psutil), của Docker (`docker stats --no-stream`), và swap của máy (`sysctl vm.swapusage`) trước / trong / sau khi chạy.
   - Xuất bảng p50 / p95 / max từng bước ra màn hình và ghi JSON vào chatbot/.data/spike-<thời điểm>.json (thư mục đã gitignore).
   - Có test ở chế độ mock (CHATBOT_MODE=mock): không tải model, không gọi mạng; chạy `uv run ruff check . && uv run ruff format --check . && uv run pytest -q` trong chatbot/ phải xanh.
4. Trước khi chạy thật: nhắc tôi đóng bớt ứng dụng (trình duyệt nhiều tab, Docker Desktop UI), mở Activity Monitor tab Memory để chụp ảnh. Chạy spike cho từng ứng viên model, mỗi lần chạy lại từ đầu.
5. Đánh giá theo mục 8: đạt nếu KHÔNG swap đáng kể và thời gian tới chữ đầu p95 ≤ 8 s (understand ≤ 2 s, encode + Qdrant ≤ 0,3 s, rerank ≤ 1,5 s, prefill ≤ 4 s). Không đạt: đề xuất theo thứ tự cắt của mục 8 (giảm ứng viên rerank → giảm số đoạn → rút lịch sử → model nhỏ hơn), và nếu vẫn không đạt thì phương án sinh trên Groq qua LLM_BASE_URL (KHÔNG tự gọi Groq, hỏi tôi trước).
6. Ghi kết quả: bảng số đo vào mục 8 của ~/sgRagChatbot/docs/plans/ragChatbot.md (nhánh docs/ragChatbot); minh chứng docs/evidence/2026-12-21-laptop-spike.md theo _template.md + dòng nhật ký README; thêm mục vào EVIDENCE trong docs/evidence/buildReport.py rồi dựng lại .docx. Ảnh do tôi chụp (Activity Monitor, terminal) — nhắc tôi chụp, không tự tạo ảnh. Không ghi số ước lượng.
7. Commit từng phần (feat: lệnh spike + test; docs: số đo + minh chứng) với dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` cuối message, push origin cho cả feat/chatbotPart1 và docs/ragChatbot. Không merge vào dev, không mở PR.

Không làm ở bước này: thử SSE qua domain Vercel bằng route Express tạm (phần còn lại của T9) vì cần deploy backend — chỉ ghi vào "Vấn đề còn mở" và hỏi tôi.
Báo lại cuối cùng: model đã tải (tên, dung lượng, revision), bảng số đo từng ứng viên, đạt / không đạt, đề xuất chọn model, file đã đổi, commit.
```
