from typing import Any

# Tên sự kiện SSE (thiết kế mục 3). Express chuyển nguyên, FE đọc theo đúng tên này
EVENT_NAMES = ("mode", "queue", "step", "token", "sources", "done", "error")


def event(name: str, data: Any) -> dict[str, Any]:
    return {"event": name, "data": data}
