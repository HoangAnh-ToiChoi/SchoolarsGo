import argparse

import uvicorn


def serve(args: argparse.Namespace) -> None:
    # Chỉ nghe 127.0.0.1: ra Internet qua ngrok, không mở cổng trên mạng LAN
    uvicorn.run(
        "chatbot.main:create_app_from_env",
        factory=True,
        host="127.0.0.1",
        port=args.port,
        limit_concurrency=20,
        timeout_keep_alive=5,
    )


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m chatbot.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    serve_parser = commands.add_parser("serve", help="chạy API (GET /health, POST /v1/chat)")
    serve_parser.add_argument("--port", type=int, default=8002)
    serve_parser.set_defaults(handler=serve)
    args = parser.parse_args(argv)
    args.handler(args)


if __name__ == "__main__":
    main()
