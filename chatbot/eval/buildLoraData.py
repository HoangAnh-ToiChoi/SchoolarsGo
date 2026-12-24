"""Sinh dữ liệu huấn luyện LoRA viết lại câu hỏi (mục 4.6 SPEC), bằng model lớn trên Groq.

    uv run --env-file .env python eval/buildLoraData.py --count 1000 --holdout 100

Chạy `eval/buildLoraExclude.py` trước. Mỗi mẫu: 1–2 lượt hỏi-đáp ngắn (ngữ cảnh) + một câu hỏi nối tiếp
mơ hồ ("cái đó", "học bổng thứ hai", viết tắt, không dấu) + `rewrittenVi` là câu chuẩn, tự đứng được — đây
là nhãn huấn luyện. Chỉ dùng học bổng KHÔNG nằm trong eval/loraExcludeIds.json (học bổng của câu nối tiếp
trong devV2, testV2), và loại mọi mẫu gần trùng câu hỏi hoặc nhãn viết lại của cả ba bộ đo.

Dừng khi đạt --max-cost-usd (ước theo giá Groq trong --price-in / --price-out, USD / triệu token).
Ghi eval/loraTrain.jsonl (--count mẫu) và eval/loraHoldout.jsonl (--holdout mẫu, để tự kiểm sau train),
cộng eval/loraGenerate.log.json (chi phí, số lần gọi, số mẫu bị loại vì gần trùng hoặc hỏng).
"""

import argparse
import asyncio
import json
import logging
import random
import re
import sys
import unicodedata
from pathlib import Path

import httpx

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.llm.client import LlmLimited, OpenAICompatibleChat  # noqa: E402
from chatbot.telemetry.metrics import start_turn  # noqa: E402

logger = logging.getLogger("scholarsgo.lora")
NEAR_DUP = 0.7
# Giá Groq openai/gpt-oss-120b (console.groq.com/docs/pricing), USD / triệu token — cập nhật nếu đổi gói
DEFAULT_PRICE_IN, DEFAULT_PRICE_OUT = 0.33, 0.71

STYLES = [
    ("plain", 0.45, "Câu hỏi nối tiếp viết bình thường, có dấu, như sinh viên gõ nhanh trên điện thoại."),
    ("noAccent", 0.25, 'Câu hỏi nối tiếp KHÔNG dấu tiếng Việt (vd "hoc bong nay con han khong").'),
    ("short", 0.15, 'Câu hỏi nối tiếp rất ngắn, viết tắt (vd "cbi ho so ntn", "sao cko bk").'),
    ("pronoun", 0.15, 'Câu hỏi nối tiếp dùng đại từ mơ hồ: "cái đó", "học bổng thứ hai", "còn … sao".'),
]  # fmt: skip

SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["turns", "followUp", "rewrittenVi"],
    "properties": {
        "turns": {
            "type": "array",
            "minItems": 2,
            "maxItems": 4,
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["role", "content"],
                "properties": {
                    "role": {"type": "string", "enum": ["user", "assistant"]},
                    "content": {"type": "string"},
                },
            },
        },
        "followUp": {"type": "string"},
        "rewrittenVi": {"type": "string"},
    },
}
SYSTEM_PROMPT = """Bạn soạn dữ liệu huấn luyện cho một model nhỏ chỉ làm một việc: đọc lịch sử hội thoại \
tiếng Việt giữa sinh viên và chatbot tư vấn học bổng ScholarsGo, rồi viết lại câu hỏi MỚI nhất của sinh \
viên (vốn mơ hồ, cần lịch sử mới hiểu) thành một câu tiếng Việt đầy đủ, tự đứng được, không cần đọc lịch sử.

Bạn nhận: dữ kiện có thật của một hoặc hai học bổng (chỉ dùng đúng dữ kiện đưa cho, không bịa thêm số, \
tên trường hay điều kiện nào khác).

Việc của bạn, trả về MỘT object JSON:
- "turns": 2–4 lượt hội thoại mở đầu (user hỏi, assistant trả lời ngắn gọn bằng đúng dữ kiện đã cho). Lượt \
cuối phải là "assistant" để câu hỏi mới nối tiếp được tự nhiên.
- "followUp": câu hỏi MỚI của sinh viên, mơ hồ, chỉ hiểu được nhờ đọc "turns" ở trên (dùng "cái đó", "học \
bổng này", "còn … thì sao", "học bổng thứ hai", hoặc hỏi tiếp một dữ kiện khác của học bổng vừa nhắc). \
Phong cách bắt buộc cho câu này: {style_note}
- "rewrittenVi": viết lại CHÍNH câu followUp ở trên thành câu tiếng Việt đầy đủ, có dấu, lịch sự, thay mọi \
đại từ mơ hồ bằng tên học bổng cụ thể lấy từ "turns" — đây là câu một người không đọc lịch sử vẫn hiểu \
đúng ý hỏi gì. Không trả lời câu hỏi, chỉ viết lại câu hỏi.

Không thêm hạn nộp, số tiền hay điều kiện nào ngoài dữ kiện đã cho. Không nhắc tên công cụ, model hay việc \
bạn đang soạn dữ liệu ở bất cứ đâu trong "turns", "followUp" hay "rewrittenVi"."""


