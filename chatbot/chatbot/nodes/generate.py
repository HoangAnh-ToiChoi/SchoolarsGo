import logging
import re

from langgraph.types import StreamWriter

from chatbot.data.open_filter import vn_today
from chatbot.graph.deps import Deps
from chatbot.graph.state import ChatState
from chatbot.llm.day_check import CITED, wrong_days
from chatbot.llm.stray_claims import clean_text
from chatbot.retrieval.focus import focus
from chatbot.schemas.chat import MAX_SOURCES_PER_TURN, Doc, NumberedDoc
from chatbot.schemas.events import event
from chatbot.telemetry.metrics import record_answer_by, record_found, record_wrong_days

logger = logging.getLogger("scholarsgo.chatbot")
WORD_WITH_SPACE = re.compile(r"\S+\s*")
CARD_FIELDS = {"title", "url", "updatedAt", "kind", "scholarshipId"}


def number_docs(docs: list[Doc]) -> list[NumberedDoc]:
    # Nhiều đoạn của cùng một học bổng (SQL + RAG) dùng chung một số [n]. Hai học bổng chung một trang thì
    # tách số, để thẻ nguồn và phần kiểm ngày biết đang nói về học bổng nào
    numbers: dict[tuple, int] = {}
    numbered = []
    for doc in docs:
        n = numbers.setdefault((doc.scholarshipId, doc.url), len(numbers) + 1)
        if n <= MAX_SOURCES_PER_TURN:
            # Express giữ tối đa chừng này thẻ: số lớn hơn thì người dùng bấm [n] không tới đâu
            # Lọc chữ cào ở đây để model, phần kiểm ngày và giám khảo của eval cùng đọc một bản
            numbered.append(NumberedDoc(**doc.model_dump(exclude={"text"}), text=clean_text(doc), n=n))
    return numbered


def docs_behind(answer: str, docs: list[NumberedDoc]) -> list[NumberedDoc]:
    """Không trích [n] nào thường là câu "chưa có dữ liệu": đưa thẻ học bổng khác ra thì thành nguồn giả."""
    cited = {int(n) for n in CITED.findall(answer)}
    if not cited:
        return [doc for doc in docs if doc.named]
    # Danh sách thì thẻ nguồn đúng bằng các học bổng đã kể
    return [doc for doc in docs if doc.n in cited] if any(doc.totals for doc in docs) else docs


def sources_of(docs: list[NumberedDoc]) -> list[dict]:
    seen: dict[int, dict] = {}
    for doc in docs:
        card = {"n": doc.n, **doc.model_dump(include=CARD_FIELDS)}
        if doc.facts:
            # Thẻ nguồn in mọi mốc thẳng từ dữ liệu: model bỏ sót mốc thì người dùng vẫn thấy
            facts = doc.facts.model_dump()
            card |= {"deadlineState": facts.pop("state"), **facts}
        seen.setdefault(doc.n, card)
    return list(seen.values())


def make_generate_node(deps: Deps):
    async def generate_node(state: ChatState, writer: StreamWriter) -> dict:
        writer(event("step", "generate"))
        reply = state.get("reply")
        if reply:
            record_answer_by("canned")
            for token in WORD_WITH_SPACE.findall(reply):
                writer(event("token", token))
            return {}

        docs = number_docs(focus(state.get("sqlDocs", []), state.get("ragDocs", [])))
        # Số đoạn thật sự đưa cho bước viết câu trả lời: gộp hai nhánh xong có thể ít hơn (bỏ đoạn của học
        # bổng khác) hoặc nhiều hơn (thêm trọn mục cẩm nang) tổng số tài liệu hai nhánh trả về
        record_found("context", len(docs))
        parts = []
        async for token in deps.complete(state["request"], docs):
            parts.append(token)
            writer(event("token", token))
        answer = "".join(parts)
        if not answer.strip():
            # Thành sự kiện error, Express chuyển chế độ cơ bản thay vì hiện khung trống
            raise RuntimeError("model trả lời trống")
        if shown := docs_behind(answer, docs):
            writer(event("sources", sources_of(shown)))

        wrong = wrong_days(answer, state["request"].message, docs, vn_today())
        if wrong:
            # Chỉ ngày và loại lỗi, không ghi câu hỏi hay câu trả lời
            logger.warning(
                "Ngày không khớp nguồn: %s", ", ".join(f"{day.text} ({day.kind})" for day in wrong)
            )
        record_wrong_days(len(wrong))
        return {}

    return generate_node
