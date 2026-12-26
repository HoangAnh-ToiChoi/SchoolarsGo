"""summary.json → bảng Markdown (report.md). Mỗi số đi kèm số câu của nhóm."""


def percent(value: float | None) -> str:
    return "—" if value is None else f"{value * 100:.1f}%"


def number(value: float | None) -> str:
    return "—" if value is None else f"{value:.3f}"


def usd(value: float | None) -> str:
    return "—" if value is None else f"{value:.5f} USD"


def seconds(value: float | None) -> str:
    return "—" if value is None else f"{value / 1000:.1f} s"


def table(header: list[str], rows: list[list]) -> str:
    lines = [header, ["---"] * len(header), *rows]
    return "\n".join("| " + " | ".join(str(cell) for cell in line) + " |" for line in lines)


def never_scored(summary: dict, stage: str) -> str:
    """Câu không có trong mẫu số nào của mục này. Không nói ra thì tỷ lệ đẹp lên mà không ai biết."""
    (done, total), damaged = summary["progress"][stage], len(summary.get("quotaDamaged") or [])
    return f"Không đo được: {total - done} câu chưa chạy, {damaged} câu hỏng vì hết hạn mức LLM.\n\n"


def retrieval_section(tables: dict, note: str = "") -> str:
    rows = []
    for variant, data in tables.items():
        for name, row in [("tất cả", data["all"]), *data["byKind"].items()]:
            cells = [percent(row["hit5"]), number(row["mrr10"]), percent(row["recall5"])]
            rows.append([variant, name, row["n"], *cells])
    return note + table(["Cấu hình", "Loại câu", "Số câu", "hit@5", "MRR@10", "recall@5"], rows)


def answer_section(data: dict) -> str:
    rows = [
        [
            name, row["n"], row["errors"], row["notJudged"],
            row["claimsMissing"],
            f"{percent(row['faithfulness'])} (n={row['faithfulnessN']}, "
            f"không đo được {row['n'] - row['faithfulnessN']})",
            f"{percent(row['correctness'])} (n={row['correctnessN']})",
            f"{percent(row['factsOk'])} (n={row['factsN']})",
            percent(row["intentAccuracy"]),
        ]
        for name, row in [("tất cả", data["all"]), *data["byKind"].items()]
    ]  # fmt: skip
    head = [
        "Loại câu",
        "Số câu",
        "Lỗi",
        "Chưa chấm",
        "Thiếu khẳng định",
        "Faithfulness",
        "Độ đúng",
        "Đúng giá trị",
        "Đúng ý định",
    ]
    total, handled, wrong = data["refusalAll"], data["handledAll"], data["wrongRefusal"]
    label = "**Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn)"
    counts = [
        *((name, row, row["refused"]) for name, row in data["refusal"].items()),
        ("**Từ chối đúng, tổng**", total, total["refused"]),
        (label, handled, handled["handled"]),
        ("Từ chối nhầm câu có đáp án", wrong, wrong["refused"]),
    ]
    refusal = [[name, f"{count}/{row['n']}", row["notMeasured"]] for name, row, count in counts]
    note = (
        "Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, "
        "câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm."
    )
    head_refusal = ["Từ chối", "Số câu / đã chấm", "Không đo được"]
    return "\n\n".join([table(head, rows), note, table(head_refusal, refusal)])


def latency_section(data: dict) -> str:
    rows = [[name, r["n"], seconds(r["p50"]), seconds(r["p95"])] for name, r in data["parts"].items()]
    skipped = f"Không tính {data['excludedRateLimited']} lượt dính 429 và {data['errors']} lượt lỗi."
    return table(["Độ trễ", "Số lượt", "p50", "p95"], rows) + "\n\n" + skipped


def cost_section(data: dict) -> str:
    rows = [
        [name, row["model"], row["n"], row["noTokens"], row["tokensIn"], row["tokensOut"], usd(row["usd"])]
        for name, row in data["stages"].items()
    ]
    head = ["Bước", "Model", "Số câu gọi LLM", "Thiếu số token", "Token vào", "Token ra", "USD"]
    each = f"Trả lời một câu (hiểu câu hỏi + trả lời): trung bình {usd(data['perAnswerUsd'])}."
    total = f"Cả lượt, kể cả lần chạy lại và giám khảo: {usd(data['totalUsd'])}."
    return table(head, rows) + f"\n\n{each} {total} Giá Groq ngày {data['priceDate']}."


def render(name: str, summary: dict) -> str:
    progress = " · ".join(f"{stage} {done}/{total}" for stage, (done, total) in summary["progress"].items())
    parts = [f"# Kết quả eval: {name}", f"Tiến độ: {progress}. Cấu hình ở `config.json`."]
    if damaged := summary.get("quotaDamaged"):
        parts.append(
            f"**{len(damaged)} câu hỏng vì hết hạn mức LLM, không tính điểm, phải chạy lại:** {damaged}"
        )
    if summary["retrieval"]:
        missed = never_scored(summary, "retrieve")
        parts += ["## Truy xuất, mọi câu có học bổng đúng", retrieval_section(summary["retrieval"], missed)]
        parts += ["## Truy xuất, chỉ câu đi qua nhánh RAG", retrieval_section(summary["retrievalRag"])]
    if summary["answers"]["all"]["n"]:
        parts += ["## Câu trả lời", never_scored(summary, "generate") + answer_section(summary["answers"])]
        parts += ["## Độ trễ (ghép từ các bước)", latency_section(summary["latency"])]
    if summary.get("cost"):
        parts += ["## Chi phí LLM theo giá niêm yết", cost_section(summary["cost"])]
    return "\n\n".join(parts) + "\n"
