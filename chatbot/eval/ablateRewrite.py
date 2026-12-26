"""T10 (mục 4.6 SPEC): so bốn nhánh viết lại câu hỏi nối tiếp trên truy xuất.

Bốn nhánh, chỉ khác `understanding.rewrittenVi` (và câu dùng để encode qua đó): mọi nhánh dùng chung
intent/filters/queryEn lấy từ nhánh "current" (Groq, cách đang dùng), đúng như thiết kế: LoRA chỉ thay
trường rewrittenVi, ý định và bộ lọc vẫn do bước hiểu câu hỏi trên Groq (mục 4.6).

Báo hai bộ số cho mỗi nhánh:
- "full": đúng pipeline thật (`retrieve_item`) — message gốc + rewrittenVi + queryEn được fuse RRF với
  nhau, và câu hỏi loại "sql" chỉ chạy nhánh SQL theo filters chung, không đụng rewrittenVi. Số này sát
  với chatbot thật nhưng có thể làm mờ phần đóng góp riêng của việc viết lại (góp ý thread benchmark 23/12).
- "textOnly": chỉ encode đúng `rewrittenVi` của từng nhánh rồi tìm trong Qdrant (bỏ RRF với message/queryEn,
  bỏ nhánh SQL), để thấy rõ bản thân câu viết lại tốt lên bao nhiêu. Đây là số dùng để kết luận T10; "full"
  chỉ để tham khảo xem lợi ích đó còn lại bao nhiêu khi chạy trong chatbot thật.

    CHATBOT_MODE=live DATA_VERSION=v2 uv run --extra encode --env-file .env python eval/ablateRewrite.py \\
        --split devV2 --from-understand eval/results/devV2Final2/understand.jsonl
    CHATBOT_MODE=live DATA_VERSION=v2 uv run --extra encode --env-file .env python eval/ablateRewrite.py \\
        --split testV2 --lock eval/lockTestV2.json --from-understand eval/results/testV2Final/understand.jsonl

Chỉ chạy trên câu loại followUp (có lịch sử). Cần Qdrant có collection v2 đã nạp (loadV2), bge-m3, Ollama
có model Qwen3.5 2B thường và bản LoRA (hai tag riêng), khóa Groq thật trong .env. Reranker bge không bật
cho "textOnly" (đo đúng bản thân truy xuất, không trộn thêm một bước phụ thuộc câu khác).
Ghi tiến độ vào eval/results/ablateRewrite<Split>/, chạy lại thì bỏ qua câu đã xong từng giai đoạn.
"""

import argparse
import asyncio
import json
import logging
import sys
from datetime import date
from pathlib import Path

import httpx

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot import factory  # noqa: E402
from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.evaluation.compare import paired  # noqa: E402
from chatbot.evaluation.metrics import mean, ranked_scholarships, retrieval_scores  # noqa: E402
from chatbot.evaluation.runner import run_stage  # noqa: E402
from chatbot.evaluation.stages import context_docs, rerank_item, retrieve_item  # noqa: E402
from chatbot.evaluation.store import RunStore  # noqa: E402
from chatbot.llm.client import TEMPERATURE, TIMEOUT_SECONDS  # noqa: E402
from chatbot.llm.ollama import native_base_url  # noqa: E402
from chatbot.llm.rewrite_prompt import clean_rewrite, rewrite_messages  # noqa: E402
from chatbot.llm.understand import make_understand  # noqa: E402
from chatbot.retrieval.rag_live import chunk_doc, search_chunks  # noqa: E402
from chatbot.retrieval.rerank import BgeReranker  # noqa: E402
from chatbot.schemas.chat import ChatRequest, Doc, Understanding  # noqa: E402

logger = logging.getLogger("scholarsgo.eval")
RESULTS = HERE / "results"
BRANCHES = ("none", "current", "qwenBase", "qwenLora")
LABELS = {
    "none": "Không viết lại",
    "current": "Cách đang dùng (Groq)",
    "qwenBase": "Qwen3.5 2B chưa fine-tune",
    "qwenLora": "Qwen3.5 2B có LoRA",
}


def stage(name: str, branch: str) -> str:
    """Tên file giai đoạn. Phải có dấu "_": macOS không phân biệt hoa thường, "understandcurrent" của
    nhánh current và "understandCurrent" của bước chạy chung sẽ là cùng một file (kiểm thử độc lập 24/12).
    """
    return f"{name}_{branch}"


