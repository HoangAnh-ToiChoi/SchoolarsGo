"""Dựng biên bản thay đổi và số liệu minh chứng của chatbot phiên bản 2 (một file .docx).

    uv run --with python-docx python buildMinutes.py <thư mục chatbot/eval của nhánh feat/chatbotV2>

Số đo đọc thẳng từ file kết quả trong eval/results; lượt nào chưa có file thì ghi "Chưa chạy". Phần chữ không
đọc được từ file (tiêu chí, kiểm thử độc lập, việc còn lại) ghi ở minutes.json cạnh file này.
"""

import json
import sys
from pathlib import Path

import buildReport as report

HERE = Path(__file__).resolve().parent
OUT = HERE / "phases" / "bienBanChatbotV2.docx"
NOT_RUN = "Chưa chạy"
# Lượt đo 50 câu dev trên dữ liệu v2, theo thứ tự thời gian: (thư mục, tên gọi, bản code)
DEV_RUNS = (
    ("devV2GuardV1", "Dữ liệu v1 (111 học bổng)"),
    ("devV2GuardV2", "Dữ liệu v2, lượt đầu"),
    ("devV2FixA", "Sửa lần 1"),
    ("devV2FixB", "Sửa lần 2"),
    ("devV2FixC", "Sửa lần 3"),
    ("devV2Final", "Sau khi sửa hạn nộp"),
    ("devV2Final2", "Bản khóa"),
)
LOCKED_RUN = "devV2Final2"
CAUSES = ("viết lại câu hỏi", "tìm tài liệu", "viết câu trả lời", "lỗi hạ tầng")
KINDS = {
    "oneFact": "Hỏi một dữ kiện", "stillOpen": "Còn nộp được không", "listQuery": "Tìm danh sách",
    "followUp": "Câu nối tiếp", "compare": "So sánh", "handbook": "Cẩm nang", "noAnswer": "Không có đáp án",
}  # fmt: skip
# Nhật ký từ lúc bắt đầu lát 2 của phiên bản 2
V2_SINCE = "23/12/2026 23:05"


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def percent(value: float | None) -> str:
    return "—" if value is None else f"{value * 100:.1f}%".replace(".", ",")


def seconds(ms: float) -> str:
    return f"{ms / 1000:.1f}".replace(".", ",")


def marks(summary: dict) -> tuple[int, int, int]:
    """Số câu đúng, đúng một phần, sai theo giám khảo AI. Câu mẫu có sẵn chấm bằng luật."""
    scores = [row["correctness"] for row in summary["answerRows"] if row["correctness"] is not None]
    return scores.count(1.0), scores.count(0.5), scores.count(0.0)


def dev_row(results: Path, name: str, label: str) -> tuple:
    summary, config = read(results / name / "summary.json"), read(results / name / "config.json")
    if not summary:
        return (label, "—", NOT_RUN, "—", "—", "—", "—", "—")
    right, partial, wrong = marks(summary)
    found, answers = summary["retrieval"]["none"]["all"], summary["answers"]
    refusals, first = answers["wrongRefusal"], summary["latency"]["parts"]["firstToken"]
    return (
        label, config["commit"], f"{right} / {partial} / {wrong}",
        f"{percent(found['hit5'])} ({found['n']} câu)", percent(answers["all"]["faithfulness"]),
        f"{refusals['refused']}/{refusals['n']}", f"{seconds(first['p50'])} / {seconds(first['p95'])}",
        str(answers["all"]["errors"]),
    )  # fmt: skip


def dev_section(doc, results: Path) -> None:
    doc.add_heading("3. Tiến bộ qua các lượt đo trên 50 câu dev", 1)
    doc.add_paragraph(
        "Cùng 50 câu, cùng giám khảo AI (qwen3.8-27b, bản chấm 4). Đúng nghĩa là đủ mọi ý bắt buộc và không có "
        "dữ kiện sai. Số chính thức về độ đúng là điểm chủ dự án chấm trên 150 câu test, số ở bảng này dùng để "
        "chỉnh code."
    )
    head = ("Lượt", "Bản code", "Đúng / một phần / sai", "Tìm đúng tài liệu (hit@5)", "Bám nguồn",
            "Từ chối oan", "Chữ đầu p50 / p95 (giây)", "Lỗi")  # fmt: skip
    rows = [head, *(dev_row(results, name, label) for name, label in DEV_RUNS)]
    report.grid_table(doc, rows, (3.0, 1.7, 2.3, 2.6, 1.6, 1.6, 2.4, 1.2))
    final = read(results / LOCKED_RUN / "summary.json")
    if not final:
        return
    doc.add_heading("Bản khóa theo nhóm câu", 2)
    rows = [("Nhóm câu", "Số câu", "Điểm đúng trung bình", "Bám nguồn")]
    for kind, row in final["answers"]["byKind"].items():
        rows.append((KINDS.get(kind, kind), row["n"], percent(row["correctness"]), percent(row["faithfulness"])))
    report.grid_table(doc, rows, (6.0, 2.5, 4.5, 3.4))


