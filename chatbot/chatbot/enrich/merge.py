"""Gom bản ghi từ nhiều nguồn: chuẩn hóa → gộp trùng → gắn metadata. Một học bổng một bản ghi.

Đầu vào theo khuôn enrich/record.py (danh sách dict; thiếu trường cũng được). Nguồn tin cậy hơn thắng:
người duyệt > máy kiểm > chờ duyệt, rồi trang chính thức > trang tổng hợp, rồi ngày lấy mới hơn. Trường còn
trống chỉ được bù từ bản ghi cùng kỳ tuyển, để không trộn hạn / số tiền của hai năm.
"""

import re

from chatbot.enrich import normalize as norm
from chatbot.enrich.check import years_in
from chatbot.enrich.expansion import page_name

# Nhiễu trong tiêu đề của trang tổng hợp, bỏ khi so trùng
TITLE_NOISE = re.compile(
    r"\b(fully|partially|partial|funded|scholarships?|programme|program|hoc bong|international students|"
    r"apply|now|open|20\d\d)\b"
)
# Hai tên cùng trang chính thức phải giống nhau ít nhất chừng này mới coi là một (trang liệt kê nhiều suất)
SAME_PAGE_OVERLAP = 0.5
VALUE_FIELDS = (
    "degrees", "deadlines", "deadlineStatus", "eligibility", "requirements", "benefits", "eligibleForVietnam",
    "minIelts", "minGpa", "amounts", "fields", "cycle", "applicationUrl", "officialUrl",
)  # fmt: skip
STATUS_RANK = {"approved": 3, "autoApproved": 2, "pending": 1, "rejected": 0}
EMPTY = (None, "", [])


def normalize_record(raw: dict, source_type: str, fetched_at: str | None = None) -> dict:
    """`source_type`: official (trang của đơn vị cấp) hoặc aggregator. Không đọc được thì ghi issues."""
    # Trang đăng lại hoặc báo chí nằm trong file chính thức: thua trang gốc khi hai bản mâu thuẫn
    if raw.get("sourceKind") not in (None, "official"):
        source_type = "aggregator"
    record = {name: raw.get(name) for name in VALUE_FIELDS}
    issues = list(raw.get("issues") or [])
    record["scholarshipId"] = raw.get("scholarshipId")
    record["title"] = " ".join(str(raw.get("title") or "").split())
    record["provider"] = raw.get("provider")
    record["country"] = norm.country(raw.get("country"))
    record["degrees"] = norm.degrees(raw.get("degrees") or [])
    record["deadlines"] = _deadlines(raw.get("deadlines") or [], issues)
    record["amounts"] = [_amount(item, issues) for item in raw.get("amounts") or []]
    for name in ("applicationUrl", "officialUrl"):
        record[name] = norm.canonical_url(raw.get(name))
        if raw.get(name) and not record[name]:
            issues.append(f"{name}: không phải link http(s)")
    record["evidence"] = raw.get("evidence") or {}
    record["reviewStatus"] = norm.review_status(raw.get("reviewStatus"))
    cited = [item["url"] for items in record["evidence"].values() for item in items]
    source_url = norm.canonical_url(raw.get("sourceUrl") or record["officialUrl"] or (cited or [None])[0])
    record["issues"] = issues
    record["meta"] = {
        "sourceType": source_type,
        "sourceUrls": [source_url] if source_url else [],
        "fetchedAt": norm.iso_date((raw.get("fetchedAt") or fetched_at or "")[:10]),
        "language": "vi",
        "normalizeVersion": norm.NORMALIZE_VERSION,
    }
    return record


def _deadlines(items: list, issues: list[str]) -> list[dict]:
    result = []
    for item in items:
        day = norm.iso_date(item.get("date"))
        if not day:
            issues.append(f"deadlines: không đọc được ngày {item.get('date')!r}")
            continue
        entry = {
            "kind": item.get("kind") or "application",
            "date": day,
            "appliesTo": item.get("appliesTo") or "",
        }
        if entry not in result:
            result.append(entry)
    return sorted(result, key=lambda entry: (entry["date"], entry["kind"]))