def read_lines(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def tokens(text: str) -> set[str]:
    plain = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return set(re.findall(r"[a-z0-9]+", "".join(c for c in plain if unicodedata.category(c) != "Mn")))


def near_duplicate(left: str, right: str) -> bool:
    a, b = tokens(left), tokens(right)
    return bool(a) and bool(b) and len(a & b) / max(1, len(a | b)) >= NEAR_DUP


def known_texts() -> list[str]:
    """Mọi câu của ba bộ đo, CẢ câu hỏi gốc lẫn nhãn `rewritten` — nhãn LoRA chính là câu viết lại, nên
    bỏ trường `rewritten` ra ngoài thì phép kiểm trùng bỏ sót đúng chỗ nguy hiểm nhất (kiểm thử độc lập
    24/12). Script chỉ so chuỗi, không in và không lưu nội dung các bộ đó đi đâu.
    """
    texts: list[str] = []
    for name in ("goldset.jsonl", "devV2.jsonl", "testV2.jsonl"):
        for item in read_lines(HERE / name):
            texts.extend(value for value in (item.get("question"), item.get("rewritten")) if value)
    return texts


def excluded_scholarship_ids() -> set[str]:
    return set(json.loads((HERE / "loraExcludeIds.json").read_text(encoding="utf-8"))["ids"])


def eligible_scholarships() -> list[dict]:
    facts = json.loads((HERE / "v2Facts.json").read_text(encoding="utf-8"))
    excluded = excluded_scholarship_ids()
    return [row for row in facts["scholarships"] if row["fullId"] not in excluded]


def filter_clean(
    rows: list[dict], seen_known: list[str], excluded_ids: set[str]
) -> tuple[list[dict], dict]:
    """Lọc lại dữ liệu đã sinh: loại mẫu thiếu trường, dùng học bổng bị cấm, gần trùng bộ đo hoặc tự trùng."""
    clean: list[dict] = []
    dropped: dict[str, list[str]] = {
        "invalid": [],
        "excludedScholarship": [],
        "nearDupEval": [],
        "nearDupSelf": [],
    }
    for row in rows:
        row_id = str(row.get("id") or "")
        follow_up = str(row.get("followUp") or "").strip()
        rewritten = str(row.get("rewrittenVi") or "").strip()
        if not follow_up or not rewritten or not row.get("turns"):
            dropped["invalid"].append(row_id)
            continue
        if any(sid in excluded_ids for sid in (row.get("scholarshipIds") or [])):
            dropped["excludedScholarship"].append(row_id)
            continue
        if any(near_duplicate(new, text) for new in (rewritten, follow_up) for text in seen_known):
            dropped["nearDupEval"].append(row_id)
            continue
        if any(near_duplicate(rewritten, item["rewrittenVi"]) for item in clean):
            dropped["nearDupSelf"].append(row_id)
            continue
        clean.append(row)
    stats = {
        "input": len(rows),
        "kept": len(clean),
        "droppedCounts": {reason: len(ids) for reason, ids in dropped.items()},
        "droppedIds": {reason: ids for reason, ids in dropped.items() if ids},
    }
    return clean, stats


def split_train_holdout(
    rows: list[dict], count: int, holdout: int, rng: random.Random
) -> tuple[list[dict], list[dict]]:
    """Chia train/holdout không bao giờ làm rỗng holdout khi dừng sớm (trừ khi holdout=0 hoặc <2 mẫu)."""
    shuffled = list(rows)
    rng.shuffle(shuffled)
    if holdout <= 0 or len(shuffled) < 2:
        return shuffled[:count], []
    if len(shuffled) >= count + holdout:
        return shuffled[:count], shuffled[count : count + holdout]
    actual_holdout = min(holdout, max(1, len(shuffled) // 5))
    return shuffled[actual_holdout:], shuffled[:actual_holdout]


def write_jsonl(path: Path, rows: list[dict]) -> None:
    path.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8")


def write_split(
    kept: list[dict], args: argparse.Namespace, rng: random.Random, extra_log: dict
) -> dict:
    train, holdout = split_train_holdout(kept, args.count, args.holdout, rng)
    write_jsonl(HERE / "loraTrain.jsonl", train)
    write_jsonl(HERE / "loraHoldout.jsonl", holdout)
    log = {
        **extra_log,
        "train": len(train),
        "holdout": len(holdout),
        "styleCounts": {name: sum(row.get("style") == name for row in kept) for name, *_ in STYLES},
    }
    (HERE / "loraGenerate.log.json").write_text(json.dumps(log, ensure_ascii=False, indent=1) + "\n", "utf-8")
    return log


def clean_existing(args: argparse.Namespace) -> None:
    """Lọc sạch loraTrain.jsonl + loraHoldout.jsonl hiện có và chia lại để holdout không rỗng."""
    train_path, holdout_path = HERE / "loraTrain.jsonl", HERE / "loraHoldout.jsonl"
    existing = read_lines(train_path) + read_lines(holdout_path)
    if not existing:
        raise SystemExit("không có mẫu nào trong loraTrain.jsonl / loraHoldout.jsonl để lọc")
    for path in (train_path, holdout_path):
        backup = HERE / path.name.replace(".jsonl", ".beforeClean.jsonl")
        if path.exists() and not backup.exists():
            backup.write_text(path.read_text(encoding="utf-8"), encoding="utf-8")
    seen_known, excluded = known_texts(), excluded_scholarship_ids()
    clean_rows, stats = filter_clean(existing, seen_known, excluded)
    prev_log_path = HERE / "loraGenerate.log.json"
    prev_log = json.loads(prev_log_path.read_text(encoding="utf-8")) if prev_log_path.exists() else {}
    extra = {
        "model": prev_log.get("model", args.model),
        "calls": prev_log.get("calls", 0),
        "rejected": prev_log.get("rejected", 0),
        "costUsd": prev_log.get("costUsd", 0.0),
        "cleaned": stats,
    }
    log = write_split(clean_rows, args, random.Random(args.seed), extra)
    print(json.dumps(log, ensure_ascii=False, indent=1))


def facts_block(row: dict) -> str:
    fields = ("title", "provider", "country", "university", "degree", "amount", "currency",
              "min_gpa", "min_ielts", "deadline", "application_url")  # fmt: skip
    values = {name: row[name] for name in fields if row.get(name) not in (None, "")}
    return json.dumps(values, ensure_ascii=False)


def pick_style(rng: random.Random) -> tuple[str, str]:
    names, weights, notes = zip(*STYLES, strict=True)
    name = rng.choices(names, weights=weights, k=1)[0]
    return name, next(note for key, _, note in STYLES if key == name)


async def generate_one(
    chat: OpenAICompatibleChat, rows: list[dict], style_note: str
) -> tuple[dict | Exception, int, int]:
    """Lỗi được trả về thay vì ném: lần gọi hỏng vẫn tốn token, phải cộng vào chi phí."""
    user = "Học bổng:\n" + "\n".join(facts_block(row) for row in rows)
    system = SYSTEM_PROMPT.format(style_note=style_note)
    metrics = start_turn()
    try:
        data = await chat.complete_json(
            [{"role": "system", "content": system}, {"role": "user", "content": user}], SCHEMA
        )
    except (LlmLimited, ValueError, KeyError, httpx.HTTPError) as exc:
        data = exc
    return data, metrics.tokens_in, metrics.tokens_out


async def build(args: argparse.Namespace) -> None:
    settings = get_settings()
    chat = OpenAICompatibleChat(
        settings.llm_base_url, args.model, settings.llm_api_key,
        options={"temperature": 0.8},
    )  # fmt: skip
    pool = eligible_scholarships()
    if len(pool) < 10:
        raise SystemExit(f"chỉ còn {len(pool)} học bổng chưa bị loại: không đủ để sinh dữ liệu đa dạng")
    seen_known = known_texts()
    logger.info("pool %d học bổng, kiểm trùng với %d câu của ba bộ đo", len(pool), len(seen_known))

    rng = random.Random(args.seed)
    wanted = args.count + args.holdout
    kept: list[dict] = []
    if args.resume:
        existing = read_lines(HERE / "loraTrain.jsonl") + read_lines(HERE / "loraHoldout.jsonl")
        kept, clean_stats = filter_clean(existing, seen_known, excluded_scholarship_ids())
        logger.info("nối tiếp từ %d/%d mẫu sạch đã có", len(kept), clean_stats["input"])
    cost_usd, calls, rejected, streak = 0.0, 0, 0, 0
    price_in, price_out = args.price_in / 1_000_000, args.price_out / 1_000_000
    failed_call_usd = 1500 * price_in + 400 * price_out  # ước cho lượt gọi lỗi, không đọc được usage

    while len(kept) < wanted and cost_usd < args.max_cost_usd:
        if streak >= args.max_reject_streak:
            logger.warning(
                "%d lần liên tiếp bị loại (gần trùng hoặc hỏng): dừng ở %d/%d mẫu, pool có thể đã cạn",
                streak, len(kept), wanted,
            )  # fmt: skip
            break
        jobs = []
        for _ in range(min(args.concurrency, wanted - len(kept))):
            rows = rng.sample(pool, 2 if rng.random() < 0.3 else 1)
            jobs.append((rows, *pick_style(rng)))
        results = await asyncio.gather(*(generate_one(chat, rows, note) for rows, _, note in jobs))
        limited = None
        for (rows, style_name, _), (data, tokens_in, tokens_out) in zip(jobs, results, strict=True):
            cost_usd += tokens_in * price_in + tokens_out * price_out
            if isinstance(data, LlmLimited):
                limited = data
                continue
            if isinstance(data, Exception):
                calls += 1
                if not tokens_in:
                    # Lượt hỏng vẫn tốn token nhưng không đọc được số: cộng ước lượng để không báo thấp
                    cost_usd += failed_call_usd
                logger.warning("lỗi sinh (%s), bỏ qua mẫu", type(data).__name__)
                rejected, streak = rejected + 1, streak + 1
                continue
            calls += 1
            follow_up, rewritten = data.get("followUp", "").strip(), data.get("rewrittenVi", "").strip()
            if not follow_up or not rewritten or not data.get("turns"):
                rejected, streak = rejected + 1, streak + 1
                continue
            pair = (rewritten, follow_up)
            if any(near_duplicate(new, text) for new in pair for text in seen_known):
                rejected, streak = rejected + 1, streak + 1
                continue
            if any(near_duplicate(rewritten, item["rewrittenVi"]) for item in kept):
                rejected, streak = rejected + 1, streak + 1
                continue
            streak = 0
            kept.append({
                "id": f"lora{len(kept) + 1:04d}",
                "scholarshipIds": [row["fullId"] for row in rows],
                "style": style_name,
                "turns": data["turns"],
                "followUp": follow_up,
                "rewrittenVi": rewritten,
            })  # fmt: skip
            if len(kept) % 50 == 0:
                logger.info("%d/%d mẫu, ~%.3f USD, %d lần bị loại", len(kept), wanted, cost_usd, rejected)
        if limited:
            logger.warning("hết hạn mức LLM (%s): dừng, giữ %d/%d mẫu đã sinh", limited, len(kept), wanted)
            break

    if cost_usd >= args.max_cost_usd:
        logger.warning("dừng ở %d/%d mẫu: chạm trần chi phí %.3f USD", len(kept), wanted, args.max_cost_usd)
    elif len(kept) < wanted:
        logger.warning("dừng ở %d/%d mẫu (chi phí %.3f USD, chưa chạm trần)", len(kept), wanted, cost_usd)
    if len(kept) < wanted and args.holdout > 0:
        logger.warning(
            "chỉ có %d/%d mẫu: sẽ tự giữ phần holdout không rỗng trước khi chia train", len(kept), wanted
        )

    log = write_split(
        kept,
        args,
        rng,
        {"model": args.model, "calls": calls, "rejected": rejected, "costUsd": round(cost_usd, 4)},
    )
    print(json.dumps(log, ensure_ascii=False, indent=1))


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--count", type=int, default=1000)
    parser.add_argument("--holdout", type=int, default=100)
    parser.add_argument("--model", default="openai/gpt-oss-120b")
    parser.add_argument("--max-cost-usd", type=float, default=1.0)
    parser.add_argument("--price-in", type=float, default=DEFAULT_PRICE_IN)
    parser.add_argument("--price-out", type=float, default=DEFAULT_PRICE_OUT)
    parser.add_argument(
        "--concurrency", type=int, default=4, help="số lần gọi song song (gói Groq: 250K token / phút)"
    )
    parser.add_argument("--seed", type=int, default=20261224)
    parser.add_argument("--max-reject-streak", type=int, default=40)
    parser.add_argument(
        "--clean-existing",
        action="store_true",
        help="chỉ lọc trùng/loại trừ dữ liệu đã sinh và chia lại train/holdout (không gọi LLM)",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        help="giữ các mẫu sạch đã có trong loraTrain/loraHoldout rồi sinh tiếp cho đủ --count + --holdout",
    )
    args = parser.parse_args()
    if args.clean_existing:
        clean_existing(args)
        return
    asyncio.run(build(args))


if __name__ == "__main__":
    main()
