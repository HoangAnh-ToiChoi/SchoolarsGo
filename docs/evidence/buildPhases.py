"""Dựng một file .docx chi tiết cho mỗi phase vào phases/, từ changeLog.json, testRuns.json và ảnh minh chứng.

Chạy (trong docs/evidence/): uv run --with python-docx python buildPhases.py

Thêm thay đổi: một mục trong changeLog.json có "phase". Thêm lượt kiểm thử: một mục trong testRuns.json.
Mục tiêu, trạng thái và việc còn lại của phase sửa ở PHASES. Chỉ ghi số đã đo.
"""

import json

import buildReport as report

HERE = report.HERE
OUT = HERE / "phases"
INTRO = ("ScholarsGo · Chatbot RAG tư vấn học bổng. Mọi con số là số đã đo, kèm commit hoặc file kết quả. "
         "Mục chưa chạy ghi rõ là chưa chạy. Giờ Việt Nam.")
TEST_FIELDS = (("ngayGio", "Ngày giờ"), ("kiemThu", "Kiểm thử"), ("moiTruong", "Môi trường"), ("commit", "Commit"),
               ("ketQua", "Kết quả"), ("ghiChu", "Ghi chú"))


def data_evidence(doc):
    doc.add_heading("Dữ liệu qua từng bước", 2)
    report.grid_table(doc, report.PIPELINE, (4.4, 2.6, 2.8, 2.2, 5.0))
    doc.add_heading("Kiểm tra chất lượng dữ liệu", 2)
    report.key_value_table(doc, report.QUALITY)
    for title, image, caption in report.DIAGRAMS[1:4]:
        doc.add_heading(title.split(". ", 1)[1], 2)
        report.figure(doc, HERE / "diagrams" / image, caption)
    report.noted_figures(doc, report.EVIDENCE)
    doc.add_heading("Kết quả 10 truy vấn thử", 2)
    report.key_value_table(doc, report.SMOKE)
    doc.add_heading("Đo RAM và độ trễ của model chạy trên laptop", 2)
    report.spike(doc)


def connection_evidence(doc):
    for title, image, caption in (report.DIAGRAMS[0], report.DIAGRAMS[4]):
        doc.add_heading(title.split(". ", 1)[1], 2)
        report.figure(doc, HERE / "diagrams" / image, caption)
    doc.add_heading("Kiểm kết nối", 2)
    report.connection_checks(doc)
    report.slow_answers(doc)


def benchmark_evidence(doc):
    numbers = json.loads((HERE / "numbers.json").read_text(encoding="utf-8"))
    if numbers["test"]:
        report.test_section(doc, numbers["test"])
    report.details(doc, {**numbers, "test": None}, title="Số liệu dev chi tiết", level=2)


def programs_evidence(doc):
    doc.add_heading("Luồng xử lý", 2)
    report.grid_table(doc, [
        ("Lệnh", "Việc làm", "Chạy ở"),
        ("crawlPrograms", "Đọc link chính thức đã duyệt, lấy trang gốc và tối đa 5 trang cùng host", "Mac"),
        ("programsExtract", "Model mở trích chương trình học, mỗi giá trị kèm câu trích; code kiểm từng giá trị", "Groq hoặc Colab"),
        ("programsLoad", "Nạp vào bảng programs, dòng mới ở trạng thái chưa duyệt", "Mac"),
        ("programsReview", "Người duyệt xem giá trị cạnh câu trích, nhận hoặc loại", "Mac"),
        ("programsOf", "Tra thêm từ bảng này khi hỏi về ngành, học phí, chương trình", "Chatbot"),
    ], (3.6, 10.4, 3.0))
    doc.add_heading("Quy tắc và lý do", 2)
    report.grid_table(doc, [
        ("Quy tắc", "Lý do"),
        ("Bỏ form nộp đơn, trang tổng hợp, học bổng đã qua hạn hoặc không nhận người Việt", "Không trích từ nguồn chưa xác nhận"),
        ("Tôn trọng robots.txt; gặp 401, 403, 429 thì dừng cả host", "Không vượt chặn của trang trường"),
        ("Câu trích phải có nguyên văn và chứa đúng con số hoặc ngày", "Trống tốt hơn sai"),
        ("Bỏ học phí chỉ dành cho sinh viên bản xứ", "Người dùng là sinh viên quốc tế"),
        ("Trang đổi và giá trị khác thì duyệt lại; không đổi thì giữ quyết định cũ", "Tránh số liệu cũ và tránh duyệt lại vô ích"),
        ("Giá trị chưa duyệt: thẻ nguồn mở đầu bằng \"[Chưa kiểm chứng]\"", "Người dùng biết mức tin cậy"),
    ], (10.0, 7.0))
    doc.add_heading("Cột thêm ở migration 006", 2)
    report.key_value_table(doc, [
        ("tuition_period", "Học phí tính theo năm, học kỳ, toàn khóa, tín chỉ hay tháng"),
        ("gpa_scale", "Thang điểm của GPA; min_gpa được nới để chứa thang 100"),
        ("evidence", "Câu trích của từng giá trị, chỉ nằm ở máy"),
        ("page_sha256", "Mã băm nội dung trang, để biết trang có đổi"),
        ("rejected_at", "Dòng bị loại được giữ lại để lần nạp sau không đưa trở lại"),
    ])


