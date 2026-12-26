"""loraTrain.jsonl + loraHoldout.jsonl → trang HTML duyệt mẫu 150 cặp (mục 4.6 SPEC: "Đúng, Sai kèm câu
sửa, Chưa chắc"), cộng mọi cặp bị tự động đánh dấu nghi vấn. Đọc kết quả để lọc câu đã duyệt trước khi train.

    uv run python eval/loraReviewPage.py page ~/Downloads/duyetLora-20261223.html
    uv run python eval/loraReviewPage.py apply ~/Downloads/duyetLora-20261223-ketQua.json

`apply` giữ câu "Đúng" và câu chưa bấm nguyên văn, sửa `rewrittenVi` theo ghi chú cho câu "Sai" (ghi chú
trống thì bỏ câu và báo ra để soạn lại), và chỉ bỏ câu "Chưa chắc".
"""

import argparse
import json
import random
from pathlib import Path

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE / "questionPage.html"
SAMPLE_SIZE = 150
SEED = 20261223
VERDICTS = ("Đúng", "Sai (ghi câu sửa vào ô bên dưới)", "Chưa chắc")
STYLE_LABELS = {
    "plain": "Viết bình thường", "noAccent": "Không dấu", "short": "Viết tắt, rất ngắn",
    "pronoun": 'Đại từ mơ hồ ("cái đó", "học bổng thứ hai")',
}  # fmt: skip
GUIDE = (
    'Đọc "Lịch sử" rồi đọc "Câu hỏi nối tiếp": đây là câu sinh viên sẽ gõ, không phải câu hỏi cho bạn.',
    '"Câu viết lại đầy đủ" là NHÃN dùng để huấn luyện model nhỏ: phải đúng ý câu hỏi nối tiếp, đủ để một '
    "người không đọc lịch sử vẫn hiểu đúng, không thêm ý ngoài lịch sử, không bịa dữ kiện.",
    "Bấm Đúng nếu nhãn đã đúng. Bấm Sai rồi ghi thẳng câu nên có vào ô bên dưới (sẽ thay thế nhãn cũ).",
    "Bấm Chưa chắc nếu không chắc nên viết thế nào: câu này sẽ bị bỏ khỏi dữ liệu huấn luyện.",
    "Trang tự lưu khi đóng giữa chừng. Xong thì bấm Tải kết quả.",
)


