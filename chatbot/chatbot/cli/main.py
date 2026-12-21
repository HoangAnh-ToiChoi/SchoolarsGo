import argparse

from chatbot.cli import encode, hub, index, llm, migrate, prepare, serve

COMMANDS = (serve, migrate, prepare, encode, index, hub, llm)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m chatbot.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    for command in COMMANDS:
        command.register(commands)
    args = parser.parse_args(argv)
    args.handler(args)
