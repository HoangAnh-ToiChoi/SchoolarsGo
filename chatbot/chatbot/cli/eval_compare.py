"""`evalRule`: chạy chat cũ theo luật trên goldset. `evalCompare`: so hai lượt theo cặp từng câu."""

import argparse
import json
import sys
from pathlib import Path

from chatbot import factory
from chatbot.cli.evaluate import GOLDSET, RESULTS, add_run_options, load_items, open_store, summarize
from chatbot.config.settings import get_settings
from chatbot.evaluation import score
from chatbot.evaluation.compare import paired
from chatbot.evaluation.metrics import grouped
from chatbot.evaluation.report import render
from chatbot.evaluation.rule_baseline import write_rule_run
from chatbot.evaluation.store import RunStore

METRICS = ("hit5", "mrr10", "recall5", "factsOk", "correct", "refused", "notRefused")


def run_rule(args: argparse.Namespace) -> None:
    settings, args.system, args.variant, args.raw = get_settings(), "rule", "none", False
    items, store = load_items(args), open_store(args, settings)
    if store.rows("generate"):
        sys.exit(f"{args.name} đã có kết quả, đặt tên lượt khác")
    write_rule_run(items, store, factory.connector(settings))
    summary = summarize(items, store, "none")
    store.write_json("summary.json", summary)
    (store.folder / "report.md").write_text(render(args.name, summary), encoding="utf-8")
    print(render(args.name, summary))


def metric_values(items: list[dict], store: RunStore) -> dict[str, dict[str, float]]:
    """Điểm từng câu theo thước đo. `refused` chỉ trên câu phải từ chối, `notRefused` trên câu có đáp án."""
    variant = store.read_json("config.json")["variant"]
    values: dict[str, dict[str, float]] = {name: {} for name in METRICS}
    for row in score.retrieval_rows(items, store, variant):
        for name in ("hit5", "mrr10", "recall5"):
            values[name][row["id"]] = row[name]
    for row in score.answer_rows(items, store, variant):
        if row["factsOk"] is not None:
            values["factsOk"][row["id"]] = float(row["factsOk"])
        if row["correctness"] is not None:
            values["correct"][row["id"]] = float(row["correctness"] == 1.0)
        if row["refused"] is not None and row["expectRefusal"]:
            values["refused"][row["id"]] = float(row["refused"])
        elif row["refused"] is not None:
            values["notRefused"][row["id"]] = float(not row["refused"])
    return values


def run_compare(args: argparse.Namespace) -> None:
    first, second = RunStore(args.results / args.first), RunStore(args.results / args.second)
    split, other = (store.read_json("config.json")["split"] for store in (first, second))
    if split != other:
        sys.exit("hai lượt khác split")
    args.split = split
    items = load_items(args)
    left, right = metric_values(items, first), metric_values(items, second)
    kinds = grouped(items, score.kind_of)
    result = {}
    for name in METRICS:
        result[name] = {"all": paired(left[name], right[name])}
        for kind, members in kinds.items():
            ids = {item["id"] for item in members}
            pick = [{i: v for i, v in side[name].items() if i in ids} for side in (left, right)]
            result[name][kind] = paired(*pick)
    out = args.results / f"compare-{args.first}-{args.second}.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{args.first} so với {args.second} ({split}) → {out}")
    for name, groups in result.items():
        for kind, row in groups.items():
            if row:
                low, high = row["ci95"]
                p = f" · McNemar p={row['mcnemarP']:.3f}" if "mcnemarP" in row else ""
                print(
                    f"{name:10} {kind:12} n={row['n']:3} {row['first']:.3f} vs {row['second']:.3f} "
                    f"hiệu {row['difference']:+.3f} [{low:+.3f}, {high:+.3f}] "
                    f"hơn {row['better']} kém {row['worse']}{p} · chỉ một lượt có điểm {row['onlyOne']}"
                )


def register(commands: argparse._SubParsersAction) -> None:
    rule = commands.add_parser("evalRule", help="chạy chat cũ theo luật trên goldset (không gọi LLM)")
    add_run_options(rule)
    rule.set_defaults(handler=run_rule)
    compare = commands.add_parser("evalCompare", help="so hai lượt theo cặp từng câu")
    compare.add_argument("first")
    compare.add_argument("second")
    compare.add_argument("--results", type=Path, default=RESULTS)
    compare.add_argument("--goldset", type=Path, default=GOLDSET)
    compare.set_defaults(handler=run_compare)
