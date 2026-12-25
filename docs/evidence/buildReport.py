"""Dựng báo cáo minh chứng chatbot dạng .docx từ sơ đồ (diagrams/), ảnh (images/) và số liệu ghi trong file này.

Chạy (trong docs/evidence/):
    uv run --with python-docx --with matplotlib python diagrams/diagrams.py diagrams
    python3 collectNumbers.py ~/sgChatbot/chatbot/eval   # số chi tiết từ file kết quả → numbers.json
    uv run --with python-docx python buildReport.py

Thêm một lần chạy có số liệu: thêm ảnh vào images/, thêm một mục vào EVIDENCE (hoặc điền mục khung), chạy lại.
Thay đổi ở tiền xử lý, gán nhãn, truy xuất / đánh giá, training: thêm một mục vào changeLog.json (mục A của báo cáo).
Chỉ ghi số đã đo; mục chưa chạy để khung "Chưa chạy", không điền số ước lượng.
"""

import json
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

HERE = Path(__file__).resolve().parent
OUT = HERE / "scholarsgoChatbotEvidence.docx"
NOTE_FIELDS = ("Ngày giờ", "Notebook / commit", "Việc đang chạy", "GPU / runtime", "Model / revision",
               "Snapshot dữ liệu", "Tham số chính", "Số liệu", "Thời gian chạy", "Nhận xét")
NOT_RUN = "Chưa chạy"
# Bảng tới chừng này dòng thì giữ trọn trên một trang
SHORT_TABLE = 14

DIAGRAMS = [
    ("1. Sơ đồ kiến trúc tổng", "01-kienTruc.png",
     "Ô viền liền: đã chạy. Ô viền đứt: kế hoạch Phần 2–5. Express ký HMAC và gọi laptop qua ngrok; laptop chỉ nghe 127.0.0.1."),
    ("2. Lineage dữ liệu", "02-lineage.png",
     "Số trên từng ô là số đếm thật của lần chạy 21/12/2026 (DB production, chỉ đọc, chỉ cột công khai)."),
    ("3. ERD", "03-erd.png",
     "Postgres local lấy từ chatbot/chatbot/db/migrations/001_init.sql; Supabase lấy từ backend/scripts/migrations/012, 025. "
     "programs (viền đứt) đã có bảng nhưng chưa có dữ liệu (Phần 4)."),
    ("4. DAG pipeline dữ liệu", "04-dagPipeline.png",
     "Điều phối bằng CLI, không dùng Airflow (quyết định 21/12/2026: RAM M2 8 GB). Mỗi bước chạy lại được."),
    ("5. DAG xử lý một câu hỏi (LangGraph)", "05-langgraph.png",
     "Đồ thị đã chạy live từ 21/12/2026 (Groq, Qdrant, SQL trên Postgres local). Từ 22/12 bước rerank tắt mặc định, bật lại bằng RERANK=bge."),
]

QUALITY = [
    ("Học bổng xuất từ production", "111"),
    ("Đang mở lúc xuất 21/12 (trước khi lọc bản ghi không phải học bổng)", "89"),
    ("Đã đóng", "22 (15 bị tắt, 7 quá hạn)"),
    ("needs_review (không có chữ ở 4 cột nội dung)", "29"),
    ("Trùng nội dung", "0"),
    ("Cột eligibility / requirements / benefits trống", "111/111"),
    ("Cột summary có chữ", "82/111 (TB 376 ký tự)"),
    ("Văn bản bị clean() sửa", "0/82"),
    ("Học bổng mở có hạn nộp / IELTS / GPA", "39 / 12 / 5 (trên 89)"),
    ("Học bổng mở có số tiền, trường, ngành, kỳ nhập học", "0 / 89"),
    ("Cột provider chứa câu mô tả cào lẫn (> 80 ký tự)", "23/89"),
    ("Bản ghi không phải học bổng", "có (ví dụ \"Australia Student Visa Guide 2026\")"),
    ("Chunk lần encode 21/12 (hiện còn 136, xem Nhật ký thay đổi)", "149 = 89 keyInfo + 60 summary · TB 466, min 304, max 675 ký tự"),
    ("Test hồi quy clean() trên fixture giả 20 dòng", "đạt (pytest, 121 test toàn chatbot/)"),
]

COLAB = {
    "Ngày giờ": "21/12/2026 20:01–20:32 giờ VN",
    "Notebook / commit": "chatbot/notebooks/encode.ipynb · feat/chatbotPart1 6824ae5–19068e4",
    "Việc đang chạy": "encode chunk + 10 câu truy vấn thử, đẩy lên dataset HF riêng tư",
    "GPU / runtime": "Colab Pro, GPU T4 15 GB, RAM 12,7 GB",
    "Model / revision": "BAAI/bge-m3 @ 5617a9f61b028005a4858fdac845db406aefb181",
    "Snapshot dữ liệu": "dataset <tài-khoản-hf>/scholarsgoRag commit 5e29b819 (vector), e7e6aabf (câu hỏi); chưa gắn tag snapshot",
    "Tham số chính": "batch 64 · max 1024 token · dense chuẩn hóa L2 · sparse lexical weights",
}

EVIDENCE = [
    ("Lỗi lần chạy đầu: SecretNotFoundError", "2026-12-21-colab-encodeLoad-01.png", {
        **COLAB, "Việc đang chạy": "đọc Colab Secrets",
        "Số liệu": "—", "Thời gian chạy": "0 s (dừng ở ô đọc secret)",
        "Nhận xét": "Cột Tên của secret điền nhầm link dataset; sửa thành HF_TOKEN, thêm HF_DATASET_REPO, bật quyền truy cập."}),
    ("Encode lại: bỏ qua chunk đã có", "2026-12-21-colab-encodeLoad-02.png", {
        **COLAB, "Số liệu": "encode 0/149 (đã có vector đúng nội dung và encoder)", "Thời gian chạy": "hub push 2 s",
        "Nhận xét": "Chạy tiếp được đúng thiết kế. Tab Colab còn bản notebook cũ nên chưa có ô encodeQueries."}),
    ("Encode 10 câu truy vấn thử", "2026-12-21-colab-encodeLoad-03.png", {
        **COLAB, "Số liệu": "10 câu → queries.parquet; hub push 4/4 file (59,6 kB)", "Thời gian chạy": "hub push 3 s",
        "Nhận xét": "Laptop không tải bge-m3: câu hỏi encode trên Colab, laptop chỉ truy vấn Qdrant."}),
]