def read_lines(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def flag(item: dict) -> str:
    """Nghi vấn tự động: nhãn trùng hệt câu hỏi gốc (chưa thay đại từ), hoặc nhãn quá ngắn."""
    rewritten, follow_up = item["rewrittenVi"].strip(), item["followUp"].strip()
    if rewritten.lower() == follow_up.lower():
        return "Câu viết lại giống hệt câu hỏi gốc: có thể chưa thay đại từ mơ hồ."
    if len(rewritten) < 12:
        return "Câu viết lại quá ngắn."
    return ""


def facts() -> dict[str, dict]:
    data = json.loads((HERE / "v2Facts.json").read_text(encoding="utf-8"))
    return {row["fullId"]: row for row in data["scholarships"]}


def page_item(item: dict, rows: dict[str, dict]) -> dict:
    sources = [
        {"title": rows[key]["title"], "url": rows[key]["public_url"] or rows[key]["source_url"] or ""}
        for key in item["scholarshipIds"]
        if key in rows
    ]
    return {
        "id": item["id"],
        "question": item["followUp"],
        "history": item["turns"],
        "mustHave": [],
        "niceToHave": [],
        "answer": "",
        "note": flag(item),
        "rewritten": item["rewrittenVi"],
        "set": item.get("split", "train"),
        "group": STYLE_LABELS.get(item["style"], item["style"]),
        "sources": sources,
        "more": 0,
    }


def write_page(path: Path) -> None:
    if path.exists():
        raise SystemExit(f"{path} đã có: đặt tên khác")
    train = [{**item, "split": "train"} for item in read_lines(HERE / "loraTrain.jsonl")]
    holdout = [{**item, "split": "holdout"} for item in read_lines(HERE / "loraHoldout.jsonl")]
    all_items = train + holdout
    flagged = [item for item in all_items if flag(item)]
    rng = random.Random(SEED)
    sample_ids = {item["id"] for item in flagged}
    rest = [item for item in all_items if item["id"] not in sample_ids]
    rng.shuffle(rest)
    sample_ids.update(item["id"] for item in rest[: max(0, SAMPLE_SIZE - len(sample_ids))])
    rows = facts()
    chosen = [item for item in all_items if item["id"] in sample_ids]
    # Sắp theo nhóm: template chỉ chèn tiêu đề khi nhóm đổi, để lộn xộn thì tiêu đề lặp lại nhiều lần
    chosen.sort(key=lambda item: STYLE_LABELS.get(item["style"], item["style"]))
    items = [page_item(item, rows) for item in chosen]
    data = {"name": path.stem, "items": items, "guide": GUIDE, "verdicts": VERDICTS}
    text = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    path.write_text(TEMPLATE.read_text(encoding="utf-8").replace("__DATA__", text), encoding="utf-8")
    print(f"{len(items)}/{len(all_items)} cặp đưa vào trang duyệt ({len(flagged)} bị tự đánh dấu nghi vấn)")


def apply_verdicts(items: list[dict], verdicts: dict[str, dict]) -> tuple[list[dict], list[str]]:
    """Chỉ bỏ câu chủ dự án thực sự bấm "Chưa chắc" hoặc bấm Sai mà chưa ghi câu sửa.

    Trang xuất cả những câu chưa bấm (verdict rỗng); coi chúng là "bị loại" thì duyệt dở một nửa cũng đủ
    xóa mất phần lớn dữ liệu (kiểm thử độc lập 24/12). Câu chưa bấm giữ nguyên như câu ngoài mẫu.
    """
    kept, unresolved = [], []
    for item in items:
        row = verdicts.get(item["id"]) or {}
        verdict = row.get("verdict") or ""
        if not verdict:
            kept.append(item)
            continue
        if verdict == VERDICTS[2]:
            continue
        if verdict == VERDICTS[0]:
            kept.append(item)
            continue
        note = row.get("note", "").strip()
        if not note:
            unresolved.append(item["id"])
            continue
        kept.append({**item, "rewrittenVi": note})
    return kept, unresolved


def wrong_rate(verdicts: dict[str, dict]) -> tuple[float, int, int]:
    """Tỉ lệ sai của mẫu = số câu bấm Sai / số câu ĐÃ bấm. Câu chưa bấm và "Chưa chắc" không phải là sai."""
    pressed = [row for row in verdicts.values() if row.get("verdict")]
    wrong = [row for row in pressed if row["verdict"] == VERDICTS[1]]
    return (len(wrong) / len(pressed) if pressed else 0.0), len(wrong), len(pressed)


def apply(path: Path) -> None:
    verdicts = {row["id"]: row for row in json.loads(path.read_text(encoding="utf-8"))}
    rate, wrong, pressed = wrong_rate(verdicts)
    warn = " (>10%: xem lại cách sinh rồi sinh lại, mục 4.6 SPEC)" if rate > 0.1 else ""
    print(f"mẫu duyệt: {pressed}/{len(verdicts)} câu đã bấm, sai {wrong}, tỉ lệ sai {rate:.1%}{warn}")
    for name in ("loraTrain.jsonl", "loraHoldout.jsonl"):
        items = read_lines(HERE / name)
        backup = HERE / name.replace(".jsonl", ".beforeReview.jsonl")
        if not backup.exists():  # chạy apply lần hai vẫn so được với bản gốc
            backup.write_text("".join(json.dumps(i, ensure_ascii=False) + "\n" for i in items), "utf-8")
        in_sample = [item for item in items if item["id"] in verdicts]
        not_reviewed = [item for item in items if item["id"] not in verdicts]
        kept, unresolved = apply_verdicts(in_sample, verdicts)
        final = kept + not_reviewed
        (HERE / name).write_text(
            "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in final), encoding="utf-8"
        )
        print(
            f"{name}: {len(items)} → {len(final)} mẫu (trong mẫu duyệt {len(in_sample)}, bỏ "
            f"{len(in_sample) - len(kept)}); bản gốc ở {backup.name}"
        )
        if unresolved:
            print(f"  {len(unresolved)} câu bấm Sai nhưng chưa ghi câu sửa, đã bỏ: {unresolved}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="trang duyệt mẫu dữ liệu huấn luyện LoRA")
    parser.add_argument("action", choices=("page", "apply"))
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    (write_page if args.action == "page" else apply)(args.path.expanduser())
