"""Đưa trọn mục của cẩm nang vào ngữ cảnh khi tìm ra nhiều đoạn cùng mục.

Cẩm nang chia đoạn theo tiểu mục. Hỏi "nhờ thư giới thiệu thế nào" mà chỉ thấy hai trong ba tiểu mục của "Cách
đề nghị và nhắc hạn" thì câu trả lời thiếu hẳn một bước.
"""

from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path

from chatbot.data.chunk import BREADCRUMB, handbook_chunks
from chatbot.data.key_info import KEY_INFO_BLOCK
from chatbot.llm.source_guard import without_fake_facts
from chatbot.schemas.chat import Doc
from chatbot.schemas.data import Chunk

FOLDER = Path(__file__).resolve().parents[2] / "handbook"
MIN_FOUND = 2


def chunk_doc(chunk: Chunk) -> Doc:
    # Như sql_docs.to_doc: chỉ đoạn "Thông tin chính" do code dựng mới được có dòng dạng "Hạn nộp: ..."
    is_prose = chunk.kind == "scholarship" and not chunk.chunkId.endswith(f"#{KEY_INFO_BLOCK}")
    return Doc(
        id=chunk.chunkId,
        title=chunk.title,
        url=chunk.url,
        updatedAt=chunk.updatedAt,
        kind=chunk.kind,
        text=without_fake_facts(chunk.text) if is_prose else chunk.text,
        scholarshipId=chunk.scholarshipId,
    )


def section_of(title: str) -> str:
    """ "Bài › Mục › Tiểu mục" thành "Bài › Mục"."""
    return BREADCRUMB.join(title.split(BREADCRUMB)[:2])


@lru_cache(maxsize=1)
def sections(folder: Path = FOLDER) -> dict[str, list[Doc]]:
    found = defaultdict(list)
    for path in sorted(folder.glob("*.md")):
        for chunk in handbook_chunks(path, path.read_text(encoding="utf-8")):
            found[section_of(chunk.title)].append(chunk_doc(chunk))
    return dict(found)


def whole_section(docs: list[Doc], folder: Path = FOLDER) -> list[Doc]:
    """Chỉ một mục, mục tìm thấy nhiều đoạn nhất, để prompt không phình. Xếp theo thứ tự trong bài."""
    found = Counter(section_of(doc.title) for doc in docs if doc.kind == "handbook")
    section, count = max(found.items(), key=lambda item: item[1], default=("", 0))
    whole = sections(folder).get(section, [])
    if count < MIN_FOUND or len(whole) <= count:
        return docs
    place = next(i for i, doc in enumerate(docs) if section_of(doc.title) == section)
    rest = [doc for doc in docs if section_of(doc.title) != section]
    return [*rest[:place], *whole, *rest[place:]]
