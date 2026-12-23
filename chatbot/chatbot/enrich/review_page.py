"""Bảng duyệt dạng một trang HTML chạy offline, cho máy không có Excel. Cùng dòng, cùng luật với bản Excel."""

import json
from pathlib import Path

from chatbot.enrich.review import GUIDE, VERDICTS

TEMPLATE = Path(__file__).with_name("reviewPage.html")


def write_page(rows: list[dict], path: Path, guide: tuple[str, ...] = GUIDE, title: str = "") -> None:
    if path.exists():
        raise SystemExit(f"{path} đã có: đặt tên khác")
    data = {"name": path.stem, "rows": rows, "verdicts": VERDICTS, "guide": guide, "title": title}
    # Câu trích lấy từ web: thoát dấu < để chữ trong đó không đóng được thẻ script
    text = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    path.write_text(TEMPLATE.read_text(encoding="utf-8").replace("__DATA__", text), encoding="utf-8")
