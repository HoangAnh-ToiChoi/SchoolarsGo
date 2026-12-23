"""testV2.jsonl + devV2.jsonl → trang HTML để chủ dự án duyệt; đọc kết quả để đánh dấu câu đã duyệt.

    uv run python eval/reviewV2Questions.py page ~/Downloads/duyetCauDo-20261223.html
    uv run python eval/reviewV2Questions.py apply ~/Downloads/duyetCauDo-20261223-ketQua.json

`apply` chỉ đặt `reviewed: true` cho câu bấm "Đúng" và bỏ câu bấm "Bỏ câu này". Câu "Cần sửa" được in ra để
sửa tay rồi duyệt lại. Không đọc câu trả lời của chatbot.
"""

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE / "questionPage.html"
SPLITS = {"Bộ test, chạy một lần": "testV2.jsonl", "Bộ chỉnh": "devV2.jsonl"}
VERDICTS = ("Đúng", "Cần sửa", "Bỏ câu này")
GROUPS = {
    "oneFact": "Hỏi một dữ kiện",
    "stillOpen": "Còn kịp nộp hay không",
    "listQuery": "Danh sách và lọc",
    "compare": "So sánh hai học bổng",
    "followUp": "Câu hỏi nối tiếp",
    "handbook": "Cẩm nang",
    "noAnswer": "Không có đáp án hoặc ngoài phạm vi",
}
GUIDE = (
    'Đọc câu hỏi và phần "Trả lời đúng phải có". Thiếu một ý trong đó thì chatbot bị tính là sai.',
    "Bấm Đúng nếu câu hỏi giống sinh viên hỏi thật và các ý bắt buộc hợp lý.",
    "Bấm Cần sửa rồi ghi chỗ sai. Bấm Bỏ câu này nếu câu không đáng đo.",
    "Mọi câu tính theo ngày 23/12/2026. Câu danh sách sẽ được tính lại đáp án khi dữ liệu đổi.",
    "Trang tự lưu khi đóng giữa chừng. Xong thì bấm Tải kết quả.",
)
SHOWN_SOURCES = 5


def read_lines(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def page_item(item: dict, label: str, rows: dict[str, dict]) -> dict:
    keys = item["scholarshipIds"]
    sources = [
        {"title": rows[key]["title"], "url": rows[key]["public_url"] or rows[key]["source_url"] or ""}
        for key in keys[:SHOWN_SOURCES]
    ]
    return {
        **{
            name: item[name]
            for name in ("id", "question", "history", "mustHave", "niceToHave", "answer", "note")
        },
        "rewritten": item.get("rewritten", ""),
        "set": label,
        "group": GROUPS[item["category"]],
        "sources": sources,
        "more": len(keys) - len(sources),
    }


def write_page(path: Path) -> None:
    if path.exists():
        raise SystemExit(f"{path} đã có: đặt tên khác")
    facts = json.loads((HERE / "v2Facts.json").read_text(encoding="utf-8"))
    rows = {row["fullId"]: row for row in facts["scholarships"]}
    items = [
        page_item(item, label, rows) for label, name in SPLITS.items() for item in read_lines(HERE / name)
    ]
    data = {"name": path.stem, "items": items, "guide": GUIDE, "verdicts": VERDICTS}
    # Tên học bổng lấy từ web: thoát dấu < để chữ trong đó không đóng được thẻ script
    text = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    path.write_text(TEMPLATE.read_text(encoding="utf-8").replace("__DATA__", text), encoding="utf-8")
    print(f"{len(items)} câu → {path}")


def apply_verdicts(items: list[dict], verdicts: dict[str, dict]) -> list[dict]:
    kept = []
    for item in items:
        verdict = verdicts.get(item["id"], {}).get("verdict", "")
        if verdict and verdict not in VERDICTS:
            raise SystemExit(f"{item['id']}: không hiểu kết quả {verdict!r}")
        if verdict != VERDICTS[2]:
            kept.append({**item, "reviewed": verdict == VERDICTS[0]})
    return kept


def apply(path: Path) -> None:
    verdicts = {row["id"]: row for row in json.loads(path.read_text(encoding="utf-8"))}
    for name in SPLITS.values():
        items = read_lines(HERE / name)
        kept = apply_verdicts(items, verdicts)
        (HERE / name).write_text(
            "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in kept), encoding="utf-8"
        )
        print(f"{name}: duyệt {sum(item['reviewed'] for item in kept)}, bỏ {len(items) - len(kept)}")
    for key, row in verdicts.items():
        if row["verdict"] == VERDICTS[1] or row["note"].strip():
            print(f"{key} · {row['verdict'] or 'chưa duyệt'} · {row['note']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="trang duyệt câu đo của phiên bản 2")
    parser.add_argument("action", choices=("page", "apply"))
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    (write_page if args.action == "page" else apply)(args.path.expanduser())