def _amount(item: dict, issues: list[str]) -> dict:
    unit = norm.currency(item.get("unit"))
    if not unit:
        issues.append(f"amounts: không rõ đơn vị {item.get('unit')!r}")
    return {**item, "unit": unit or item.get("unit")}


def title_words(title: str) -> set[str]:
    return set(TITLE_NOISE.sub(" ", norm.fold(title.split("|")[0])).split())


def same_scholarship(first: dict, second: dict) -> bool:
    if first["scholarshipId"] and first["scholarshipId"] == second["scholarshipId"]:
        return True
    if first["country"] and second["country"] and first["country"] != second["country"]:
        return False
    left, right = title_words(first["title"]), title_words(second["title"])
    if not left or not right:
        return False
    # Khác hẳn bậc học là hai học bổng, dù cùng tên hoặc cùng trang (GKS đại học và GKS sau đại học)
    if first["degrees"] and second["degrees"] and not set(first["degrees"]) & set(second["degrees"]):
        return False
    if left == right:
        return True
    # Chung một trang danh sách nhưng tên quỹ khác nhau là hai học bổng (JEES: Taisei, Toyota Tsusho)
    if all(item["title"].startswith("Học bổng ") for item in (first, second)):
        mine, other = (set(page_name(item["title"]).split()) for item in (first, second))
        if mine - other and other - mine:
            return False
    url = first["officialUrl"]
    return (
        bool(url)
        and url == second["officialUrl"]
        and len(left & right) / len(left | right) >= SAME_PAGE_OVERLAP
    )


def _rank(record: dict) -> tuple:
    meta = record["meta"]
    return (
        STATUS_RANK[record["reviewStatus"]],
        meta["sourceType"] == "official",
        max(years_in(record["cycle"] or ""), default=0),
        meta["fetchedAt"] or "",
    )


def combine(group: list[dict]) -> dict:
    best, *others = sorted(group, key=_rank, reverse=True)
    merged = {**best, "evidence": dict(best["evidence"]), "meta": dict(best["meta"])}
    cycle = years_in(best["cycle"] or "")
    for other in others:
        merged["meta"]["sourceUrls"] = list(
            dict.fromkeys(merged["meta"]["sourceUrls"] + other["meta"]["sourceUrls"])
        )
        merged["scholarshipId"] = merged["scholarshipId"] or other["scholarshipId"]
        other_cycle = years_in(other["cycle"] or "")
        # Bản bị người duyệt loại hoặc khác kỳ tuyển: chỉ giữ link nguồn, không lấy giá trị
        if other["reviewStatus"] == "rejected" or (cycle and other_cycle and cycle != other_cycle):
            continue
        for name in VALUE_FIELDS:
            # Trạng thái duyệt là của cả bản ghi: không bù giá trị kém tin cậy hơn vào bản đã duyệt
            if (
                merged[name] in EMPTY
                and other[name] not in EMPTY
                and other["reviewStatus"] == best["reviewStatus"]
            ):
                merged[name] = other[name]
                if name in other["evidence"]:
                    merged["evidence"][name] = other["evidence"][name]
    merged["meta"]["mergedFrom"] = len(group)
    merged["meta"]["contentHash"] = norm.content_hash(merged)
    return merged


def merge_records(records: list[dict]) -> list[dict]:
    """`records` đã qua normalize_record. Thứ tự đầu ra ổn định để so hai lượt."""
    groups: list[list[dict]] = []
    for record in records:
        hits = [group for group in groups if any(same_scholarship(record, member) for member in group)]
        if not hits:
            groups.append([record])
            continue
        hits[0].append(record)
        for extra in hits[1:]:
            hits[0].extend(extra)
            groups.remove(extra)
    return sorted(
        (combine(group) for group in groups),
        key=lambda item: (norm.fold(item["title"]), item["country"] or ""),
    )
