"""`enrichAdmissions`: trích hạn nộp đơn vào trường từ các trang đã tải, ghi crawl/admissionDeadlines.json."""

import argparse
import json
import os
from pathlib import Path

import httpx

from chatbot.cli.crawl_pages import OUT
from chatbot.cli.paths import DATA_DIR
from chatbot.data.open_filter import vn_today
from chatbot.enrich.admission import find_admissions, mentions_admission
from chatbot.enrich.ask import Ledger, ask

PARTIAL = DATA_DIR / "admissions"


def run(args: argparse.Namespace) -> None:
    items = [item for path in args.input for item in json.loads(path.read_text(encoding="utf-8"))["items"]]
    items = [item for item in items if any(mentions_admission(page["text"]) for page in item["pages"])]
    print(f"{len(items)} học bổng có trang nhắc hạn nộp đơn vào trường", flush=True)
    if args.dryRun:
        return
    args.partial.mkdir(parents=True, exist_ok=True)
    ledger = Ledger(DATA_DIR / "groqSpend.jsonl", args.budget)
    before, today, results = ledger.spent(), vn_today(), {}
    headers = {"Authorization": f"Bearer {os.environ.get('LLM_API_KEY', '')}"}
    base = os.environ["LLM_BASE_URL"].rstrip("/") + "/"
    with httpx.Client(base_url=base, headers=headers, timeout=600) as client:

        def call(system: str, user: str, shape: type, seed: int):
            return ask(client, ledger, args.model, system, user, shape, seed)[0]

        for item in items:
            # Xong học bổng nào ghi ngay: đứt giữa chừng thì chạy lại, không trả tiền hai lần
            saved = args.partial / f"{item['scholarshipId']}.json"
            if saved.exists():
                found = json.loads(saved.read_text(encoding="utf-8"))
            else:
                found = find_admissions(item, call, today)
                saved.write_text(json.dumps(found, ensure_ascii=False), encoding="utf-8")
            if found:
                results[item["scholarshipId"]] = found
    args.out.write_text(json.dumps(results, ensure_ascii=False, indent=1, sort_keys=True) + "\n", "utf-8")
    spent = ledger.spent() - before
    total = sum(map(len, results.values()))
    print(f"{total} mốc ở {len(results)} học bổng → {args.out} · {spent:.4f} USD")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("enrichAdmissions", help="trích hạn nộp đơn vào trường (hai lượt)")
    parser.add_argument("--in", dest="input", type=Path, nargs="+", required=True, help="*Input.json")
    parser.add_argument("--out", type=Path, default=OUT / "admissionDeadlines.json")
    parser.add_argument("--partial", type=Path, default=PARTIAL, help="kết quả từng học bổng, chỉ trên máy")
    parser.add_argument("--model", default="openai/gpt-oss-120b")
    parser.add_argument("--budget", type=float, default=5.0, help="trần USD cộng dồn theo sổ chi phí")
    parser.add_argument("--dryRun", action="store_true", help="chỉ đếm, không gọi model")
    parser.set_defaults(handler=run)
