"""Bảng hồi quy của tìm theo tên trên tiêu đề và nước thật (eval/v2Facts.json), không cần Postgres."""

import json
from functools import cache
from pathlib import Path

import pytest

from chatbot.mcp.find_name import NameMatches, find_by_name
from chatbot.retrieval.name_match import phrase

FACTS = json.loads((Path(__file__).parents[1] / "eval/v2Facts.json").read_text(encoding="utf-8"))
# Bản bị tắt thì công cụ không thấy
SERVED = [each for each in FACTS["scholarships"] if each["is_active"]]
TITLES = {each["fullId"]: each["title"] for each in SERVED}
COUNTRIES = {each["fullId"]: each["country"] for each in SERVED}


def names(text: str) -> list[str]:
    return [name.strip() for name in text.replace("\n", " ").split(";")]


@cache
def find(name: str) -> NameMatches:
    return find_by_name(name, TITLES, COUNTRIES)


FOUND = names("""
chevening; hoc bong chevening anh; Chevening UK 2027; học bổng chính phủ Anh; gks; GKS Hàn Quốc; gks
2027; học bổng Eiffel Pháp 2027; học bổng chính phủ Ý; hoc bong chinh phu y; hoc bong chinh phu an do;
stipendium hungaricum; manaaki; học bổng Manaaki New Zealand; gates cambridge anh; knight hennessy;
knight hennessy stanford; daad đức; daad epos; helmut schmidt; erasmus; erasmus mundus 2027; ares bỉ; adb
jsp; hoc bong nitori nhat; honjo; snu; postech; koica; kdi; TaiwanICDF; mis malaysia; nus singapore; ntu;
hoc bong hiep dinh trung quoc; đề án 89; vinuni; hoc bong ton duc thang; vingroup anu; rmit vietnam; đại
học rmit; lund; uppsala; học bổng đại học Lund Thụy Điển; amsterdam merit; holland scholarship;
groningen; wageningen; leiden lexs; bath great; great scholarship vietnam; học bổng GREAT Anh 2027;
warwick chancellor; đại học sheffield; reach oxford; rotary yoneyama; yoneyama; ajinomoto; aeon; Hong
Kong PhD Fellowship; unsw scientia; rtp australia; rtp úc
""")
NOT_DIRECT = names("""
học bổng y khoa; hoc bong y khoa; y tế; ngành y; y dược; học bổng nông nghiệp; học bổng luật; bảo hiểm;
văn hóa; chuyên gia; Chevening Nhật Bản; chevening nhat ban; Chevening Australia; Eiffel Đức; GKS Nhật
Bản; Fulbright; MEXT; eth zurich; học bổng toàn phần; học bổng du học Đức
""")
MISSING = names("""
hoc bong y khoa; hoc bong y te; nganh y; y duoc; tien si; hoc bong thac si; bac si; Chevening Nhật Bản;
chevening nhat ban; chevening duc; eiffel duc; gks nhat ban; Chính phủ Nhật; chinh phu nhat; Fulbright;
MEXT; hoc bong AI
""")


@pytest.mark.parametrize("name", FOUND)
def test_known_way_to_call_a_scholarship(name):
    assert find(name).ids


@pytest.mark.parametrize("name", NOT_DIRECT)
def test_never_a_direct_answer(name):
    ids, sure = find(name)
    assert len(ids) != 1 or not sure


@pytest.mark.parametrize("name", MISSING)
def test_not_found(name):
    assert find(name).ids == []


@pytest.mark.parametrize("name", ["SI Scholarship", "học bổng SI", "SI Thụy Điển", "hoc bong si thuy dien"])
def test_two_letter_acronym_written_in_the_title(name):
    assert "Swedish Institute SI Scholarship For Global Professionals 2027" in map(TITLES.get, find(name).ids)


@pytest.mark.parametrize("name", ["nus", "hkpfs", "anu", "nus scholarship", "học bổng nus", "si scholarship"])
def test_letter_case_does_not_matter(name):
    assert find(name).ids and find(name) == find(name.upper()) == find(name.title())


@pytest.mark.parametrize(
    ("bare", "accented"),
    [
        ("kaist han quoc", "KAIST Hàn Quốc"),
        ("jasso nhat ban", "JASSO Nhật Bản"),
        ("eiffel phap", "Eiffel Pháp"),
        ("daad duc", "DAAD Đức"),
        ("vlir uos bi", "VLIR-UOS Bỉ"),
        ("kth thuy dien", "KTH Thụy Điển"),
        ("csc trung quoc", "CSC Trung Quốc"),
        ("hoc bong erasmus mundus chau au", "học bổng Erasmus Mundus châu Âu"),
    ],
)
def test_country_typed_without_accents(bare, accented):
    assert find(bare).ids and find(bare) == find(accented)


@pytest.mark.parametrize("change", [str, str.lower, str.upper])
def test_every_full_title_gives_exactly_itself(change):
    wrong = [title for key, title in TITLES.items() if find(change(title)) != ([key], True)]
    assert wrong == []


@pytest.mark.parametrize("name", ["JAPAN STUDY SUPPORT", "japan study support"])
def test_name_made_of_country_and_common_words(name):
    assert [TITLES[key] for key in find(name).ids] == ["JAPAN STUDY SUPPORT Scholarships (JPSS)"]


@pytest.mark.parametrize("name", ["JEES Nhật Bản", "jees nhat ban"])
def test_country_in_one_title_does_not_single_it_out(name):
    assert len(find(name).ids) == len(find("JEES").ids) > 1


@pytest.mark.parametrize(
    "name",
    ["University of Western Australia Scholarships", "Sydney International Student Award"]
    + ["Exeter Undergraduate Scholarship cho Việt Nam", "ASEAN Scholarship for Vietnam"],
)
def test_country_inside_the_real_name_stays_direct(name):
    ids, sure = find(name)
    assert len(ids) == 1 and sure


