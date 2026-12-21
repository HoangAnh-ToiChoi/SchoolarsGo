import asyncio
from collections.abc import Callable


class QueueFull(Exception):
    pass


class Ticket:
    pass


class ChatQueue:
    """Một câu một lúc (máy 8 GB chỉ chạy nổi một lượt sinh), người đến sau chờ theo thứ tự."""

    def __init__(self, max_waiting: int) -> None:
        self._max_waiting = max_waiting
        # Phần tử đầu là lượt đang xử lý, các phần tử sau đang chờ
        self._tickets: list[Ticket] = []
        self._changed = asyncio.Condition()

    def __len__(self) -> int:
        return len(self._tickets)

    def join(self) -> Ticket:
        waiting = max(len(self._tickets) - 1, 0)
        if self._tickets and waiting >= self._max_waiting:
            raise QueueFull
        ticket = Ticket()
        self._tickets.append(ticket)
        return ticket

    async def wait_turn(self, ticket: Ticket, on_wait: Callable[[int], None]) -> None:
        async with self._changed:
            last_position = 0
            while (position := self._tickets.index(ticket)) > 0:
                if position != last_position:
                    on_wait(position)
                    last_position = position
                await self._changed.wait()

    async def leave(self, ticket: Ticket) -> None:
        # Gọi được nhiều lần: cả khối finally lẫn tác vụ nền đều có thể gọi khi client ngắt giữa chừng
        async with self._changed:
            if ticket in self._tickets:
                self._tickets.remove(ticket)
                self._changed.notify_all()
