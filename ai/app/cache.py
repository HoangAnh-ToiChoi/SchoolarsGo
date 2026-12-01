from collections import OrderedDict
from collections.abc import Callable
from typing import TypeVar

Value = TypeVar("Value")
DEFAULT_CAPACITY = 5000


class VectorCache:
    """Vector theo (id, contentHash): hash đổi thì tính lại, đầy thì bỏ mục lâu không dùng nhất."""

    def __init__(self, capacity: int = DEFAULT_CAPACITY) -> None:
        self._capacity = capacity
        self._entries: OrderedDict[tuple[str, str], object] = OrderedDict()

    def get_or_compute(self, key: tuple[str, str], compute: Callable[[], Value]) -> Value:
        if key in self._entries:
            self._entries.move_to_end(key)
            return self._entries[key]
        value = compute()
        self._entries[key] = value
        if len(self._entries) > self._capacity:
            self._entries.popitem(last=False)
        return value

    def __len__(self) -> int:
        return len(self._entries)
