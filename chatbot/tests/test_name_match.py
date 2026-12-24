"""Khớp tên học bổng. Tên trong test là tên bịa: không viết luật theo câu nào của goldset."""

import pytest

from chatbot.data.sync_db import sync_rows
from chatbot.retrieval.name_match import find_names, match_names, official_names
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import Filters, Understanding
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
        # Nhắc trọn tên một bản thì không kéo theo bản khác cùng trường; nhắc mỗi tên trường thì trả cả hai
        ("Alba Global scholarship deadline", ["alba"]),
        ("học bổng của Alba", ["alba", "alba2"]),
        ("học bổng KLN cần IELTS bao nhiêu", ["kln"]),
        # Tên rút gọn là tiền tố đủ dài của "VelaUniversity"
        ("VelaUni có hạn chưa", ["vela"]),
        ("so sánh Alba Global với KLN", ["alba", "kln"]),
        # Tên không có trong dữ liệu: không lấy học bổng trùng một chữ chung thế chỗ
        ("hạn nộp Zorbex Research Award", []),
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
    assert len(match_names([" ".join(f"unique{i}" for i in range(9))], titles)) == 5


def test_shared_name_of_many_scholarships_is_a_family():
    fields = ("Law", "Art", "Music", "Botany", "Physics", "Ethics")
    titles = {field: f"Loremia Joint Master in {field}" for field in fields}
    assert find_names(["học bổng Loremia"], titles).family
    # Nhắc rõ một bản thì không phải tên chung, và bản đó đứng đầu
    asked = find_names(["học bổng Loremia Botany"], titles)
    assert not asked.family and asked.ids[0] == "Botany"


def test_title_quoted_in_full_beats_similar_titles():
    titles = {
        "all": "Loremia University Scholarships 2027 (Fully Funded)",
        "law": "Loremia Law Scholarship",
        "art": "Loremia Art Scholarship",
        "master": "Loremia Masters Scholarship",
        "bachelor": "Loremia Undergraduate Scholarship",
        **{f"more{i}": f"Loremia Prize number{i}" for i in range(4)},
    }
    for key in ("all", "master", "bachelor"):
        found = find_names([f"Hạn nộp {titles[key]} là khi nào?"], titles)
        assert found.ids == [key] and not found.family, key
    both = match_names(["so sánh Loremia Masters Scholarship với Loremia Law Scholarship"], titles)
    assert set(both) == {"master", "law"}


def test_country_in_a_name_counts_and_acronyms_start_the_title():
    titles = {f"g{i}": f"Global Award number{i}" for i in range(4)} | {
        "korea": "Global Korea Scholarship",
        "bio": "Loremia Applied Botany Of Rivers",
    }
    assert match_names(["Global Korea Scholarship cho ai"], titles, places=["Korea"])[0] == "korea"
    assert match_names(["học bổng AOR"], titles) == [] and match_names(["học bổng LABR"], titles) == ["bio"]


def test_translated_name_and_accents():
    titles = {
        "royal": "2027 Royal Loremia Government Scholarship",
        "kizuna": "Học bổng Kizuna của Quỹ Bảo Tồn (diện học tập)",
        "kizuna2": "Học bổng Kizuna cho người tự túc",
        "seiho": "Học bổng Hiệp hội Bảo hiểm",
    }
    # Bản tiếng Việt dịch mất tên, bản tiếng Anh nhắc trọn tiêu đề
    asked = ("học bổng Chính phủ Hoàng gia Loremia", "Royal Loremia Government scholarship")
    assert match_names(asked, titles) == ["royal"]
    # Chữ tiếng Việt phân định hai bản cùng quỹ, "bao nhiêu" không khớp "Bảo hiểm"
    assert match_names(("Kizuna diện học tập được bao nhiêu", "Kizuna amount"), titles)[0] == "kizuna"
    assert "seiho" not in match_names(("học bổng bao nhiêu tiền", "how much"), titles)


@pytest.mark.parametrize(
    ("vietnamese", "english", "unknown"),
    [
        # Đứng ngay cạnh "học bổng" thì viết thường cũng là tên
        ("hạn nộp học bổng zorbex", "zorbex scholarship deadline", {"zorbex"}),
        ("Zorbex có những học bổng nào?", "What scholarships does Zorbex offer?", {"zorbex"}),
        ("học bổng 2027 của quỹ Zorbex", "2027 scholarships from the Zorbex foundation", {"zorbex"}),
        # Chuyện của người hỏi, chữ dịch được, tên nước: không phải tên học bổng
        ("mình thích lofi, có học bổng nào không", "I like lofi, any scholarships?", set()),
        ("học bổng ngành y", "medicine scholarships", set()),
        ("học bổng Peru", "Peru scholarships", set()),
        ("học bổng Alba", "Alba scholarships", set()),
    ],
)
def test_word_beside_the_noun_is_a_name(vietnamese, english, unknown):
    assert find_names((vietnamese, english), TITLES, places=["Peru"]).unknown == unknown


