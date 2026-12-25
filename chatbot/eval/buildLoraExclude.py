"""Gom id học bổng KHÔNG được dùng khi sinh dữ liệu huấn luyện LoRA (mục 4.6 SPEC).

    uv run python eval/buildLoraExclude.py

Chỉ ghi id, không in hay lưu câu hỏi/đáp án của bất kỳ file nào xuống console: script chạy để tạo
eval/loraExcludeIds.json, người/agent gọi script không đọc nội dung testV2.jsonl qua đây.

SPEC chỉ cấm "học bổng xuất hiện trong câu nối tiếp của testV2". Bản đầu loại cả 290 học bổng của ba bộ,
còn lại 78/366 — quá hẹp, dữ liệu sinh ra sẽ lặp (kiểm thử độc lập 24/12). Nay:
- `ids` (danh sách dùng thật): học bổng của câu nối tiếp trong testV2 và devV2 — đúng phần SPEC cấm, cộng
  devV2 cho chắc vì bốn nhánh T10 cũng đo trên câu nối tiếp của devV2.
- `idsStrict`: toàn bộ học bổng của ba bộ, giữ lại để tham khảo và để báo cáo nói rõ đã cân nhắc.
Trùng câu chữ với ba bộ do buildLoraData.py kiểm riêng (near_duplicate), không phải việc của file này.
"""

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCES = ("goldset.jsonl", "devV2.jsonl", "testV2.jsonl")
FOLLOW_UP_SOURCES = ("devV2.jsonl", "testV2.jsonl")


def ids_of(path: Path, follow_up_only: bool = False) -> set[str]:
    ids: set[str] = set()
    if not path.exists():
        return ids
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line:
            continue
        item = json.loads(line)
        if follow_up_only and item.get("category") != "followUp":
            continue
        ids.update(item.get("scholarshipIds") or [])
    return ids


def main() -> None:
    required = {name: sorted(ids_of(HERE / name, follow_up_only=True)) for name in FOLLOW_UP_SOURCES}
    strict = {name: sorted(ids_of(HERE / name)) for name in SOURCES}
    ids = sorted({value for group in required.values() for value in group})
    out = {
        "ids": ids,
        "countsBySource": {name: len(group) for name, group in required.items()},
        "idsStrict": sorted({value for group in strict.values() for value in group}),
        "strictCountsBySource": {name: len(group) for name, group in strict.items()},
    }
    (HERE / "loraExcludeIds.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print("loraExcludeIds.json:", out["countsBySource"], "tổng", len(ids), "id phải loại")
    print("tham khảo, nếu loại cả ba bộ:", len(out["idsStrict"]), "id")


if __name__ == "__main__":
    main()
