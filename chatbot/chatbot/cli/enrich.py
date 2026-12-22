import argparse
import hashlib
import json
from pathlib import Path

import httpx

from chatbot.cli.crawl_pages import OUT, PAGES
from chatbot.cli.paths import DATA_DIR
from chatbot.crawl.fetch import cache_name
from chatbot.crawl.text import page_text
from chatbot.enrich.extract import MAX_PAGE_CHARS, PROMPT_VERSION, extract_one, load_input, on_gpu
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


def finished(path: Path, model: str) -> list[dict]:
    """Kết quả đã có của cùng model và prompt, để chạy lại thì làm tiếp."""
    if not path.exists():
        return []
    old = json.loads(path.read_text(encoding="utf-8"))
    same = old["model"] == model and old["promptVersion"] == PROMPT_VERSION
    return old["results"] if same else []


def run(args: argparse.Namespace) -> None:
    results, failed = finished(args.out, args.model), []
    done = {row["scholarshipId"] for row in results}
    items = load_input(args.input)
    with httpx.Client(base_url=args.ollama, timeout=900) as client:
        if not on_gpu(client, args.model):
            raise SystemExit(
                "Model không nằm trong GPU, dừng để khỏi chạy hàng giờ. Kiểm T4 GPU và ollama ps."
            )
        for number, item in enumerate(items, start=1):
            if item["scholarshipId"] in done:
                continue
            print(f"[{number}/{len(items)}] đang trích {item['title'][:45]}", flush=True)
            try:
                row = extract_one(client, args.model, item)
            except httpx.HTTPError as error:
                detail = error.response.text[:300] if isinstance(error, httpx.HTTPStatusError) else ""
                print(f"  LỖI {type(error).__name__}: {error} {detail}", flush=True)
                failed.append(item["title"])
                continue
            results.append(row)
            seconds = sum(call["seconds"] for call in row["calls"])
            print(f"  {len(row['calls'])} lượt {seconds:.0f} s, lỗi kiểm: {row['issues']}", flush=True)
            report = {"model": args.model, "promptVersion": PROMPT_VERSION, "results": results}
            args.out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if failed:
        raise SystemExit(f"{len(failed)} học bổng lỗi, chạy lại ô này để làm tiếp: {failed}")
    print(f"XONG {len(results)}/{len(items)} học bổng")


def show(value: float | None) -> str:
    return "—" if value is None else f"{value:.0%}"


def score(args: argparse.Namespace) -> None:
    answers = json.loads((OUT / "answerKey.json").read_text(encoding="utf-8"))["answers"]
    output = json.loads(args.input.read_text(encoding="utf-8"))
    results, tables = output["results"], {}
    missing = answers.keys() - {row["scholarshipId"][:8] for row in results}
    if missing:
        raise SystemExit(f"thiếu kết quả của {sorted(missing)}")
    for part in ("raw", "kept"):
        table = tables[part] = total(
            [grade(Extracted(**row[part]), answers[row["scholarshipId"][:8]]) for row in results]
        )
        print(f"\n{'Model trả về' if part == 'raw' else 'Sau khi bỏ trường không đạt kiểm'}")
        for name, cell in table.items():
            counts = f"đúng {cell['correct']:2} sai {cell['wrong']:2} sót {cell['missed']:2}"
            print(f"  {name:20} {counts}  chính xác {show(cell['precision'])}, phủ {show(cell['coverage'])}")
    if args.save:
        # Chỉ số đếm, không có câu trích hay nội dung trang của bên thứ ba
        saved = json.loads(args.save.read_text(encoding="utf-8")) if args.save.exists() else {}
        calls = [call for row in results for call in row["calls"]]
        saved[args.input.stem] = {
            "model": output["model"],
            "promptVersion": output["promptVersion"],
            "outputSha256": hashlib.sha256(args.input.read_bytes()).hexdigest(),
            "scholarships": len(results),
            "calls": len(calls),
            "seconds": round(sum(call["seconds"] for call in calls)),
            **tables,
        }
        args.save.write_text(json.dumps(saved, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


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
    grading.add_argument("--save", type=Path, help="ghi bảng điểm vào file JSON, khóa là tên file kết quả")
    grading.set_defaults(handler=score)