def lora_evidence(doc):
    doc.add_heading("Dữ liệu huấn luyện đã làm sạch (trên máy, chưa đẩy lên fork công khai)", 2)
    report.key_value_table(doc, [
        ("Nguồn sinh", "Groq openai/gpt-oss-120b, 1.140 lần gọi, loại 410, chi phí 0,8215 USD"),
        ("Lọc trùng sau sinh (--clean-existing)", "782 → 779 mẫu sạch (loại 3 mẫu gần trùng bộ đo: lora0305, lora0345, lora0630)"),
        ("Chia tập (seed 20261224)", "679 train (sha256 4d41278aae4b…) · 100 holdout (sha256 c3cf8097329f…) · 0 giao nhau"),
        ("Kiểm tách biệt với 3 bộ đo", "0 mẫu thuộc 40 id học bổng câu nối tiếp devV2/testV2 · 0 mẫu Jaccard ≥ 0,7 với question & rewritten của goldset/devV2/testV2 (max 0,6667)"),
        ("Phân bố phong cách (779 mẫu)", "plain 315 · noAccent 230 · short 130 · pronoun 104 · 0 mẫu nghi vấn tự động"),
    ])
    doc.add_heading("Dry-run bộ đo ablateRewrite (3 câu followUp đầu của devV2: v027, v028, v029)", 2)
    report.grid_table(doc, [
        ("Bộ số", "Nhánh", "hit@5", "MRR@10", "Ghi chú"),
        ("full", "Không viết lại (none)", "1,000", "1,000", "Có queryEn + nhánh SQL của Groq gánh"),
        ("full", "Cách đang dùng (current, Groq)", "1,000", "1,000", "Lấy từ devV2Final2/understand.jsonl đã khóa"),
        ("full", "Local đóng thế nhánh 3 (llama3.2:3b, think=False)", "1,000", "0,778", "Kiểm luồng gọi Ollama trước khi có GGUF Qwen3.5"),
        ("full", "Local đóng thế nhánh 4 (llama3.2:3b, think=False)", "1,000", "0,778", "Kiểm luồng so sánh cặp paired / ci95 / McNemar"),
        ("textOnly", "Không viết lại (none)", "0,000", "0,000", "Chỉ encode câu nối tiếp mơ hồ trần: trượt 3/3"),
        ("textOnly", "Cách đang dùng (current, Groq)", "1,000", "1,000", "Chỉ encode rewrittenVi của Groq: trúng hạng 1 cả 3/3"),
        ("textOnly", "Local đóng thế nhánh 3 (temperature 0,3)", "0,667", "0,667", "Trượt câu không dấu v029"),
        ("textOnly", "Local đóng thế nhánh 4 (temperature 0,3)", "0,333", "0,333", "Xác nhận công thức hiệu hit@5 và 95% CI hợp lệ"),
    ], (2.2, 5.4, 1.8, 2.0, 5.6))
    doc.add_heading("Khung ghi nhận lượt huấn luyện trên Colab (điền sau mỗi lượt chạy)", 2)
    report.key_value_table(doc, [(field, report.NOT_RUN) for field in report.NOTE_FIELDS])


