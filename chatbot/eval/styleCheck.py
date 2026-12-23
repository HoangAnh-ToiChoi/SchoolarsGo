"""Kiểm văn phong câu trả lời bằng code (cổng 3 của bản tiêu chí). Không gọi LLM.

    uv run python eval/styleCheck.py devV2FixB --goldset eval/devV2.jsonl

Phải ghi --goldset: bộ test chỉ được mở một lần nên không file nào được làm mặc định.
Đọc eval/results/<tên>/generate.jsonl và goldset đó, in số câu vi phạm rồi ghi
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
TABLE_RULE = re.compile(r"^\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+$")
HEDGE = re.compile(
    r"^\s*(dựa (trên|vào)|theo (thông tin|dữ liệu)|căn cứ (trên|vào)|based on|according to)\b", re.IGNORECASE
)
URL = re.compile(r"https?://\S+")
WORD = re.compile(r"[^\W\d_]+")
# Chữ Việt bỏ dấu hay gặp, để đọc được câu hỏi gõ không dấu. Không có "can", "do" vì trùng chữ tiếng Anh
PLAIN_VI = set(
    "la cua va co khong duoc cho voi cac nhung nay khi neu thi ma hoac tu den ve theo o tai ban minh han nop "
    "hoc bong ngay thang nam trang chinh thuc chua con da se nen hb ko dc nao gi bao nhieu".split()
)
# Chữ của câu tiếng Anh, gần như không có trong tên học bổng và không trùng chữ Việt bỏ dấu
EN_WORDS = set(
    "yes you your is are was were will would should must have has had not they their we our if what which "
    "who when where why how before after until still there this that these those any does please sorry "
    "compare deadline apply".split()
)
TITLE_GLUE = set("a an and as at by for from in of on or the to with".split())
MAX_CHARS = 1800
MAX_BULLETS = 12


def strip_tone(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


def read_words(text: str) -> list[str]:
    return WORD.findall(unicodedata.normalize("NFC", URL.sub(" ", text)))


def vietnamese_words(found: list[str]) -> int:
    """Chỉ đếm chữ thường có dấu: "Đại học Hà Nội" nằm trong câu tiếng Anh vẫn là câu tiếng Anh."""
    return sum(word in PLAIN_VI or (word.islower() and strip_tone(word) != word) for word in found)


def leans_english(found: list[str]) -> bool:
    """So với số chữ Việt, không xét tỷ lệ cả câu: câu tiếng Việt kể nhiều tên tiếng Anh vẫn là tiếng Việt."""
    return sum(word.lower() in EN_WORDS for word in found) > vietnamese_words(found)


def is_english_answer(answer: str, question: str) -> bool:
    """Chatbot trả lời theo ngôn ngữ của câu hỏi, và câu tiếng Việt thì luôn có dấu."""
    if leans_english(read_words(question)):
        return False
    found = read_words(answer)
    plain = [word for word in found if word.islower() and word not in TITLE_GLUE]
    return leans_english(found) or (bool(plain) and not vietnamese_words(found))


def broken_tables(answer: str) -> int:
    """Giao diện chat không dựng bảng Markdown: mỗi dòng dạng bảng là một dòng người dùng thấy vỡ.

    Bảng có thể không mở đầu bằng dấu |. Tên học bổng có khi có sẵn một dấu, nên một dấu thì chưa phải bảng.
    """
    return sum(line.count("|") >= 2 or bool(TABLE_RULE.match(line)) for line in answer.splitlines())


def check(answer: str, question: str) -> dict[str, bool | int]:
    bullets = sum(1 for line in answer.splitlines() if line.lstrip().startswith(("-", "*", "•")))
    return {
        "leftover": len(LEFTOVER.findall(answer)),
        "brokenTable": broken_tables(answer),
        "englishAnswer": is_english_answer(answer, question),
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
                counts[key] += 1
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


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="kiểm văn phong câu trả lời của một lượt chạy")
    parser.add_argument("name", help="tên lượt chạy trong eval/results")
    parser.add_argument("--goldset", type=Path, required=True, help="bộ câu của đúng lượt đó, .jsonl")
    return parser.parse_args(argv)


if __name__ == "__main__":
    args = parse_args()
    sys.exit(main(args.name, args.goldset))
