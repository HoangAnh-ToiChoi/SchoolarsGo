"""Khớp tên học bổng. Tên trong test là tên bịa: không viết luật theo câu nào của goldset."""

import pytest

from chatbot.data.sync_db import sync_rows
from chatbot.retrieval.name_match import match_names
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import Understanding
from tests.conftest import TODAY

TITLES = {
    "alba": "Alba University Global Scholarships 2027 (Fully Funded)",
    "alba2": "Alba University Research Awards 2027",
    "north": "Northfield Global Scholarship",
    "kln": "Kingdom of Lorem Nation Scholarship 2027",
    "si": "SI Scholarship for Global Professionals",
    "peru": "Peru Government Scholarship 2027",
    "vela": "VelaUniversity Graduate Program",
    **{f"other{i}": f"Global Research Scholarship number{i}" for i in range(6)},
}


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("hạn nộp học bổng Northfield là khi nào", ["north"]),
        # Hai bản cùng trường: bản khớp nhiều chữ hơn đứng trước
        ("Alba Global scholarship deadline", ["alba", "alba2"]),
        ("học bổng KLN cần IELTS bao nhiêu", ["kln"]),
        # Tên rút gọn là tiền tố đủ dài của "VelaUniversity"
        ("VelaUni có hạn chưa", ["vela"]),
        # Hai tên trong câu so sánh: mỗi tên có đại diện trước, bản cùng trường xếp sau
        ("so sánh Alba Global với KLN", ["alba", "kln", "alba2"]),
        # Chữ chung, năm, "sĩ" bỏ dấu và tên nước không phải là tên học bổng
        ("global research scholarship 2027", []),
        ("học bổng tiến sĩ toàn phần", []),
        ("scholarships in Peru", []),
        ("", []),
    ],
)
def test_match_names(text, expected):
    assert match_names([text], TITLES, places=["Peru"]) == expected


def test_matches_are_capped():
    titles = {str(i): f"Unique{i} Scholarship" for i in range(9)}
    assert len(match_names([" ".join(f"unique{i}" for i in range(9))], titles)) == 3


def search(connect, text: str, **filters) -> list[str]:
    understanding = Understanding(rewrittenVi=text, queryEn=text, intent="sql", filters=filters)
    return [doc.scholarshipId for doc in run_tool(connect, understanding, TODAY)]


@pytest.fixture
def named(pg_connect, sample_rows):
    """Bảng thật: 6 học bổng hạn gần + 1 học bổng tên riêng hạn xa nhất (tìm bằng bộ lọc không tới)."""
    base = sample_rows[0].model_copy(update={"is_active": True, "country": "Sweden", "degree": "Master"})
    rows = [
        base.model_copy(
            update={
                "id": f"00000000-0000-4000-8000-0000000009{i:02d}",
                "slug": f"other-{i}",
                "title": f"Plain Scholarship {i}",
                "deadline": f"2027-01-{i + 1:02d}",
            }
        )
        for i in range(6)
    ]
    target = {
        "id": "00000000-0000-4000-8000-000000000999",
        "slug": "nf",
        "title": "Northfield Global Scholarship",
    }
    rows.append(base.model_copy(update={**target, "deadline": "2027-12-31"}))
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, rows)
    return pg_connect, target["id"]


def test_sql_search_finds_scholarship_by_name(named):
    connect, target = named
    found = search(connect, "hạn nộp học bổng Northfield", country="Sweden")
    assert found[0] == target and len(found) == 5 and len(set(found)) == 5
    # Bộ lọc LLM đoán sai bậc không che mất học bổng được gọi tên
    assert search(connect, "Northfield", degree="PhD")[0] == target


def test_named_expired_scholarship_is_returned_with_its_status(pg_connect, sample_rows):
    base = sample_rows[0].model_copy(update={"is_active": True, "country": "Sweden", "degree": "Master"})
    ids = [f"00000000-0000-4000-8000-0000000008{i:02d}" for i in range(3)]
    values = [
        ("Alba Chancellor Scholarship", "2020-01-31", False),
        ("Alba Scholarships for Everyone", None, True),
        ("Vela Chancellor Research Award", "2099-01-31", False),
    ]
    rows = [
        base.model_copy(
            update={"id": i, "slug": i, "title": title, "deadline": deadline, "is_active": active}
        )
        for i, (title, deadline, active) in zip(ids, values, strict=True)
    ]
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, rows)

    def docs(text):
        understanding = Understanding(rewrittenVi=text, queryEn=text, intent="sql")
        return run_tool(pg_connect, understanding, TODAY)

    found = docs("Alba Chancellor Scholarship deadline")
    assert [doc.scholarshipId for doc in found][:2] == ids[:2]
    assert "ĐÃ HẾT HẠN" in found[0].text and "31/01/2020" in found[0].text
    assert "HẾT HẠN" not in found[1].text
    # Tên chung cho cả hai bản: chỉ đưa bản đang mở
    assert [doc.scholarshipId for doc in docs("học bổng Alba")] == [ids[1]]
    # Bị tắt nhưng chưa qua hạn: không được nói là hết hạn
    assert ids[2] not in [doc.scholarshipId for doc in docs("Vela Chancellor Research")]


def test_sql_search_without_a_name_is_unchanged(named):
    connect, target = named
    # Không gọi tên thì xếp theo hạn: học bổng này hạn muộn nhất nên đứng cuối nhóm 7 học bổng Thụy Điển
    assert search(connect, "học bổng ở Thụy Điển", country="Sweden").index(target) == 6