@pytest.mark.parametrize("name", ["học bổng Hong Kong", "Hong Kong scholarship", "fully funded phd"])
def test_country_or_common_words_alone_are_not_a_name(name):
    assert find(name).ids == []


# Chữ chỉ bậc học, đối tượng, mức hỗ trợ, loại trường: (có dấu, không dấu)
COMMON_WORDS = [
    ("thạc sĩ", "thac si"),
    ("tiến sĩ", "tien si"),
    ("đại học", "dai hoc"),
    ("sau đại học", "sau dai hoc"),
    ("cao học", "cao hoc"),
    ("cử nhân", "cu nhan"),
    ("toàn phần", "toan phan"),
    ("bán phần", "ban phan"),
    ("sinh viên", "sinh vien"),
    ("cho sinh viên quốc tế", "cho sinh vien quoc te"),
    ("du học sinh", "du hoc sinh"),
    ("nghiên cứu sinh", "nghien cuu sinh"),
    ("trường", "truong"),
    ("chương trình", "chuong trinh"),
    ("quỹ", "quy"),
    ("master", "master"),
    ("PhD", "phd"),
    ("MBA", "mba"),
    ("fully funded", "fully funded"),
    ("international students", "international students"),
]
GROUPS = names("""
daad; daad epos; helmut schmidt; vlir uos; erasmus mundus; kaist; jasso; jees; kdi; mitsubishi; sgh;
kyoritsu; rmit; đề án 89; swedish institute; oxford; bath; stirling; swansea; sydney; unsw; york; kth;
griffith; sophia university; university of miami; university of oregon; nl scholarship; asean; amsterdam
merit; iuj nakayama; exeter; chính phủ; cambridge; warwick; victoria university; kyoto; fukuoka; postech;
snu
""")
SINGLES = names("""
eiffel; kaist; lund; sheffield; oxford; chevening; erasmus mundus; gates cambridge; nus; si; manaaki;
honjo; gks; hkpfs; uppsala; koica; vinuni; aeon; đề án 89
""")


def spoken(name: str, words: str) -> list[str]:
    return [f"{name} {words}", f"{words} {name}"]


def begins(name: str, title: str) -> bool:
    """Cụm được hỏi là cả tiêu đề hoặc phần đầu tiêu đề."""
    asked, whole = (phrase(text).removeprefix(" hoc bong").strip() for text in (name, title))
    return whole.startswith(asked)


@pytest.mark.parametrize("name", GROUPS)
def test_common_words_never_single_out_one_of_a_group(name):
    group = find(name).ids
    assert len(group) > 1
    for pair in COMMON_WORDS:
        for words in pair:
            for asked in spoken(name, words):
                ids, sure = find(asked)
                direct = len(ids) == 1 and sure
                assert not direct or begins(asked, TITLES[ids[0]]), (asked, TITLES[ids[0]])


@pytest.mark.parametrize("name", [*GROUPS, *SINGLES])
def test_common_words_typed_without_accents(name):
    for accented, bare in COMMON_WORDS:
        for left, right in zip(spoken(name, accented), spoken(name, bare), strict=True):
            assert find(left).ids and find(left) == find(right), (left, right)


def test_title_with_the_same_common_words_comes_first():
    ids, _ = find("học bổng thạc sĩ DAAD")
    assert len(ids) == 20 and "Thạc sĩ" in TITLES[ids[0]]


@pytest.mark.parametrize(
    "name", ["hoc bong toan phan", "dai hoc", "chuong trinh", "quy", "hoc bong sinh vien"]
)
def test_common_words_alone_are_not_found(name):
    assert find(name).ids == []


@pytest.mark.parametrize(
    "name",
    ["KAIST – hỗ trợ toàn phần cho sinh viên quốc tế bậc đại học"]
    + ["SGH Foundation cho du học sinh Đông Nam Á, bậc thạc sĩ"]
    + ["sgh foundation cho du hoc sinh dong nam a bac thac si"],
)
def test_full_name_with_common_words_stays_direct(name):
    ids, sure = find(name)
    assert len(ids) == 1 and sure


def test_widening_does_not_bring_back_a_wrong_country():
    assert find("global futures Nhật Bản").ids == find("global futures nhat ban").ids == []


@pytest.mark.parametrize("name", ["Global Futures Anh", "Western Australia Scholarships 2027"])
def test_opening_of_a_title_with_its_country_stays_direct(name):
    ids, sure = find(name)
    assert len(ids) == 1 and sure


def test_topic_match_is_not_widened():
    assert len(find("food technology").ids) == 1


INITIALS_ONLY = ["AIT", "ait", "VUB", "vub", "học bổng VUB", "nus", "NUS", "nus singapore", "uwa", "hkpfs"]


@pytest.mark.parametrize("name", INITIALS_ONLY)
def test_initials_alone_are_only_a_guess(name):
    """ "AIT" là Viện Công nghệ Châu Á, không phải "ARES International Training"."""
    ids, sure = find(name)
    assert len(ids) == 1 and not sure


@pytest.mark.parametrize("name", ["SI", "GKS", "gks", "KAIST KPS", "KOICA", "IBK", "SISF", "MAECI", "AEON"])
def test_acronym_written_in_the_title_is_direct(name):
    ids, sure = find(name)
    assert len(ids) == 1 and sure


def test_initials_never_mix_with_a_written_acronym():
    # "NTU", "SNU" có ghi trong tiêu đề nên không cần đoán theo chữ cái đầu
    assert all("NTU" in TITLES[key] for key in find("ntu").ids)
    assert all("SNU" in TITLES[key] for key in find("snu").ids)
