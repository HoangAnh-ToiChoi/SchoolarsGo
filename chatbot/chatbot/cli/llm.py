import argparse
import asyncio
import time

from chatbot import factory
from chatbot.config.settings import get_settings
from chatbot.data.open_filter import vn_today
from chatbot.llm.prompt import answer_messages
from chatbot.schemas.chat import ChatRequest


async def _ask(question: str) -> None:
    chat = factory.make_chat_model(get_settings())
    started = time.perf_counter()
    first_token = None
    async for token in chat.stream(answer_messages(ChatRequest(message=question), [], vn_today())):
        first_token = first_token or time.perf_counter() - started
        print(token, end="", flush=True)
    total = time.perf_counter() - started
    print(f"\n\n{chat.name}: tới chữ đầu {first_token or 0:.2f} s, tổng {total:.2f} s")


def run(args: argparse.Namespace) -> None:
    asyncio.run(_ask(args.question))


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("llm", help="hỏi thử LLM tại LLM_BASE_URL, đo thời gian tới chữ đầu")
    parser.add_argument("question")
    parser.set_defaults(handler=run)