def handbook_evidence(doc):
    doc.add_heading("Danh sách bài", 2)
    report.grid_table(doc, [
        ("Bài", "Nội dung", "Người dùng duyệt"),
        ("visa", "Visa du học", "23/12 04:09"), ("ielts", "IELTS cho hồ sơ học bổng", "23/12 04:09"),
        ("hoSo", "Chuẩn bị hồ sơ", "23/12 04:09"), ("baiLuan", "Viết bài luận", "23/12 04:09"),
        ("thuGioiThieu", "Thư giới thiệu", "23/12 04:09"), ("gpa", "Quy đổi GPA", "23/12 04:20"),
        ("taiChinh", "Chứng minh tài chính", "23/12 04:20"), ("lichChuanBi", "Lịch chuẩn bị 12 tháng", "23/12 04:20"),
        ("luaDao", "Nhận biết lừa đảo", "23/12 04:20"), ("phongVan", "Phỏng vấn", "23/12 04:20"),
    ], (3.6, 9.0, 4.4))


def expansion_evidence(doc):
    doc.add_heading("Nguồn đã thu thập, chốt đêm 23/12", 2)
    report.grid_table(doc, [
        ("Nguồn", "Bản ghi", "Có hạn từ 23/12/2026", "Ghi chú"),
        ("Chính phủ, hiệp định", "48", "13", "Một phần từ bản đăng lại và báo vì trang gốc chặn đọc máy"),
        ("Erasmus Mundus", "132 / 200", "97", "Đã trích và kiểm. 16 chương trình khác không có học bổng kỳ 2027 hoặc không tuyển, 52 chưa kết luận"),
        ("DAAD", "26", "3", "Trang DAAD ngừng từ 17/12 nên lấy từ trang trường"),
        ("Trường đại học", "101", "27", "66 trang không ghi ngày hạn cụ thể hoặc không ghi năm"),
        ("Nhật Bản (ngoài MEXT)", "73", "7", "Quỹ, địa phương, JASSO; 4 học bổng dành cho sinh viên đang học ở Việt Nam"),
    ], (3.6, 2.6, 3.0, 7.8))
    doc.add_paragraph("Số hạn trong bảng là giá trị thu thập, chưa phải giá trị đã duyệt. Bản v2 chỉ nhận 163 học bổng có hạn nộp.")
    doc.add_heading("Từ nguồn thu thập tới bản v2", 2)
    report.grid_table(doc, [
        ("Bước", "Số học bổng"),
        ("Bản ghi thu thập", "380"),
        ("Tải được trang gốc và đã trích", "347"),
        ("Không tải được: bị chặn, robots.txt không cho phép, trang quá lớn hoặc lỗi", "33"),
        ("Chờ người duyệt nên chưa đưa vào", "83"),
        ("Trong bảng v2, gồm cả học bổng cũ", "366"),
        ("Còn mở, có trong chỉ mục v2", "315 (239 mới)"),
        ("Có hạn nộp trong chỉ mục v2", "163"),
    ], (12.0, 5.0))
    doc.add_heading("Các bước trước khi vào chatbot", 2)
    report.grid_table(doc, [
        ("Bước", "Điều kiện qua"),
        ("Máy tự tải trang chính thức", "robots.txt cho phép, trang có nhắc tên học bổng"),
        ("Trích hai lượt độc lập", "Hai lượt cùng giá trị, câu trích có nguyên văn trên trang"),
        ("So với bản thu thập", "Hạn nộp phải khớp, khác thì chờ người duyệt"),
        ("Chuẩn hóa, gộp trùng, gắn metadata", "0 bản lỗi định dạng, 0 bản trùng"),
        ("Dựng chỉ mục v2 riêng, so với v1 trên bộ dev", "Không thấp hơn v1"),
    ], (7.0, 10.0))


def operation_evidence(doc):
    doc.add_heading("Những gì được theo dõi", 2)
    report.grid_table(doc, [
        ("Mục", "Lưu ở", "Ghi chú"),
        ("Độ trễ từng bước, tới chữ đầu", "turn_metrics", "Không có nội dung câu hỏi hay mã người dùng"),
        ("Token và chi phí USD mỗi lượt", "turn_metrics.cost_usd", "Tính từ một bảng giá duy nhất"),
        ("Kết quả mỗi lượt: trả lời, từ chối, lỗi", "turn_metrics.outcome", "Để biết tỷ lệ câu trượt"),
        ("Câu hỏi trượt", "question_samples", "Chỉ khi người dùng đồng ý, đã che thông tin cá nhân, giữ 90 ngày"),
        ("Mỗi lần cập nhật chỉ mục", "index_runs", "Lệnh refresh; lịch định kỳ chưa bật"),
    ], (5.6, 4.4, 7.0))


