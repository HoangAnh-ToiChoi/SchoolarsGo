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

# Nhóm học bổng → file đáp án; tên file kết quả bắt đầu bằng tên nhóm
ANSWER_KEYS = {"pilot": "answerKey.json", "holdout": "holdoutKey.json", "tuning": "tuningKey.json"}
OLLAMA = "http://127.0.0.1:11434"


def build_input(args: argparse.Namespace) -> None:
    """Gom văn bản các trang của bản thử thành một file. File chứa nội dung bên thứ ba: không commit."""
    items = json.loads((OUT / f"{args.group}.json").read_text(encoding="utf-8"))
    for item in items:
        for page in item["pages"]:
            html = (PAGES / f"{cache_name(page['url'])}.html").read_text(encoding="utf-8", errors="replace")
            page["text"] = page_text(html, page["url"])
            if len(page["text"]) > MAX_PAGE_CHARS:
                print(f"cảnh báo: {page['url']} dài {len(page['text'])} ký tự, sẽ bị cắt")
    items = [item for item in items if item["pages"]]
    out = DATA_DIR / f"{args.group}Input.json"
    out.write_text(json.dumps({"items": items}, ensure_ascii=False), encoding="utf-8")
    print(f"{len(items)} học bổng → {out}")


def finished(path: Path, model: str) -> list[dict]:
    """Kết quả đã có của đúng lượt này, để chạy lại thì làm tiếp. Không bao giờ ghi đè lượt của model khác."""
    if not path.exists():
        return []
    old = json.loads(path.read_text(encoding="utf-8"))
    if old["model"] != model:
        raise SystemExit(f"{path.name} là kết quả của {old['model']}: đặt --run khác")
    return old["results"]


def run(args: argparse.Namespace) -> None:
    # Mã lượt và phiên bản prompt nằm trong tên file: lượt sau không đè lượt trước
    out = args.outDir / f"{args.input.stem.replace('Input', 'Output')}-{args.run}-p{PROMPT_VERSION}.json"
    results, failed = finished(out, args.model), []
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
            out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if failed:
        raise SystemExit(f"{len(failed)} học bổng lỗi, chạy lại ô này để làm tiếp: {failed}")
    print(f"XONG {len(results)}/{len(items)} học bổng → {out}")


def show(value: float | None) -> str:
    return "—" if value is None else f"{value:.0%}"


def score(args: argparse.Namespace) -> None:
    key = ANSWER_KEYS[args.input.stem.split("Output")[0]]
    answers = json.loads((OUT / key).read_text(encoding="utf-8"))["answers"]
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
    calls = [call for row in results for call in row.get("calls", [])]
    # Chỉ số đếm, không có câu trích hay nội dung trang của bên thứ ba: commit được
    report = {
        "run": args.input.stem,
        "model": output["model"],
        "promptVersion": output["promptVersion"],
        "outputSha256": hashlib.sha256(args.input.read_bytes()).hexdigest(),
        "scholarships": len(results),
        "calls": len(calls),
        "seconds": round(sum(call["seconds"] for call in calls)),
        "usd": output.get("usd"),
        **tables,
    }
    path = (args.scoreDir or args.input.parent) / f"{args.input.stem}.score.json"
    path.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"\nbảng điểm → {path}")


def register(commands: argparse._SubParsersAction) -> None:
    build = commands.add_parser("enrichInput", help="gom văn bản trang của bản thử thành một file cho Colab")
    build.add_argument("--group", choices=("pilot", "holdout", "rest"), default="pilot")
    build.set_defaults(handler=build_input)
    parser = commands.add_parser("enrich", help="trích trường học bổng bằng model mở qua Ollama")
    parser.add_argument("--in", dest="input", type=Path, required=True)
    parser.add_argument("--outDir", type=Path, required=True)
    parser.add_argument("--run", required=True, help="mã lượt, ví dụ 20261223-0240")
    parser.add_argument("--model", required=True)
    parser.add_argument("--ollama", default=OLLAMA)
    parser.set_defaults(handler=run)
    grading = commands.add_parser("enrichScore", help="chấm kết quả trích với đáp án đọc tay")
    grading.add_argument("--in", dest="input", type=Path, required=True)
    grading.add_argument("--scoreDir", type=Path, help="nơi ghi <tên>.score.json, mặc định cạnh file kết quả")
    grading.set_defaults(handler=score)
