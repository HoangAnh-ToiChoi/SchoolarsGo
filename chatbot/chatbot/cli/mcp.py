import argparse

from pydantic import ValidationError

from chatbot.config.settings import McpSettings
from chatbot.mcp.log import setup_logging

# Tên biến ứng với trường của McpSettings, để báo lỗi mà không in giá trị (có mật khẩu)
ENV_NAMES = {
    "database_url": "MCP_DATABASE_URL",
    "data_version": "DATA_VERSION",
    "rank_url": "RANK_URL",
    "rank_key": "RANK_KEY",
}


def load_settings() -> McpSettings:
    try:
        settings = McpSettings()
    except ValidationError as error:
        names = {str(problem["loc"][0]) for problem in error.errors(include_input=False)}
        shown = ", ".join(sorted(ENV_NAMES.get(name, name) for name in names))
        raise SystemExit(f"Biến môi trường không hợp lệ: {shown}") from None
    if not settings.database_url.strip():
        raise SystemExit("Thiếu biến môi trường MCP_DATABASE_URL (mẫu: chatbot/.env.mcp.example)")
    return settings


def run(args: argparse.Namespace) -> None:
    setup_logging()
    settings = load_settings()

    # Import ở đây: SDK mcp chỉ cần cho lệnh này, các lệnh khác không phải chờ nạp
    from chatbot.mcp.server import create_server

    try:
        if args.http:
            from chatbot.mcp.http_server import serve
            from chatbot.mcp.quota import Quota

            serve(create_server(settings, Quota()), args.port)
        else:
            create_server(settings).run("stdio")
    except KeyboardInterrupt:
        pass
    except Exception as error:
        # Không để Python in traceback: lời của lỗi có thể chép lại dữ liệu người dùng
        raise SystemExit(f"MCP server dừng vì lỗi {type(error).__name__}") from None


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("mcp", help="chạy MCP server tra học bổng (mặc định: stdio)")
    parser.add_argument("--http", action="store_true", help="chạy HTTP trên 127.0.0.1 thay cho stdio")
    parser.add_argument("--port", type=int, default=8010)
    parser.set_defaults(handler=run)
