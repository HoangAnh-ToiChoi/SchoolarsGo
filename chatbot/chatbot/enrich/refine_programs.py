"""Lọc và bổ sung kết quả trích chương trình học bằng code, không gọi lại model.

Trang học bổng / tài trợ ghi điều kiện, hạn nộp, kỳ tuyển của học bổng: model hay gán chúng cho chương trình
học được nhắc trên cùng trang (lượt 20261223-programs: 2/10 mẫu sai kiểu này). Học phí thì vẫn đúng chỗ.
"""

import re
from collections import Counter
from collections.abc import Iterable
from urllib.parse import urlsplit

from chatbot.crawl.fetch import host_of
from chatbot.enrich.extract import MAX_PAGE_CHARS
from chatbot.enrich.program_mentions import is_excluded, is_named
from chatbot.enrich.programs import MAX_PROGRAMS

FUNDING_PAGE = re.compile(
    r"scholarship|bursar|fellowship|stipend|\bawards?\b|\bgrants?\b|funding|fund(?=s?\b)|financ|"
    r"(financial|student)[-_]?aid|\bfees\b|tuition",
    re.IGNORECASE,
)
# Điều kiện đầu vào trên trang học bổng cũng là của học bổng
SCHOLARSHIP_VALUES = ("requirements", "deadline", "intake", "minIelts", "minGpa")
# Trường có link chính thức trong dữ liệu. Tên miền lạ thì để trống, không đoán
UNIVERSITIES = {
    "cam.ac.uk": "University of Cambridge",
    "chula.ac.th": "Chulalongkorn University",
    "gla.ac.uk": "University of Glasgow",
    "gu.se": "University of Gothenburg",
    "htw-berlin.de": "HTW Berlin",
    "lu.se": "Lund University",
    "lunduniversity.lu.se": "Lund University",
    "manchester.ac.uk": "The University of Manchester",
    "ntu.edu.sg": "Nanyang Technological University",
    "ox.ac.uk": "University of Oxford",
    "ru.nl": "Radboud University",
    "seattleu.edu": "Seattle University",
    "sheffield.ac.uk": "University of Sheffield",
    "southampton.ac.uk": "University of Southampton",
    "sydney.edu.au": "The University of Sydney",
    "tdtu.edu.vn": "Ton Duc Thang University",
    "utwente.nl": "University of Twente",
    "uu.se": "Uppsala University",
    "uwa.edu.au": "The University of Western Australia",
    "westminster.ac.uk": "University of Westminster",
}


def page_key(url: str) -> str:
    return f"{host_of(url)}{urlsplit(url).path.rstrip('/')}"


def is_funding_page(url: str, official: set[str]) -> bool:
    """`official`: page_key của các trang chính thức của học bổng, dù địa chỉ không có chữ nào ở trên."""
    parts = urlsplit(url)
    return page_key(url) in official or bool(FUNDING_PAGE.search(f"{host_of(url)}{parts.path}"))


def university_of(url: str) -> tuple[str, str] | None:
    """(tên trường, tên miền) theo đuôi tên miền."""
    labels = host_of(url).split(".")
    domains = (".".join(labels[start:]) for start in range(len(labels)))
    return next(((UNIVERSITIES[name], name) for name in domains if name in UNIVERSITIES), None)


def official_pages(records: Iterable[dict]) -> set[str]:
    urls = ((record["fields"].get("officialUrl") or {}).get("value") for record in records)
    return {page_key(url) for url in urls if url}


def refine(pages: list[dict], official: set[str], texts: dict[str, str]) -> tuple[list[dict], Counter]:
    """`texts`: sha256 → văn bản trang đã đưa cho model. Trả bản mới, không sửa file kết quả gốc."""
    done, refined = Counter(), []
    for page in pages:
        funding, school = is_funding_page(page["url"], official), university_of(page["url"])
        programs, text = None if page["programs"] is None else [], texts[page["sha256"]]
        partial = len(page["programs"] or []) >= MAX_PROGRAMS or len(text) > MAX_PAGE_CHARS
        done["trang chưa đủ danh sách"] += partial
        for program in page["programs"] or []:
            if not is_named(program["name"], text):
                done["bỏ chương trình: tên không có nguyên văn"] += 1
                continue
            if is_excluded(program["name"], text):
                done["bỏ chương trình: nằm trong đoạn loại trừ"] += 1
                continue
            row = program | {"evidence": dict(program["evidence"])}
            for name in SCHOLARSHIP_VALUES if funding else ():
                if row[name]:
                    done[f"bỏ {name}"] += 1
                    row[name] = [] if name == "requirements" else None
                    row["evidence"].pop(name, None)
            if row["university"] is None and school:
                done["điền university"] += 1
                row["university"] = {"value": school[0]}
                # Người duyệt thấy ngay đây không phải câu trích của trang
                row["evidence"]["university"] = f"(suy ra từ tên miền {school[1]}, trang không ghi)"
            programs.append(row)
        refined.append(page | {"programs": programs, "partial": partial})
    return refined, +done