ENRICH = {
    "Notebook / commit": "chatbot/notebooks/enrich.ipynb · feat/dataEnrichment 75b8103",
    "GPU / runtime": "Google Colab Tesla T4 (15360 MiB, dùng 7415 MiB), Ollama 0.40.25",
    "Model / revision": "qwen3.5:9b-q4_K_M · 56671c2ab938",
    "Snapshot dữ liệu": "pilotInput.json, 8 học bổng, sha256 6670fa3c…",
    "Tham số chính": "prompt 1 · nhiệt độ 0 · ngữ cảnh 32768 · tối đa 2 lượt mỗi học bổng",
}
HOLDOUT = {
    **ENRICH,
    "Notebook / commit": "chatbot/notebooks/enrich.ipynb · feat/dataEnrichment b909c70",
    "Snapshot dữ liệu": "holdoutInput.json, 10 học bổng mới, sha256 58fae8dd…",
    "Tham số chính": "prompt 2 · nhiệt độ 0 · ngữ cảnh 32768 · tối đa 2 lượt mỗi học bổng",
}
ENRICH_EVIDENCE = [
    ("Lượt 1: quá trình trích", "2026-12-23-colab-enrichPilot-01.png", {
        **ENRICH, "Ngày giờ": "23/12/2026 02:19–02:33 giờ VN", "Việc đang chạy": "trích 8 học bổng, 16 lượt gọi model",
        "Số liệu": "xong 8/8", "Thời gian chạy": "839 s",
        "Nhận xét": "Phần lớn lỗi kiểm là câu trích không khớp nguyên văn, do trang dùng dấu nháy cong."}),
    ("Lượt 1: bảng điểm so với đáp án đọc tay", "2026-12-23-colab-enrichPilot-02.png", {
        **ENRICH, "Ngày giờ": "23/12/2026 02:33 giờ VN", "Việc đang chạy": "enrichScore",
        "Số liệu": "Model trả về: đúng 41, sai 15, sót 18. Sau bộ kiểm: đúng 21, sai 8, sót 38 (72%)",
        "Thời gian chạy": "2 s", "Nhận xét": "Chưa đạt ngưỡng 95%. Đáp án chưa có người trong nhóm kiểm lại."}),
    ("Lượt 2: bảng điểm so với đáp án đọc tay", "2026-12-23-colab-enrichPilot-03.png", {
        **ENRICH, "Notebook / commit": "chatbot/notebooks/enrich.ipynb · feat/dataEnrichment f27202d, chạy tiếp ở 3033deb",
        "Tham số chính": "prompt 2 · nhiệt độ 0 · ngữ cảnh 32768 · tối đa 2 lượt mỗi học bổng",
        "Ngày giờ": "23/12/2026 02:37–02:55 giờ VN", "Việc đang chạy": "trích 8 học bổng rồi enrichScore",
        "Số liệu": "Model trả về: đúng 46, sai 12, sót 13. Sau bộ kiểm: đúng 42, sai 7, sót 17 (86%)",
        "Thời gian chạy": "hai đợt: 3 học bổng, rồi 5 học bổng", "Nhận xét": "Hạn nộp đúng 4/4. Chưa đạt ngưỡng 95%."}),
    ("Nhóm kiểm chứng: quá trình trích", "2026-12-23-colab-enrichHoldout-01.png", {
        **HOLDOUT, "Ngày giờ": "23/12/2026 03:05–03:27 giờ VN", "Việc đang chạy": "trích 10 học bổng mới, 19 lượt gọi model",
        "Số liệu": "xong 10/10", "Thời gian chạy": "1164 s", "Nhận xét": "Đáp án và bộ kiểm khóa trước khi chạy, chỉ chạy một lần."}),
    ("Nhóm kiểm chứng: bảng điểm", "2026-12-23-colab-enrichHoldout-02.png", {
        **HOLDOUT, "Ngày giờ": "23/12/2026 03:27 giờ VN", "Việc đang chạy": "enrichScore",
        "Số liệu": "Model trả về: đúng 53, sai 14, sót 10. Sau bộ kiểm: đúng 47, sai 7, sót 16 (87%)",
        "Thời gian chạy": "2 s", "Nhận xét": "Hạn nộp đúng 6/6. Chưa đạt ngưỡng 95%."}),
]

SMOKE = [
    ("Câu trong phạm vi có kết quả đúng ở top-3", "8/9"),
    ("Câu đúng ở top-1", "6/9"),
    ("Điểm RRF câu ngoài phạm vi", "≤ 0,017 (các câu khác 0,029–0,033)"),
    ("Độ trễ truy vấn Qdrant (không tính encode)", "TB 3,7 ms · p95 5,7 ms (100 lượt)"),
    ("Qdrant sau nạp", "149 điểm · 148 MiB / 768 MiB"),
    ("hit@5 · MRR@10 · recall@20 · faithfulness", "Xem phần Số liệu chi tiết"),
]

SPIKE_NOTE = {
    "Ngày giờ": "21/12/2026 22:08:53 – 22:57 giờ VN (lần 1 21:26–22:03 hỏng vì timeout, không có số)",
    "Notebook / commit": "python -m chatbot.cli spike · feat/chatbotPart1 d35008e",
    "Việc đang chạy": "một lượt chat thật: encode câu hỏi → Qdrant hybrid top-5 → prompt 5 đoạn + 6 lượt → Ollama stream",
    "GPU / runtime": "MacBook M2 8 GB, Ollama 0.40.13 (Metal), Docker Qdrant + Postgres; không có ảnh Activity Monitor",
    "Model / revision": "qwen3:4b-instruct-2507 0edcdef34593 · llama3.2:3b-instruct a80c4f17acd5 · gemma3:4b-it 68ceab7e468a "
                        "(Q4_K_M) · bge-m3 @ 5617a9f61b02 MPS fp16",
    "Snapshot dữ liệu": "Qdrant 149 điểm (dataset 5e29b819) · 10 câu smokeQueries.txt; chưa gắn tag snapshot",
    "Tham số chính": "3 vòng × 10 câu, bỏ vòng đầu · num_ctx 4096 · tối đa 300 token · NUM_PARALLEL 1 · 3 cặp song song",
    "Số liệu": "tới chữ đầu p95: llama3.2 6,9 s · qwen3 19,5 s · gemma3 45,2 s; sinh p50 20,3 / 18,7 / 14,1 tok/s; "
               "swap tăng +0,5 / +1,0 / +4,4 GB; pressure đỏ / vàng / đỏ",
    "Thời gian chạy": "~48 phút cho 3 model (mỗi model một tiến trình)",
    "Nhận xét": "Chỉ llama3.2 3b gần đạt (trượt encode + Qdrant p95 0,65 s và pressure đỏ). Chưa nạp reranker. "
                "Đề xuất: llama3.2 cho sinh local, num_ctx 4096, không rerank local; Groq làm dự phòng.",
}

SPIKE_TABLE = [
    ("Chỉ số", "llama3.2 3b", "qwen3 4b", "gemma3 4b"),
    ("Tới chữ đầu p50 / p95 (s)", "5,22 / 6,91", "8,29 / 19,50", "33,45 / 45,22"),
    ("Prefill p50 (s)", "3,81", "4,32", "9,65"),
    ("Encode + Qdrant p95 (s)", "0,65", "5,36", "20,69"),
    ("Sinh p50 (tok/s)", "20,3", "18,7", "14,1"),
    ("Model nạp (ollama ps)", "2,34 GB", "2,90 GB", "2,80 GB"),
    ("RAM đỉnh Python (bge-m3)", "2,41 GB", "2,22 GB", "2,45 GB"),
    ("Swap tăng", "+481 MB", "+953 MB", "+4 453 MB"),
    ("Memory pressure cao nhất", "đỏ", "vàng", "đỏ"),
    ("2 yêu cầu cùng lúc: người sau tới chữ đầu p50", "15,5 s", "35,2 s", "52,9 s"),
    ("Kết luận (ngưỡng mục 8)", "gần đạt", "không đạt", "không đạt"),
]

LIVE_CHECKS = [
    ("Migration 027 + 028 (Supabase production)", ("22/12 00:27 · dry-run trước: chỉ 2 file chờ, chỉ thêm bảng / cột / "
     "index; kiểm lại chỉ đọc: RLS bật, 3 cột đồng ý, client_message_id + index")),
    ("Tunnel ngrok domain tĩnh → chatbot live", ("GET /health 200 · không ký / ký sai / lệch 10 phút → 401 · "
     "body 3 MB → 413 · SSE có ký chạy từng phần qua tunnel")),
    ("TTFT qua ngrok (máy còn RAM)", "ấm 2,0–2,4 s · lạnh (lần đầu nạp model) 42,7 s"),
    ("Preview trên Render (Express) + Vercel (web)", ("Theo ghi chú làm việc 22/12 11:08: trang mở được, backend nối được DB. "
     "Chưa lưu ảnh hay log")),
    ("Chat AI (SSE) qua preview sau khi đăng nhập", f"{NOT_RUN}. Tunnel tới laptop trả /health 200 lúc 18:57 ngày 22/12"),
]

E2E_TABLE = [
    ("#", "Kịch bản (FE + Express + DB local, chatbot qua ngrok)", "Kết quả"),
    ("1", "Chế độ AI có nguồn [n] bấm được", "Đạt (sửa thẻ <source> → [k]: d6d905e)"),
    ("2", "Câu nối tiếp \"còn hạn nộp thì sao\"", "Đạt · TTFT 3,0 s"),
    ("3", "Câu ngoài phạm vi", "Đạt · TTFT 1,2 s"),
    ("4", "Người chưa đồng ý: chế độ cơ bản, không gọi laptop", "Đạt · 0,12 s"),
    ("5", "Đồng ý rồi rút lại", "Đạt"),
    ("6", "Tắt chatbot giữa lượt / tắt hẳn / bật lại", "Đạt · về cơ bản sau 0,3–0,5 s"),
    ("7", "Thử lại cùng clientMessageId không lưu trùng", "Đạt · 1 dòng câu hỏi"),
    ("8", "Xem và xóa hội thoại", "Đạt"),
]

