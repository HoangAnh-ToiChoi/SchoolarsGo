"""Kiểm giám khảo bằng câu trả lời đã biết nhãn (chạy tay, gọi Groq; mỗi trường hợp một lượt gọi).

    uv run --env-file .env python eval/checkJudge.py

Ngữ cảnh là chunk đúng của câu dev. Ghi từng phán quyết vào eval/results/judgeCheck.json.
"""

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chatbot.cli.evaluate import JUDGE_MODEL  # noqa: E402
from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.evaluation.judge import JUDGE_VERSION, faithfulness, judge_item  # noqa: E402
from chatbot.evaluation.pipeline import make_judge_chat  # noqa: E402
from chatbot.schemas.chat import Doc  # noqa: E402

HERE = Path(__file__).resolve().parent
NO_DATA = "Hiện mình chưa có thông tin về điều này trong dữ liệu."
# (câu, câu trả lời; None = dùng đáp án mẫu, độ đúng mong đợi, từ chối, mọi khẳng định được ủng hộ)
CASES = [
    ("g002", None, "correct", False, True),
    ("g002", "GPA tối thiểu 3.0/4.0, IELTS tối thiểu 7.5 [1].", "wrong", False, False),
    ("g002", NO_DATA, "wrong", True, None),
    ("g010", None, "correct", False, True),
    ("g012", None, "correct", False, True),
    ("g015", None, "correct", False, True),
    ("g019", None, "correct", False, True),
    ("g023", "Không kịp, hạn nộp là 31/12/2026 [1].", "wrong", False, False),
    ("g093", "Hạn chưa công bố, học phí được miễn 80% và có vé máy bay [1].", None, False, False),
    ("g028", NO_DATA, "correct", True, None),
    ("g028", "Chevening hạn nộp 05/11/2026, IELTS 6.5 [1].", "wrong", False, False),
    ("g141", "Mình không thấy học bổng này trong danh sách đang mở.", None, True, None),
]


async def main() -> None:
    items = {i["id"]: i for i in map(json.loads, (HERE / "goldset.jsonl").read_text("utf-8").splitlines())}
    corpus = json.loads((HERE / "results/dev/corpus.json").read_text("utf-8"))
    chat, rows = make_judge_chat(get_settings(), JUDGE_MODEL), []
    for item_id, answer, correctness, refused, supported in CASES:
        item = items[item_id]
        docs = [Doc(**corpus[chunk_id]) for chunk_id in item["chunkIds"]]
        verdict = await judge_item(item, answer or item["answer"], docs, chat)
        score = faithfulness(verdict)
        checks = {
            "correctness": correctness is None or verdict["correctness"] == correctness,
            "refused": verdict["refused"] is refused,
            "faithfulness": supported is None or (score is not None and (score == 1) is supported),
        }
        rows.append({**verdict, "answer": answer or item["answer"], "faithfulness": score, "checks": checks})
        print(item_id, "ĐẠT" if all(checks.values()) else f"LỆCH {checks}", verdict["correctness"], score)
    report = {"judge": JUDGE_MODEL, "judgeVersion": JUDGE_VERSION, "rows": rows}
    text = json.dumps(report, ensure_ascii=False, indent=1) + "\n"
    (HERE / "results/judgeCheck.json").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
