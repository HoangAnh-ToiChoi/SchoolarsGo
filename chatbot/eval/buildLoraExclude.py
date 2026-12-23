"""Gom id học bổng KHÔNG được dùng khi sinh dữ liệu huấn luyện LoRA (mục 4.6 SPEC).

    uv run python eval/buildLoraExclude.py

Chỉ ghi id, không in hay lưu câu hỏi/đáp án của bất kỳ file nào xuống console: script chạy để tạo
eval/loraExcludeIds.json, người/agent gọi script không đọc nội dung testV2.jsonl qua đây.
Gồm: mọi scholarshipId trong goldset.jsonl (gold cũ), devV2.jsonl (bộ chỉnh), và testV2.jsonl (bộ báo cáo,
kể cả câu không phải nối tiếp, để chắc chắn không học bổng nào của bộ đo lọt vào dữ liệu train).
"""

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCES = ("goldset.jsonl", "devV2.jsonl", "testV2.jsonl")


def ids_of(path: Path) -> set[str]:
    ids: set[str] = set()
    if not path.exists():
        return ids
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line:
            continue
        item = json.loads(line)
        ids.update(item.get("scholarshipIds") or [])
    return ids


def main() -> None:
    by_source = {name: sorted(ids_of(HERE / name)) for name in SOURCES}
    all_ids = sorted({value for ids in by_source.values() for value in ids})
    out = {"ids": all_ids, "countsBySource": {name: len(ids) for name, ids in by_source.items()}}
    (HERE / "loraExcludeIds.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print("loraExcludeIds.json:", out["countsBySource"], "tổng", len(all_ids), "id duy nhất")


if __name__ == "__main__":
    main()