E2E_IMAGES = [
    ("01", "Hội thoại AI có nguồn [n], câu nối tiếp và một lượt chế độ cơ bản"),
    ("02", "Câu trả lời AI có trích [1] và danh sách nguồn"),
    ("03", "Đang chờ: bước chọn nguồn (rerank)"),
    ("04", "Chế độ cơ bản sau khi rút lại đồng ý"),
    ("05", "Hộp thoại đồng ý: ô bắt buộc, ô chia sẻ câu hỏi không tích sẵn"),
    ("06", "Hộp thoại xác nhận xóa hội thoại"),
    ("07", "Lượt bị ngắt khi tắt chatbot giữa chừng"),
]

LATENCY_TABLE = [
    ("Câu (chatbot trực tiếp, đã tắt web stack)", "retrieve", "rerank", "Groq → chữ đầu", "TTFT"),
    ("Chevening IELTS", "14,5 s", "29,3 s", "1,5 s", "46,3 s"),
    ("Kỹ thuật ở Úc (sql)", "—", "—", "0,9 s", "2,9 s"),
    ("Điều kiện MEXT", "17,7 s", "10,7 s", "2,2 s", "31,6 s"),
    ("Thạc sĩ Hà Lan", "2,1 s", "9,2 s", "2,3 s", "15,0 s"),
]

PENDING = [
    ("Mục", "Tình trạng", "Khi chạy sẽ ghi"),
    ("Giao diện chat có số đo trên website thật", "Đã chụp trên laptop với website chạy tại máy (mục J). Website thật chưa có bảng này vì chưa deploy",
     "Ảnh và số của lượt chat trên website thật, gồm cả đường mạng"),
    ("Grafana trên máy Mac", "Đã chạy và chụp trên máy chủ cloud với số thật (mục K), chưa bật trên Mac",
     "Ảnh từ máy Mac, RAM thực dùng"),
    ("Tỷ lệ lượt rơi về chế độ cơ bản", "Chưa có nguồn số: nằm ở cột mode của bảng chat_ai_messages trên Supabase production, laptop và Grafana không đọc được",
     "Số lượt theo chế độ, theo ngày"),
]

PAGE_METRICS = [
    ("Nhóm số trên bảng", "Lớp đo", "Gồm"),
    ("Lượt này", "Express, chatbot", ("Chế độ AI hay cơ bản và lý do; loại câu hỏi; câu trả lời do model viết, do code soạn hay soạn sẵn; "
     "model; có xếp hạng lại không; bản dữ liệu")),
    ("Thời gian trình duyệt đo", "Trình duyệt", "Từ lúc bấm gửi tới chữ đầu tiên và tới khi xong, gồm cả đường mạng"),
    ("Thời gian máy chủ web đo", "Express", "Từ lúc nhận câu hỏi tới khi đủ câu trả lời, chưa tính bước lưu; số thẻ tài liệu gửi kèm"),
    ("Thời gian chatbot đo", "Chatbot", ("Cả lượt, chữ đầu, chờ hàng đợi, hiểu câu hỏi, tra cứu SQL, tìm tài liệu, xếp hạng lại, "
     "viết câu trả lời")),
    ("Số tài liệu", "Chatbot", "SQL trả về, tìm tài liệu trả về, giữ lại, đưa vào bước viết câu trả lời"),
    ("Token và chi phí", "API của model", "Token vào, token ra của cả lượt; chi phí ước tính theo bảng giá ngày 22/12/2026, không phải hóa đơn"),
]

PAGE_METRICS_READING = [
    "Tra cứu SQL và tìm tài liệu chạy song song, nên cộng các bước không ra thời gian cả lượt.",
    "Ba mốc cả lượt của trình duyệt, Express và chatbot khác nhau vì mỗi lớp tính thêm một đoạn đường.",
    "Câu hỏi danh sách thường do code soạn từ dữ liệu, không gọi model ở bước viết; token khi đó là của bước hiểu câu hỏi.",
    "Số không đo được thì bảng ghi \"chưa đo được\" hoặc \"không chạy\", không ghi 0. Dòng \"Cắt bớt tài liệu\" ghi 0 ms ở lượt 2 là số đo thật "
    "đã làm tròn: bước đó chỉ cắt danh sách.",
    "Dòng \"Chờ trong hàng đợi\" trong ảnh là thời gian trước bước đầu tiên, gồm cả khởi động lượt. Hai lượt này không có ai chờ trước. "
    "Nhãn trên giao diện đã sửa lại cho rõ sau khi chụp (4faa7cf, chỉ đổi chữ).",
]

CHAT_UI_COMMON = {
    "Notebook / commit": "Chatbot, Express và frontend cùng ở c5ffd1f (feat/chatMetrics). Số thô: 2026-12-25-laptop-chatMetrics.json",
    "GPU / runtime": ("MacBook M2 8 GB, không GPU rời. Express, frontend và Supabase chạy tại máy, tài khoản thử; "
                      "Google Chrome qua Playwright, rộng 1280 px"),
    "Model / revision": "openai/gpt-oss-20b qua Groq; không xếp hạng lại (RERANK=none)",
    "Snapshot dữ liệu": "v2 (v2Lan3): 382 học bổng, 735 đoạn. Khác bản 730 đoạn dùng khi đo 150 câu test",
}

# (tiêu đề, các ảnh trong images/ kèm chú thích và bề rộng cm, ghi chú theo NOTE_FIELDS)
CHAT_UI_FIGURES = [
    ("Lượt 1. Hỏi danh sách học bổng (nhánh SQL)", [
        ("2026-12-25-laptop-chatMetrics-01-danhSach.png", "Ảnh 1. Trang chat sau câu hỏi danh sách: câu trả lời, nguồn và bảng số đo", 14.0),
        ("2026-12-25-laptop-chatMetrics-01-danhSach-bang.png", "Ảnh 2. Bảng số đo của lượt 1, phóng to", 11.0),
    ], {
        **CHAT_UI_COMMON,
        "Ngày giờ": "25/12/2026 08:32:25 giờ VN",
        "Việc đang chạy": "Hỏi một lần: \"Có những học bổng thạc sĩ nào ở Đức còn hạn nộp?\"",
        "Tham số chính": "Chế độ Trợ lý AI; phân loại: hỏi danh sách; câu trả lời do code soạn từ kết quả SQL, không gọi model",
        "Số liệu": ("Trình duyệt: cả lượt 2,14 s, chữ đầu 2,02 s. Express: 2,06 s. Chatbot: cả lượt 1,77 s, gồm 99 ms trước bước đầu tiên, hiểu câu hỏi 1,17 s, "
                    "SQL 494 ms, viết 3,1 ms. SQL trả về 3 học bổng, 3 thẻ tài liệu. Token vào 1.200, ra 584; khoảng 0,000414 USD"),
        "Thời gian chạy": "2,14 s",
        "Nhận xét": ("Bước hiểu câu hỏi chiếm 66% thời gian của chatbot. Trình duyệt đo dài hơn chatbot 0,37 s vì tính cả Express và đường mạng trong máy. "
                     "Chỉ là một lượt, không dùng thay số p50, p95 của lượt đo 150 câu"),
    }),
    ("Lượt 2. Hỏi cần tra tài liệu (nhánh RAG)", [
        ("2026-12-25-laptop-chatMetrics-02-traTaiLieu.png", "Ảnh 3. Trang chat sau câu hỏi cẩm nang: câu trả lời có trích nguồn, nguồn và bảng số đo", 12.0),
        ("2026-12-25-laptop-chatMetrics-02-traTaiLieu-bang.png", "Ảnh 4. Bảng số đo của lượt 2, phóng to", 11.0),
    ], {
        **CHAT_UI_COMMON,
        "Ngày giờ": "25/12/2026 08:32:31 giờ VN",
        "Việc đang chạy": "Hỏi một lần: \"Cần chuẩn bị những gì khi xin học bổng du học?\"",
        "Tham số chính": "Chế độ Trợ lý AI; phân loại: hỏi cần tra tài liệu; tìm 20 đoạn, giữ 5, đưa 7 đoạn vào bước viết; model viết câu trả lời",
        "Số liệu": ("Trình duyệt: cả lượt 4,86 s, chữ đầu 4,10 s. Express: 4,82 s. Chatbot: cả lượt 4,74 s, chữ đầu 4,02 s, gồm 6,3 ms trước bước đầu tiên, "
                    "hiểu câu hỏi 1,15 s, SQL 50 ms, tìm tài liệu 1,48 s, viết 2,09 s. 5 thẻ tài liệu. Token vào 7.065, ra 3.846; khoảng 0,00259 USD"),
        "Thời gian chạy": "4,86 s",
        "Nhận xét": ("Bước tìm tài liệu mất 1,48 s, chậm hơn p50 99 ms của lượt đo 150 câu; đây là lượt tìm đầu tiên sau khi bật và máy đang dùng 5,8 GB swap, "
                     "chưa đo riêng để biết nguyên nhân nào chính. Lỗi thấy trong ảnh: câu trả lời trích [1] nhưng mục Nguồn chỉ có [2] tới [6]. "
                     "Nguồn [1] là một mục cẩm nang chưa có trang web, địa chỉ ghi \"handbook/…\" nên Express lọc bỏ (toSafeSources.js); lỗi có từ trước nhánh này, chưa sửa"),
    }),
]

