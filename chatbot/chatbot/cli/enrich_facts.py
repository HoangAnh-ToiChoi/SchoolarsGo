import argparse
import json
import os
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

import httpx

from chatbot.cli.paths import DATA_DIR
from chatbot.enrich.ask import Ledger, ask
from chatbot.enrich.consensus import extract_twice
from chatbot.enrich.facts import FACTS_VERSION
from chatbot.enrich.lines import MAX_PAGE_CHARS

WORKERS = 3


def run(args: argparse.Namespace) -> None:
    group = args.input.stem.replace("Input", "")
    label = args.model.split("/")[-1].replace(":", "-")
    out = args.outDir / f"{group}Output-{args.run}-p{FACTS_VERSION}-{label}.json"
    if out.exists():
        raise SystemExit(f"{out.name} đã có: đặt --run khác")
    # Xong học bổng nào ghi ngay học bổng đó: đứt giữa chừng thì chạy lại cùng --run để làm tiếp
    partial_dir = args.outDir / out.stem
    partial_dir.mkdir(parents=True, exist_ok=True)
    items = json.loads(args.input.read_text(encoding="utf-8"))["items"]
    ledger = Ledger(DATA_DIR / "groqSpend.jsonl", args.budget)
    before = ledger.spent()
    headers = {"Authorization": f"Bearer {os.environ.get('LLM_API_KEY', '')}"}
    base = args.base or os.environ["LLM_BASE_URL"]

    def one(client: httpx.Client, item: dict) -> dict:
        saved = partial_dir / f"{item['scholarshipId']}.json"
        if saved.exists():
            return json.loads(saved.read_text(encoding="utf-8"))

        def call(system: str, user: str, shape: type, seed: int):
            return ask(client, ledger, args.model, system, user, shape, seed)[0]

        row = extract_twice(item, call)
        draft = saved.with_suffix(".tmp")
        draft.write_text(json.dumps(row, ensure_ascii=False), encoding="utf-8")
        draft.replace(saved)
        print(f"xong {item['title'][:50]} · {len(row['issues'])} giá trị bị loại", flush=True)
        return row

    with httpx.Client(base_url=base.rstrip("/") + "/", headers=headers, timeout=600) as client:
        with ThreadPoolExecutor(1 if args.base else WORKERS) as pool:
            results = list(pool.map(partial(one, client), items))
    spent = ledger.spent() - before
    report = {"model": args.model, "promptVersion": FACTS_VERSION, "usd": round(spent, 5), "results": results}
    out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    cut = sum(len(page["text"]) > MAX_PAGE_CHARS for item in items for page in item["pages"])
    print(f"XONG {len(results)} học bổng → {out.name} · {spent:.4f} USD · {cut} trang bị cắt")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("enrichFacts", help="trích lần 3: trỏ số dòng, hai lượt đối chiếu")
    parser.add_argument("--in", dest="input", type=Path, required=True)
    parser.add_argument("--outDir", type=Path, required=True)
    parser.add_argument("--run", required=True, help="mã lượt")
    parser.add_argument("--model", default="openai/gpt-oss-120b")
    parser.add_argument("--base", help="URL /v1 của Ollama; bỏ trống = Groq trong .env")
    parser.add_argument("--budget", type=float, default=2.0, help="trần USD cộng dồn của cả đợt")
    parser.set_defaults(handler=run)
