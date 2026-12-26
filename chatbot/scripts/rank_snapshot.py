"""Chụp học bổng cho bảng đo xếp hạng (docs/build/mcpServer/spec.md mục 4.6). Chỉ SELECT bằng role mcp_reader.

Chạy trong chatbot/: uv run --env-file .env.mcp python -m scripts.rank_snapshot
Ghi ai/data/snapshot.json (git bỏ qua). Ứng viên của mỗi hồ sơ lấy bằng đúng code của recommendScholarships,
nên mọi cách chấm nhận cùng một tập.
"""

import hashlib
import json
from pathlib import Path

from chatbot.cli.mcp import load_settings
from chatbot.data.open_filter import vn_today
from chatbot.factory import connector
from chatbot.mcp.inputs import Profile
from chatbot.mcp.places import read_place
from chatbot.mcp.rank_client import to_rank_profile
from chatbot.mcp.recommend import find_candidates
from chatbot.mcp.server import SESSION_OPTIONS
from chatbot.mcp.store import RANK_COLUMNS, Store
from chatbot.mcp.web_text import prose

AI = Path(__file__).resolve().parents[2] / "ai"
OUTPUT = AI / "data" / "snapshot.json"
# Cột mà cách chấm theo luật của backend đọc: findCandidates ở
# ScholarGo-api/src/models/recommend/recommend.model.js
RULE_COLUMNS = (*RANK_COLUMNS, "intake", "benefits", "requirements", "eligibility")
KEPT_COLUMNS = ("id", "title", "provider", "country", "degree", *RULE_COLUMNS)


def rule_row(record: dict) -> dict:
    row = {name: record[name] for name in KEPT_COLUMNS}
    row |= {name: None if record[name] is None else float(record[name]) for name in ("min_gpa", "min_ielts")}
    return row | {"deadline": record["deadline"].date().isoformat() if record["deadline"] else None}


def main() -> None:
    today, store = vn_today(), Store(connector(load_settings(), options=SESSION_OPTIONS))
    records = {record["id"]: record for record in store.open_rows(today, RULE_COLUMNS)}
    profiles, items, cards = {}, {}, {}
    for asked in json.loads((AI / "experiments" / "profiles.json").read_text(encoding="utf-8")):
        fields = {name: asked[name] for name in ("gpa", "gpaScale", "certificates", "targetDegree")}
        columns = Profile(**fields).to_columns()
        place = read_place(asked["targetCountry"]) if asked["targetCountry"] else None
        candidates = find_candidates(store, place, columns, today)
        profiles[asked["id"]] = {
            "rank": to_rank_profile(asked["field"], columns),
            "columns": {
                **columns, "target_major": asked["field"], "target_country": asked["targetCountry"],
            },
            "candidates": [each.card["id"] for each in candidates],
        }  # fmt: skip
        for each in candidates:
            items[each.card["id"]] = each.item
            cards[each.card["id"]] = each.card

    snapshot = {
        "takenOn": today.isoformat(),
        "profiles": profiles,
        "items": items,
        "rows": {key: rule_row(records[key]) for key in items},
        "cards": {
            key: {**card, "summary": prose(records[key]["summary"] or "", set())}
            for key, card in cards.items()
        },
    }
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(snapshot, ensure_ascii=False, sort_keys=True, indent=1), encoding="utf-8")
    counts = {key: len(profile["candidates"]) for key, profile in profiles.items()}
    print(f"ngày {snapshot['takenOn']}, {len(items)} học bổng, ứng viên mỗi hồ sơ {counts}")
    print(f"sha256 {hashlib.sha256(OUTPUT.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
