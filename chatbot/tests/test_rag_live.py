import pytest

from chatbot.data.chunk import handbook_chunks
from chatbot.data.load import load_index
from chatbot.data.vectors import encode_chunks
from chatbot.graph.mock import rerank
from chatbot.retrieval.encoder import MockEncoder
from chatbot.retrieval.handbook import chunk_doc
from chatbot.retrieval.rag_live import make_search_rag, payload_filters, queries_of, search_chunks
from chatbot.schemas.chat import ChatRequest, Filters, Understanding
from tests.conftest import fixture_id


class CountingEncoder(MockEncoder):
    def __init__(self) -> None:
        self.batches: list[list[str]] = []

    def encode(self, texts):
        self.batches.append(list(texts))
        return super().encode(texts)


@pytest.fixture
def loaded(chunks, tmp_path, client):
    vectors = tmp_path / "vectors.parquet"
    encode_chunks(chunks, MockEncoder(), vectors)
    load_index(client, chunks, vectors, None)
    return client


HANDBOOK = """# Xin visa du học

## Giấy tờ cần có

Hộ chiếu còn hạn, thư mời nhập học và giấy chứng minh tài chính.

## Thời điểm nộp

Nộp hồ sơ xin visa trước ngày bay ít nhất hai tháng.
"""


@pytest.fixture
def with_handbook(chunks, tmp_path, client):
    page = tmp_path / "visa.md"
    page.write_text(HANDBOOK, encoding="utf-8")
    every = [*chunks, *handbook_chunks(page, HANDBOOK)]
    vectors = tmp_path / "vectors.parquet"
    encode_chunks(every, MockEncoder(), vectors)
    load_index(client, every, vectors, None)
    return client


def understanding(text: str, en: str = "", **filters) -> Understanding:
    return Understanding(rewrittenVi=text, queryEn=en or text, intent="rag", filters=filters)


def test_queries_are_deduplicated_in_order():
    assert queries_of("hạn nộp?", understanding("hạn nộp?", "deadline")) == ["hạn nộp?", "deadline"]


def test_payload_filters_include_any_and_international():
    filters = Filters(scholarshipId="s-1", country="Japan", degree="Master", maxGpa=3.0)
    assert payload_filters(filters) == {
        "scholarshipId": "s-1",
        "country": ["Japan", "International"],
        "degree": ["Master", "Any"],
    }
    assert payload_filters(Filters()) == {}


def no_facts(ids: list[str]) -> dict:
    return {}


@pytest.mark.anyio
async def test_search_rag_encodes_one_batch_and_finds_scholarship(loaded):
    encoder = CountingEncoder()
    search_rag = make_search_rag(encoder, loaded, no_facts)
    found = understanding("học bổng chính phủ Nhật Bản sinh hoạt phí", "chính phủ Nhật Bản scholarship")
    docs = await search_rag(ChatRequest(message="học bổng Nhật Bản sinh hoạt phí"), found)
    assert len(encoder.batches) == 1 and len(encoder.batches[0]) == 3
    assert docs[0].id.startswith(f"scholarship:{fixture_id('10')}")
    assert len(docs) <= 20
    assert len(await rerank(found, docs)) == 5


@pytest.mark.anyio
async def test_scholarship_filter_keeps_only_that_scholarship(loaded):
    search_rag = make_search_rag(MockEncoder(), loaded, no_facts)
    focused = understanding("điều kiện", scholarshipId=fixture_id("14"))
    docs = await search_rag(ChatRequest(message="điều kiện"), focused)
    assert docs and {doc.id.split("#")[0] for doc in docs} == {f"scholarship:{fixture_id('14')}"}


def test_unknown_country_is_relaxed_but_scholarship_is_not(loaded):
    encoder = MockEncoder()
    assert search_chunks(encoder, loaded, ["học phí"], {"country": ["Atlantis", "International"]})
    assert search_chunks(encoder, loaded, ["học phí"], {"scholarshipId": "không-có"}) == []


def test_handbook_passes_the_country_and_degree_filters(with_handbook):
    """Hỏi cẩm nang mà nhắc tên nước ("xin visa du học Nhật cần giấy tờ gì"): bộ lọc nước không được loại bài
    cẩm nang, còn đoạn học bổng thì vẫn phải đúng nước."""
    filters = {"country": ["Japan", "International"], "degree": ["Master", "Any"]}
    found = search_chunks(MockEncoder(), with_handbook, ["xin visa du học cần giấy tờ gì"], filters)
    assert any(chunk.kind == "handbook" for chunk in found)
    assert {chunk.country for chunk in found if chunk.kind == "scholarship"} <= {"Japan", "International"}
    assert any(chunk.kind == "scholarship" for chunk in found)


def test_handbook_alone_does_not_stop_the_search_from_widening(with_handbook):
    # Nước model điền không có trong dữ liệu: chỉ còn bài cẩm nang qua được bộ lọc thì vẫn phải nới
    found = search_chunks(MockEncoder(), with_handbook, ["học phí"], {"country": ["Atlantis"]})
    assert any(chunk.kind == "scholarship" for chunk in found)
    # Đang xem một học bổng thì chỉ lấy đoạn của nó, kể cả khi có bộ lọc nước
    one = {"scholarshipId": fixture_id("14"), "country": ["Japan", "International"]}
    kept = search_chunks(MockEncoder(), with_handbook, ["xin visa"], one)
    assert kept and {chunk.scholarshipId for chunk in kept} == {fixture_id("14")}


def test_only_the_fact_chunk_may_carry_fact_lines(chunks):
    """Trang web tự viết "Hạn nộp: ..." thì không được ngang hàng với dòng đã kiểm."""
    facts = next(chunk for chunk in chunks if chunk.chunkId.endswith("#keyInfo"))
    text = "Vela › Quyền lợi\n\nCó bảo hiểm.\nHạn nộp: 30/06/2027"
    prose = facts.model_copy(update={"chunkId": "scholarship:v#benefits", "text": text})
    assert chunk_doc(prose).text == "Vela › Quyền lợi\n\nCó bảo hiểm."
    assert chunk_doc(facts).text == facts.text
