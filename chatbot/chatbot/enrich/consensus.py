"""Chạy hai lượt độc lập (đảo thứ tự trang, đổi seed), chỉ giữ giá trị cả hai lượt cùng đưa ra."""

from collections.abc import Callable

from chatbot.enrich.facts import (
    COMMON,
    NUMBERS_TASK,
    PEOPLE_TASK,
    Numbers,
    People,
    application_url,
    collect,
    link_table,
    to_record,
)
from chatbot.enrich.lines import number_pages
from chatbot.enrich.record import Extracted

SEEDS = (20261223, 20261224)
Ask = Callable[[str, str, type, int], object]


def one_pass(title: str, pages: list[dict], ask: Ask, seed: int) -> tuple[Extracted, list[str]]:
    source = number_pages(pages)
    links = link_table(source)
    head = f"Scholarship: {title}\n\n{source.prompt}"
    listed = "\n".join(f"{key}: {text}" for key, text in links.items()) or "(none)"
    numbers = ask(f"{COMMON}\n\n{NUMBERS_TASK}", head, Numbers, seed)
    people = ask(f"{COMMON}\n\n{PEOPLE_TASK}", f"{head}\n\n<links>\n{listed}\n</links>", People, seed)
    box = collect(source, numbers, people)
    return to_record(box, application_url(links, people.applicationLink)), box.issues


def identity(name: str, value) -> object:
    """Hai lượt có thể ghi phạm vi bằng chữ khác nhau: so theo giá trị chính."""
    if name == "deadlines":
        return value.date
    if name in ("minIelts", "minGpa"):
        return value.value
    return (value.value, value.unit) if name == "amounts" else value


def status_of(record: Extracted) -> str | None:
    """Không hỏi model: có hạn chung = đã công bố, chỉ có hạn riêng = tùy nơi, không có ngày = để trống."""
    if not record.deadlines:
        return None
    return "announced" if any(not item.appliesTo for item in record.deadlines) else "varies"


def agree(first: Extracted, second: Extracted) -> tuple[Extracted, list[str]]:
    values, evidence, issues = {}, {}, []
    for name in ("deadlines", "minIelts", "minGpa", "amounts", "degrees"):
        other = {identity(name, value): value for value in getattr(second, name)}
        kept = []
        for value in getattr(first, name):
            match = other.pop(identity(name, value), None)
            if match is None:
                issues.append(f"{name}: chỉ một lượt đưa ra {identity(name, value)}")
                continue
            # Một lượt nói hạn chung, lượt kia nói hạn riêng: giữ phạm vi hẹp hơn
            kept.append(match if getattr(match, "appliesTo", "") and not value.appliesTo else value)
        issues += [f"{name}: chỉ một lượt đưa ra {key}" for key in other]
        values[name] = kept
    for name in ("cycle", "eligibleForVietnam", "applicationUrl"):
        mine, theirs = getattr(first, name), getattr(second, name)
        if mine == theirs:
            values[name] = mine
        else:
            issues.append(f"{name}: hai lượt khác nhau ({mine} / {theirs})")
    for name, items in first.evidence.items():
        if values.get(name) not in (None, []):
            evidence[name] = items
    record = Extracted(**values, evidence=evidence)
    return record.model_copy(update={"deadlineStatus": status_of(record)}), issues


def extract_twice(item: dict, ask: Ask) -> dict:
    first, problems = one_pass(item["title"], item["pages"], ask, SEEDS[0])
    second, more = one_pass(item["title"], item["pages"][::-1], ask, SEEDS[1])
    kept, differences = agree(first, second)
    single = first.model_copy(update={"deadlineStatus": status_of(first)})
    return {
        "scholarshipId": item["scholarshipId"],
        "title": item["title"],
        "raw": single.model_dump(mode="json"),
        "second": second.model_dump(mode="json"),
        "issues": [*problems, *more, *differences],
        "kept": kept.model_dump(mode="json"),
    }