def test_unknown_name_never_falls_back_to_a_shared_common_word():
    titles = {
        "clean": "Loremia Clean Energy Scholarship",
        "innovation": "Alba Global Innovation Scholarship",
        "leaders": "Alba Global Leaders Scholarship",
    }
    assert match_names(["học bổng Zorbex Energy", "Zorbex Energy scholarship"], titles) == []
    # Tiêu đề chỉ toàn chữ chung: cặp chữ hiếm vẫn là tên
    assert (
        match_names(["học bổng Global Innovation", "Global Innovation scholarship"], titles)[0]
        == "innovation"
    )


def test_acronym_is_not_a_short_form_of_a_country():
    titles = {"nus": "National University of Singapore Scholarship", "singa": "SINGA Award (A*STAR)"}
    asked = ("học bổng SINGA hạn khi nào", "SINGA scholarship deadline")
    assert match_names(asked, titles, places=["Singapore"]) == ["singa"]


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
    # Gọi đích danh thì không điền thêm học bổng khác cùng nước
    assert found == [target]
    # Hỏi học bổng khác thì có, học bổng được nhắc tên vẫn đứng đầu
    listed = search(connect, "ngoài Northfield còn học bổng nào ở Thụy Điển", country="Sweden")
    assert listed[0] == target and len(listed) == 5
    # Bộ lọc LLM đoán sai bậc không che mất học bổng được gọi tên
    assert search(connect, "Northfield", degree="PhD")[0] == target


def test_shared_name_lists_the_family_and_counts_it(pg_connect, sample_rows):
    base = sample_rows[0].model_copy(update={"is_active": True, "country": "Sweden", "degree": "Master"})
    rows = [
        base.model_copy(
            update={
                "id": f"00000000-0000-4000-8000-0000000007{i:02d}",
                "slug": f"family-{i}",
                "title": f"Loremia Joint Master in Field{i}",
                "deadline": f"2027-02-{20 - i:02d}",
            }
        )
        for i in range(12)
    ]
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, rows)
    question = Understanding(rewrittenVi="hạn học bổng Loremia", queryEn="Loremia deadline", intent="sql")
    docs = run_tool(pg_connect, question, TODAY)
    assert len(docs) == 10 and {doc.totals.open for doc in docs} == {12}
    assert docs[0].scholarshipId == rows[-1].id and not any(doc.named for doc in docs)
    # Bộ lọc đoán sai nước vẫn ra đủ, câu rag để RAG chọn đoạn
    wrong = question.model_copy(update={"filters": Filters(country="Japan")})
    assert len(run_tool(pg_connect, wrong, TODAY)) == 10
    assert run_tool(pg_connect, question.model_copy(update={"intent": "rag"}), TODAY) == []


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
    # Bản đang mở chỉ trùng một chữ của tên được hỏi thì không đi kèm
    assert [doc.scholarshipId for doc in found] == ids[:1]
    assert "ĐÃ HẾT HẠN" in found[0].text and "31/01/2020" in found[0].text
    both = docs("so sánh Alba Scholarships for Everyone và Alba Chancellor Scholarship")
    assert {doc.scholarshipId: doc.facts.state for doc in both} == {ids[0]: "closed", ids[1]: "unknown"}
    # Tên chung cho cả hai bản: chỉ đưa bản đang mở
    assert [doc.scholarshipId for doc in docs("học bổng Alba")] == [ids[1]]
    # Bị tắt nhưng chưa qua hạn: không được nói là hết hạn
    assert ids[2] not in [doc.scholarshipId for doc in docs("Vela Chancellor Research")]


def test_unknown_name_does_not_bring_unrelated_scholarships(named):
    connect, _ = named
    assert search(connect, "hạn nộp học bổng Zorblax") == []
    # LLM đoán thêm nước thì cũng không đưa học bổng khác của nước đó
    assert search(connect, "hạn nộp học bổng Zorblax", country="Sweden") == []


def test_well_known_name_finds_the_official_title():
    titles = {"a": "Hungarian Government Scholarship 2027", "b": "Swedish Institute Scholarships"}
    asked = [official_names("hạn học bổng Stipendium Hungaricum")] * 2
    assert match_names(asked, titles) == ["a"]


def test_sql_search_without_a_name_is_unchanged(named):
    connect, target = named
    # Không gọi tên thì xếp theo hạn: học bổng này hạn muộn nhất nên đứng cuối nhóm 7 học bổng Thụy Điển
    assert search(connect, "học bổng ở Thụy Điển", country="Sweden").index(target) == 6
