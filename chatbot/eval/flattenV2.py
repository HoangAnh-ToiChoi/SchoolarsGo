"""approvedV2.json → danh sách bản ghi phẳng cho lệnh mergeData (chuẩn hóa, metadata).

    uv run python eval/flattenV2.py .data/v2
    uv run python -m chatbot.cli mergeData --official .data/v2/official.json --aggregator .data/v2/aggregator.json --out .data/v2/merged.json

Chỉ đưa giá trị đã duyệt (người hoặc máy). Trạng thái bản ghi: `approved` khi mọi giá trị đều do người duyệt,
`autoApproved` khi có giá trị máy tự duyệt, `pending` khi chưa có giá trị nào được duyệt.
"""  # noqa: E501

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DECIDED = ("approved", "autoApproved")


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def flatten(record: dict, row: dict, link: dict) -> dict:
    fields = {name: field for name, field in record["fields"].items() if field["status"] in DECIDED}
    statuses = {field["status"] for field in fields.values()}
    status = "pending" if not fields else "approved" if statuses == {"approved"} else "autoApproved"
    return {
        "scholarshipId": record["scholarshipId"], "title": record["title"], "country": row["country"],
        "provider": row["provider"], "sourceUrl": link["sourceUrl"], "reviewStatus": status,
        "evidence": {name: [{"url": url} for url in field["sources"]] for name, field in fields.items()},
        **{name: field["value"] for name, field in fields.items()},
    }  # fmt: skip


def main(out: Path) -> None:
    rows = {row["id"]: row for row in read(ROOT / ".data/versions/v1.json")["scholarships"]}
    links = {
        item["scholarshipId"]: item
        for name in ("pilot", "holdout", "rest")
        for item in read(ROOT / f"crawl/{name}.json")
    }
    groups = {"official": [], "aggregator": []}
    for record in read(ROOT / "crawl/approvedV2.json"):
        key = record["scholarshipId"]
        kind = "official" if record["fields"].get("officialUrl", {}).get("value") else "aggregator"
        groups[kind].append(flatten(record, rows[key], links[key]))
    out.mkdir(parents=True, exist_ok=True)
    for kind, records in groups.items():
        (out / f"{kind}.json").write_text(json.dumps(records, ensure_ascii=False, indent=1), encoding="utf-8")
        print(kind, len(records))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