GRAFANA_SETUP = [
    ("Code", "Nhánh feat/chatbotDashboards, commit fd1ef09, tách từ ff10d3f; chưa ghép, chưa có PR. Dashboard dựng từ chatbot/grafana/dash*.py"),
    ("Nguồn số 1: lượt đo", ("34 lượt đo trong eval/results, 2.340 dòng câu, nạp vào 4 bảng eval_* (migration 011) bằng eval/loadResults.py. "
     "Ảnh chọn lượt testV2Final: 150 câu, 05:25 tới 05:35 ngày 24/12")),
    ("Nguồn số 2: lượt chat thật", ("turn_metrics của máy Mac, xuất lúc 02:49 ngày 25/12: 49 lượt, bỏ 20 lượt đánh dấu không hợp lệ, còn 29 "
     "(26 lượt do code v1 ghi, 3 lượt do code v2 ghi)")),
    ("Quyền đọc", "Role grafana_reader, chỉ SELECT. Không có nội dung câu hỏi, chỉ có mã câu"),
    ("RAM", ("Trần 320 MB. Trần 200 MB ban đầu không đủ vì Grafana 13.4 chạy 15 tiến trình nguồn dữ liệu; đã tắt 14. Đo trên cloud linux/amd64: "
     "130 MiB lúc mới bật, cao nhất 264 MiB khi mở nhiều dashboard cùng lúc. Chưa đo trên Mac")),
    ("Kiểm tra", ("1.693 test chatbot đạt. Hai lượt kiểm độc lập tính lại từng ô từ file gốc, không số nào lệch; "
     "riêng hit@5, MRR@10, recall@5 chỉ đối chiếu được với summary.json")),
]

GRAFANA_READING = [
    "Số của phần lượt đo thuộc bản v2 ở commit 49f7974 trên dữ liệu 730 đoạn. Bản đang demo (c5ffd1f) có cùng code trả lời "
    "nhưng chạy dữ liệu mới hơn (735 đoạn, sau lần sửa 5 hạn nộp) và chưa có lượt đo riêng.",
    "Phần lượt chat thật trộn v1 và v2, xuất trước hai lượt ở mục J, không phải số của riêng bản đang demo. Giờ trên trục thời gian có thể lệch vì đồng hồ của "
    "Postgres trong Docker từng chậm khoảng 13 giờ.",
    "p50, p95 của lượt chat thật bỏ lượt chưa xong và lượt bị Groq giới hạn (429).",
    "Độ trễ của lượt đo là số ghép: hiểu câu hỏi, cộng khâu chậm hơn giữa tra bảng và tìm tài liệu, cộng viết câu trả lời. "
    "Không phải thời gian bấm liền một lượt chat.",
]

GRAFANA_COMMON = {
    "Notebook / commit": "chatbot/grafana/ · fd1ef09 (feat/chatbotDashboards)",
    "GPU / runtime": "Máy chủ cloud linux/amd64, không GPU. Grafana 13.4.0, Postgres 16.16. Không phải máy Mac",
    "Model / revision": "Trả lời openai/gpt-oss-20b, chấm qwen/qwen3.8-27b, đều qua Groq",
    "Snapshot dữ liệu": "Lượt đo: v2, 730 đoạn, commit 49f7974. Lượt chat thật: bản xuất turn_metrics 02:49 ngày 25/12",
    "Thời gian chạy": "Vài giây mỗi dashboard. Chỉ đọc số đã đo, không chạy thêm lượt đo hay lượt chat nào",
}
GRAFANA_RANGE = "Khoảng 22/12 00:00 tới 24/12 23:59 giờ VN; variant: tất cả; lượt đo testV2Final"