def causes_section(doc, results: Path, notes: dict) -> None:
    doc.add_heading("4. Câu chưa đúng hỏng ở khâu nào", 1)
    doc.add_paragraph(notes["causesIntro"])
    found = [(label, read(results / f"causes-{name}.json")) for name, label in notes["causeRuns"]]
    if not any(result for _, result in found):
        doc.add_paragraph(NOT_RUN)
        return
    rows = [("Bộ câu", "Đúng", *(cause.capitalize() for cause in CAUSES), "Câu nối tiếp tìm đúng tài liệu")]
    for label, result in found:
        if not result:
            rows.append((label, NOT_RUN, *("—" for _ in CAUSES), "—"))
            continue
        follow = result["followUps"]
        rows.append((
            label, f"{result['right']}/{result['n']}",
            *(result["byCause"].get(cause, 0) for cause in CAUSES),
            f"{follow['hit5']}/{follow['n']}, viết lại hoàn hảo thì {follow['hit5Oracle']}/{follow['n']}",
        ))  # fmt: skip
    report.grid_table(doc, rows, (2.6, 1.6, 2.2, 2.0, 2.2, 1.8, 4.6))
    for label, result in found:
        if result and result["rows"]:
            ids = [f"{row['id']} ({row['cause']})" for row in result["rows"]]
            doc.add_paragraph(f"{label}, các câu chưa đúng: {', '.join(ids)}.")
    for line in notes["causesReading"]:
        doc.add_paragraph(line, style="List Bullet")


def log_section(doc) -> None:
    entries = report.read_log()
    start = next(index for index, entry in enumerate(entries) if entry["ngayGio"].startswith(V2_SINCE))
    doc.add_heading("8. Nhật ký thay đổi từ 23:05 ngày 23/12", 1)
    doc.add_paragraph(
        "Mỗi dòng là một thay đổi hoặc một lượt đo, theo thứ tự thời gian. Chi tiết đủ 11 trường của từng dòng "
        "nằm ở các file DOCX theo phase."
    )
    rows = [("Giờ", "Thay đổi", "Trước", "Sau", "Commit")]
    rows += [
        (entry["ngayGio"].replace("/2026", ""), entry["thayDoi"], entry["truoc"], entry["sau"], entry["commit"])
        for entry in entries[start:]
    ]
    report.grid_table(doc, rows, (1.8, 3.6, 3.6, 6.0, 2.0))


def table_section(doc, section: dict) -> None:
    doc.add_heading(section["title"], 1)
    for line in section.get("intro", []):
        doc.add_paragraph(line)
    if "rows" in section:
        fills = [report.LOG_COLORS.get(row[-1]) for row in section["rows"][1:]]
        report.grid_table(doc, section["rows"], section["widths"], fills)
    for line in section.get("bullets", []):
        doc.add_paragraph(line, style="List Bullet")


def build(results: Path) -> Path:
    notes = json.loads((HERE / "minutes.json").read_text(encoding="utf-8"))
    doc = report.new_document(notes["title"], notes["intro"])
    doc.add_heading("1. Kết luận nhanh", 1)
    report.key_value_table(doc, [tuple(row) for row in notes["summary"]])
    table_section(doc, notes["gates"])
    dev_section(doc, results)
    causes_section(doc, results, notes)
    for name in ("safety", "data", "audit"):
        table_section(doc, notes[name])
    log_section(doc)
    for name in ("cost", "remaining", "after"):
        if name in notes:
            table_section(doc, notes[name])
    return report.save(doc, OUT)


if __name__ == "__main__":
    print(build(Path(sys.argv[1]) / "results"))