# (file, tiêu đề, mục tiêu, trạng thái, kết quả chính, việc còn lại, phần minh chứng)
PHASES = {
    "phan1DuLieu": (
        "Phần 1: Dữ liệu và chỉ mục", "Đưa học bổng đang mở từ hệ thống vào chỉ mục tìm kiếm của chatbot.", "Xong",
        "111 bản ghi thô → 80 học bổng đang mở, 136 đoạn trong chỉ mục (kho giữ thêm học bổng đã đóng, tổng 102).",
        ["Dữ liệu gốc thiếu nhiều cột: điều kiện, hồ sơ, quyền lợi trống 111/111. Xử lý ở Đợt 1."], data_evidence),
    "phan2KetNoi": (
        "Phần 2: Kết nối chatbot với trang web", "Người dùng chat trên web, câu trả lời chạy từng chữ và có nguồn.",
        "Xong trên laptop, chưa kiểm bản preview", "8/8 kịch bản toàn luồng đạt.",
        ["Deploy bản preview và thử SSE sau khi đăng nhập, chờ người dùng.",
         "Thêm ô đồng ý vào hồ sơ trên Supabase, chờ người dùng đồng ý."], connection_evidence),
    "phan3Benchmark": (
        "Phần 3: Đo chất lượng", "Chứng minh bằng số rằng phần AI tốt hơn cách làm theo luật.", "Xong",
        "Bộ test 96 câu đạt 6/6 ngưỡng: hit@5 97,6%, độ đúng 89,1%, có nguồn 98,3%. Đúng hoàn toàn 78/96, chat cũ 8/96.",
        ["Bộ test đã dùng một lần, không dùng để chỉnh nữa.",
         "Bộ câu đo phiên bản 2 đã soạn: 150 câu chạy một lần, 50 câu để chỉnh; chờ chủ dự án duyệt rồi khóa.",
         "Tiêu chí phiên bản 2: 8 cổng bắt buộc, chủ dự án duyệt 23/12 10:26; chủ dự án tự chấm 200 câu; hạn xong 28/12/2026."], benchmark_evidence),
    "phan4ChuongTrinhHoc": (
        "Phần 4: Chương trình học", "Trả lời câu hỏi về ngành, học phí, điều kiện của chương trình ở trường.",
        "Đã nạp vào bản v2, chờ bật v2", "Trích 112 chương trình từ 64 trang, 0,091 USD. Sau bộ lọc còn 100 dòng, 99 dòng được dùng. Mẫu kiểm cuối đúng 19/20.",
        ["Người dùng duyệt các dòng chương trình; dòng chưa duyệt hiện nhãn \"Chưa kiểm chứng\".",
         "Đo câu trả lời về chương trình học trong bộ câu hỏi mới.",
         "Trang dựng bằng JavaScript, file PDF và link sang host khác hiện bị bỏ qua."], programs_evidence),
    "phan5Lora": (
        "Phần 5: Huấn luyện LoRA viết lại câu hỏi", "Hiểu câu hỏi nối tiếp tốt hơn bằng một model nhỏ tự huấn luyện.",
        "Đã làm sạch dữ liệu (679 train + 100 holdout), sửa lỗi code/notebook và dry-run bộ đo; chờ train trên Colab",
        "782 → 779 mẫu sạch (loại 3 mẫu gần trùng bộ đo; 679 train + 100 holdout; max Jaccard 0,6667 < 0,7). Dry-run ablateRewrite 3 câu devV2 xác nhận metric full và textOnly hợp lệ (textOnly: none 0/3, Groq 3/3).",
        ["Đẩy loraTrain.json và loraHoldout.json lên kho Hugging Face riêng tư Kundzai/scholarsgoRewriteLora (không đẩy lên fork công khai).",
         "Ghim commit SHA cho PROMPT_REF, chạy loraRewriteTrain.ipynb trên Colab GPU T4, chụp đủ ảnh minh chứng kèm ghi chú và xuất GGUF q4_k_m.",
         "Nạp GGUF vào Ollama trên Mac, đo RAM cùng bge-m3, rồi chạy ablateRewrite.py trên devV2 (10 câu nối tiếp) và testV2 (30 câu nối tiếp, baseline 26/30) với --from-understand đã khóa."], lora_evidence),
    "dot1LamSach": (
        "Đợt 1: Làm sâu 80 học bổng đang mở", "Bổ sung hạn nộp, điều kiện, số tiền, link nộp đơn có câu trích làm chứng.",
        "Máy làm xong, chờ người dùng xem bảng duyệt",
        "75/80 học bổng đã trích; máy tự duyệt 143 giá trị, 383 gợi ý chờ. Nhóm kiểm chứng đúng 87%, hạn nộp 6/6.",
        ["Phần còn lại của bảng duyệt 201 dòng đã gộp vào bộ gán nhãn ganNhan-20261223 (194/201 dòng).",
         "5 học bổng bị trang nguồn chặn, 36 học bổng không lấy được trang chính thức.",
         "Chưa có điểm đúng đo trên học bổng mới với bản trích lần 3."], report.extraction),
    "dot2CamNang": (
        "Đợt 2: Cẩm nang du học", "Trả lời câu hỏi chung về visa, IELTS, hồ sơ, tài chính, phỏng vấn.",
        "Đã nạp vào chỉ mục v2, chờ bật v2", "10 bài, 105 đoạn, người dùng đã duyệt cả 10.",
        ["Đo câu hỏi cẩm nang trong bộ câu hỏi mới.", "Bổ sung số liệu Fulbright khi mở được trang."], handbook_evidence),
    "dot3MoRong": (
        "Đợt 3: Mở rộng nguồn học bổng", "Tăng từ 80 học bổng lên ít nhất 250 chương trình từ danh mục chính thức.",
        "Máy làm xong lượt đêm 23/12, chờ người dùng kiểm hạn nộp",
        "380 bản ghi thu thập, 347 tải được trang gốc; 315 học bổng còn mở trong bản v2 (v1 có 80). Chưa bật v2: trên 47 câu dev, bản v2 có 215 học bổng đúng hoàn toàn 32 câu, v1 đúng 42 câu; bản mới chưa chấm.",
        ["Người dùng làm trang 01–07 của bộ gán nhãn ganNhan-20261223: 131 hạn nộp máy tự duyệt, 93 dòng học bổng mới đang chờ.",
         "Lấy hạn tuyển sinh của trường và tách với hạn học bổng (lát 1 của SPEC phiên bản 2).",
         "Soạn bộ câu hỏi theo dữ liệu v2, đo lại rồi mới bật.",
         "52 chương trình Erasmus Mundus chưa kết luận, phần DAAD chính và một số trường chưa thu thập."], expansion_evidence),
    "vanHanh": (
        "Vận hành: độ trễ, chi phí, câu trượt, cập nhật chỉ mục", "Biết chatbot chậm, tốn hay trượt ở đâu khi chạy thật.",
        "Đang chạy trên máy, chưa bật lịch",
        "Chatbot trên máy đã ghi độ trễ, chi phí và kết quả từng lượt.",
        ["Câu hỏi trượt chưa được lưu vì Express chưa gửi lựa chọn đồng ý (lát 3 của SPEC phiên bản 2).", "Chụp bảng Grafana.", "Bật lịch cập nhật 03:30, chờ người dùng đồng ý."],
        operation_evidence),
}


