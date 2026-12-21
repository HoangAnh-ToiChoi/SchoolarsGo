import argparse

import uvicorn


def run(args: argparse.Namespace) -> None:
    # Chỉ nghe 127.0.0.1: ra Internet qua ngrok, không mở cổng trên mạng LAN
    uvicorn.run(
        "chatbot.api.app:create_app_from_env",
        factory=True,
        host="127.0.0.1",
        port=args.port,
        limit_concurrency=20,
        timeout_keep_alive=5,
    )


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("serve", help="chạy API (GET /health, POST /v1/chat)")
    parser.add_argument("--port", type=int, default=8002)
    parser.set_defaults(handler=run)
