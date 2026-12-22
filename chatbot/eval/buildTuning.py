"""Gộp 8 học bổng bản thử và 10 học bổng nhóm kiểm chứng cũ thành tập chỉnh (tuning).

    uv run python eval/buildTuning.py

Chỗ người dùng đã duyệt thì theo người dùng: giá trị duyệt Đúng là đáp án. Ô trống duyệt Đúng thì giá trị
của đáp án cũ thành "không tính" (optional), vì để trống hay điền đúng đều được. Không chắc thì không chấm.
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CRAWL, DATA = ROOT / "crawl", ROOT / ".data"


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def apply_review(answer: dict, fields: dict) -> dict:
    answer = {**answer, "optional": dict(answer.get("optional", {})), "skip": list(answer.get("skip", []))}
    for name, entry in fields.items():
        value = entry["value"]
        if entry["status"] == "unsure":
            answer["skip"].append(name)
        elif name == "deadlines":
            answer[name] = [item["date"] for item in value]
        elif value is not None:
            answer[name] = value
        elif answer[name] is not None:
            answer["optional"][name] = [answer[name]]
            answer[name] = None
    return answer


def main() -> None:
    answers = {**read(CRAWL / "answerKey.json")["answers"], **read(CRAWL / "holdoutKey.json")["answers"]}
    for record in read(CRAWL / "approvedV2.json"):
        short = record["scholarshipId"][:8]
        answers[short] = apply_review(answers[short], record["fields"])
    note = (
        "Sinh từ answerKey.json, holdoutKey.json và approvedV2.json bằng eval/buildTuning.py. Không sửa tay"
    )
    text = json.dumps({"by": note, "answers": answers}, ensure_ascii=False, indent=1)
    (CRAWL / "tuningKey.json").write_text(text + "\n", encoding="utf-8")
    items = [item for name in ("pilot", "holdout") for item in read(DATA / f"{name}Input.json")["items"]]
    (DATA / "tuningInput.json").write_text(json.dumps({"items": items}, ensure_ascii=False), encoding="utf-8")
    print(len(answers), "đáp án,", len(items), "học bổng")


if __name__ == "__main__":
    main()
