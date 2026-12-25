"""Xét 5 điều kiện cứng của học bổng với hồ sơ, chép từ backend để hai nơi trả lời giống nhau.

Nguồn, trong ScholarGo-api/src/: services/eligibility/eligibility.service.js, constants/eligibility.js,
constants/recommend.js, utils/eligibility/eligibility.js, utils/helpers.js. Backend đổi luật thì
test_ac_eligibility.py báo: sinh lại file chuẩn bằng scripts/eligibilityGolden.mjs rồi sửa file này. Đừng sửa
riêng một bên.
"""

import math
import re

from chatbot.mcp.js_numbers import js_number, js_text, to_fixed

PASS, FAIL, UNKNOWN = "pass", "fail", "unknown"
ANY_DEGREE = "Any"
# Bậc học lấy từ các nguồn này mới được báo "đạt" / "thiếu"
TRUSTED_DEGREE_SOURCES = ("category", "title", "admin")
DEGREE_LABELS = {"Bachelor": "Đại học", "Master": "Thạc sĩ", "PhD": "Tiến sĩ", ANY_DEGREE: "Mọi bậc học"}

IELTS, TOEFL, TOEIC = "ielts", "toefl", "toeic"
# Tên chứng chỉ sau khi bỏ mọi ký tự ngoài a-z. "TOEIC Speaking", "TOEFL ITP" thang khác nên không quy đổi
CERTIFICATE_NAMES = {
    **dict.fromkeys(("ielts", "ieltsacademic"), IELTS),
    **dict.fromkeys(("toefl", "toeflibt"), TOEFL),
    **dict.fromkeys(("toeic", "toeiclr", "toeiclisteningreading", "toeiclisteningandreading"), TOEIC),
}
IELTS_MAX = 9
# TOEFL iBT từ 2026 có thêm thang 1–6: điểm từ 6 trở xuống không biết thuộc thang nào
TOEFL_BAND_SCALE_MAX = 6
# loại: (điểm tối đa, [(điểm tối thiểu, IELTS tương đương)] giảm dần)
IELTS_EQUIVALENTS = {
    TOEFL: (
        120,
        ((118, 9), (115, 8.5), (110, 8), (102, 7.5), (94, 7), (79, 6.5), (60, 6), (46, 5.5), (35, 5))
        + ((32, 4.5), (0, 4)),
    ),
    TOEIC: (990, ((905, 7.5), (785, 6.5), (605, 5), (405, 4), (10, 3))),
}
IELTS_TEXT = re.compile(r"IELTS\s*([0-9]+\.?[0-9]*)", re.IGNORECASE)
TOEFL_TEXT = re.compile(r"TOEFL\s*i?BT?\s*([0-9]+)", re.IGNORECASE)


def _number_or_none(value) -> float | None:
    if value is None or value == "":
        return None
    number = js_number(value)
    return number if math.isfinite(number) else None


def positive_or_none(value) -> float | None:
    """Yêu cầu bằng 0 hoặc không ghi coi như không có yêu cầu."""
    number = js_number(value)
    return number if number > 0 else None


def to_gpa4(value, scale=4) -> float | None:
    """GPA theo thang `scale` về thang 4, làm tròn 2 chữ số. Thiếu, âm hoặc vượt thang thì None."""
    gpa, top = _number_or_none(value), _number_or_none(scale)
    if gpa is None or top is None or top <= 0 or not 0 <= gpa <= top:
        return None
    return float(to_fixed(gpa / top * 4, 2))


def certificate_key(name) -> str | None:
    lowered = "" if name is None else str(name).lower()
    return CERTIFICATE_NAMES.get(re.sub(r"[^a-z]", "", lowered))


def to_ielts(type, score) -> float | None:
    """Điểm chứng chỉ thành IELTS tương đương. Loại lạ, thiếu điểm hoặc điểm ngoài thang thì None."""
    key, value = certificate_key(type), _number_or_none(score)
    if key is None or value is None or value < 0:
        return None
    if key == IELTS:
        return value if value <= IELTS_MAX else None
    if key == TOEFL and value <= TOEFL_BAND_SCALE_MAX:
        return None

    top, bands = IELTS_EQUIVALENTS[key]
    if value > top:
        return None
    return next((ielts for lowest, ielts in bands if value >= lowest), None)


def _ielts_in_text(level) -> float | None:
    if not level:
        return None
    if found := IELTS_TEXT.search(level):
        return to_ielts(IELTS, found[1])
    if found := TOEFL_TEXT.search(level):
        return to_ielts(TOEFL, found[1])
    return None


