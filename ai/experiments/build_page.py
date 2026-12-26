"""Dựng trang gán nhãn một file, không cần mạng: data/ganNhan.html (git bỏ qua vì có chữ cào từ web).

Chạy trong ai/: uv run python -m experiments.build_page
Mỗi hồ sơ gộp 5 học bổng đầu của các phương án, xáo thứ tự cố định.
Trang không được lộ phương án nào chọn bản nào.
"""

import base64
import hashlib
import json
import re
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
OUTPUT = DATA / "ganNhan.html"
TOP, MAX_ROWS = 5, 20
SUMMARY_CHARS = 500
HIDDEN_WORDS = ("mock", "tfidf", "embed", "rules", "phương án")
DEGREES = {"Bachelor": "Đại học", "Master": "Thạc sĩ", "PhD": "Tiến sĩ", "Any": "Mọi bậc học"}


def leaked_words(page: str) -> list[str]:
    """So nguyên từ: tiêu đề thật có "Embedded Intelligence", đó không phải tên phương án."""
    return [word for word in HIDDEN_WORDS if re.search(rf"\b{word}\b", page, re.IGNORECASE)]


def pooled(top5: dict, profile: str) -> list[str]:
    """Hợp các kết quả, thứ tự theo mã băm: cố định mà không theo điểm hay phương án."""
    ids = {key for ranked in top5.values() for key in ranked[profile][:TOP]}
    return sorted(ids, key=lambda key: hashlib.sha256(f"{profile}/{key}".encode()).hexdigest())


def degree_text(degree: str | None) -> str:
    names = [DEGREES.get(name, name) for name in (degree or "").split(", ") if name]
    return ", ".join(names) or "không ghi bậc"


def person_text(profile: dict) -> str:
    scores = [f"{each['type']} {each['score']:g}" for each in profile["certificates"]]
    parts = (
        f"Bậc muốn học: {degree_text(profile['targetDegree'])}",
        f"Nước: {profile['targetCountry'] or 'chưa chọn'}",
        f"GPA {profile['gpa']:g}/{profile['gpaScale']}",
        ", ".join(scores) or "chưa có chứng chỉ tiếng Anh",
    )
    return " · ".join(parts)


def row_html(profile: str, card: dict) -> str:
    facts = f"{card['country'] or 'không ghi nước'} · {degree_text(card['degree'])} · {card['deadlineText']}"
    summary = card["summary"][:SUMMARY_CHARS]
    name = escape(f"{profile}/{card['id']}")
    return f"""<article>
<h3>{escape(card["title"])}</h3>
<p class="facts">{escape(facts)}</p>
{f'<p class="summary">{escape(summary)}</p>' if summary else ""}
<a href="{escape(card["sourceUrl"])}" target="_blank" rel="noopener noreferrer">Mở trang nguồn</a>
<fieldset><legend>{escape(card["title"])}</legend>
<label class="yes"><input type="radio" name="{name}" value="yes" autocomplete="off">Phù hợp</label>
<label class="no"><input type="radio" name="{name}" value="no" autocomplete="off">Không phù hợp</label>
</fieldset>
</article>"""


def build_page(profiles: list[dict], top5: dict, cards: dict, version: str) -> tuple[str, dict[str, int]]:
    sections, counts = [], {}
    for number, profile in enumerate(profiles, 1):
        ids = pooled(top5, profile["id"])
        counts[profile["id"]] = len(ids)
        rows = "\n".join(row_html(profile["id"], cards[key]) for key in ids)
        sections.append(
            f"<section>\n<h2>Hồ sơ {number}: {escape(profile['field'])}</h2>\n"
            f'<p class="person">{escape(person_text(profile))}</p>\n{rows}\n</section>'
        )

    script = (HERE / "labelPage.js").read_text(encoding="utf-8")
    values = {
        "scriptHash": base64.b64encode(hashlib.sha256(script.encode()).digest()).decode(),
        "storageKey": f"gan-nhan-{version}",
        "total": str(sum(counts.values())),
        "people": str(len(profiles)),
        "script": script,
        # Để cuối: chữ từ web có chứa {{...}} cũng không bị thay tiếp
        "sections": "\n".join(sections),
    }
    page = (HERE / "labelPage.html").read_text(encoding="utf-8")
    for name, value in values.items():
        page = page.replace(f"{{{{{name}}}}}", value)
    return page, counts


def main() -> None:
    profiles = json.loads((HERE / "profiles.json").read_text(encoding="utf-8"))
    raw = (HERE / "top5.json").read_bytes()
    cards = json.loads((DATA / "snapshot.json").read_text(encoding="utf-8"))["cards"]
    page, counts = build_page(profiles, json.loads(raw), cards, hashlib.sha256(raw).hexdigest()[:12])

    if leaked := leaked_words(page):
        raise SystemExit(f"Trang có chữ làm lộ phương án: {leaked}")
    if max(counts.values()) > MAX_ROWS:
        raise SystemExit(f"Có hồ sơ quá {MAX_ROWS} dòng: {counts}")
    OUTPUT.write_text(page, encoding="utf-8")
    print(f"{OUTPUT}\n{sum(counts.values())} dòng: {counts}")


if __name__ == "__main__":
    main()
