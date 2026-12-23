"""Kiểm văn phong câu trả lời bằng code (cổng 3 của bản tiêu chí). Không gọi LLM.

    uv run python eval/styleCheck.py testV2Final

Đọc eval/results/<tên>/generate.jsonl và goldset tương ứng, in số câu vi phạm rồi ghi
eval/results/style-<tên>.json. Thoát mã 1 khi còn lỗi chặn: ký hiệu thừa, bảng vỡ, trả lời tiếng Anh.
Điểm văn phong 1-5 do chủ dự án chấm, không tính ở đây.
"""

import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
# 【1】 của nhà cung cấp model, thẻ dữ liệu nội bộ, dấu ngoặc kép của JSON lọt ra
LEFTOVER = re.compile(r"【[^】]*】|</?source\b|\{\{[^}]*\}\}|\[citation", re.IGNORECASE)
TABLE_ROW = re.compile(r"^\s*\|.*\|\s*$")
HEDGE = re.compile(
    r"^\s*(dựa (trên|vào)|theo (thông tin|dữ liệu)|căn cứ (trên|vào)|based on|according to)\b", re.IGNORECASE
)
# Từ chức năng tiếng Việt: câu trả lời tiếng Việt thật nào cũng có vài từ trong đây
VI_WORDS = set(
    "là của và có không được cho với các những này đó khi nếu thì mà hoặc nhưng từ đến về theo ở tại "
    "bạn mình hạn nộp học bổng ngày tháng năm trang chính thức chưa còn đã sẽ nên cần".split()
)
MAX_CHARS = 1800
MAX_BULLETS = 12


def strip_tone(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


def words(text: str) -> list[str]:
    return re.findall(r"[a-z]+", strip_tone(text))


PLAIN_VI = {strip_tone(word) for word in VI_WORDS}


def is_vietnamese(text: str) -> bool:
    """Có dấu hay không dấu đều tính. Câu tiếng Anh có thể dính một, hai chữ trùng nên xét theo tỷ lệ."""
    found = words(text)
    return sum(word in PLAIN_VI for word in found) >= max(1, 0.12 * len(found))


def broken_tables(answer: str) -> int:
    """Giao diện chat không dựng bảng Markdown: mỗi dòng dạng bảng là một dòng người dùng thấy vỡ."""
    return sum(1 for line in answer.splitlines() if TABLE_ROW.match(line) and line.count("|") >= 3)


def check(answer: str, question: str) -> dict[str, bool | int]:
    bullets = sum(1 for line in answer.splitlines() if line.lstrip().startswith(("-", "*", "•")))
    return {
        "leftover": len(LEFTOVER.findall(answer)),
        "brokenTable": broken_tables(answer),
        "englishAnswer": is_vietnamese(question) and not is_vietnamese(answer) and len(words(answer)) > 10,
        "hedgeOpening": bool(HEDGE.match(answer)),
        "tooLong": len(answer) > MAX_CHARS,
        "tooManyBullets": bullets > MAX_BULLETS,
    }


BLOCKING = ("leftover", "brokenTable", "englishAnswer")


def read_answers(name: str, goldset: Path) -> list[tuple[str, str, str]]:
    """(id, câu hỏi, câu trả lời). Câu máy trả lời sẵn (canned) cũng tính, người dùng vẫn đọc nó."""
    questions = {
        item["id"]: item["question"]
        for item in (json.loads(line) for line in goldset.read_text(encoding="utf-8").splitlines() if line)
    }
    path = HERE / f"results/{name}/generate.jsonl"
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]
    return [
        (row["id"], questions.get(row["id"], ""), row["answer"] or "") for row in rows if not row["error"]
    ]


def main(name: str, goldset: Path) -> int:
    answers = read_answers(name, goldset)
    counts = {key: 0 for key in check("", "")}
    bad: dict[str, list[str]] = {key: [] for key in counts}
    for item_id, question, answer in answers:
        for key, value in check(answer, question).items():
            if value:
                counts[key] += int(value)
                bad[key].append(item_id)
    failed = [key for key in BLOCKING if counts[key]]
    print(f"{len(answers)} câu trả lời · {goldset.name}")
    for key, count in counts.items():
        mark = "CHẶN" if key in BLOCKING and count else "ghi chú" if count else "sạch"
        ids = ", ".join(bad[key][:5]) + (" …" if len(bad[key]) > 5 else "")
        print(f"{key:15} {count:4} câu · {mark}{' · ' + ids if ids else ''}")
    out = {"run": name, "answers": len(answers), "counts": counts, "ids": bad, "failed": failed}
    (HERE / f"results/style-{name}.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="kiểm văn phong câu trả lời của một lượt chạy")
    parser.add_argument("name", help="tên lượt chạy trong eval/results")
    parser.add_argument("--goldset", type=Path, default=HERE / "testV2.jsonl")
    args = parser.parse_args()
    sys.exit(main(args.name, args.goldset))
