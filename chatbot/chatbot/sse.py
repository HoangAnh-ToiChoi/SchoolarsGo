import json


def format_sse(item: dict) -> str:
    data = json.dumps(item["data"], ensure_ascii=False, separators=(",", ":"))
    return f"event: {item['event']}\ndata: {data}\n\n"
