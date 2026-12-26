"""Đóng băng dữ liệu chatbot đang chạy thành một phiên bản có mã băm. Chỉ đọc Qdrant và Postgres local.

    uv run --env-file .env python eval/freezeVersion.py v1
    DATA_VERSION=v2 uv run --env-file .env python eval/freezeVersion.py v2

Tên phiên bản phải khớp DATA_VERSION đang đặt (bỏ trống là v1), để không đóng băng nhầm bản này dưới tên kia.

Bản đầy đủ (chunk + vector) nằm ở .data/versions/<tên>.json (gitignore); repo chỉ giữ số và mã băm.
"""

import hashlib
import json
import sys
from datetime import UTC, datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot import factory  # noqa: E402
from chatbot.config.settings import Settings, get_settings  # noqa: E402

REGISTRY = HERE.parent / "crawl/versions.json"
# Cột của migration 007, 009 có sau khi đóng băng v1. Còn trống thì không tính là đổi dữ liệu
ADDED_LATER = ("key_info", "public_url", "deadlines", "deadline_checked_at")


def digest(rows: list) -> str:
    return hashlib.sha256(json.dumps(rows, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def frozen_shape(row: dict) -> dict:
    return {name: value for name, value in row.items() if value is not None or name not in ADDED_LATER}


def check_name(name: str, settings: Settings) -> None:
    """ "v2" hoặc "v2…" (khóa lại lần nữa) chỉ đóng băng được khi DATA_VERSION=v2."""
    serving = settings.data_version or "v1"
    if not name.startswith(serving):
        raise SystemExit(f"DATA_VERSION đang là {serving}, không đóng băng dưới tên {name}")


def main(name: str) -> None:
    settings = get_settings()
    check_name(name, settings)
    points, _ = factory.make_qdrant(settings).scroll(
        settings.collection, limit=10_000, with_payload=True, with_vectors=True
    )
    chunks = sorted((point.payload for point in points), key=lambda chunk: chunk["chunkId"])
    # Cùng search_path với lúc phục vụ: v2 đọc bảng của schema v2
    with factory.connect_postgres(settings) as connection:
        cursor = connection.execute("SELECT to_jsonb(s) - 'synced_at' FROM scholarships s ORDER BY id")
        rows = [frozen_shape(row[0]) for row in cursor]
    registry = json.loads(REGISTRY.read_text(encoding="utf-8")) if REGISTRY.exists() else {}
    entry = {
        "scholarships": len(rows),
        "scholarshipsSha256": digest(rows),
        "chunks": len(chunks),
        "indexedScholarships": len({chunk["scholarshipId"] for chunk in chunks if chunk["scholarshipId"]}),
        "chunksSha256": digest(chunks),
        "collection": settings.collection,
    }
    old = registry.get(name)
    if old and any(old[key] != value for key, value in entry.items()):
        raise SystemExit(f"{name} đã đóng băng với dữ liệu khác, không ghi đè: {old} ≠ {entry}")
    if not old:
        registry[name] = {"frozenAt": datetime.now(UTC).isoformat(timespec="seconds"), **entry}
        REGISTRY.parent.mkdir(exist_ok=True)
        REGISTRY.write_text(json.dumps(registry, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        backup = HERE.parent / f".data/versions/{name}.json"
        backup.parent.mkdir(parents=True, exist_ok=True)
        saved = [
            {"payload": point.payload, "vector": point.model_dump(mode="json")["vector"]} for point in points
        ]
        backup.write_text(
            json.dumps({"scholarships": rows, "points": saved}, ensure_ascii=False), encoding="utf-8"
        )
    print(json.dumps(registry[name], ensure_ascii=False))


if __name__ == "__main__":
    main(sys.argv[1])
