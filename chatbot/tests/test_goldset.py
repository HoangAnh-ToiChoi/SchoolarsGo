"""Kiểm định dạng bộ câu hỏi chuẩn eval/goldset.jsonl. Chỉ kiểm schema, không đọc .data/ (CI không có)."""

import json
import re
from collections import defaultdict
from pathlib import Path
from typing import get_args

import pytest

from chatbot.schemas.chat import ChatRequest, Intent

GOLDSET = Path(__file__).resolve().parents[1] / "eval" / "goldset.jsonl"
UUID = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
CHUNK_ID = re.compile(rf"^scholarship:({UUID})#(keyInfo|summary)$")
KINDS = {
    "single", "list", "hybrid", "compare", "followUp",
    "outOfScope", "greeting", "noData", "stale", "missingField",
}  # fmt: skip
SPLITS = {"dev", "test"}
CATEGORIES = {"lookup", "numeric", "followUp", "noAnswer", "dated", "outOfScope"}
# Loại câu không có đáp án trong dữ liệu: không có học bổng / chunk đúng, chờ từ chối
NO_ANSWER_KINDS = {"outOfScope", "noData", "stale"}
REQUIRED = {
    "id", "category", "kind", "intent", "question", "history", "scholarshipIds", "chunkIds",
    "answer", "answerSource", "expectRefusal", "asOf", "reviewed", "split",
}  # fmt: skip


def load_items() -> list[dict]:
    return [json.loads(line) for line in GOLDSET.read_text(encoding="utf-8").splitlines() if line.strip()]


ITEMS = load_items()


def test_ids_unique():
    ids = [item["id"] for item in ITEMS]
    assert len(ids) == len(set(ids))


def test_scholarship_not_in_both_splits():
    # Cùng học bổng (trừ câu danh sách, vốn hỏi ý khác) chỉ ở dev hoặc test: tinh chỉnh không lộ đáp án test
    splits = defaultdict(set)
    for item in ITEMS:
        if item["kind"] != "list":
            for sid in item["scholarshipIds"]:
                splits[sid].add(item["split"])
    assert all(len(found) == 1 for found in splits.values())


@pytest.mark.parametrize("item", ITEMS, ids=lambda item: item["id"])
def test_item_shape(item):
    assert REQUIRED <= item.keys()
    assert item["kind"] in KINDS
    assert item["category"] in CATEGORIES
    intents = set(get_args(Intent))
    assert item["intent"] in intents
    assert set(item.get("altIntents", [])) <= intents
    assert isinstance(item["reviewed"], bool)
    assert item["split"] in SPLITS
    assert item["answer"].strip()
    # history + question phải gửi được tới /v1/chat đúng hợp đồng
    ChatRequest.model_validate({"message": item["question"], "history": item["history"]})


@pytest.mark.parametrize("item", ITEMS, ids=lambda item: item["id"])
def test_item_references(item):
    assert all(re.fullmatch(UUID, sid) for sid in item["scholarshipIds"])
    for chunk_id in item["chunkIds"]:
        match = CHUNK_ID.match(chunk_id)
        assert match, chunk_id
        assert match.group(1) in item["scholarshipIds"]
    if item["kind"] in NO_ANSWER_KINDS | {"greeting"}:
        assert item["scholarshipIds"] == [] and item["chunkIds"] == []
        assert item["expectRefusal"] is (item["kind"] != "greeting")
    else:
        assert item["scholarshipIds"] and item["chunkIds"]
    if item["kind"] == "followUp":
        assert item["history"]
    # ignoreIds: lỗi dữ liệu, không tính đúng cũng không tính sai; không được trùng đáp án
    ignore_ids = item.get("ignoreIds", [])
    assert isinstance(ignore_ids, list)
    assert all(isinstance(sid, str) and re.fullmatch(UUID, sid) for sid in ignore_ids)
    assert not set(ignore_ids) & set(item["scholarshipIds"])
    if item["kind"] == "missingField":
        assert item["expectRefusal"] is True
    for fact in item.get("facts", []):
        assert fact.keys() == {"scholarshipId", "field", "value"}
        assert re.fullmatch(UUID, fact["scholarshipId"])
    # listQuery: điều kiện để eval/checkGoldset.py tính lại danh sách đáp án
    if item["kind"] == "list":
        assert isinstance(item.get("listQuery"), dict)
    elif "listQuery" in item:
        assert item["kind"] == "noData"
    # Câu danh sách chấm recall là chính (goldset.review.md, mục Chấm câu danh sách)
    assert item.get("scoring") == ("recall" if item["kind"] == "list" else None)
