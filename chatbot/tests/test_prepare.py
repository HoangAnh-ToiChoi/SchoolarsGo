from datetime import date
from pathlib import Path

from chatbot.cli import main
from chatbot.data.chunk import MAX_CHUNK_CHARS, handbook_chunks, slugify, split_long
from chatbot.data.prepare import prepare, read_chunks, read_rows

FIXTURES = Path(__file__).parent / "fixtures"
TODAY = date(2026, 12, 21)


def fixture_id(suffix: str) -> str:
    return f"00000000-0000-4000-8000-0000000000{suffix}"


def test_prepare_fixture_report():
    chunks, report = prepare(read_rows(FIXTURES / "scholarships.sample.jsonl"), None, TODAY)
    assert report.total == 20
    assert report.closedIds == [fixture_id(s) for s in ("06", "07", "19")]
    assert report.needsReviewIds == [fixture_id(s) for s in ("03", "09", "20")]
    assert report.duplicateIds == [fixture_id("01")]
    assert report.indexed == 13
    assert report.chunks == len(chunks)
    assert fixture_id("18") in {chunk.scholarshipId for chunk in chunks}  # hạn hôm nay vẫn mở


def test_scholarship_chunk_has_breadcrumb_and_metadata():
    chunks, _ = prepare(read_rows(FIXTURES / "scholarships.sample.jsonl"), None, TODAY)
    chunk = next(c for c in chunks if c.chunkId == f"scholarship:{fixture_id('02')}#eligibility")
    assert chunk.text.startswith("Học bổng Giả Đại học Melbourne › Điều kiện\n\n- Có bằng cử nhân")
    assert (chunk.kind, chunk.country) == ("scholarship", "Australia")
    assert chunk.url == "/scholarships/hoc-bong-gia-2"
    assert chunk.cleanVersion == 1


def test_split_long_respects_limit_and_keeps_text():
    text = "\n".join(f"Dòng số {i} " + "x" * 90 for i in range(40))
    parts = split_long(text)
    assert len(parts) > 1
    assert all(len(part) <= MAX_CHUNK_CHARS for part in parts)
    assert "\n".join(parts) == text


def test_handbook_chunks_by_heading_skip_references_and_empty():
    markdown = (
        "# Cẩm nang IELTS\n\n## Chuẩn bị\n\nNên thi trước hạn nộp 2 tháng.\n\n"
        "### Đăng ký thi\n\nĐăng ký ở IDP.\n\n"
        "## Bài luận\n\n## Nguồn tham khảo\n\n- https://ielts.org/guide\n"
    )
    chunks = handbook_chunks(Path("ielts.md"), markdown)
    assert [c.chunkId for c in chunks] == ["handbook:ielts#chuan-bi", "handbook:ielts#chuan-bi-dang-ky-thi"]
    assert chunks[1].text.startswith("Cẩm nang IELTS › Chuẩn bị › Đăng ký thi\n\n")
    assert {c.url for c in chunks} == {"https://ielts.org/guide"}


def test_slugify_vietnamese():
    assert slugify("Đăng ký thi IELTS") == "dang-ky-thi-ielts"


def test_cli_prepare_writes_parquet_and_report(tmp_path):
    source = str(FIXTURES / "scholarships.sample.jsonl")
    main(["prepare", "--in", source, "--handbook", str(tmp_path), "--out", str(tmp_path)])
    assert (tmp_path / "prepare.report.json").exists()
    assert len(read_chunks(tmp_path / "chunks.parquet")) > 0
