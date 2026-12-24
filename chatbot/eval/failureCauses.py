"""Câu chưa đúng hỏng ở khâu nào: viết lại câu hỏi, tìm tài liệu hay viết câu trả lời.

    uv run python eval/failureCauses.py questions --goldset eval/devV2.jsonl --name devV2Oracle
    DATA_VERSION=v2 uv run --env-file .env python -m chatbot.cli eval --name devV2Oracle --split dev \\
        --goldset eval/results/devV2Oracle.jsonl --stages understand retrieve
    uv run python eval/failureCauses.py report devV2Final --goldset eval/devV2.jsonl --oracle devV2Oracle

`questions` lấy các câu nối tiếp, thay câu hỏi bằng câu đầy đủ do người soạn viết (trường rewritten) và bỏ
lịch sử. Lượt chạy trên các câu này cho biết nếu bước viết lại không bao giờ sai thì tìm được tài liệu tới
đâu: đó là trần phần lợi của việc fine-tune bước viết lại. Không sinh câu trả lời nên mỗi câu tốn khoảng
0,0005 USD.

`report` chỉ ghi mã câu và khâu hỏng, không ghi chữ của câu hỏi hay câu trả lời.
"""

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot.evaluation.score import answer_rows, retrieval_rows  # noqa: E402
from chatbot.evaluation.store import RunStore, read_jsonl  # noqa: E402

RESULTS = HERE / "results"
REWRITING, RETRIEVAL, WRITING, ERROR = "viết lại câu hỏi", "tìm tài liệu", "viết câu trả lời", "lỗi hạ tầng"


def oracle_items(items: list[dict]) -> list[dict]:
    return [{**item, "question": item["rewritten"], "history": []} for item in items if item["history"]]


def cause_of(row: dict, is_hit: bool | None, is_oracle_hit: bool | None) -> str:
    """`is_hit` None: câu không có học bổng chuẩn (cẩm nang, câu không có đáp án), hỏng thì do phần viết."""
    if row["error"]:
        return ERROR
    if row["canned"]:
        # Bước hiểu câu hỏi xếp nhầm vào chào hỏi hay ngoài phạm vi nên không tìm tài liệu nào
        return REWRITING
    if is_hit is None or is_hit:
        return WRITING
    return REWRITING if is_oracle_hit else RETRIEVAL


def hits_of(items: list[dict], name: str) -> dict[str, bool]:
    return {row["id"]: bool(row["hit5"]) for row in retrieval_rows(items, RunStore(RESULTS / name), "none")}


def report(items: list[dict], name: str, oracle: str) -> dict:
    rows = answer_rows(items, RunStore(RESULTS / name), "none")
    hits, best = hits_of(items, name), hits_of(oracle_items(items), oracle)
    missed = [row for row in rows if row["correctness"] is not None and row["correctness"] < 1]
    causes = [
        {
            "id": row["id"],
            "kind": row["kind"],
            "correctness": row["correctness"],
            "cause": cause_of(row, hits.get(row["id"]), best.get(row["id"])),
        }
        for row in missed
    ]
    followed = sorted(hits.keys() & best.keys())
    return {
        "run": name,
        "n": len(rows),
        "right": len(rows) - len(missed),
        "byCause": dict(Counter(row["cause"] for row in causes)),
        # Câu nối tiếp: cách đang dùng so với câu viết lại hoàn hảo
        "followUps": {
            "n": len(followed),
            "hit5": sum(hits[key] for key in followed),
            "hit5Oracle": sum(best[key] for key in followed),
        },
        "rows": causes,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("questions", "report"):
        command = commands.add_parser(action)
        command.add_argument("--goldset", type=Path, required=True)
        if action == "questions":
            command.add_argument("--name", required=True, help="tên lượt chạy với câu viết lại hoàn hảo")
        else:
            command.add_argument("run")
            command.add_argument("--oracle", required=True)
    args = parser.parse_args()
    items = read_jsonl(args.goldset)

    if args.action == "questions":
        lines = [json.dumps(item, ensure_ascii=False) for item in oracle_items(items)]
        (RESULTS / f"{args.name}.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"{len(lines)} câu nối tiếp")
        return
    result = report(items, args.run, args.oracle)
    text = json.dumps(result, ensure_ascii=False, indent=1) + "\n"
    (RESULTS / f"causes-{args.run}.json").write_text(text, encoding="utf-8")
    print(f"{args.run}: đúng {result['right']}/{result['n']}, chưa đúng theo khâu: {result['byCause']}")
    print(f"Câu nối tiếp: {result['followUps']}")


if __name__ == "__main__":
    main()
