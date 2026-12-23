import dataclasses

import pytest

from chatbot.graph.build import build_graph
from chatbot.graph.mock import MOCK_DEPS
from chatbot.nodes.replies import GREETING_REPLY
from tests.helpers import collect, shape

pytestmark = pytest.mark.anyio

CASES = [
    ("chào bạn", "greeting", ["step:understand", "step:generate", "token", "done"]),
    ("thời tiết hôm nay thế nào", "outOfScope", ["step:understand", "step:generate", "token", "done"]),
    (
        "hạn nộp học bổng Chevening",
        "sql",
        ["step:understand", "step:retrieve", "step:generate", "token", "sources", "done"],
    ),
    (
        "điều kiện học bổng Chevening thế nào",
        "rag",
        ["step:understand", "step:retrieve", "step:rerank", "step:generate", "token", "sources", "done"],
    ),
    (
        "điều kiện và hạn nộp học bổng Chevening",
        "hybrid",
        ["step:understand", "step:retrieve", "step:rerank", "step:generate", "token", "sources", "done"],
    ),
]


@pytest.mark.parametrize(("message", "intent", "expected"), CASES)
async def test_each_intent_emits_expected_events(message, intent, expected):
    events = await collect(build_graph(MOCK_DEPS), message, conversationId="c-1")
    assert shape(events) == expected
    assert events[-1]["data"] == {"conversationId": "c-1", "intent": intent}


async def test_greeting_streams_canned_reply_without_retrieval():
    events = await collect(build_graph(MOCK_DEPS), "chào bạn")
    text = "".join(item["data"] for item in events if item["event"] == "token")
    assert text == GREETING_REPLY


async def test_hybrid_runs_sql_and_rag_once_and_generates_once():
    calls: list[str] = []

    def spy(name, fn):
        async def wrapped(*args):
            calls.append(name)
            return await fn(*args)

        return wrapped

    async def complete(request, docs):
        calls.append("complete")
        async for token in MOCK_DEPS.complete(request, docs):
            yield token

    deps = dataclasses.replace(
        MOCK_DEPS,
        search_sql=spy("sql", MOCK_DEPS.search_sql),
        search_rag=spy("rag", MOCK_DEPS.search_rag),
        complete=complete,
    )
    events = await collect(build_graph(deps), "điều kiện và hạn nộp học bổng Chevening")
    assert sorted(calls) == ["complete", "rag", "sql"]
    sources = next(item["data"] for item in events if item["event"] == "sources")
    # SQL và RAG cùng trả học bổng Chevening: gộp thành một nguồn [1]
    assert [source["n"] for source in sources] == [1, 2]
    assert sources[0]["url"] == "/scholarships/chevening-2027"


async def test_scholarship_id_becomes_default_filter():
    seen = {}

    async def search_rag(request, understanding):
        seen.update(understanding.filters.model_dump(exclude_none=True))
        return []

    deps = dataclasses.replace(MOCK_DEPS, search_rag=search_rag)
    events = await collect(build_graph(deps), "điều kiện học bổng này thế nào", scholarshipId="s-9")
    assert seen == {"scholarshipId": "s-9"}
    # Không có tài liệu thì không phát sự kiện sources
    assert "sources" not in shape(events)


async def test_number_question_without_a_match_is_searched_by_meaning():
    """Câu về cẩm nang bị xếp vào nhánh SQL, hoặc tên học bổng không có trong dữ liệu."""

    async def nothing(understanding):
        return []

    deps = dataclasses.replace(MOCK_DEPS, search_sql=nothing)
    names = shape(await collect(build_graph(deps), "hạn nộp học bổng Chevening"))
    assert names[:4] == ["step:understand", "step:retrieve", "step:rerank", "step:generate"]


def replying(text: str):
    async def complete(request, docs):
        yield text

    return dataclasses.replace(MOCK_DEPS, complete=complete)


async def test_answer_without_a_source_shows_no_unrelated_cards():
    refused = await collect(build_graph(replying("Mình chưa có dữ liệu.")), "hạn nộp học bổng Chevening")
    assert "sources" not in shape(refused)
    cited = await collect(build_graph(replying("Hạn 03/11/2026 [1].")), "hạn nộp học bổng Chevening")
    assert "sources" in shape(cited)


async def test_empty_answer_is_an_error_so_express_falls_back():
    with pytest.raises(RuntimeError):
        await collect(build_graph(replying(" \n")), "hạn nộp học bổng Chevening")
