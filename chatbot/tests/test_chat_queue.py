import asyncio

import pytest

from chatbot.graph.chat_queue import ChatQueue, QueueFull

pytestmark = pytest.mark.anyio


def test_rejects_when_waiting_line_is_full():
    queue = ChatQueue(max_waiting=3)
    for _ in range(4):  # 1 đang xử lý + 3 đang chờ
        queue.join()
    with pytest.raises(QueueFull):
        queue.join()
    assert len(queue) == 4


async def test_waiters_get_turn_in_order_with_positions():
    queue = ChatQueue(max_waiting=3)
    first, second, third = queue.join(), queue.join(), queue.join()
    positions: dict[str, list[int]] = {"second": [], "third": []}
    order: list[str] = []

    async def wait(name, ticket):
        await queue.wait_turn(ticket, positions[name].append)
        order.append(name)

    tasks = [asyncio.create_task(wait("second", second)), asyncio.create_task(wait("third", third))]
    await asyncio.sleep(0)
    await queue.leave(first)
    await asyncio.sleep(0)
    await queue.leave(second)
    await asyncio.gather(*tasks)
    assert order == ["second", "third"]
    assert positions == {"second": [1], "third": [2, 1]}


async def test_leave_twice_is_harmless():
    queue = ChatQueue(max_waiting=3)
    ticket = queue.join()
    await queue.leave(ticket)
    await queue.leave(ticket)
    assert len(queue) == 0
