import argparse

from chatbot.cli import (
    encode,
    eval_compare,
    eval_loop,
    evaluate,
    hub,
    index,
    llm,
    migrate,
    prepare,
    refresh,
    serve,
    smoke,
    smoke_chat,
    spike,
    sync_db,
)

COMMANDS = (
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
)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m chatbot.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    for command in COMMANDS:
        command.register(commands)
    args = parser.parse_args(argv)
    args.handler(args)
