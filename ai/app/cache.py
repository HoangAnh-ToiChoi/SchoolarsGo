from collections import OrderedDict
from collections.abc import Callable
from threading import Lock
from typing import TypeVar

Key = tuple[str, str]
Value = TypeVar("Value")
DEFAULT_CAPACITY = 5000


class VectorCache:
    """Vector theo (id, contentHash): hash đổi thì tính lại, đầy thì bỏ mục lâu không dùng nhất.

    Có khóa vì FastAPI chạy các lô gửi song song ở nhiều luồng. Tính vector thì ở ngoài khóa."""

    def __init__(self, capacity: int = DEFAULT_CAPACITY) -> None:
        self._capacity = capacity
        self._entries: OrderedDict[Key, object] = OrderedDict()
        self._lock = Lock()

    def get(self, key: Key) -> object | None:
        with self._lock:
            if key not in self._entries:
                return None
            self._entries.move_to_end(key)
            return self._entries[key]

    def put(self, key: Key, value: object) -> None:
        with self._lock:
            self._entries[key] = value
            self._entries.move_to_end(key)
            if len(self._entries) > self._capacity:
                self._entries.popitem(last=False)

    def get_or_compute(self, key: Key, compute: Callable[[], Value]) -> Value:
        value = self.get(key)
        if value is None:
            value = compute()
            self.put(key, value)
        return value

    def __len__(self) -> int:
        return len(self._entries)
