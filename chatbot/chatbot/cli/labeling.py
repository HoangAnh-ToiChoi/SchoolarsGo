"""`labelSheets`: chia phần cần người duyệt thành nhiều trang HTML nhỏ. `labelApply`: ghi kết quả tải về.

Trang và context chứa câu trích của bên thứ ba: chỉ để trên máy, không commit.
"""

import argparse
import json
from collections import Counter
from pathlib import Path

from chatbot.cli import auto_approve, expand
from chatbot.cli.crawl_pages import OUT
from chatbot.cli.paths import DATA_DIR
from chatbot.data.open_filter import vn_today
from chatbot.enrich.auto import sample

CONTEXT = DATA_DIR / "labelContext.json"
GUIDE = (
    "Bấm link để mở trang gốc, so với dòng Máy gợi ý rồi chọn Đúng, Sai hoặc Không chắc. Giá trị thừa thì "
    "bấm Bỏ giá trị này. Trang tự lưu trên trình duyệt; xong thì bấm Tải kết quả.",
    "Mục có chữ Nghi (đã đóng, trùng, không nhận người Việt): chọn Đúng nghĩa là ẩn học bổng khỏi chatbot.",
)
# Thứ tự làm: sai hạn gây hại nhất, rồi tới học bổng chưa vào được chatbot, rồi phần còn lại
TASKS = {
    "hanNop": "Hạn nộp máy tự duyệt",
    "hocBongCho": "Học bổng mới còn chờ duyệt",
    "conThieu": "Phần còn chờ của học bổng đã có",
    "mauKiem": "Mẫu kiểm giá trị máy tự duyệt",
    "khongGap": "Không gấp: kỳ tuyển và link nộp đơn",
}
NOT_URGENT = ("cycle", "applicationUrl")


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path: Path, data) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def deadline_spots(records: list[dict]) -> set[tuple[str, str, int]]:
    fields = [(r["scholarshipId"], r["fields"].get("deadlines")) for r in records]
    return {
        (key, "deadlines", index)
        for key, field in fields
        if field and field["status"] == "autoApproved"
        for index in range(len(field["value"]))
    }


def task_of(row: dict, waiting: set[str]) -> str:
    short, name, _ = row["Khóa"].split("|", 2)
    if row.get("Vì sao hỏi", "").startswith("Mẫu kiểm"):
        return "hanNop" if name == "deadlines" else "mauKiem"
    if name in NOT_URGENT:
        return "khongGap"
    return "hocBongCho" if short in waiting else "conThieu"


def make(args: argparse.Namespace) -> None:
    from chatbot.enrich.labeling import by_deadline, make_context, one_row_per_key, pages_of
    from chatbot.enrich.review import batch_rows
    from chatbot.enrich.review_page import write_page

    if args.out.exists() and any(args.out.iterdir()):
        raise SystemExit(f"{args.out} đã có file, có thể bạn đang duyệt dở: đặt thư mục khác")
    today, hold = vn_today(), read(OUT / "v2Hold.json")
    served = {json.loads(line)["id"] for line in args.rows.read_text(encoding="utf-8").splitlines()}
    sources = {
        "old": auto_approve.decide_records(args.old, args.oldPages, args.official, args.version),
        "new": expand.decide_records([OUT / "expansion.json"], args.new, OUT / "ownerDecisions.json"),
    }
    context, rows, waiting = {}, [], set()
    for kind, (records, proofs) in sources.items():
        # Học bổng đang giữ có lý do riêng, không phải thứ duyệt từng ô được
        records = [record for record in records if record["scholarshipId"] not in hold]
        found = make_context(records, proofs, kind)
        if clash := context.keys() & found.keys():
            raise SystemExit(f"trùng 8 ký tự đầu của mã học bổng: {sorted(clash)}")
        context |= found
        if kind == "new":
            waiting |= {r["scholarshipId"][:8] for r in records if r["scholarshipId"] not in served}
        scan = read(OUT / "openScan.json") if kind == "old" else {"flags": {}, "duplicates": []}
        rows += batch_rows(records, proofs, sample(records) | deadline_spots(records), scan, today)
    tasks: dict[str, list[dict]] = {name: [] for name in TASKS}
    for row in one_row_per_key(rows):
        tasks[task_of(row, waiting)].append(row)
    args.out.mkdir(parents=True, exist_ok=True)
    number = 0
    for name, title in TASKS.items():
        pages = pages_of(by_deadline(tasks[name], context, today))
        for part, page in enumerate(pages, start=1):
            number += 1
            path = args.out / f"{number:02}-{name}-{part}.html"
            write_page(page, path, GUIDE, f"{number}. {title} ({part}/{len(pages)})")
            print(f"{path.name}: {len(page)} dòng, {len({row['Khóa'][:8] for row in page})} học bổng")
    write(args.context, context)
    print(f"{number} trang, {sum(map(len, tasks.values()))} dòng · đang giữ, không hỏi: {len(hold)}")