def read_lines(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def locked_ids(lock: Path, split: str) -> set[str]:
    """Bản khóa (eval/lockTestV2.json) ghi id câu ở sets.<bộ>.hashes, không có trường `ids`."""
    data = json.loads(lock.read_text(encoding="utf-8"))
    name = "test" if split == "testV2" else "dev"
    try:
        return set(data["sets"][name]["hashes"])
    except KeyError as exc:
        raise SystemExit(f"{lock}: không đọc được sets.{name}.hashes ({exc}), dừng") from exc


def load_items(split: str, lock: Path | None, limit: int = 0) -> list[dict]:
    path = HERE / f"{split}.jsonl"
    items = [item for item in read_lines(path) if item["category"] == "followUp"]
    if lock:
        missing = {item["id"] for item in items} - locked_ids(lock, split)
        if missing:
            raise SystemExit(f"{len(missing)} câu không có trong bản khóa {lock}: dừng, không tự suy đoán")
    if not items:
        raise SystemExit(f"{path}: không có câu followUp nào")
    if limit > 0:
        return items[:limit]
    return items


def summarize(rows: list[dict]) -> dict:
    """Tính trung bình hit5, mrr10, recall5; không dùng ablation.table vì table đòi trường recall20."""
    metrics = ("hit5", "mrr10", "recall5")
    overall = {"n": len(rows), **{name: mean([row[name] for row in rows]) for name in metrics}}
    return {"all": overall}


def default_run_name(split: str, limit: int = 0, run_name: str = "") -> str:
    if run_name:
        return run_name
    return f"ablateRewrite{split}DryRun{limit}" if limit > 0 else f"ablateRewrite{split}"


def ollama_chat_body(model: str, messages: list[dict], allow_thinking: bool = False) -> dict:
    """Body cho API gốc /api/chat của Ollama.

    Đường /v1/chat/completions của Ollama bỏ qua `think: false` trên Qwen3.5 (sinh gần 4.000 token reasoning
    rồi trả content rỗng), trong khi /api/chat tôn trọng `think: false` và trả câu viết lại trong ~0,26 s.
    """
    return {
        "model": model,
        "messages": messages,
        "stream": False,
        "think": allow_thinking,
        "options": {"temperature": TEMPERATURE, "num_ctx": 2048, "num_predict": 160},
    }


class OllamaRewriteChat:
    def __init__(self, ollama_url: str, model: str, allow_thinking: bool = False) -> None:
        self.name = model
        self._allow_thinking = allow_thinking
        self._client = httpx.AsyncClient(base_url=native_base_url(ollama_url), timeout=TIMEOUT_SECONDS)

    async def complete(self, messages: list[dict]) -> str:
        body = ollama_chat_body(self.name, messages, self._allow_thinking)
        response = await self._client.post("/api/chat", json=body)
        response.raise_for_status()
        return str(response.json().get("message", {}).get("content") or "")


def request_of(item: dict) -> ChatRequest:
    return ChatRequest(message=item["question"], history=item["history"])


async def rewrite_item(item: dict, chat: OllamaRewriteChat) -> str:
    """Hỏi model nhỏ ĐÚNG prompt đã dùng lúc huấn luyện (chatbot/llm/rewrite_prompt.py) qua /api/chat."""
    messages = rewrite_messages(item["history"], item["question"])
    raw = await chat.complete(messages)
    return clean_rewrite(raw, item["question"])


async def branch_understanding(branch: str, item: dict, chats: dict, current: Understanding) -> Understanding:
    """Mọi nhánh chỉ khác nhau ở rewrittenVi; intent, filters, queryEn giữ nguyên của nhánh current.

    Nhánh "none" cũng dùng bộ lọc của Groq (không để nhánh này chạy trần như trước): có vậy hiệu số giữa
    các nhánh mới đúng là phần do câu viết lại đem lại, không lẫn phần do có hay không có bộ lọc.
    """
    if branch == "none":
        return current.model_copy(update={"rewrittenVi": item["question"]})
    if branch == "current":
        return current
    rewritten = await rewrite_item(item, chats[branch])
    return current.model_copy(update={"rewrittenVi": rewritten})


async def run_understand_branch(branch: str, items: list[dict], store: RunStore, chats: dict) -> None:
    current_rows = store.rows("understandCurrent")

    async def understand_job(item: dict) -> dict:
        current = Understanding(**current_rows[item["id"]]["understanding"])
        understanding = await branch_understanding(branch, item, chats, current)
        return {"id": item["id"], "understanding": understanding.model_dump(mode="json")}

    await run_stage(items, store, stage("understand", branch), understand_job, wait=True)


async def unload_ollama(ollama_url: str, models: tuple[str, ...]) -> None:
    """Giải phóng VRAM/RAM của Ollama trước khi nạp bge-m3 (~2,3 GB) để tránh swap trên Mac 8 GB."""
    root = ollama_url.rstrip("/").removesuffix("/v1")
    async with httpx.AsyncClient(timeout=10.0) as client:
        for model in dict.fromkeys(models):
            try:
                await client.post(f"{root}/api/generate", json={"model": model, "keep_alive": 0})
            except httpx.HTTPError:
                pass


async def run_retrieve_branch(
    branch: str, items: list[dict], store: RunStore, settings, encoder, qdrant, connect
) -> None:
    understandings = store.rows(stage("understand", branch))

    async def retrieve_job(item: dict) -> dict:
        understanding = Understanding(**understandings[item["id"]]["understanding"])
        return await retrieve_item(item, understanding, encoder, qdrant, connect, settings.collection)

    await run_stage(items, store, stage("retrieve", branch), retrieve_job, wait=True)

    async def text_only_job(item: dict) -> dict:
        """Chỉ encode rewrittenVi: bỏ RRF với message/queryEn, bỏ nhánh SQL, và bỏ cả bộ lọc.

        Bỏ lọc ở cả bốn nhánh để chỉ còn bản thân câu chữ quyết định — bộ lọc là của Groq, giống nhau ở
        mọi nhánh, giữ lại chỉ làm mờ hiệu số (kiểm chéo 24/12, mục 3.7).
        """
        understanding = Understanding(**understandings[item["id"]]["understanding"])
        chunks = await asyncio.to_thread(
            search_chunks, encoder, qdrant, [understanding.rewrittenVi], {}, 20, settings.collection
        )
        return {"id": item["id"], "candidates": [chunk_doc(chunk).id for chunk in chunks]}

    await run_stage(items, store, stage("textOnly", branch), text_only_job, wait=True)

    if settings.rerank == "bge":
        reranker = BgeReranker(device=settings.encode_device)
        retrieved = store.rows(stage("retrieve", branch))
        corpus = store.read_json("corpus.json")

        async def rerank_job(item: dict) -> dict:
            understanding = Understanding(**understandings[item["id"]]["understanding"])
            candidates = retrieved[item["id"]]["candidates"]
            docs = [Doc(**corpus[doc_id]) for doc_id in candidates]
            return rerank_item(item["id"], understanding.rewrittenVi, docs, reranker)

        await run_stage(items, store, stage("rerank", branch), rerank_job, wait=True)


def scored(item: dict, docs: list[Doc], branch: str) -> dict | None:
    """Câu không có học bổng đúng thì bỏ qua (recall5 sẽ chia cho 0), giống evaluation/score.py."""
    if not item.get("scholarshipIds"):
        return None
    ranked = ranked_scholarships(docs, set(item.get("ignoreIds", [])))
    return {"id": item["id"], "kind": branch, **retrieval_scores(item["scholarshipIds"], ranked)}


def score_branch(branch: str, items: list[dict], store: RunStore, rerank_on: bool) -> list[dict]:
    """Chấm đúng như chatbot thật: nguồn đưa vào prompt = sqlDocs + KEEP đoạn RAG (xem stages.context_docs).

    Trước đây hàm này bỏ sqlDocs, nên câu đi nhánh SQL luôn bị tính trượt (kiểm thử độc lập 24/12).
    """
    retrieved = store.rows(stage("retrieve", branch))
    scores = store.rows(stage("rerank", branch)) if rerank_on else {}
    corpus = store.read_json("corpus.json")
    variant = "bge" if rerank_on else "none"
    rows = []
    for item in items:
        found = retrieved[item["id"]]
        score_list = scores.get(item["id"], {}).get("scores")
        docs = context_docs(found, score_list if found["candidates"] else [], variant, corpus)
        row = scored(item, docs, branch)
        if row:
            rows.append(row)
    return rows


def score_text_only(branch: str, items: list[dict], store: RunStore) -> list[dict]:
    retrieved, corpus = store.rows(stage("textOnly", branch)), store.read_json("corpus.json")
    rows = []
    for item in items:
        docs = [Doc(**corpus[doc_id]) for doc_id in retrieved[item["id"]]["candidates"]]
        row = scored(item, docs, branch)
        if row:
            rows.append(row)
    return rows


def validate_live_v2(settings) -> None:
    """Chặn lỗi dùng nhầm MockEncoder (CHATBOT_MODE=mock) hoặc nhầm collection v1 (thiếu DATA_VERSION=v2)."""
    if settings.mode != "live":
        raise SystemExit("CHATBOT_MODE đang là mock (sẽ dùng MockEncoder giả): đặt CHATBOT_MODE=live")
    if settings.data_version != "v2":
        raise SystemExit(
            f"ablateRewrite cần bản v2 nhưng DATA_VERSION={settings.data_version!r}: đặt DATA_VERSION=v2"
        )


def load_seeded_understand(path: Path, items: list[dict]) -> dict[str, dict]:
    by_id = {row["id"]: row for row in read_lines(path)}
    missing = [item["id"] for item in items if item["id"] not in by_id]
    if missing:
        raise SystemExit(f"{path}: thiếu {len(missing)} câu followUp ({missing[:5]}), dừng")
    return by_id


async def main_async(args: argparse.Namespace) -> None:
    settings = get_settings()
    validate_live_v2(settings)
    items = load_items(args.split, args.lock, args.limit)
    run_name = default_run_name(args.split, args.limit, args.run_name)
    store = RunStore(RESULTS / run_name)
    store.open_run(
        {
            "split": args.split,
            "dataVersion": settings.data_version,
            "n": len(items),
            "limit": args.limit,
            "rerank": settings.rerank,
            # Train lại LoRA rồi chạy lại mà không ghi tên model thì RunStore dùng im lặng kết quả cũ
            "qwenModel": args.qwen_model,
            "loraModel": args.lora_model,
            "think": args.allow_thinking,
            "fromUnderstand": str(args.from_understand) if args.from_understand else "",
        }
    )
    qdrant = factory.make_qdrant(settings)
    if not (store.folder / "corpus.json").exists():
        from chatbot.retrieval.qdrant_store import chunk_of
        from chatbot.retrieval.rag_live import chunk_doc

        points, _ = qdrant.scroll(settings.collection, limit=10_000, with_payload=True)
        docs = [chunk_doc(chunk_of(point.payload)) for point in points]
        store.write_json("corpus.json", {doc.id: doc.model_dump() for doc in docs})

    qwen_base = OllamaRewriteChat(args.ollama_url, args.qwen_model, args.allow_thinking)
    qwen_lora = OllamaRewriteChat(args.ollama_url, args.lora_model, args.allow_thinking)
    chats = {"qwenBase": qwen_base, "qwenLora": qwen_lora}

    if args.from_understand:
        seeded = load_seeded_understand(args.from_understand, items)

        async def seed_current(item: dict) -> dict:
            return {"id": item["id"], "understanding": seeded[item["id"]]["understanding"]}

        await run_stage(items, store, "understandCurrent", seed_current, wait=True)
    else:
        groq_chat = factory.make_chat_model(settings)

        async def understand_current(item: dict) -> dict:
            async def fallback(request: ChatRequest) -> Understanding:
                raise RuntimeError("understand lỗi: không chạy fallback từ khóa khi đo LoRA")

            today = date.fromisoformat(item["asOf"])
            result = await make_understand(groq_chat, fallback, lambda: today)(request_of(item))
            return {"id": item["id"], "understanding": result.model_dump(mode="json")}

        await run_stage(items, store, "understandCurrent", understand_current, wait=True)

    # Giai đoạn 1: viết lại cả bốn nhánh trước khi nạp bge-m3; gỡ từng model Ollama ngay sau khi chạy xong
    for branch in BRANCHES:
        logger.info("understand nhánh %s", branch)
        await run_understand_branch(branch, items, store, chats)
        if branch in chats:
            await unload_ollama(args.ollama_url, (chats[branch].name,))

    # Giai đoạn 2: nạp bge-m3 đúng một lần rồi chạy truy xuất cho cả bốn nhánh
    encoder = factory.make_encoder(settings)
    connect = factory.connector(settings, connect_timeout=factory.CONNECT_TIMEOUT)
    for branch in BRANCHES:
        logger.info("retrieve nhánh %s", branch)
        await run_retrieve_branch(branch, items, store, settings, encoder, qdrant, connect)

    full_rows = {branch: score_branch(branch, items, store, settings.rerank == "bge") for branch in BRANCHES}
    text_rows = {branch: score_text_only(branch, items, store) for branch in BRANCHES}

    def compare_all(by_id: dict[str, dict[str, float]]) -> dict:
        return {
            "loraVsNone": paired(by_id["qwenLora"], by_id["none"]),
            "loraVsCurrent": paired(by_id["qwenLora"], by_id["current"]),
            "loraVsQwenBase": paired(by_id["qwenLora"], by_id["qwenBase"]),
        }

    def hit_by_id(rows_by_branch: dict[str, list[dict]]) -> dict[str, dict[str, float]]:
        return {branch: {row["id"]: row["hit5"] for row in rows} for branch, rows in rows_by_branch.items()}

    def section(rows_by_branch: dict[str, list[dict]]) -> dict:
        return {
            "summary": {branch: summarize(rows) for branch, rows in rows_by_branch.items()},
            "hit5Compared": compare_all(hit_by_id(rows_by_branch)),
        }

    caveat = (
        f"Một lượt chạy, temperature {TEMPERATURE}, n={len(items)} câu nối tiếp. Chênh 1–2 câu nằm trong "
        "dao động của phép đo, không kết luận được (SPEC 4.6). Bốn nhánh chỉ khác nhau ở rewrittenVi; "
        "intent, filters, queryEn đều của Groq, textOnly bỏ lọc ở cả bốn nhánh. Hai nhánh Qwen được hỏi "
        f"đúng prompt đã dùng lúc huấn luyện (chatbot/llm/rewrite_prompt.py), model {args.qwen_model} và "
        f"{args.lora_model} (think={args.allow_thinking}). Ở bộ full, mrr10 chỉ xét 5 nguồn đưa vào prompt "
        "(giống chatbot thật), ở textOnly xét đủ 20 ứng viên, nên không so mrr10 giữa hai bộ."
    )
    report = {
        "split": args.split, "runName": run_name, "n": len(items), "labels": LABELS, "caveat": caveat,
        "full": section(full_rows), "textOnly": section(text_rows),
    }  # fmt: skip
    store.write_json("report.json", report)
    for label, rows_by_branch in (("full", full_rows), ("textOnly", text_rows)):
        print(f"--- {label} ---")
        for branch in BRANCHES:
            row = summarize(rows_by_branch[branch])["all"]
            hit5 = f"{row['hit5']:.3f}" if row["hit5"] is not None else "n/a"
            mrr10 = f"{row['mrr10']:.3f}" if row["mrr10"] is not None else "n/a"
            print(f"{LABELS[branch]:30s} hit5={hit5} mrr10={mrr10} (n={row['n']})")
        for name, result in compare_all(hit_by_id(rows_by_branch)).items():
            if result:
                diff, ci, n = result["difference"], result["ci95"], result["n"]
                print(f"  {name}: hiệu hit5 {diff:+.3f}, 95% CI {ci}, n={n}")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--split", required=True, choices=("devV2", "testV2"))
    parser.add_argument("--lock", type=Path, default=None, help="eval/lockTestV2.json, bắt buộc với testV2")
    parser.add_argument("--ollama-url", default="http://127.0.0.1:11434/v1")
    # Tag Ollama do bước nạp model trên Mac đặt; model nền là unsloth/Qwen3.5-2B, không ghi "instruct"
    parser.add_argument("--qwen-model", default="qwen3.5-2b:q4_k_m")
    parser.add_argument("--lora-model", default="qwen3.5-2b-rewrite-lora:q4_k_m")
    parser.add_argument("--limit", type=int, default=0, help="chạy thử N câu đầu (tự ghi vào thư mục DryRun)")
    parser.add_argument("--run-name", default="", help="tên thư mục kết quả riêng trong eval/results/")
    parser.add_argument(
        "--from-understand",
        type=Path,
        default=None,
        help="dùng lại understand.jsonl đã khóa (vd eval/results/devV2Final2/understand.jsonl) cho current",
    )
    parser.add_argument(
        "--allow-thinking",
        action="store_true",
        help="giữ chế độ thinking của Ollama (mặc định tắt để khớp enable_thinking=False lúc train)",
    )
    args = parser.parse_args()
    if args.split == "testV2" and not args.lock:
        raise SystemExit("testV2 chỉ chạy một lần sau khi khóa: truyền --lock eval/lockTestV2.json")
    asyncio.run(main_async(args))


if __name__ == "__main__":
    main()