def _score_text(value: float) -> str:
    # 3 thành "3.0", 3.25 giữ "3.25": giống cách ghi trên bảng điểm
    hundredths = int(to_fixed(value * 100, 0))
    return to_fixed(value, 1 if hundredths % 10 == 0 else 2)


def _check(criterion: str, status: str, need: str | None, have: str | None) -> dict:
    return {"criterion": criterion, "status": status, "need": need, "have": have}


def _at_least(have: float | None, need: float | None) -> str:
    if need is None or have is None:
        return UNKNOWN
    return PASS if have >= need else FAIL


def _degree_label(value) -> str | None:
    return DEGREE_LABELS.get(value, value) if value else None


def _degree_status(target, required, trusted: bool) -> str:
    if not required:
        return UNKNOWN
    if required == ANY_DEGREE:
        return PASS if trusted else UNKNOWN
    if not target:
        return UNKNOWN
    if target in (required, ANY_DEGREE):
        return PASS
    return FAIL if trusted else UNKNOWN


def _degree(profile: dict, scholarship: dict) -> dict:
    required, target = scholarship.get("degree") or None, profile.get("target_degree")
    trusted = scholarship.get("degree_source") in TRUSTED_DEGREE_SOURCES
    need = _degree_label(required)
    if need and not trusted:
        need = f"{need} (chưa chắc, xem bài gốc)"
    return _check("degree", _degree_status(target, required, trusted), need, _degree_label(target))


def _gpa(profile: dict, scholarship: dict) -> dict:
    required, have = positive_or_none(scholarship.get("min_gpa")), to_gpa4(profile.get("gpa"))
    need_text, have_text = (
        None if value is None else f"{_score_text(value)}/4" for value in (required, have)
    )
    return _check("gpa", _at_least(have, required), need_text, have_text)


def _english_scores(profile: dict) -> list[tuple[float, str]]:
    certificates = profile.get("certificates")
    scores = []
    for item in certificates if isinstance(certificates, list) else []:
        name, score = item.get("type"), item.get("score")
        if (ielts := to_ielts(name, score)) is None:
            continue
        shown = _score_text(ielts)
        converted = f"{shown} (quy đổi từ {name} {js_text(score)})"
        scores.append((ielts, shown if certificate_key(name) == IELTS else converted))

    if (stated := _ielts_in_text(profile.get("english_level"))) is not None:
        scores.append((stated, _score_text(stated)))
    return scores


def _ielts(profile: dict, scholarship: dict) -> dict:
    required = positive_or_none(scholarship.get("min_ielts"))
    # max() giữ phần tử đứng trước khi bằng điểm, đúng như find() của backend
    best, text = max(_english_scores(profile), key=lambda item: item[0], default=(None, None))
    need = None if required is None else _score_text(required)
    return _check("ielts", _at_least(best, required), need, text)


def _nationality(profile: dict, scholarship: dict) -> dict:
    allowed, own = scholarship.get("eligible_nationalities"), profile.get("nationality")
    codes = [str(code).upper() for code in allowed] if isinstance(allowed, list) else []
    have = str(own).upper() if own else None
    known = bool(codes) and have is not None
    status = (PASS if have in codes else FAIL) if known else UNKNOWN
    return _check("nationality", status, ", ".join(codes) or None, have)


def _max_age(profile: dict, scholarship: dict, today: str) -> dict:
    limit, born = positive_or_none(scholarship.get("max_age")), positive_or_none(profile.get("birth_year"))
    status = UNKNOWN
    if limit is not None and born is not None:
        # Chỉ biết năm sinh: tuổi thật là số này hoặc kém 1. Chắc chắn quá tuổi mới báo thiếu
        oldest = int(today[:4]) - born
        status = PASS if oldest <= limit else FAIL if oldest - 1 > limit else UNKNOWN
    need = None if limit is None else f"tối đa {js_text(limit)} tuổi"
    return _check("maxAge", status, need, None if born is None else f"sinh năm {js_text(born)}")


def evaluate(profile: dict, scholarship: dict, today: str) -> dict:
    """`profile`, `scholarship`: tên cột như backend. `today`: YYYY-MM-DD theo giờ Việt Nam."""
    checks = [
        _degree(profile, scholarship),
        _gpa(profile, scholarship),
        _ielts(profile, scholarship),
        _nationality(profile, scholarship),
        _max_age(profile, scholarship, today),
    ]
    statuses = {check["status"] for check in checks}
    overall = "ineligible" if FAIL in statuses else "unknown" if UNKNOWN in statuses else "eligible"
    return {"overall": overall, "checks": checks}
