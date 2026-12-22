"""Bốn lệnh của Phần 4: crawlPrograms → programsExtract (Colab) → programsLoad → programsReview."""

import argparse
import asyncio
import json
from collections import Counter
from pathlib import Path

import httpx
from psycopg.rows import dict_row

from chatbot import factory
from chatbot.cli.crawl_pages import OUT
from chatbot.cli.enrich import OLLAMA, finished
from chatbot.cli.paths import DATA_DIR
from chatbot.config.settings import get_settings, require
from chatbot.data.open_filter import vn_today
from chatbot.data.programs import PENDING_SQL, load_programs, review_programs
from chatbot.enrich.ask import PRICES, BudgetReached, Ledger
from chatbot.enrich.extract import load_input, on_gpu
from chatbot.enrich.programs import PROMPT_VERSION, extract_page, extract_page_api
from chatbot.enrich.refine_programs import official_pages, refine

# Thư mục riêng: lệnh crawlPages có thể đang chạy và ghi index.json của nó
PAGES = DATA_DIR / "programPages"
INPUT = DATA_DIR / "programsInput.json"
LOADED = DATA_DIR / "programsLoaded.json"


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def read_loaded() -> dict[str, dict]:
    return json.loads(LOADED.read_text(encoding="utf-8")) if LOADED.exists() else {}


def crawl(args: argparse.Namespace) -> None:
    # trafilatura chỉ cần cho lệnh này, không cài vào chatbot chạy thật
    from chatbot.crawl.fetch import make_client
    from chatbot.crawl.programs import approved_starts, build_items, crawl_programs

    records = json.loads(args.approved.read_text(encoding="utf-8"))
    starts = approved_starts(records, vn_today())
    print(f"{len(starts)} link chính thức đã duyệt từ {len(records)} học bổng", flush=True)

    async def fetch():
        async with make_client() as client:
            return await crawl_programs(starts, PAGES, client, refresh=args.refresh)

    pages, index = asyncio.run(fetch())
    items, skipped = build_items(pages, index, PAGES, {} if args.all else read_loaded())
    write_json(args.out, {"items": items})
    for url, reason in skipped.items():
        print(f"  bỏ qua {url}: {reason}")
    print(
        f"{len(pages)} trang, {len(items)} trang cần trích → {args.out} (nội dung bên thứ ba: không commit)"
    )


def open_client(args: argparse.Namespace) -> httpx.Client:
    if not args.groq:
        return httpx.Client(base_url=args.ollama, timeout=900)
    settings = get_settings()
    headers = {"Authorization": f"Bearer {require(settings.llm_api_key, 'LLM_API_KEY')}"}
    return httpx.Client(base_url=settings.llm_base_url.rstrip("/") + "/", headers=headers, timeout=600)


def extract(args: argparse.Namespace) -> None:
    label = args.model.split("/")[-1].replace(":", "-")
    out = args.outDir / f"programsOutput-{args.run}-p{PROMPT_VERSION}-{label}.json"
    items, results, failed = load_input(args.input)[: args.limit], finished(out, args.model), 0
    done = {(row["url"], row["sha256"]) for row in results}
    ledger = Ledger(DATA_DIR / "groqSpend.jsonl", args.budget)
    if args.groq and args.model not in PRICES:
        raise SystemExit(f"chưa có giá của {args.model} trong enrich/ask.py: không tính được trần chi phí")
    with open_client(args) as client:
        if not args.groq and not on_gpu(client, args.model):
            raise SystemExit("Model không nằm trong GPU, dừng để khỏi chạy hàng giờ.")
        for number, item in enumerate(items, start=1):
            if (item["url"], item["sha256"]) in done:
                continue
            try:
                if args.groq:
                    row = extract_page_api(client, ledger, args.model, item)
                else:
                    row = extract_page(client, args.model, item)
            except BudgetReached as error:
                raise SystemExit(
                    f"Dừng ở trang {number}/{len(items)}: {error}. Phần đã trích vẫn lưu"
                ) from error
            except httpx.HTTPError as error:
                print(f"[{number}/{len(items)}] LỖI {type(error).__name__}: {error}", flush=True)
                failed += 1
                continue
            results.append(row)
            count = "trích hỏng" if row["programs"] is None else f"{len(row['programs'])} chương trình"
            print(f"[{number}/{len(items)}] {count}, {len(row['issues'])} lỗi kiểm: {row['url']}", flush=True)
            write_json(out, {"model": args.model, "promptVersion": PROMPT_VERSION, "results": results})
    if failed:
        raise SystemExit(f"{failed} trang lỗi, chạy lại lệnh này để làm tiếp")
    # Chỉ số đếm, không có nội dung trang: đưa vào repo và file minh chứng được
    score = {
        "run": out.stem,
        "model": args.model,
        "promptVersion": PROMPT_VERSION,
        "pages": len(results),
        "failedPages": sum(row["programs"] is None for row in results),
        "programs": sum(len(row["programs"] or []) for row in results),
        "values": Counter(
            key for row in results for item in row["programs"] or [] for key in item["evidence"]
        ),
        "rejectedByCheck": Counter(
            issue.split(": ", 1)[0].rsplit(" / ", 1)[-1] for row in results for issue in row["issues"]
        ),
        "usd": round(sum(call.get("usd", 0) for row in results for call in row["calls"]), 5),
        "seconds": round(sum(call["seconds"] for row in results for call in row["calls"])),
    }
    write_json(out.with_suffix(".counts.json"), score)
    print(json.dumps(score, ensure_ascii=False, indent=1))


