import re

from app.schemas import Item, Profile, Reason, Requirements
from app.text import tokenize

MAX_REASONS = 3
QUOTE_MAX_CHARS = 60
SEGMENT_SPLIT = re.compile(r"[.;\n]+")


def _plain_number(value: float) -> str:
    fixed = f"{value:.2f}"
    return fixed.rstrip("0").rstrip(".")


def _field_reason(profile: Profile, item_tokens: frozenset[str]) -> Reason | None:
    field = profile.target.field
    if not field or not tokenize(field) & item_tokens:
        return None
    return Reason(kind="field", text=f"Hướng {field} của bạn gần với nội dung học bổng")


def _experience_reason(profile: Profile, item_tokens: frozenset[str]) -> Reason | None:
    if not profile.experience:
        return None
    pieces = SEGMENT_SPLIT.split(profile.experience)
    segments = [piece.strip() for piece in pieces if piece.strip()]
    scored = [(len(tokenize(segment) & item_tokens), segment) for segment in segments]
    hits, best = max(scored, key=lambda pair: pair[0], default=(0, ""))
    if hits == 0:
        return None
    quote = best[:QUOTE_MAX_CHARS]
    return Reason(kind="experience", text=f'Kinh nghiệm "{quote}" liên quan tới học bổng')


def _ielts_score(profile: Profile) -> float | None:
    scores = [cert.score for cert in profile.certificates if cert.type == "ielts"]
    return scores[0] if scores else None


def _requirement_reasons(profile: Profile, requirements: Requirements) -> list[Reason]:
    reasons = []
    have_ielts = _ielts_score(profile)
    need_ielts = requirements.minIelts
    if have_ielts is not None and need_ielts is not None and have_ielts >= need_ielts:
        text = f"IELTS {have_ielts:.1f} của bạn đạt yêu cầu {need_ielts:.1f}"
        reasons.append(Reason(kind="requirement", text=text))
    have_gpa = profile.gpa4
    need_gpa = requirements.minGpa4
    if have_gpa is not None and need_gpa is not None and have_gpa >= need_gpa:
        text = f"GPA {_plain_number(have_gpa)} của bạn đạt yêu cầu {_plain_number(need_gpa)}"
        reasons.append(Reason(kind="requirement", text=text))
    return reasons


def build_reasons(profile: Profile, item: Item, item_tokens: frozenset[str]) -> list[Reason]:
    # Thứ tự ưu tiên: ngành → kinh nghiệm → điều kiện (IELTS trước GPA); lấy tối đa 3
    candidates = [
        _field_reason(profile, item_tokens),
        _experience_reason(profile, item_tokens),
        *_requirement_reasons(profile, item.requirements),
    ]
    found = [reason for reason in candidates if reason is not None]
    return found[:MAX_REASONS]
