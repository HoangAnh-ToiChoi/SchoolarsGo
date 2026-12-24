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


LORA_COLAB_COMMON = {
    "Notebook / commit": "chatbot/notebooks/loraRewriteTrain.ipynb · feat/loraRewrite d32ff23c (prompt ghim ở 28830456)",
    "GPU / runtime": "Google Colab Tesla T4 (15.360 MiB VRAM), Python 3.13, Unsloth 2026.12.16, Torch 2.14.1+cu130",
    "Model / revision": "unsloth/Qwen3.5-2B @ fffbc0d8711cf87df6d1f97938c5e50ef94aadc7",
    "Snapshot dữ liệu": (
        "HF riêng tư Kundzai/scholarsgoRewriteLora @ c275814b3902 "
        "(679 train sha256 4d41278aae4b…, 100 holdout sha256 c3cf8097329f…)"
    ),
    "Tham số chính": (
        "LoRA r=16, alpha=16, dropout=0, target=[q,k,v,o,gate,up,down]_proj (10,91M / 2,22B = 0,49%) · "
        "3 epoch (255 step) · batch 2×4=8 · lr 2e-4 linear · warmup 10 · adamw_8bit · seq 2048 · seed 3407"
    ),
}

LORA_FIGURES = [
    (
        "Khung 1 — Kiểm tra GPU Tesla T4 và cài đặt Unsloth trước khi huấn luyện",
        "2026-12-25-colab-loraTrain-01-gpu.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 ~00:36 giờ VN",
            "Việc đang chạy": "Cài đặt Unsloth và kiểm tra phần cứng GPU bằng nvidia-smi (Cell 1)",
            "Số liệu": "Tesla T4, tổng VRAM 15.360 MiB, đang dùng 0 MiB trước khi nạp model",
            "Thời gian chạy": "~90 s (cài gói)",
            "Nhận xét": "Phiên GPU sạch mới mở theo đúng mã commit d32ff23c; HF_TOKEN đọc từ Colab Secrets (ẩn hoàn toàn).",
        },
    ),
    (
        "Khung 2 — Tải 679 mẫu train + 100 mẫu holdout và gắn adapter LoRA lên Qwen3.5-2B",
        "2026-12-25-colab-loraTrain-02-model.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 ~00:39 giờ VN",
            "Việc đang chạy": "Tải dữ liệu từ kho HF riêng tư và khởi tạo FastLanguageModel + PEFT LoRA (Cell 3 & 4)",
            "Số liệu": "679 câu train, 100 câu holdout · bf16 supported: False · 10.911.744 tham số huấn luyện (0,49%)",
            "Thời gian chạy": "~65 s (tải trọng số gốc)",
            "Nhận xét": "Ghi nhận chính xác mã revision fffbc0d8711cf87df6d1f97938c5e50ef94aadc7; T4 không có bf16 nên Unsloth tự chuyển sang float32 training an toàn.",
        },
    ),
    (
        "Khung 3 — Ghim cứng prompt huấn luyện (PROMPT_REF=28830456) và áp ChatML enable_thinking=False",
        "2026-12-25-colab-loraTrain-03-prompt.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 ~00:41 giờ VN",
            "Việc đang chạy": "Tải chatbot/llm/rewrite_prompt.py theo commit SHA cố định và tiền xử lý Dataset (Cell 5)",
            "Số liệu": "PROMPT_REF: 28830456 · sha256: 0fb57d9c3e934544 · 679 mẫu train_ds, 100 mẫu eval_ds",
            "Thời gian chạy": "< 2 s",
            "Nhận xét": "Bảo đảm 100% đồng nhất định dạng prompt và tắt suy luận dài (enable_thinking=False) giữa lúc train và lúc đo ablateRewrite.",
        },
    ),
    (
        "Khung 4 — Giữa quá trình huấn luyện SFTTrainer (xong Epoch 1/3, đang chạy step 88/255)",
        "2026-12-25-colab-loraTrain-04a-epoch1.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 00:51 giờ VN",
            "Việc đang chạy": "Huấn luyện SFTTrainer viết lại câu hỏi nối tiếp tiếng Việt — mốc qua Epoch 1 (Cell 6)",
            "Số liệu": "Step 88/255 (0,45 it/s) · Epoch 1: Training Loss = 0,374095, Validation Loss = 0,343580",
            "Thời gian chạy": "03:11 đã chạy (còn ~06:12)",
            "Nhận xét": "Tokenize 679 mẫu train và 100 mẫu holdout đạt 100%, padding-free bật tự động, tiết kiệm VRAM bằng gradient checkpointing Unsloth.",
        },
    ),
    (
        "Khung 5 — Hoàn tất 3 Epoch (255/255 step): bảng hội tụ Training/Validation Loss và eval_loss cuối",
        "2026-12-25-colab-loraTrain-04-loss.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 ~00:56 giờ VN",
            "Việc đang chạy": "Kết thúc SFTTrainer.train() 3 epoch và chạy trainer.evaluate() trên 100 câu holdout (Cell 6)",
            "Số liệu": (
                "Epoch 1: 0,374095 / 0,343580 → Epoch 2: 0,244648 / 0,277641 → Epoch 3: 0,223962 / 0,262228 · "
                "TB train_loss = 0,395866 · eval_loss = 0,262228"
            ),
            "Thời gian chạy": "579,69 s train (9m40s, 3,514 mẫu/s) + 9 s evaluate",
            "Nhận xét": "Validation loss giảm đều qua cả 3 epoch (0,3436 → 0,2776 → 0,2622) song hành với training loss, không bị quá khớp (overfitting).",
        },
    ),
    (
        "Khung 6 — Kiểm tra sinh thực tế trên 15 câu đầu của tập holdout (model chưa từng thấy lúc train)",
        "2026-12-25-colab-loraTrain-05-holdout.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 01:20 giờ VN",
            "Việc đang chạy": "Suy luận greedy (do_sample=False, max_new_tokens=120) trên 15 câu holdout đầu (Cell 7)",
            "Số liệu": "12/15 câu sinh đúng hoàn toàn tên học bổng và ý hỏi (80,0%)",
            "Thời gian chạy": "26 s (15 câu)",
            "Nhận xét": "Khử đại từ (\"cái đó\", \"học bổng thứ hai\") và phục hồi tiếng Việt không dấu (\"hoc bong nay can bao nhieu tien\" → \"Học bổng Erasmus Mundus WAVES_Plus cần bao nhiêu tiền?\") rất mượt.",
        },
    ),
    (
        "Khung 7 — Gộp trọng số LoRA 16-bit và biên dịch sang định dạng GGUF lượng tử hóa q4_k_m",
        "2026-12-25-colab-loraTrain-06a-ggufConvert.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 ~01:33 giờ VN",
            "Việc đang chạy": "model.save_pretrained_gguf(..., quantization_method='q4_k_m') bằng Unsloth + llama.cpp (Cell 8)",
            "Số liệu": "Merge 16-bit xong 100% (53 s) → xuất Qwen3.5-2B.F16.gguf → lượng tử hóa Qwen3.5-2B.Q4_K_M.gguf thành công",
            "Thời gian chạy": "~7 phút",
            "Nhận xét": "Tự động dọn file F16 tạm, giữ bản Q4_K_M vừa khít ngân sách RAM của laptop 8 GB.",
        },
    ),
    (
        "Khung 8 — Tải thành công file Qwen3.5-2B.Q4_K_M.gguf (1,32 GB) lên kho Hugging Face riêng tư",
        "2026-12-25-colab-loraTrain-06b-ggufUpload.png",
        {
            **LORA_COLAB_COMMON,
            "Ngày giờ": "25/12/2026 01:36 giờ VN",
            "Việc đang chạy": "HfApi().upload_file đẩy bản q4_k_m lên kho dataset HF riêng tư (Cell 8)",
            "Số liệu": "1,32 GB (100%, 59,0 MB/s) → Kundzai/scholarsgoRewriteLora/gguf/Qwen3.5-2B.Q4_K_M.gguf",
            "Thời gian chạy": "17 s",
            "Nhận xét": "Hoàn tất toàn bộ pipeline Colab không lộ khóa và không đẩy bất kỳ file dữ liệu/trọng số nào lên fork công khai.",
        },
    ),
]