def build(name: str, entries: list[dict], runs: list[dict]):
    title, goal, state, result, remaining, evidence = PHASES[name]
    doc = report.new_document(title, INTRO)
    doc.add_heading("1. Tóm tắt", 1)
    report.key_value_table(doc, [("Mục tiêu", goal), ("Trạng thái", state), ("Kết quả chính", result)])

    doc.add_heading("2. Nhật ký thay đổi", 1)
    report.change_tables(doc, [entry for entry in entries if entry["phase"] == name])

    doc.add_heading("3. Kiểm thử", 1)
    chosen = [run for run in runs if run["phase"] == name]
    if chosen:
        rows = [tuple(label for _, label in TEST_FIELDS)]
        rows += [tuple(run[key] or "—" for key, _ in TEST_FIELDS) for run in chosen]
        report.grid_table(doc, rows, (2.6, 3.6, 2.8, 2.0, 3.0, 3.0))
    else:
        doc.add_paragraph("Chưa có lượt kiểm thử.")

    doc.add_heading("4. Số liệu và minh chứng", 1)
    evidence(doc)

    doc.add_heading("5. Giới hạn và việc còn lại", 1)
    for item in remaining:
        doc.add_paragraph(item, style="List Bullet")
    return report.save(doc, OUT / f"{name}.docx")


def main():
    entries = report.read_log()
    runs = json.loads((HERE / "testRuns.json").read_text(encoding="utf-8"))
    unknown = {row.get("phase") for row in (*entries, *runs)} - PHASES.keys()
    if unknown:
        raise ValueError(f"phase thiếu hoặc lạ: {unknown}")
    for name in PHASES:
        print(build(name, entries, runs))


if __name__ == "__main__":
    main()
