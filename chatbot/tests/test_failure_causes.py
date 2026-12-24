"""Xếp câu chưa đúng về đúng khâu hỏng."""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent / "eval"))

import failureCauses  # noqa: E402

ROW = {"error": None, "canned": False}


@pytest.mark.parametrize(
    ("row", "is_hit", "is_oracle_hit", "cause"),
    [
        ({"error": "ReadTimeout"}, True, True, "lỗi hạ tầng"),
        # Câu mẫu từ chối cho một câu đáng ra trả lời được
        ({"canned": True}, False, True, "viết lại câu hỏi"),
        ({}, False, True, "viết lại câu hỏi"),
        ({}, False, False, "tìm tài liệu"),
        ({}, False, None, "tìm tài liệu"),
        ({}, True, False, "viết câu trả lời"),
        ({}, None, None, "viết câu trả lời"),
    ],
)
def test_cause(row, is_hit, is_oracle_hit, cause):
    assert failureCauses.cause_of({**ROW, **row}, is_hit, is_oracle_hit) == cause


def test_oracle_questions_have_no_history():
    path = Path(__file__).parent.parent / "eval/devV2.jsonl"
    items = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
    oracle = failureCauses.oracle_items(items)
    assert len(oracle) == 10
    assert all(item["question"] == item["rewritten"] and not item["history"] for item in oracle)
