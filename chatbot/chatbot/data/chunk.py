"""Chia chunk theo khối có sẵn, mỗi chunk mở đầu bằng breadcrumb (thiết kế mục 5 "Chunk và metadata")."""

import re
import unicodedata
from pathlib import Path

from chatbot.data.clean import CLEAN_VERSION, SCHOLARSHIP_BLOCKS, CleanedScholarship
from chatbot.data.key_info import KEY_INFO_BLOCK, KEY_INFO_LABEL, key_info_text
from chatbot.schemas.data import Chunk, ScholarshipRow

# ~300 token tiếng Việt: đủ một khối điều kiện thường gặp, prompt 4–5 đoạn vẫn vừa ngân sách prefill (mục 8)
MAX_CHUNK_CHARS = 1200
BREADCRUMB = " › "
REFERENCES_HEADING = "nguồn tham khảo"
HEADING = re.compile(r"^(#{1,3})\s+(.+?)\s*#*$")
LINK = re.compile(r"https?://[^\s)>\]]+")
BLOCK_LABELS = dict(SCHOLARSHIP_BLOCKS)


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def split_long(text: str, limit: int = MAX_CHUNK_CHARS) -> list[str]:
    """Cắt khối dài theo đoạn rồi theo dòng, không cắt giữa dòng (trừ dòng đơn dài hơn giới hạn)."""
    if len(text) <= limit:
        return [text]
    parts: list[str] = []
    current = ""
    for line in text.split("\n"):
        while len(line) > limit:
            parts.extend([current] if current else [])
            current = ""
            parts.append(line[:limit])
            line = line[limit:]
        candidate = f"{current}\n{line}" if current else line
        if len(candidate) > limit:
            parts.append(current)
            current = line
        else:
            current = candidate
    if current.strip():
        parts.append(current)
    return [part.strip() for part in parts if part.strip()]


def card_url(row: ScholarshipRow) -> str:
    """Thẻ nguồn mở trang chi tiết trong app (quyết định tạm 6); chưa có trang đó thì mở trang chính thức."""
    return row.public_url or f"/scholarships/{row.slug or row.id}"


def _scholarship_chunk(item: CleanedScholarship, block_id: str, label: str, body: str) -> Chunk:
    row = item.row
    return Chunk(
        chunkId=f"scholarship:{row.id}#{block_id}",
        kind="scholarship",
        text=f"{item.title}{BREADCRUMB}{label}\n\n{body}",
        title=item.title,
        url=card_url(row),
        scholarshipId=row.id,
        slug=row.slug,
        country=row.country,
        degree=row.degree,
        deadline=row.deadline,
        sourceUrl=row.source_url,
        updatedAt=row.updated_at,
        cleanVersion=CLEAN_VERSION,
    )


def key_info_chunk(item: CleanedScholarship) -> Chunk:
    return _scholarship_chunk(item, KEY_INFO_BLOCK, KEY_INFO_LABEL, key_info_text(item.row, item.title))


def scholarship_chunks(item: CleanedScholarship) -> list[Chunk]:
    chunks = []
    for key, body in item.blocks.items():
        parts = split_long(body)
        for index, part in enumerate(parts, start=1):
            label = BLOCK_LABELS[key] if len(parts) == 1 else f"{BLOCK_LABELS[key]} ({index}/{len(parts)})"
            suffix = "" if len(parts) == 1 else f"-{index}"
            chunks.append(_scholarship_chunk(item, f"{key}{suffix}", label, part))
    return chunks


def _sections(markdown: str) -> tuple[str, list[tuple[list[str], str]]]:
    """Trả về (tiêu đề bài, [(đường heading H2/H3, nội dung)])."""
    title = ""
    path: list[str] = []
    sections: list[tuple[list[str], str]] = []
    buffer: list[str] = []

    def flush() -> None:
        body = "\n".join(buffer).strip()
        if body:
            sections.append((list(path), body))
        buffer.clear()

    for line in markdown.split("\n"):
        match = HEADING.match(line)
        if not match:
            buffer.append(line)
            continue
        flush()
        level, text = len(match.group(1)), match.group(2)
        if level == 1:
            title, path = text, []
        else:
            path = path[: level - 2] + [text]
    flush()
    return title, sections


def _section_url(heading: list[str], links: dict[tuple[str, ...], str], default: str) -> str:
    """Link đầu tiên của chính mục đó, không có thì của mục cha gần nhất."""
    for depth in range(len(heading), 0, -1):
        url = links.get(tuple(heading[:depth]))
        if url:
            return url
    return default


def handbook_chunks(path: Path, markdown: str) -> list[Chunk]:
    title, sections = _sections(unicodedata.normalize("NFC", markdown))
    title = title or path.stem
    references = [body for heading, body in sections if heading and heading[0].lower() == REFERENCES_HEADING]
    reference_links = LINK.findall("\n".join(references))
    # Bài nhiều nguồn mà mục không ghi link: chỉ ghi tên bài, không đoán (câu visa Anh từng hiện link Mỹ)
    default = reference_links[0] if len(reference_links) == 1 else f"handbook/{path.stem}"
    section_links = {tuple(heading): found[0] for heading, body in sections if (found := LINK.findall(body))}
    chunks = []
    for heading, body in sections:
        if heading and heading[0].lower() == REFERENCES_HEADING:
            continue
        crumb = BREADCRUMB.join([title, *heading])
        anchor = slugify("-".join(heading)) or "mo-dau"
        url = _section_url(heading, section_links, default)
        for index, part in enumerate(split_long(body), start=1):
            suffix = "" if index == 1 else f"-{index}"
            chunks.append(
                Chunk(
                    chunkId=f"handbook:{path.stem}#{anchor}{suffix}",
                    kind="handbook",
                    text=f"{crumb}\n\n{part}",
                    title=crumb,
                    url=url,
                    cleanVersion=CLEAN_VERSION,
                )
            )
    return chunks