# (tiêu đề, các ảnh trong images/ kèm chú thích, ghi chú theo NOTE_FIELDS)
GRAFANA_DASHBOARDS = [
    ("Dashboard 1. Độ trễ", [
        ("2026-12-25-cloud-grafana-1-doTre-1.png", "Độ trễ của lượt đo testV2Final: chữ đầu, cả lượt, từng khâu, từng nhánh"),
        ("2026-12-25-cloud-grafana-1-doTre-2.png", "Độ trễ của 29 lượt chat thật, tách theo bản code và variant"),
    ], {
        **GRAFANA_COMMON,
        "Ngày giờ": "25/12/2026 05:06–05:07 giờ VN",
        "Việc đang chạy": "Hiện độ trễ từng khâu, chữ đầu và cả lượt",
        "Tham số chính": GRAFANA_RANGE,
        "Số liệu": ("Lượt đo, 150 câu: chữ đầu p50 1,55 s, p95 2,36 s; cả lượt p50 1,56 s, p95 2,54 s. Từng khâu p50 / p95: hiểu 794 / 1.213 ms, "
                    "tra bảng 25 / 50 ms, tìm tài liệu 99 / 133 ms, viết 584 / 1.429 ms. "
                    "Chat thật bản v2: 3 lượt, chữ đầu 1,3 s, 3,3 s và 41,1 s"),
        "Nhận xét": ("Hai bước gọi model chiếm gần hết thời gian. 3 lượt chat thật của v2 quá ít để kết luận; "
                     "20 lượt baseline của v1 rất chậm vì ghi lúc máy thiếu RAM"),
    }),
    ("Dashboard 2. Token và chi phí", [
        ("2026-12-25-cloud-grafana-2-tokenChiPhi-1.png", "Token và chi phí của lượt đo testV2Final, theo bước và theo loại câu"),
        ("2026-12-25-cloud-grafana-2-tokenChiPhi-2.png", "Token và chi phí của 29 lượt chat thật"),
        ("2026-12-25-cloud-grafana-2-tokenChiPhi-3.png", "Chi phí của từng lượt đo đã chạy"),
    ], {
        **GRAFANA_COMMON,
        "Ngày giờ": "25/12/2026 05:06–05:07 giờ VN",
        "Việc đang chạy": "Hiện token vào, token ra và chi phí theo bước, loại câu, lượt đo",
        "Tham số chính": f"{GRAFANA_RANGE}; bảng giá ngày 22/12/2026",
        "Số liệu": ("Lượt đo: 0,00134 USD mỗi câu trả lời; cả lượt 0,473 USD, trong đó giám khảo AI 0,272 USD (57%); 729.487 token vào, 215.466 token ra. "
                    "Chat thật: 81.509 token vào, 29.664 token ra; 6/29 lượt có ghi chi phí, tổng 0,0055 USD. "
                    "Mọi lượt đo đã nạp: 4,18 USD, 28/34 lượt có tổng"),
        "Nhận xét": ("Người dùng thật không tốn bước giám khảo. 11 câu danh sách do code soạn nên không tốn token viết. "
                     "Chi phí tính theo giá niêm yết, không phải hóa đơn Groq; lần gọi hỏng phải chạy lại không được ghi"),
    }),
    ("Dashboard 3. Số lần gọi tool và kết quả lượt", [
        ("2026-12-25-cloud-grafana-3-goiTool-1.png", "Số lần gọi tool, loại câu hỏi và cách xử lý câu không có đáp án ở lượt đo testV2Final"),
        ("2026-12-25-cloud-grafana-3-goiTool-2.png", "Số lần gọi tool và kết quả của 29 lượt chat thật"),
    ], {
        **GRAFANA_COMMON,
        "Ngày giờ": "25/12/2026 05:06–05:07 giờ VN",
        "Việc đang chạy": "Hiện số lần tra bảng, tìm tài liệu, loại câu hỏi và kết quả lượt",
        "Tham số chính": GRAFANA_RANGE,
        "Số liệu": ("Lượt đo: 240 lần gọi tool trên 150 câu; 149 câu tra bảng, 91 câu tìm thêm tài liệu; 0 câu lỗi, 0 câu dính 429. "
                    "Câu không có đáp án xử lý đúng 21/28 (75,0%); từ chối nhầm 9/122 (7,4%). "
                    "Chat thật: 28 lần gọi trên 29 lượt; 1 lượt không hoàn tất, 1 lượt dính 429"),
        "Nhận xét": ("Tỷ lệ lượt rơi về chế độ cơ bản chưa có số: chỉ Supabase lưu chế độ của từng tin, dashboard ghi rõ phần thiếu bằng chữ. "
                     "23/29 lượt chat thật chưa có cột kết quả vì ghi trước khi thêm cột"),
    }),
    ("Dashboard 4. So A/B hai phiên bản", [
        ("2026-12-25-cloud-grafana-4-soAb-1.png", "Điểm chủ dự án chấm: chatbot (A) và chat theo luật (B)"),
        ("2026-12-25-cloud-grafana-4-soAb-2.png", "Ngưỡng nghiệm thu và điểm máy chấm của hai bản trên cùng 150 câu"),
        ("2026-12-25-cloud-grafana-4-soAb-3.png", "Lượt chat thật so theo variant"),
    ], {
        **GRAFANA_COMMON,
        "Ngày giờ": "25/12/2026 05:06–05:07 giờ VN",
        "Việc đang chạy": "So chatbot RAG (A, testV2Final) với chat theo luật (B, testV2Rule) trên cùng 150 câu",
        "Tham số chính": f"{GRAFANA_RANGE} là A, testV2Rule là B",
        "Số liệu": ("Chủ dự án chấm: A đúng 139/150; trên 50 câu chấm cả hai bản A đúng 48, B đúng 9. Văn phong trên 50 câu đó: 4,74 và 1,98. "
                    "hit@5: 91,9% và 7,3%. MRR@10: 0,900 và 0,057. Từ chối nhầm: 7,4% và 59,0%. "
                    "Ngưỡng nghiệm thu của A: 6 đạt, 2 trượt (văn phong có 12/150 câu dưới 3 điểm; câu không có đáp án 75,0%)"),
        "Nhận xét": ("A hơn B ở 39 câu và không thua câu nào trong 50 câu chấm cả hai. Độ bám nguồn của B chỉ đo được trên 4 câu nên không so. "
                     "Lượt chat thật chưa đủ để kết luận bước xếp hạng lại tốn bao nhiêu"),
    }),
]


PAGE_CM = 17.0


def keep_rows(table, header: bool = True):
    """Dòng không bị cắt đôi; bảng ngắn nằm trọn một trang; bảng dài lặp dòng tiêu đề ở trang sau."""
    rows = table.rows
    for index, row in enumerate(rows):
        props = row._tr.get_or_add_trPr()
        props.append(OxmlElement("w:cantSplit"))
        if header and index == 0:
            props.append(OxmlElement("w:tblHeader"))
        if len(rows) <= SHORT_TABLE and index < len(rows) - 1:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    paragraph.paragraph_format.keep_with_next = True


def set_widths(table, widths):
    table.autofit = False
    for column, width in zip(table.columns, widths, strict=True):
        column.width = Cm(width)
        for cell in column.cells:
            cell.width = Cm(width)


def small_text(table, size: float = 9):
    for row in table.rows:
        for cell in row.cells:
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(1)
                for run in paragraph.runs:
                    run.font.size = Pt(size)


def grid_table(doc, rows, widths=None, fills=None):
    """`fills`: màu cho ô cuối của từng dòng dữ liệu (trạng thái)."""
    table = doc.add_table(rows=0, cols=len(rows[0]))
    table.style = "Table Grid"
    for index, row in enumerate(rows):
        cells = table.add_row().cells
        for cell, value in zip(cells, row, strict=True):
            cell.text = str(value)
            if index == 0:
                shade(cell, "EEF0FF")
        if fills and index and fills[index - 1]:
            shade(cells[-1], fills[index - 1])
    set_widths(table, widths or [PAGE_CM / len(rows[0])] * len(rows[0]))
    small_text(table)
    keep_rows(table)
    doc.add_paragraph()


def shade(cell, hex_fill):
    props = cell._tc.get_or_add_tcPr()
    fill = OxmlElement("w:shd")
    fill.set(qn("w:val"), "clear")
    fill.set(qn("w:fill"), hex_fill)
    props.append(fill)


def key_value_table(doc, rows, widths=(4.25, 12.75)):
    table = doc.add_table(rows=0, cols=2)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for key, value in rows:
        cells = table.add_row().cells
        cells[0].text, cells[1].text = key, value
        shade(cells[0], "EEF0FF")
    set_widths(table, widths)
    small_text(table, 9.5)
    keep_rows(table, header=False)
    doc.add_paragraph()


LOG_FIELDS = (("ngayGio", "Ngày giờ"), ("lyDo", "Lý do"), ("truoc", "Số trước"), ("sau", "Số sau"), ("soMau", "Số mẫu"),
              ("duLieu", "Dữ liệu / tag"), ("thamSo", "Tham số"), ("commit", "Commit"), ("file", "File kết quả"),
              ("trangThai", "Trạng thái số liệu"), ("nhanXet", "Nhận xét"))
LOG_STAGES = ("Thu thập", "Tiền xử lý", "Gán nhãn", "Kết nối", "Truy xuất và đánh giá", "Training", "Vận hành")
LOG_COLORS = {"Không hợp lệ": "F8D7DA", "Đo khi máy swap": "FFE8CC", "Tạm thời": "FFF4CC", "Chưa chạy": "E5E7EB"}


def read_log() -> list[dict]:
    """Nguồn duy nhất của nhật ký thay đổi là changeLog.json; báo lỗi khi giai đoạn hoặc phase viết sai."""
    entries = json.loads((HERE / "changeLog.json").read_text(encoding="utf-8"))
    unknown = {entry["giaiDoan"] for entry in entries} - set(LOG_STAGES)
    if unknown:
        raise ValueError(f"giai đoạn lạ trong changeLog.json: {unknown}")
    return entries


def change_tables(doc, chosen: list[dict]):
    """Bảng tóm tắt rồi chi tiết từng thay đổi."""
    rows = [("Thay đổi", "Số trước", "Số sau", "Trạng thái")]
    rows += [(entry["thayDoi"], entry["truoc"], entry["sau"], entry["trangThai"]) for entry in chosen]
    grid_table(doc, rows, (5.2, 4.3, 5.2, 2.3), [LOG_COLORS.get(row[3]) for row in rows[1:]])
    for entry in chosen:
        doc.add_heading(entry["thayDoi"], 3)
        key_value_table(doc, [(label, entry[key] or "—") for key, label in LOG_FIELDS])


def change_log(doc):
    entries = read_log()
    doc.add_heading("A. Nhật ký thay đổi", 1)
    doc.add_paragraph("Màu ở cột Trạng thái: vàng = số tạm thời, cam = đo khi máy swap, đỏ = không hợp lệ, xám = chưa chạy. "
                      "\"không có số liệu\" nghĩa là không còn bằng chứng để ghi số.")
    for stage in LOG_STAGES:
        chosen = [entry for entry in entries if entry["giaiDoan"] == stage]
        if chosen:
            doc.add_heading(stage, 2)
            change_tables(doc, chosen)


