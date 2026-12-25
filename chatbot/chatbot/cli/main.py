import argparse

from chatbot.cli import (
    admissions,
    auto_approve,
    build_v2,
    crawl_pages,
    encode,
    enrich,
    enrich_facts,
    eval_compare,
    eval_loop,
    evaluate,
    expand,
    hub,
    index,
    labeling,
    llm,
    mcp,
    merge_data,
    migrate,
    prepare,
    programs,
    refresh,
    review,
    serve,
    smoke,
    smoke_chat,
    spike,
    sync_db,
)

COMMANDS = (
    admissions,
    expand,
    merge_data,
    serve,
    migrate,
    sync_db,
    refresh,
    prepare,
    encode,
    index,
    smoke,
    smoke_chat,
    hub,
    llm,
    spike,
    evaluate,
    eval_loop,
    eval_compare,
    crawl_pages,
    enrich,
    enrich_facts,
    auto_approve,
    build_v2,
    labeling,
    review,
    programs,
    mcp,
)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m chatbot.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    for command in COMMANDS:
        command.register(commands)
    args = parser.parse_args(argv)
    args.handler(args)
