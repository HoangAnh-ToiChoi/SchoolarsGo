"""Một dòng dữ liệu hỏng không được kéo theo cả công cụ, và không được báo thành lỗi đầu vào."""

import logging

import pytest
from pydantic import BaseModel

from chatbot.mcp.limits import Gate
from chatbot.mcp.rank_client import RankClient
from chatbot.mcp.server import ScholarsGoServer
from chatbot.mcp.tools import add_tools
from tests.test_mcp_tools import TODAY, FakeStore, milestone, row

pytestmark = pytest.mark.anyio
MARK = "zqxprivate"
GOOD = milestone("2027-01-10")
BROKEN = {
    "note = null": [{**GOOD, "note": None}],
    "kind lạ": [{**GOOD, "kind": MARK}],
    "ngày sai dạng": [{**GOOD, "date": f"{MARK} 2027"}],
    "ngày sai dạng ở mốc của trường": [GOOD, {**GOOD, "kind": "admission", "date": "31/01/2027"}],
    "không phải danh sách mốc": [MARK],
}


def broken_row(deadlines: list) -> dict:
    return row("bad", title="Lorem Broken Award", deadline=None) | {
        "deadlines": deadlines, "summary": None, "field_of_study": None,
    }  # fmt: skip


def make_server(store) -> ScholarsGoServer:
    server = ScholarsGoServer(Gate())
    add_tools(server, store, RankClient("http://127.0.0.1:1", ""), today=lambda: TODAY)
    return server


@pytest.mark.parametrize("deadlines", BROKEN.values(), ids=BROKEN)
async def test_broken_row_is_skipped_and_logged_without_its_words(caplog, deadlines):
    caplog.set_level(logging.DEBUG)
    good = row("good", title="Lorem Good Award", summary=None, field_of_study=None, deadlines=[GOOD])
    server = make_server(FakeStore(broken_row(deadlines), good))
    calls = [
        ("searchScholarships", {}),
        ("recommendScholarships", {"field": "law"}),
        ("getScholarship", {"name": "Lorem Good Award"}),
        ("getScholarship", {"id": "bad"}),
    ]
    search, recommend, named, broken = [
        (await server.call_tool(name, arguments)).structured_content for name, arguments in calls
    ]
    assert [item["id"] for item in search["items"]] == ["good"] and search["total"] == 1
    assert [item["id"] for item in recommend["items"]] == ["good"]
    assert named["scholarship"]["id"] == "good"
    assert "Không tìm thấy" in broken["notes"][0]

    lines = [each for each in caplog.records if "id=bad" in each.getMessage()]
    assert lines and all(each.levelno >= logging.WARNING for each in lines)
    assert "Error" in lines[0].getMessage()
    assert MARK not in caplog.text and "invalidInput" not in caplog.text


class Strict(BaseModel):
    number: int


class CrashingStore:
    """Lỗi kiểu dữ liệu ở chỗ khác, không phải ở tham số."""

    def open_rows(self, today, columns=()):
        Strict(number=MARK)


async def test_data_error_is_not_blamed_on_the_input(caplog):
    caplog.set_level(logging.DEBUG)
    result = await make_server(CrashingStore()).call_tool("searchScholarships", {})
    message = result.content[0].text
    assert result.is_error and "Đầu vào" not in message and "number" not in message
    assert "code=internalError" in caplog.text and MARK not in caplog.text