PIPELINE = [
    ("Bước", "Vào", "Ra", "Bị loại", "Lý do loại"),
    ("Xuất từ DB production", "—", "111 học bổng", "—", "—"),
    ("Lọc còn mở", "111", "89 học bổng", "22", "15 bị tắt, 7 quá hạn"),
    ("Khử trùng nội dung", "89", "89 học bổng", "0", "—"),
    ("Lọc không phải học bổng (21/12)", "89", "85 học bổng", "4", "2 bài visa, 1 khóa học, 1 quỹ"),
    ("Lọc bài tổng hợp (22/12)", "85", "80 học bổng", "5", "Tiêu đề mở đầu \"(Fully Funded) Scholarships for …\""),
    ("Chunk lần 1 (chỉ summary)", "89 học bổng", "60 học bổng, 60 chunk", "29 học bổng", "Không có chữ ở 4 cột nội dung"),
    ("Chunk lần 2 (thêm keyInfo)", "89 học bổng", "149 chunk", "0", "—"),
    ("Chunk sau lọc 21/12", "85 học bổng", "141 chunk", "8 chunk", "Theo 4 bản ghi bị lọc"),
    ("Chunk sau lọc 22/12 (đang dùng)", "80 học bổng", "136 chunk", "5 chunk", "Theo 5 bài tổng hợp"),
    ("Encode bge-m3 trên Colab", "149 chunk", "149 vector", "0", "Vector của chunk bị lọc đã gỡ khỏi Qdrant"),
]


def percent(value: float) -> str:
    return f"{value * 100:.1f}%".replace(".", ",")


def decimal(value: float) -> str:
    return f"{value:.3f}".replace(".", ",")


def seconds(ms: float) -> str:
    return f"{ms / 1000:.2f} s".replace(".", ",")


TEST_LABELS = {
    "hit5": "Học bổng đúng trong 5 kết quả đầu (hit@5)", "correctness": "Điểm độ đúng", "faithfulness": "Khẳng định có nguồn",
    "handled": "Xử lý đúng câu không có đáp án", "wrongRefusal": "Từ chối nhầm câu có đáp án", "errors": "Câu lỗi hoặc chưa chấm",
}


def test_line(test: dict | None) -> str:
    if not test:
        return "Chưa chạy câu nào"
    rows = test["check"]["thresholds"]
    return (f"Đạt {sum(row['passed'] for row in rows.values())}/{len(rows)} ngưỡng. hit@5 {percent(rows['hit5']['value'])}, "
            f"độ đúng {percent(rows['correctness']['value'])}, có nguồn {percent(rows['faithfulness']['value'])}")


def test_section(doc, test: dict):
    doc.add_heading("Kết quả bộ test 96 câu (chạy một lần)", 2)
    doc.add_paragraph("Cấu hình, dữ liệu, ngưỡng và cách phân tích khóa trước khi chạy (tag chatbotEvalLock-20261223, "
                      "file chatbot/eval/lockTest.json). Chat cũ theo luật chạy trên cùng câu hỏi, cùng giám khảo.")
    old, rows = test["check"]["baseline"], [("Thước đo", "Ngưỡng", "Chatbot", "Kết quả", "Chat cũ")]
    for name, row in test["check"]["thresholds"].items():
        show = str if name == "errors" else percent
        limit = f"≥ {percent(row['rule']['min'])}" if "min" in row["rule"] else f"≤ {show(row['rule']['max'])}"
        rows.append((TEST_LABELS[name], limit, f"{show(row['value'])} ({row['sample']})", "Đạt" if row["passed"] else "Trượt",
                     show(old[name][0])))
    refused = test["check"]["refused"]
    rows.append(("Từ chối đúng (thước cũ, báo kèm)", "—", f"{percent(refused[0])} ({refused[1]})", "—", percent(old["refused"][0])))
    grid_table(doc, rows, (5.6, 2.2, 4.0, 2.2, 3.0))
    doc.add_paragraph("Chat cũ gần như không nêu khẳng định nào (2 câu), nên tỷ lệ có nguồn của nó không so được. "
                      "Nó từ chối đúng nhiều vì từ chối phần lớn mọi câu.")
    rows = [("So theo cặp", "Chatbot", "Chat cũ", "Hiệu, khoảng tin cậy 95%", "Hơn / kém", "McNemar p")]
    for name, label in (("hit5", "hit@5"), ("correct", "Câu đúng hoàn toàn")):
        row = test["paired"][name]
        low, high = row["ci95"]
        p = "< 0,001" if row["mcnemarP"] < 0.001 else decimal(row["mcnemarP"])
        rows.append((f"{label} (n={row['n']})", percent(row["first"]), percent(row["second"]),
                     f"{row['difference'] * 100:+.1f} điểm ({low * 100:+.1f} đến {high * 100:+.1f})".replace(".", ","),
                     f"{row['better']} / {row['worse']}", p))
    grid_table(doc, rows)
    rows = [("Loại câu", "Số câu", "hit@5", "Độ đúng", "Khẳng định có nguồn")]
    for kind, row in {"Tất cả": test["answers"]["all"], **test["answers"]["byKind"]}.items():
        found = test["retrieval"]["all"] if kind == "Tất cả" else test["retrieval"]["byKind"].get(kind)
        cells = [percent(found["hit5"]) if found else "—", percent(row["correctness"])]
        rows.append((kind, row["n"], *cells, percent(row["faithfulness"]) if row["faithfulness"] is not None else "—"))
    grid_table(doc, rows)
    rows = [("Độ trễ (ghép từ các bước)", "Số lượt", "p50", "p95")]
    rows += [(name, r["n"], seconds(r["p50"]), seconds(r["p95"])) for name, r in test["latency"]["parts"].items()]
    grid_table(doc, rows)
    cost = test["cost"]
    spent, each = (f"{value:.5f}".replace(".", ",") for value in (cost["totalUsd"], cost["perAnswerUsd"]))
    doc.add_paragraph(f"Chi phí cả lượt {spent} USD, mỗi câu trả lời {each} USD.")


def summary_rows(numbers: dict) -> list[tuple]:
    scores, dev = numbers["retrieval"], numbers["dev"]
    done, total = dev["progress"]["generate"]
    finished = "answers" in dev

    def hit(name: str) -> str:
        _, hit5, mrr = scores[name]["Tất cả"]
        return f"hit@5 {percent(hit5)}, MRR@10 {decimal(mrr)} (42 câu dev)"

    faithful = percent(dev["answers"]["all"]["faithfulness"]) if finished else f"Mới trả lời {done}/{total} câu dev"
    idle = next((row for row in numbers["latency"] or [] if row[0] == "Nghỉ 4 phút"), None)
    slow = next((row for row in numbers["latency"] or [] if row[0] == "Nghỉ 40 giây" and row[1] == 3), None)
    return [
        ("Nội dung", "Số chính", "Trạng thái"),
        ("Dữ liệu học bổng", "111 bản ghi thô → 80 học bổng còn mở, 136 chunk", "Đã đo"),
        ("Bảng lỗi dữ liệu", "23 dòng: cao 7, trung bình 10, thấp 6", "Đã đo"),
        ("Goldset", f"{numbers['goldset']['total']} câu (dev 47, test 96), đã duyệt {numbers['goldset']['reviewed']}", "Đã đo"),
        ("Giám khảo faithfulness", "Khớp nhãn 12/12 sau khi sửa prompt (trước đó 11/12)", "Đã đo"),
        ("Truy xuất, không reranker", hit("Không reranker"), "Đã đo"),
        ("Truy xuất, reranker 20", hit("Reranker 20") + ". Chưa đủ để kết luận tốt hơn", "Đã đo"),
        ("Mốc so sánh: chat cũ theo luật", hit("Chat cũ"), "Tạm thời"),
        ("Nhánh SQL tìm theo tên", "3/28 → 27/28 câu dev nêu tên học bổng", "Tạm thời"),
        ("Độ trễ chat khi còn reranker", "Chữ đầu nhánh RAG p50 36,7 s (13 lượt), nhánh SQL p50 2,0 s (5 lượt)", "Đo khi máy swap"),
        ("Độ trễ truy xuất, tắt reranker", f"Nghỉ 40 giây: p50 {seconds(slow[3])}, p95 {seconds(slow[4])} ({slow[2]} lượt). "
         f"Nghỉ 4 phút: p50 {seconds(idle[3])}, lớn nhất {seconds(idle[5])} ({idle[2]} lượt)"
         if slow and idle else "Đang đo", "Đo khi máy swap" if slow else "Chưa chạy"),
        ("Độ trễ truy xuất, có giữ ấm model", "Nghỉ 4 phút: p50 1,2 s, lớn nhất 3,1 s (10 lượt)", "Đo khi máy swap"),
        ("Faithfulness, từ chối, độ trễ cả hệ thống", faithful, "Đã đo" if finished else "Chưa chạy"),
        ("Test (96 câu, chạy một lần)", test_line(numbers["test"]), "Đã đo" if numbers["test"] else "Chưa chạy"),
        ("Training LoRA", "Nhóm tự chạy trên Colab. Số liệu và ảnh: phases/phan5Lora.docx", "Xem file riêng"),
    ]