def apply(args: argparse.Namespace) -> None:
    from chatbot.enrich.labeling import apply_review, split_hold
    from chatbot.enrich.review import read_review

    decisions, problems = [], []
    for path in args.input:
        found, errors = read_review(path)
        decisions += found
        problems += [f"{path.name}, {error}" for error in errors]
    context = read(args.context)
    done = apply_review(decisions, context)
    print(f"{len(decisions)} dòng đã duyệt: {dict(Counter(item['verdict'] for item in decisions))}")
    for where in done["waiting"]:
        print(f"  chưa duyệt đủ, để lại: {where}")
    if problems := problems + done["problems"]:
        raise SystemExit("\n".join(["Chưa ghi gì, cần sửa:", *problems]))
    kinds = {about["id"]: about for about in context.values()}
    owner, approved, hold = (
        read(OUT / f"{name}.json") for name in ("ownerDecisions", "approvedV2", "v2Hold")
    )
    by_id = {record["scholarshipId"]: record for record in approved}
    for key, fields in done["fields"].items():
        if kinds[key]["kind"] == "old":
            by_id[key]["fields"] |= fields
            by_id[key]["reviewedAt"] = args.decidedAt
            continue
        entry = owner.setdefault(key, {"title": kinds[key]["title"], "fields": {}})
        entry |= {"decidedAt": args.decidedAt, "how": "Chủ dự án duyệt trên trang gán nhãn"}
        entry["fields"] = entry["fields"] | fields
    # So với toàn bộ hạn đã duyệt, kể cả hạn duyệt ở lượt trước
    current = {key: (by_id.get(key) or owner.get(key) or {"fields": {}})["fields"] for key in done["hold"]}
    held = split_hold({"hold": done["hold"], "fields": current}, vn_today())
    counts = Counter(kinds[key]["kind"] for key in done["fields"])
    print(f"học bổng đổi: {dict(counts)} · ẩn thêm {len(held['keep'])} · đã hết hạn {len(held['ended'])}")
    for key in held["conflicts"]:
        print(f"  tạm ẩn, cần hỏi lại (hạn còn tới mà nghi vấn cũng Đúng): {kinds[key]['title']}")
    if args.dryRun:
        return
    write(OUT / "ownerDecisions.json", owner)
    write(OUT / "approvedV2.json", approved)
    write(OUT / "v2Hold.json", {**hold, **held["keep"]})
    print("Đã ghi. Tiếp theo: expandApprove → buildV2 → encode → loadV2")


def register(commands: argparse._SubParsersAction) -> None:
    making = commands.add_parser("labelSheets", help="chia phần cần người duyệt thành nhiều trang HTML nhỏ")
    making.add_argument("--old", type=Path, nargs="+", required=True, help="kết quả enrichFacts học bổng cũ")
    making.add_argument("--oldPages", type=Path, nargs="+", required=True, help="văn bản trang học bổng cũ")
    making.add_argument("--official", type=Path, help="lượt chỉ đọc trang chính thức của học bổng cũ")
    making.add_argument("--version", type=Path, required=True, help="bản chụp dữ liệu, ví dụ v1.json")
    making.add_argument("--new", type=Path, nargs="+", required=True, help="kết quả enrichFacts mở rộng")
    making.add_argument("--rows", type=Path, required=True, help="scholarships.jsonl của bản v2 hiện tại")
    making.add_argument("--out", type=Path, required=True, help="thư mục mới cho các trang")
    making.set_defaults(handler=make)
    applying = commands.add_parser(
        "labelApply", help="ghi kết quả tải từ trang gán nhãn vào dữ liệu đã duyệt"
    )
    applying.add_argument("--in", dest="input", type=Path, nargs="+", required=True, help="*-ketQua.json")
    applying.add_argument("--decidedAt", default=vn_today().isoformat())
    applying.add_argument("--dryRun", action="store_true", help="chỉ in, không ghi")
    applying.set_defaults(handler=apply)
    for parser in (making, applying):
        parser.add_argument("--context", type=Path, default=CONTEXT)
