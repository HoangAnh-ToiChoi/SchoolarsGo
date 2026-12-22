"""Lấy trang nguồn của học bổng (Phần 4, bước 1): đúng một trang mỗi URL, không đi tiếp vào link bên trong.

Tôn trọng robots.txt (kể cả Crawl-delay), giãn cách yêu cầu theo từng host, không vượt chặn: 401 / 403 / 429
thì bỏ qua, ghi lý do và ngừng hẳn host đó. HTML chỉ nằm trong thư mục cache (gitignore).
"""

import asyncio
import hashlib
import json
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import httpx

# Tên chung, không gắn dự án hay người dùng
USER_AGENT = "research-page-fetcher/1.0"
MIN_DELAY_S = 5.0
TIMEOUT_S = 20.0
MAX_BYTES = 3_000_000
MAX_REDIRECTS = 3
BLOCKED = {401, 403, 429}

Sleep = Callable[[float], Awaitable[None]]
PDF = "application/pdf"


def host_of(url: str) -> str:
    return (urlsplit(url).hostname or "").removeprefix("www.")


def cache_name(url: str) -> str:
    return hashlib.sha256(url.encode()).hexdigest()[:24]


class SkipPage(Exception):
    """Bỏ qua có lý do; `stop_host` là ngừng mọi trang còn lại của host."""

    def __init__(self, reason: str, stop_host: bool = False, moved_to: str = "") -> None:
        super().__init__(reason)
        self.reason, self.stop_host, self.moved_to = reason, stop_host, moved_to


class HostFetcher:
    """Mọi yêu cầu tới một host đi lần lượt qua đây, cách nhau ít nhất `delay` giây."""

    def __init__(self, client: httpx.AsyncClient, sleep: Sleep = asyncio.sleep, pdf: bool = False):
        self._client, self._sleep, self.delay = client, sleep, MIN_DELAY_S
        self._types = ("html", PDF) if pdf else ("html",)
        self._first = True
        self._robots: RobotFileParser | None = None

    async def _get(self, url: str) -> httpx.Response:
        if not self._first:
            await self._sleep(self.delay)
        self._first = False
        async with self._client.stream("GET", url) as response:
            body = bytearray()
            async for part in response.aiter_bytes():
                body += part
                if len(body) > MAX_BYTES:
                    raise SkipPage("trang quá lớn")
            # Body đã giải nén: bỏ header mã hóa để httpx không giải nén lần nữa
            # Chép dạng byte: có máy chủ trả header chứa ký tự ngoài ASCII
            headers = [(k, v) for k, v in response.headers.raw if k.lower() != b"content-encoding"]
            return httpx.Response(response.status_code, headers=headers, content=bytes(body))

    async def _load_robots(self, url: str) -> RobotFileParser:
        parts, robots = urlsplit(url), RobotFileParser()
        target = f"{parts.scheme}://{parts.netloc}/robots.txt"
        for _ in range(MAX_REDIRECTS + 1):
            response = await self._get(target)
            if not response.is_redirect:
                break
            target = urljoin(target, response.headers["location"])
        if response.status_code in BLOCKED or response.status_code >= 500 or response.is_redirect:
            raise SkipPage(f"robots.txt trả {response.status_code}, coi như không cho phép", stop_host=True)
        # 404 = không có quy tắc nào
        robots.parse(response.text.splitlines() if response.status_code == 200 else [])
        self.delay = max(self.delay, float(robots.crawl_delay(USER_AGENT) or 0))
        return robots

    async def fetch(self, url: str) -> tuple[str, bytes]:
        """Trả (URL cuối, HTML). Không lấy được thì ném SkipPage."""
        if self._robots is None:
            self._robots = await self._load_robots(url)
        target = url
        for _ in range(MAX_REDIRECTS + 1):
            if not self._robots.can_fetch(USER_AGENT, target):
                raise SkipPage("robots.txt không cho phép")
            response = await self._get(target)
            if not response.is_redirect:
                break
            target = urljoin(target, response.headers["location"])
            if host_of(target) != host_of(url):
                raise SkipPage("chuyển hướng sang trang khác", moved_to=target)
        if response.status_code in BLOCKED:
            raise SkipPage(f"bị chặn (HTTP {response.status_code})", stop_host=True)
        if response.status_code != 200:
            raise SkipPage(f"HTTP {response.status_code}")
        if not any(name in response.headers.get("content-type", "") for name in self._types):
            raise SkipPage("không phải trang HTML")
        return target, response.content


def is_pdf(body: bytes) -> bool:
    return body.lstrip()[:5] == b"%PDF-"


def read_index(folder: Path) -> dict[str, dict]:
    path = folder / "index.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def write_index(folder: Path, index: dict[str, dict]) -> None:
    draft = folder / "index.json.tmp"
    draft.write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    draft.replace(folder / "index.json")


async def fetch_all(
    urls: list[str],
    folder: Path,
    client: httpx.AsyncClient,
    sleep: Sleep = asyncio.sleep,
    refresh: bool = False,
    pdf: bool = False,
) -> dict[str, dict]:
    """Chạy tiếp được: trang đã lấy thì bỏ qua (trừ khi `refresh`); trang lỗi lần trước được thử lại."""
    folder.mkdir(parents=True, exist_ok=True)
    index, hosts = read_index(folder), {}
    for url in dict.fromkeys(urls):
        if refresh or index.get(url, {}).get("status") != "ok":
            hosts.setdefault(host_of(url), []).append(url)

    async def run_host(pages: list[str]) -> None:
        fetcher, stopped = HostFetcher(client, sleep, pdf), None
        for url in pages:
            row = {"fetchedAt": datetime.now(UTC).isoformat(timespec="seconds")}
            try:
                if stopped:
                    raise SkipPage(f"ngừng host: {stopped}")
                final, body = await fetcher.fetch(url)
                digest, old = hashlib.sha256(body).hexdigest(), index.get(url, {}).get("sha256")
                (folder / f"{cache_name(url)}{'.pdf' if is_pdf(body) else '.html'}").write_bytes(body)
                row |= {"status": "ok", "finalUrl": final, "sha256": digest, "bytes": len(body)}
                row["changed"] = None if old is None else old != digest
            except SkipPage as skip:
                stopped = stopped or (skip.reason if skip.stop_host else None)
                row |= {"status": "skipped", "reason": skip.reason}
                if skip.stop_host:
                    row["stopHost"] = True
                if skip.moved_to:
                    row["movedTo"] = skip.moved_to
            except httpx.HTTPError as error:
                row |= {"status": "skipped", "reason": f"lỗi mạng ({type(error).__name__})"}
            index[url] = row
            write_index(folder, index)

    await asyncio.gather(*(run_host(pages) for pages in hosts.values()))
    return index


def make_client() -> httpx.AsyncClient:
    headers = {"User-Agent": USER_AGENT, "Accept": "text/html"}
    return httpx.AsyncClient(headers=headers, timeout=TIMEOUT_S, follow_redirects=False)