def lora_evidence(doc):
    doc.add_heading("4.1 Dữ liệu huấn luyện đã làm sạch (trên máy & kho HF riêng tư)", 2)
    report.key_value_table(doc, [
        ("Nguồn sinh", "Groq openai/gpt-oss-120b, 1.140 lần gọi, loại 410, chi phí 0,8215 USD"),
        ("Lọc trùng sau sinh (--clean-existing)", "782 → 779 mẫu sạch (loại 3 mẫu gần trùng bộ đo: lora0305, lora0345, lora0630)"),
        ("Chia tập (seed 20261224)", "679 train (sha256 4d41278aae4b…) · 100 holdout (sha256 c3cf8097329f…) · 0 giao nhau"),
        ("Kiểm tách biệt với 3 bộ đo", "0 mẫu thuộc 40 id học bổng câu nối tiếp devV2/testV2 · 0 mẫu Jaccard ≥ 0,7 với question & rewritten của goldset/devV2/testV2 (max 0,6667)"),
        ("Phân bố phong cách (779 mẫu)", "plain 315 · noAccent 230 · short 130 · pronoun 104 · 0 mẫu nghi vấn tự động"),
    ])

    doc.add_heading("4.2 Thông số và hội tụ Loss của lượt huấn luyện Colab Tesla T4", 2)
    report.key_value_table(doc, [
        ("Thời điểm chạy", "25/12/2026 00:34–01:37 giờ VN"),
        ("Notebook & commit", "chatbot/notebooks/loraRewriteTrain.ipynb · commit d32ff23c · PROMPT_REF 28830456 (sha256 0fb57d9c3e934544)"),
        ("Phần cứng & thư viện", "Google Colab Tesla T4 (15.360 MiB VRAM), Unsloth 2026.12.16, Transformers 5.18.0, Torch 2.14.1+cu130"),
        ("Model nền & revision", "unsloth/Qwen3.5-2B @ fffbc0d8711cf87df6d1f97938c5e50ef94aadc7"),
        ("Cấu hình LoRA", "r = 16, lora_alpha = 16, lora_dropout = 0, target_modules = q/k/v/o/gate/up/down_proj → 10.911.744 / 2.224.153.408 tham số (0,49%)"),
        ("Siêu tham số SFT", "3 epoch (255 step), batch 2 × grad_accum 4 = 8, lr = 2e-4 (linear, warmup 10), weight_decay = 0,01, adamw_8bit, float32, seq_len = 2048, seed = 3407"),
        ("Thời gian huấn luyện", "579,69 giây (9 phút 40 giây, 3,514 mẫu/giây) + 9 giây evaluate + 26 giây sinh 15 mẫu holdout + ~7 phút xuất & đẩy GGUF"),
        ("Loss theo từng Epoch", "Epoch 1: train 0,374095 / val 0,343580 → Epoch 2: train 0,244648 / val 0,277641 → Epoch 3: train 0,223962 / val 0,262228"),
        ("Tổng kết Loss & Holdout", "TB toàn lượt training_loss = 0,395866 · eval_loss (100 câu holdout) = 0,262228 · Đọc tay 15 câu holdout đầu: 12/15 đúng hoàn toàn"),
        ("File GGUF xuất ra", "Qwen3.5-2B.Q4_K_M.gguf (1,32 GB trên HF; nạp Ollama Mac: qwen3.5-2b-rewrite-lora:q4_k_m, id 13e943b8e626, chiếm 1,4 GB GPU)"),
    ])

    doc.add_heading("4.3 Kết quả đo truy xuất T10 bốn nhánh trên devV2 (n=10) và testV2 đã khóa (n=30)", 2)
    doc.add_paragraph(
        "Mọi nhánh dùng chung kết quả hiểu câu hỏi đã khóa ở devV2Final2/understand.jsonl và testV2Final/understand.jsonl "
        "(giữ cố định intent, filters, queryEn và baseline 10/10 trên devV2, 26/30 trên testV2). "
        "Bộ textOnly chỉ encode đúng câu rewrittenVi (bỏ lọc, bỏ SQL, bỏ RRF với queryEn) nên là thước đo trực tiếp của T10; "
        "bộ full chạy trọn pipeline truy xuất thật của chatbot."
    )
    report.grid_table(doc, [
        ("Tập đo", "Góc đo", "Nhánh", "hit@5", "MRR@10", "So với LoRA (hiệu hit@5 · 95% CI · p)"),
        ("devV2 (n=10)", "textOnly", "1. Không viết lại (none)", "0,100 (1/10)", "0,025", "LoRA +0,800 · [+0,500; +1,000] · p=0,0078"),
        ("devV2 (n=10)", "textOnly", "2. Cách đang dùng (Groq)", "1,000 (10/10)", "1,000", "LoRA -0,100 · [-0,300; +0,000] · p=1,00"),
        ("devV2 (n=10)", "textOnly", "3. Qwen3.5 2B chưa fine-tune", "0,700 (7/10)", "0,700", "LoRA +0,200 · [-0,200; +0,600] · p=0,625"),
        ("devV2 (n=10)", "textOnly", "4. Qwen3.5 2B có LoRA", "0,900 (9/10)", "0,900", "— (nhánh đối chiếu)"),
        ("devV2 (n=10)", "full", "1. Không viết lại (none)", "0,900 (9/10)", "0,850", "LoRA +0,100 · [+0,000; +0,300] · p=1,00"),
        ("devV2 (n=10)", "full", "2. Cách đang dùng (Groq)", "1,000 (10/10)", "1,000", "LoRA +0,000 · [+0,000; +0,000] · p=1,00"),
        ("devV2 (n=10)", "full", "3. Qwen3.5 2B chưa fine-tune", "0,900 (9/10)", "0,850", "LoRA +0,100 · [+0,000; +0,300] · p=1,00"),
        ("devV2 (n=10)", "full", "4. Qwen3.5 2B có LoRA", "1,000 (10/10)", "1,000", "— (ngang tuyệt đối Groq 10/10)"),
        ("testV2 (n=30)", "textOnly", "1. Không viết lại (none)", "0,067 (2/30)", "0,018", "LoRA +0,767 · [+0,600; +0,900] · p=2,38e-7"),
        ("testV2 (n=30)", "textOnly", "2. Cách đang dùng (Groq)", "0,867 (26/30)", "0,838", "LoRA -0,033 · [-0,167; +0,100] · p=1,00"),
        ("testV2 (n=30)", "textOnly", "3. Qwen3.5 2B chưa fine-tune", "0,800 (24/30)", "0,702", "LoRA +0,033 · [-0,133; +0,200] (MRR +0,115)"),
        ("testV2 (n=30)", "textOnly", "4. Qwen3.5 2B có LoRA", "0,833 (25/30)", "0,817", "— (MRR@10 tiệm cận sát Groq 0,838)"),
        ("testV2 (n=30)", "full", "1. Không viết lại (none)", "0,733 (22/30)", "0,658", "LoRA +0,133 · [+0,033; +0,267] · p=0,125"),
        ("testV2 (n=30)", "full", "2. Cách đang dùng (Groq)", "0,867 (26/30)", "0,833", "LoRA +0,000 · [+0,000; +0,000] · p=1,00"),
        ("testV2 (n=30)", "full", "3. Qwen3.5 2B chưa fine-tune", "0,900 (27/30)", "0,900", "LoRA -0,033 · [-0,100; +0,000] · p=1,00"),
        ("testV2 (n=30)", "full", "4. Qwen3.5 2B có LoRA", "0,867 (26/30)", "0,833", "— (bằng đúng baseline khóa 26/30)"),
    ], (2.2, 1.7, 3.8, 2.1, 1.6, 5.6))

    doc.add_heading("4.4 Ảnh chụp minh chứng từng khung huấn luyện trên Google Colab", 2)
    report.noted_figures(doc, LORA_FIGURES)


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
    doc.add_heading("Bốn dashboard Grafana", 2)
    report.grafana(doc)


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
        "Xong — đạt tiêu chí T10 học thuật; giữ Groq khi vận hành thật trên Mac 8 GB theo đúng mục 4.6 SPEC",
        (
            "Train Qwen3.5-2B LoRA (0,49% tham số) trên 679 câu sạch (0 trùng bộ đo, 100 holdout): "
            "val_loss giảm đều 0,3436 → 0,2776 → 0,2622 (579,7 s trên T4). "
            "Trên 30 câu nối tiếp testV2 (textOnly): LoRA đạt hit@5 = 0,833 (25/30), MRR@10 = 0,817 — "
            "thắng không viết lại +0,767 (95% CI [+0,600; +0,900], p=2,38e-7) và nâng MRR@10 thêm +0,115 so với Qwen3.5-2B gốc (0,702); "
            "ở bộ full đạt 26/30 (0,867) ngang bằng Groq."
        ),
        [
            "Với n = 30 câu nối tiếp trên testV2, chênh lệch 1 câu (0,033) giữa LoRA, Qwen3.5-2B gốc và Groq nằm trong biên dao động phép đo (95% CI phủ 0), đúng như dự báo ở mục 4.6 SPEC.",
            "Quyết định vận hành theo mục 4.6 SPEC: giữ cách đang dùng trên Groq trong đường serve live ở cổng 8002 (hit@5 full của LoRA bằng đúng Groq 26/30, bước understand vẫn cần gọi Groq để lấy intent/filters/queryEn, và nạp đồng thời Ollama 1,4 GB + bge-m3 2,3 GB trên Mac 8 GB dễ gây swap); giữ toàn bộ adapter, GGUF, script đo và báo cáo T10 làm minh chứng fine-tune của đồ án.",
        ], lora_evidence),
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
        ["Câu hỏi trượt chưa được lưu vì Express chưa gửi lựa chọn đồng ý (lát 3 của SPEC phiên bản 2).", "Bật Grafana trên máy Mac: hiện mới chạy và chụp trên máy chủ cloud.", "Bật lịch cập nhật 03:30, chờ người dùng đồng ý."],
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