def page_texts(path: Path, output: dict) -> dict[str, str]:
    """Văn bản trang lúc trích: cần để kiểm tên và đoạn loại trừ. Thiếu trang nào thì dừng, không nạp mù."""
    texts = {item["sha256"]: item["text"] for item in load_input(path)}
    missing = sum(page["sha256"] not in texts for page in output["results"])
    if missing:
        raise SystemExit(f"{path} thiếu văn bản của {missing} trang: dùng đúng file đầu vào của lượt trích")
    return texts


def load(args: argparse.Namespace) -> None:
    output = json.loads(args.input.read_text(encoding="utf-8"))
    model = f"{output['model']}#programs-p{output['promptVersion']}"
    records = json.loads(args.approved.read_text(encoding="utf-8"))
    results, refined = refine(output["results"], official_pages(records), page_texts(args.pages, output))
    rows = [program for page in results for program in page["programs"] or []]
    left = Counter(name for row in rows for name in row["evidence"])
    print(f"{len(rows)} chương trình. Sau khi lọc: {dict(refined)}. Giá trị còn lại: {dict(left)}")
    if args.dryRun:
        for old, new in zip(output["results"], results, strict=True):
            left_names = {program["name"] for program in new["programs"] or []}
            for name in [p["name"] for p in old["programs"] or [] if p["name"] not in left_names]:
                print(f"  bỏ {name!r}: {old['url']}")
        return
    # Một giao dịch: lỗi giữa chừng thì không để lại nửa lượt nạp
    with (
        factory.connect_postgres(get_settings()) as connection,
        connection.cursor(row_factory=dict_row) as cursor,
    ):
        done = load_programs(cursor, results, model)
    loaded = read_loaded()
    for page in output["results"]:
        if page["programs"] is not None:
            loaded[page["url"]] = {"sha256": page["sha256"], "scholarshipIds": page["scholarshipIds"]}
    write_json(LOADED, loaded)
    print(f"Đã nạp vào Postgres local: {dict(done)}")


def review(args: argparse.Namespace) -> None:
    with (
        factory.connect_postgres(get_settings()) as connection,
        connection.cursor(row_factory=dict_row) as cursor,
    ):
        if args.approve or args.reject:
            try:
                count = review_programs(cursor, {"approve": args.approve, "reject": args.reject})
            except ValueError as error:
                raise SystemExit(f"{error}. Chưa ghi gì") from error
            print(f"Đã ghi {count} quyết định")
            return
        rows = cursor.execute(PENDING_SQL).fetchall()
    for row in rows:
        print(f"\n{row.pop('id')[:8]}  {row.pop('title')}\n  {row.pop('source_url')}")
        evidence = row.pop("evidence")
        for name, value in row.items():
            if value is not None:
                print(f"  {name}: {value}")
        for name, quote in evidence.items():
            print(f"    “{quote}” ({name})")
    print(f"\n{len(rows)} chương trình chờ duyệt. Duyệt: --approve <mã> <mã>, loại: --reject <mã>")


def register(commands: argparse._SubParsersAction) -> None:
    crawling = commands.add_parser(
        "crawlPrograms", help="lấy trang chương trình học từ link đã duyệt, đi một bước"
    )
    crawling.add_argument("--approved", type=Path, default=OUT / "approvedV2.json")
    crawling.add_argument("--out", type=Path, default=INPUT)
    crawling.add_argument("--refresh", action="store_true", help="lấy lại cả trang đã có trong cache")
    crawling.add_argument(
        "--all", action="store_true", help="trích lại cả trang không đổi (khi đổi prompt / model)"
    )
    crawling.set_defaults(handler=crawl)
    extracting = commands.add_parser(
        "programsExtract", help="trích chương trình học bằng Ollama, hoặc Groq với --groq"
    )
    extracting.add_argument("--in", dest="input", type=Path, default=INPUT)
    extracting.add_argument("--outDir", type=Path, default=DATA_DIR)
    extracting.add_argument("--run", required=True, help="mã lượt, ví dụ 20261223-0240")
    extracting.add_argument("--model", required=True)
    extracting.add_argument("--ollama", default=OLLAMA)
    extracting.add_argument("--groq", action="store_true", help="dùng LLM_BASE_URL + LLM_API_KEY trong .env")
    extracting.add_argument("--budget", type=float, default=0.5, help="trần USD cộng dồn khi dùng --groq")
    extracting.add_argument("--limit", type=int, default=None, help="chỉ trích vài trang đầu để thử")
    extracting.set_defaults(handler=extract)
    loading = commands.add_parser("programsLoad", help="nạp kết quả trích vào bảng programs (Postgres local)")
    loading.add_argument("--in", dest="input", type=Path, required=True)
    loading.add_argument("--approved", type=Path, default=OUT / "approvedV2.json")
    loading.add_argument("--pages", type=Path, default=INPUT, help="file đầu vào của lượt trích")
    loading.add_argument("--dryRun", action="store_true", help="chỉ in kết quả lọc, không ghi DB")
    loading.set_defaults(handler=load)
    reviewing = commands.add_parser(
        "programsReview", help="xem chương trình chờ duyệt, duyệt hoặc loại theo mã"
    )
    reviewing.add_argument("--approve", nargs="+", default=[])
    reviewing.add_argument("--reject", nargs="+", default=[])
    reviewing.set_defaults(handler=review)