def summary(doc, numbers: dict):
    doc.add_heading("Tóm tắt", 1)
    rows = summary_rows(numbers)
    grid_table(doc, rows, (5.0, 9.4, 2.6), [LOG_COLORS.get(row[2]) for row in rows[1:]])
    doc.add_page_break()


def retrieval_rows(table: dict, column: int, show) -> list[tuple]:
    rows = [("Loại câu", "Số câu", *table)]
    for kind, (count, *_) in table["Không reranker"].items():
        rows.append((kind, count, *(show(system[kind][column]) for system in table.values())))
    return rows


def details(doc, numbers: dict, title: str = "B. Số liệu chi tiết", level: int = 1):
    doc.add_heading(title, level)
    doc.add_heading("Pipeline dữ liệu từng bước", 2)
    grid_table(doc, PIPELINE, (4.4, 2.6, 2.8, 2.2, 5.0))

    doc.add_heading("Phân bố goldset", 2)
    gold = numbers["goldset"]
    rows = [("Loại câu", "dev", "test", "Tổng"), *((k, d, t, d + t) for k, d, t in gold["kinds"])]
    rows.append(("Tổng", *(sum(row[i] for row in rows[1:]) for i in (1, 2, 3))))
    grid_table(doc, rows, (8.0, 3.0, 3.0, 3.0))
    names = {"người": "Cần người phán đoán (phần A)", "script": "Script đối chiếu được với dữ liệu (phần B)"}
    rows = [("Nguồn kiểm đáp án", "dev", "test", "Tổng")]
    grid_table(doc, rows + [(names[k], d, t, d + t) for k, (d, t) in gold["source"].items()], (8.0, 3.0, 3.0, 3.0))

    doc.add_heading("Truy xuất theo loại câu (dev)", 2)
    doc.add_paragraph("Ba cột đầu truy bằng câu gốc, không gọi LLM. Chat cũ dùng regex và bộ lọc. Nhóm nhỏ (5–7 câu) chỉ để tham khảo.")
    doc.add_paragraph("hit@5")
    grid_table(doc, retrieval_rows(numbers["retrieval"], 1, percent), (3.4, 1.8, 3.2, 2.8, 2.9, 2.9))
    doc.add_paragraph("MRR@10")
    grid_table(doc, retrieval_rows(numbers["retrieval"], 2, decimal), (3.4, 1.8, 3.2, 2.8, 2.9, 2.9))

    doc.add_heading("Câu dev trượt hit@5", 2)
    grid_table(doc, [("Câu", "Loại", "Trượt ở cấu hình", "Lý do đã kiểm"), *numbers["misses"]], (1.6, 2.6, 5.0, 7.8))
    doc.add_paragraph("Chat cũ theo luật:")
    grid_table(doc, [("Lý do đã kiểm", "Số câu", "Mã câu"), *numbers["ruleMisses"]], (6.0, 1.8, 9.2))

    doc.add_heading("Kiểm giám khảo trên 12 câu trả lời biết nhãn", 2)
    head = ("Câu", "Câu trả lời đưa cho giám khảo", "Độ đúng", "Từ chối", "Faithfulness", "So với nhãn")
    grid_table(doc, [head, *numbers["judge"]], (1.4, 7.2, 1.9, 1.7, 2.5, 2.3))

    doc.add_heading("Độ trễ embed + truy xuất sau khi tắt reranker", 2)
    if numbers["latency"]:
        doc.add_paragraph("Chỉ bge-m3 trong tiến trình đo; chatbot vẫn mở và giữ một bản bge-m3 khác. Không gồm thời gian gọi Groq.")
        rows = [("Điều kiện", "Số câu truy mỗi lượt", "Số lượt", "p50", "p95", "Lớn nhất", "Swap cao nhất")]
        rows += [(m, q, n, *(seconds(v) for v in (a, b, c)), f"{swap} MB") for m, q, n, a, b, c, swap in numbers["latency"]]
        grid_table(doc, rows, (3.0, 2.8, 1.8, 2.2, 2.2, 2.4, 2.6))
    else:
        doc.add_paragraph("Đang đo, chưa có số.")

    doc.add_heading("Lượt gọi Groq và token đã lưu (lượt mốc dev)", 2)
    grid_table(doc, [("Bước", "Lượt gọi có log", "Token vào", "Token ra"), *numbers["usage"]], (6.2, 3.6, 3.6, 3.6))
    doc.add_paragraph("Chỉ tính các câu đã lưu của lượt mốc dev. Lượt gọi của giám khảo không ghi token: không có số liệu. "
                      "Hạn mức đo được: 100 lượt gọi mỗi ngày mỗi model.")
    dev_section(doc, numbers["dev"])
    if numbers["test"]:
        test_section(doc, numbers["test"])


def dev_section(doc, dev: dict):
    doc.add_heading("Eval đầy đủ trên dev (lượt mốc)", 2)
    if "answers" not in dev:
        steps = {"understand": "hiểu câu hỏi", "retrieve": "truy xuất", "rerank": "rerank", "generate": "trả lời", "judge": "chấm"}
        done = ", ".join(f"{label} {dev['progress'][step][0]}/{dev['progress'][step][1]}" for step, label in steps.items())
        doc.add_paragraph(f"Chưa xong: {done}. Số của vài câu đầu không đại diện nên chưa đưa vào báo cáo.")
        return
    total, wrong = dev["answers"]["refusalAll"], dev["answers"]["wrongRefusal"]
    rows = [("Loại câu", "Số câu", "Lỗi", "Faithfulness", "Độ đúng")]
    for kind, row in {"Tất cả": dev["answers"]["all"], **dev["answers"]["byKind"]}.items():
        shown = [f"{percent(row[k])} (n={row[k + 'N']})" if row[k] is not None else "—" for k in ("faithfulness", "correctness")]
        rows.append((kind, row["n"], row["errors"], *shown))
    grid_table(doc, rows)
    doc.add_paragraph(f"Từ chối đúng {total['refused']}/{total['n']}; từ chối nhầm câu có đáp án {wrong['refused']}/{wrong['n']}.")
    rows = [("Độ trễ (ghép từ các bước)", "Số lượt", "p50", "p95")]
    rows += [(name, r["n"], seconds(r["p50"]), seconds(r["p95"])) for name, r in dev["latency"]["parts"].items()]
    grid_table(doc, rows)


def note_rows(note: dict) -> list[tuple[str, str]]:
    return [(field, note.get(field, NOT_RUN)) for field in NOTE_FIELDS]


def figure(doc, path: Path, caption: str, width_cm: float = 16.0):
    doc.add_picture(str(path), width=Cm(width_cm))
    # Ảnh và chú thích nằm cùng trang
    doc.paragraphs[-1].paragraph_format.keep_with_next = True
    paragraph = doc.add_paragraph(caption)
    paragraph.runs[0].italic = True
    paragraph.runs[0].font.size = Pt(9)


