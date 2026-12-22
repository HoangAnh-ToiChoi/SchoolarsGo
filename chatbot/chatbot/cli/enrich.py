import argparse
import json
from pathlib import Path

import httpx

from chatbot.cli.crawl_pages import OUT, PAGES
from chatbot.cli.paths import DATA_DIR
from chatbot.crawl.fetch import cache_name
from chatbot.crawl.text import page_text
from chatbot.enrich.extract import MAX_PAGE_CHARS, PROMPT_VERSION, extract_one, load_input
from chatbot.enrich.grade import grade, total
from chatbot.enrich.record import Extracted

OLLAMA = "http://127.0.0.1:11434"


def build_input(args: argparse.Namespace) -> None:
    """Gom văn bản các trang của bản thử thành một file. File chứa nội dung bên thứ ba: không commit."""
    items = json.loads((OUT / "pilot.json").read_text(encoding="utf-8"))
    for item in items:
        for page in item["pages"]:
            html = (PAGES / f"{cache_name(page['url'])}.html").read_text(encoding="utf-8", errors="replace")
            page["text"] = page_text(html, page["url"])
            if len(page["text"]) > MAX_PAGE_CHARS:
                print(f"cảnh báo: {page['url']} dài {len(page['text'])} ký tự, sẽ bị cắt")
    items = [item for item in items if item["pages"]]
    args.out.write_text(json.dumps({"items": items}, ensure_ascii=False), encoding="utf-8")
    print(f"{len(items)} học bổng → {args.out}")


def run(args: argparse.Namespace) -> None:
    results = []
    with httpx.Client(base_url=args.ollama, timeout=900) as client:
        items = load_input(args.input)
        for number, item in enumerate(items, start=1):
            print(f"[{number}/{len(items)}] đang trích {item['title'][:45]}", flush=True)
            row = extract_one(client, args.model, item)
            results.append(row)
            seconds = sum(call["seconds"] for call in row["calls"])
            print(
                f"{row['title'][:45]:45} {len(row['calls'])} lượt {seconds:.0f} s, lỗi kiểm: {row['issues']}"
            )
            report = {"model": args.model, "promptVersion": PROMPT_VERSION, "results": results}
            args.out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def show(value: float | None) -> str:
    return "—" if value is None else f"{value:.0%}"


def score(args: argparse.Namespace) -> None:
    answers = json.loads((OUT / "answerKey.json").read_text(encoding="utf-8"))["answers"]
    results = json.loads(args.input.read_text(encoding="utf-8"))["results"]
    missing = answers.keys() - {row["scholarshipId"][:8] for row in results}
    if missing:
        raise SystemExit(f"thiếu kết quả của {sorted(missing)}")
    for part in ("raw", "kept"):
        table = total([grade(Extracted(**row[part]), answers[row["scholarshipId"][:8]]) for row in results])
        print(f"\n{'Model trả về' if part == 'raw' else 'Sau khi bỏ trường không đạt kiểm'}")
        for name, cell in table.items():
            counts = f"đúng {cell['correct']:2} sai {cell['wrong']:2} sót {cell['missed']:2}"
            print(f"  {name:20} {counts}  chính xác {show(cell['precision'])}, phủ {show(cell['coverage'])}")


def register(commands: argparse._SubParsersAction) -> None:
    build = commands.add_parser("enrichInput", help="gom văn bản trang của bản thử thành một file cho Colab")
    build.add_argument("--out", type=Path, default=DATA_DIR / "pilotInput.json")
    build.set_defaults(handler=build_input)
    parser = commands.add_parser("enrich", help="trích trường học bổng bằng model mở qua Ollama")
    parser.add_argument("--in", dest="input", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--model", required=True)
    parser.add_argument("--ollama", default=OLLAMA)
    parser.set_defaults(handler=run)
    grading = commands.add_parser("enrichScore", help="chấm kết quả trích với đáp án đọc tay")
    grading.add_argument("--in", dest="input", type=Path, required=True)
    grading.set_defaults(handler=score)
