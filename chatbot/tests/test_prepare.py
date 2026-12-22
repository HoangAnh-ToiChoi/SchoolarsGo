from pathlib import Path

from chatbot.cli.main import main
from chatbot.data.chunk import MAX_CHUNK_CHARS, handbook_chunks, slugify, split_long
from chatbot.data.prepare import read_chunks
from tests.conftest import SAMPLE_JSONL, fixture_id


def test_prepare_fixture_report(prepared):
    chunks, report = prepared
    assert report.total == 20
    assert report.closedIds == [fixture_id(s) for s in ("06", "07", "19")]
    assert report.needsReviewIds == [fixture_id(s) for s in ("03", "09", "20")]
    assert report.duplicateIds == [fixture_id("01")]
    # 13 học bổng đủ chữ + 3 học bổng cần duyệt (chỉ có chunk "Thông tin chính")
    assert report.indexed == 16
    assert report.remove_ids == sorted([*report.closedIds, *report.duplicateIds])
    assert report.chunks == len(chunks)
    assert fixture_id("18") in {chunk.scholarshipId for chunk in chunks}  # hạn hôm nay vẫn mở


def test_scholarship_chunk_has_breadcrumb_and_metadata(chunks):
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


VISA = (
    "# Visa\n\n## Các loại visa\n\nTên visa từng nước.\n\n"
    "## Hồ sơ\n\n### Mỹ\n\nForm I-20. Nguồn: [Mỹ](https://us.example/visa).\n\n"
    "### Anh\n\nCần CAS. Nguồn: [giấy tờ](https://uk.example/docs), [lao](https://uk.example/tb).\n\n"
    "## Tài chính\n\nXem [chung](https://money.example).\n\n### Học bổng\n\nXin thư xác nhận.\n\n"
    "## Nguồn tham khảo\n\n- https://us.example/visa\n- https://uk.example/docs\n"
)


def test_handbook_chunk_uses_link_of_its_own_section():
    urls = {c.chunkId.split("#")[1]: c.url for c in handbook_chunks(Path("visa.md"), VISA)}
    assert urls == {
        "cac-loai-visa": "handbook/visa",  # nhiều nguồn, mục không ghi link: không đoán
        "ho-so-my": "https://us.example/visa",
        "ho-so-anh": "https://uk.example/docs",
        "tai-chinh": "https://money.example",
        "tai-chinh-hoc-bong": "https://money.example",  # lấy link của mục cha
    }


def test_handbook_long_section_keeps_link_in_every_part():
    lines = "\n".join(f"- Dòng {i} " + "x" * 90 for i in range(30))
    markdown = f"# Visa\n\n## Anh\n\n{lines}\n\nNguồn: https://uk.example/docs\n"
    chunks = handbook_chunks(Path("visa.md"), markdown)
    assert len(chunks) > 1
    assert {c.url for c in chunks} == {"https://uk.example/docs"}


def test_slugify_vietnamese():
    assert slugify("Đăng ký thi IELTS") == "dang-ky-thi-ielts"


def test_cli_prepare_writes_parquet_and_report(tmp_path):
    source = str(SAMPLE_JSONL)
    main(["prepare", "--in", source, "--handbook", str(tmp_path), "--out", str(tmp_path)])
    assert (tmp_path / "prepare.report.json").exists()
    assert len(read_chunks(tmp_path / "chunks.parquet")) > 0
