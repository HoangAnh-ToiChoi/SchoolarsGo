"""Dựng báo cáo minh chứng chatbot dạng .docx từ sơ đồ (diagrams/), ảnh (images/) và số liệu ghi trong file này.

Chạy (trong docs/evidence/):
    uv run --with python-docx --with matplotlib python diagrams/diagrams.py diagrams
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
     "Đồ thị đang chạy ở chế độ mock (Phần 1); bản live (LLM, rerank, SQL thật) ở Phần 2."),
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
    ("Chunk lần encode 21/12 (hiện còn 136, xem mục A)", "149 = 89 keyInfo + 60 summary · TB 466, min 304, max 675 ký tự"),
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

SMOKE = [
    ("Câu trong phạm vi có kết quả đúng ở top-3", "8/9"),
    ("Câu đúng ở top-1", "6/9"),
    ("Điểm RRF câu ngoài phạm vi", "≤ 0,017 (các câu khác 0,029–0,033)"),
    ("Độ trễ truy vấn Qdrant (không tính encode)", "TB 3,7 ms · p95 5,7 ms (100 lượt)"),
    ("Qdrant sau nạp", "149 điểm · 148 MiB / 768 MiB"),
    ("hit@5 · MRR@10 · recall@20 · faithfulness", "Xem mục A, Truy xuất và đánh giá"),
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
    ("SSE qua Vercel / Railway", f"{NOT_RUN}: trial Railway hết hạn, chờ chọn nơi chạy preview"),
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

PLACEHOLDERS = [
    ("Pipeline train (LoRA rewriter)", "Phần 5",
     "Ảnh cần chụp: cell cấu hình (model nền, rank, lr, epoch), nvidia-smi, biểu đồ loss, bảng so không viết lại / prompt / LoRA."),
    ("Dashboard Grafana: A/B hai phiên bản", "Phần 2/3",
     "Grafana trong docker-compose đọc bảng log chat ở Postgres local; so hai phiên bản theo điểm giám khảo và độ trễ."),
    ("Dashboard Grafana: độ trễ", "Phần 2/3", "Độ trễ từng bước understand → retrieve → rerank → generate, thời gian tới chữ đầu (p50, p95)."),
    ("Dashboard Grafana: token", "Phần 2/3", "Token vào / ra mỗi lượt và theo ngày."),
    ("Dashboard Grafana: số lần gọi tool", "Phần 2/3", "Số lần gọi hàm SQL và truy xuất RAG mỗi lượt, theo ý định."),
]


def grid_table(doc, rows):
    table = doc.add_table(rows=0, cols=len(rows[0]))
    table.style = "Table Grid"
    for index, row in enumerate(rows):
        cells = table.add_row().cells
        for cell, value in zip(cells, row, strict=True):
            cell.text = value
            if index == 0:
                shade(cell, "EEF0FF")
    doc.add_paragraph()


def shade(cell, hex_fill):
    props = cell._tc.get_or_add_tcPr()
    fill = OxmlElement("w:shd")
    fill.set(qn("w:val"), "clear")
    fill.set(qn("w:fill"), hex_fill)
    props.append(fill)


def key_value_table(doc, rows, widths=(6.0, 10.5)):
    table = doc.add_table(rows=0, cols=2)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for key, value in rows:
        cells = table.add_row().cells
        cells[0].text, cells[1].text = key, value
        shade(cells[0], "EEF0FF")
        for cell, width in zip(cells, widths, strict=True):
            cell.width = Cm(width)
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    run.font.size = Pt(9.5)
    doc.add_paragraph()


LOG_FIELDS = (("ngayGio", "Ngày giờ"), ("lyDo", "Lý do"), ("truoc", "Số trước"), ("sau", "Số sau"), ("soMau", "Số mẫu"),
              ("duLieu", "Dữ liệu / tag"), ("thamSo", "Tham số"), ("commit", "Commit"), ("file", "File kết quả"),
              ("trangThai", "Trạng thái số liệu"), ("nhanXet", "Nhận xét"))
LOG_STAGES = ("Tiền xử lý", "Gán nhãn", "Truy xuất và đánh giá", "Training")
LOG_COLORS = {"Không hợp lệ": "F8D7DA", "Đo khi máy swap": "FFE8CC", "Tạm thời": "FFF4CC", "Chưa chạy": "E5E7EB"}


def change_log(doc):
    """Nhật ký thay đổi: bảng tóm tắt mỗi giai đoạn, rồi chi tiết từng thay đổi. Nguồn duy nhất là changeLog.json."""
    entries = json.loads((HERE / "changeLog.json").read_text(encoding="utf-8"))
    unknown = {entry["giaiDoan"] for entry in entries} - set(LOG_STAGES)
    if unknown:
        raise ValueError(f"giai đoạn lạ trong changeLog.json: {unknown}")
    doc.add_heading("A. Nhật ký thay đổi", 1)
    doc.add_paragraph("Màu ở cột Trạng thái: vàng = số tạm thời, cam = đo khi máy swap, đỏ = không hợp lệ, xám = chưa chạy. "
                      "\"không có số liệu\" nghĩa là không còn bằng chứng để ghi số.")
    for stage in LOG_STAGES:
        doc.add_heading(stage, 2)
        chosen = [entry for entry in entries if entry["giaiDoan"] == stage]
        table = doc.add_table(rows=0, cols=4)
        table.style, table.autofit = "Table Grid", False
        rows = [("Thay đổi", "Số trước", "Số sau", "Trạng thái")]
        rows += [(entry["thayDoi"], entry["truoc"], entry["sau"], entry["trangThai"]) for entry in chosen]
        for index, row in enumerate(rows):
            cells = table.add_row().cells
            for cell, value, width in zip(cells, row, (5.2, 4.3, 5.2, 2.3), strict=True):
                cell.text, cell.width = value, Cm(width)
                cell.paragraphs[0].runs[0].font.size = Pt(9)
            fill = "EEF0FF" if index == 0 else LOG_COLORS.get(row[3])
            for cell in cells if index == 0 else cells[3:]:
                if fill:
                    shade(cell, fill)
        doc.add_paragraph()
        for entry in chosen:
            doc.add_heading(entry["thayDoi"], 3)
            key_value_table(doc, [(label, entry[key]) for key, label in LOG_FIELDS], (4.0, 13.0))


def note_rows(note: dict) -> list[tuple[str, str]]:
    return [(field, note.get(field, NOT_RUN)) for field in NOTE_FIELDS]


def figure(doc, path: Path, caption: str, width_cm: float = 16.0):
    doc.add_picture(str(path), width=Cm(width_cm))
    paragraph = doc.add_paragraph(caption)
    paragraph.runs[0].italic = True
    paragraph.runs[0].font.size = Pt(9)


def build() -> Path:
    doc = Document()
    doc.styles["Normal"].font.name = "Arial"
    doc.styles["Normal"].font.size = Pt(11)
    for section in doc.sections:
        section.left_margin = section.right_margin = Cm(2.0)
    doc.add_heading("ScholarsGo · Chatbot RAG tư vấn học bổng — Minh chứng", 0)
    doc.add_paragraph("Số liệu đo thật, chép từ docs/evidence/*.md. Mục chưa chạy để khung, ghi rõ phần dự kiến.")

    change_log(doc)

    doc.add_heading("B. Sơ đồ", 1)
    for title, image, caption in DIAGRAMS:
        doc.add_heading(title, 2)
        figure(doc, HERE / "diagrams" / image, caption)

    doc.add_heading("C. Kiểm tra chất lượng dữ liệu", 1)
    doc.add_paragraph("Lần chạy 21/12/2026 19:54–20:15 giờ VN · laptop M2 · prepare.report.json + đếm trên file xuất. "
                      "Chỉ số tổng hợp, không có dữ liệu người dùng.")
    key_value_table(doc, QUALITY)

    doc.add_heading("D. Encode trên Colab và truy vấn thử", 1)
    for title, image, note in EVIDENCE:
        doc.add_heading(title, 2)
        figure(doc, HERE / "images" / image, title, 15.0)
        key_value_table(doc, note_rows(note), (4.5, 12.0))
    doc.add_heading("Kết quả 10 truy vấn thử (hybrid dense + sparse, RRF k = 60, chưa rerank)", 2)
    key_value_table(doc, SMOKE)

    doc.add_heading("E. Spike RAM / độ trễ trên laptop (T9)", 1)
    figure(doc, HERE / "diagrams" / "06-spikeTtft.png", "Độ trễ theo model, vẽ từ JSON thật của lần chạy (cột p50, gạch p95).")
    figure(doc, HERE / "diagrams" / "07-spikeRam.png", "RAM Ollama, Python và swap cả máy, lấy mẫu mỗi giây (CSV thật).")
    key_value_table(doc, note_rows(SPIKE_NOTE), (4.5, 12.0))
    grid_table(doc, SPIKE_TABLE)

    doc.add_heading("F. Nối thật (Phần 2, Đợt D) và chạy thử toàn luồng", 1)
    doc.add_paragraph("22/12/2026 · laptop M2 8 GB · chatbot feat/chatbotPart1, Express + FE feat/chatAiExpress. "
                      "Không ghi domain, host, khóa. Chi tiết: docs/evidence/2026-12-22-*.md.")
    key_value_table(doc, LIVE_CHECKS)
    doc.add_heading("Chạy thử 8 kịch bản trên laptop", 2)
    grid_table(doc, E2E_TABLE)
    for number, caption in E2E_IMAGES:
        figure(doc, HERE / "images" / f"2026-12-22-laptop-e2eChatLocal-{number}.png", caption, 14.0)
    doc.add_heading("Vì sao câu RAG chậm 15–50 s khi máy thiếu RAM", 2)
    doc.add_paragraph("Swap cả máy 10,2 → 12,0 GB trong lúc đo; encode + rerank tỉ lệ với lượng swap mỗi câu. "
                      "Groq chỉ 0,9–2,3 s, không có 429. Câu SQL luôn 1–3 s.")
    grid_table(doc, LATENCY_TABLE)

    doc.add_heading("G. Mục chưa chạy (khung)", 1)
    for title, part, guide in PLACEHOLDERS:
        doc.add_heading(title, 2)
        doc.add_paragraph(f"{NOT_RUN} — dự kiến {part}. {guide}")
        key_value_table(doc, note_rows({}), (4.5, 12.0))

    # Mẫu mặc định của python-docx thiếu w:zoom/@w:percent: thêm để file đúng schema OOXML
    for zoom in doc.settings.element.findall(qn("w:zoom")):
        zoom.set(qn("w:percent"), "100")
    doc.save(OUT)
    return OUT


if __name__ == "__main__":
    print(build())
