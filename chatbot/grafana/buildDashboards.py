"""Dựng 4 dashboard minh chứng thành file JSON cho Grafana đọc (grafana/dashboards/<uid>.json).

    uv run python grafana/buildDashboards.py               # dựng lại cả bốn
    uv run python grafana/buildDashboards.py dashLatency   # chỉ một dashboard

Không cần Postgres hay Grafana đang chạy. Grafana tự nạp lại file trong vòng vài giây.
"""

import importlib
import json
import sys
from pathlib import Path

FOLDER = Path(__file__).resolve().parent / "dashboards"
BOARDS = ("dashLatency", "dashTokenCost", "dashToolCalls", "dashAb")


def rendered(names: tuple[str, ...] = BOARDS) -> dict[str, str]:
    """{tên file: nội dung JSON}. Test so kết quả này với file trong repo để JSON không lệch code."""
    boards = [importlib.import_module(name).build() for name in names]
    return {
        f"{board['uid']}.json": json.dumps(board, ensure_ascii=False, indent=2) + "\n" for board in boards
    }


if __name__ == "__main__":
    for file_name, text in rendered(tuple(sys.argv[1:]) or BOARDS).items():
        (FOLDER / file_name).write_text(text, encoding="utf-8")
        print(f"Đã dựng {file_name}")