def new_document(title: str, intro: str):
    doc = Document()
    doc.styles["Normal"].font.name = "Arial"
    doc.styles["Normal"].font.size = Pt(11)
    for name in ("Title", "Heading 1", "Heading 2", "Heading 3"):
        # Kiểu tiêu đề mặc định lấy phông theo theme, thiếu dấu tiếng Việt khi máy không có phông đó
        fonts = doc.styles[name].element.get_or_add_rPr().get_or_add_rFonts()
        for attribute in list(fonts.attrib):
            del fonts.attrib[attribute]
        for slot in ("ascii", "hAnsi", "cs", "eastAsia"):
            fonts.set(qn(f"w:{slot}"), "Arial")
    for section in doc.sections:
        section.page_width, section.page_height = Cm(21.0), Cm(29.7)
        section.left_margin = section.right_margin = Cm(2.0)
    doc.add_heading(title, 0)
    doc.add_paragraph(intro)
    return doc


def save(doc, path: Path) -> Path:
    # Mẫu mặc định của python-docx thiếu w:zoom/@w:percent: thêm để file đúng schema OOXML
    for zoom in doc.settings.element.findall(qn("w:zoom")):
        zoom.set(qn("w:percent"), "100")
    path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(path)
    return path


def extraction(doc):
    doc.add_paragraph("Số giá trị đúng / sai / sót so với đáp án đọc tay, tính lại bằng cùng một bộ chấm cho mọi lượt. "
                      "Ngưỡng đặt ra ban đầu: chính xác từ 95%, hạn nộp 100%. "
                      "23/12/2026 04:11 người dùng chấp nhận kết quả 87% của nhóm kiểm chứng.")
    runs = json.loads((HERE / "numbers.json").read_text(encoding="utf-8"))["enrich"]
    rows = [("Lượt", "Phần", "Đúng / sai / sót", "Chính xác", "Hạn nộp")]
    for run in runs:
        for part, label in (("raw", "Model trả về"), ("kept", "Sau bộ kiểm")):
            right, wrong, missed = run[part]["all"]
            rows.append((f"{run['run']} (prompt {run['promptVersion']})", label, f"{right} / {wrong} / {missed}",
                         f"{right / (right + wrong):.0%}", " / ".join(map(str, run[part]["deadlines"]))))
    grid_table(doc, rows, (6.0, 3.2, 3.4, 2.2, 2.2))
    noted_figures(doc, ENRICH_EVIDENCE)


def noted_figure(doc, title: str, image: str | None, note: dict):
    if image:
        figure(doc, HERE / "images" / image, title, 15.0)
    else:
        doc.add_paragraph("Chưa có ảnh.").paragraph_format.keep_with_next = True
    key_value_table(doc, note_rows(note))


def noted_figures(doc, items: list[tuple]):
    for title, image, note in items:
        doc.add_heading(title, 2)
        noted_figure(doc, title, image, note)


def chat_ui(doc):
    doc.add_paragraph("Dưới mỗi câu trả lời, trang chat có bảng \"Số đo lượt này\", gập sẵn, ghi rõ lớp nào đo từng số. "
                      "Code ở nhánh feat/chatMetrics, commit c5ffd1f, đã đạt test trên máy chủ cloud (chi tiết ở phases/phan2KetNoi.docx). "
                      "Các ảnh dưới là hai lượt chat thật trên laptop sáng 25/12, đúng bản chatbot đang demo. "
                      "Ảnh giao diện chat trước khi có số đo ở mục G.")
    grid_table(doc, PAGE_METRICS, (4.2, 3.2, 9.6))
    for line in PAGE_METRICS_READING:
        doc.add_paragraph(line, style="List Bullet")
    for title, images, note in CHAT_UI_FIGURES:
        doc.add_heading(title, 2)
        for image, caption, width_cm in images:
            figure(doc, HERE / "images" / image, caption, width_cm)
        key_value_table(doc, note_rows(note))


def grafana(doc):
    doc.add_paragraph("Bốn dashboard đọc số thật đã đo, không có số ước lượng. Ảnh chụp trên máy chủ cloud, chưa chụp trên máy Mac.")
    key_value_table(doc, GRAFANA_SETUP)
    doc.add_paragraph("Khi đọc bốn dashboard:").paragraph_format.keep_with_next = True
    for line in GRAFANA_READING:
        doc.add_paragraph(line, style="List Bullet")
    for title, images, note in GRAFANA_DASHBOARDS:
        doc.add_heading(title, 2)
        for image, caption in images:
            figure(doc, HERE / "images" / image, caption)
        key_value_table(doc, note_rows(note))


def connection_checks(doc):
    key_value_table(doc, LIVE_CHECKS)
    doc.add_heading("Chạy thử 8 kịch bản trên laptop", 2)
    grid_table(doc, E2E_TABLE)
    for number, caption in E2E_IMAGES:
        figure(doc, HERE / "images" / f"2026-12-22-laptop-e2eChatLocal-{number}.png", caption, 14.0)


def slow_answers(doc):
    doc.add_heading("Vì sao câu RAG chậm 15–50 s khi máy thiếu RAM", 2)
    doc.add_paragraph("Swap cả máy 10,2 → 12,0 GB trong lúc đo; encode + rerank tỉ lệ với lượng swap mỗi câu. "
                      "Groq chỉ 0,9–2,3 s, không có 429. Câu SQL luôn 1–3 s.")
    grid_table(doc, LATENCY_TABLE)


def spike(doc):
    figure(doc, HERE / "diagrams" / "06-spikeTtft.png", "Độ trễ theo model, vẽ từ JSON thật của lần chạy (cột p50, gạch p95).")
    figure(doc, HERE / "diagrams" / "07-spikeRam.png", "RAM Ollama, Python và swap cả máy, lấy mẫu mỗi giây (CSV thật).")
    key_value_table(doc, note_rows(SPIKE_NOTE))
    grid_table(doc, SPIKE_TABLE)


def build() -> Path:
    doc = new_document("ScholarsGo · Chatbot RAG tư vấn học bổng — Minh chứng",
                       "Số liệu đo thật, chép từ docs/evidence/*.md. Mục chưa chạy ghi rõ là chưa chạy, "
                       "không điền số ước lượng. Bản chi tiết từng phase: thư mục phases/.")

    numbers = json.loads((HERE / "numbers.json").read_text(encoding="utf-8"))
    summary(doc, numbers)
    change_log(doc)
    details(doc, numbers)

    doc.add_heading("C. Sơ đồ", 1)
    for title, image, caption in DIAGRAMS:
        doc.add_heading(title, 2)
        figure(doc, HERE / "diagrams" / image, caption)

    doc.add_heading("D. Kiểm tra chất lượng dữ liệu", 1)
    doc.add_paragraph("Lần chạy 21/12/2026 19:54–20:15 giờ VN · laptop M2 · prepare.report.json + đếm trên file xuất. "
                      "Chỉ số tổng hợp, không có dữ liệu người dùng.")
    key_value_table(doc, QUALITY)

    doc.add_heading("E. Encode trên Colab và truy vấn thử", 1)
    noted_figures(doc, EVIDENCE)
    doc.add_heading("Kết quả 10 truy vấn thử (hybrid dense + sparse, RRF k = 60, chưa rerank)", 2)
    key_value_table(doc, SMOKE)

    doc.add_heading("F. Spike RAM / độ trễ trên laptop (T9)", 1)
    spike(doc)

    doc.add_heading("G. Nối thật (Phần 2, Đợt D) và chạy thử toàn luồng", 1)
    doc.add_paragraph("22/12/2026 · laptop M2 8 GB · chatbot feat/chatbotPart1, Express + FE feat/chatAiExpress. "
                      "Không ghi domain, host, khóa. Chi tiết: docs/evidence/2026-12-22-*.md.")
    connection_checks(doc)
    slow_answers(doc)

    doc.add_heading("H. Mục chưa chạy", 1)
    grid_table(doc, PENDING, (4.6, 5.6, 6.8))

    doc.add_heading("I. Trích dữ liệu làm giàu (bản thử)", 1)
    extraction(doc)

    doc.add_heading("J. Giao diện chat có số đo", 1)
    chat_ui(doc)

    doc.add_heading("K. Bốn dashboard Grafana", 1)
    grafana(doc)
    return save(doc, OUT)


if __name__ == "__main__":
    print(build())
