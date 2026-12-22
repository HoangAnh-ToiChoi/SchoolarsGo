from pathlib import Path

import pytest

from chatbot.data.chunk import handbook_chunks

HANDBOOK = Path(__file__).resolve().parents[1] / "handbook"
ARTICLES = sorted(HANDBOOK.glob("*.md"))


def test_has_all_approved_articles():
    assert [path.stem for path in ARTICLES] == [
        "baiLuan", "gpa", "hoSo", "ielts", "lichChuanBi", "luaDao", "phongVan", "taiChinh",
        "thuGioiThieu", "visa",
    ]  # fmt: skip


@pytest.mark.parametrize("path", ARTICLES, ids=lambda path: path.stem)
def test_article_skeleton(path):
    lines = path.read_text(encoding="utf-8").splitlines()
    assert sum(line.startswith("# ") for line in lines) == 1
    assert lines[0].startswith("# ")
    assert "## Nguồn tham khảo" in lines
    # Mục nguồn không thành chunk; các mục còn lại chunk theo heading
    chunks = handbook_chunks(path, path.read_text(encoding="utf-8"))
    assert all(chunk.kind == "handbook" and "Nguồn tham khảo" not in chunk.title for chunk in chunks)
