"""Lấy trang nguồn: robots, giãn cách, bị chặn thì ngừng, chạy tiếp; và chọn link ứng viên."""

import httpx
import pytest

from chatbot.cli.crawl_pages import read_decisions
from chatbot.crawl.fetch import USER_AGENT, cache_name, fetch_all, read_index
from chatbot.crawl.links import official_candidates

pytestmark = pytest.mark.anyio
HTML = {"content-type": "text/html; charset=utf-8"}


class Site:
    """Máy chủ giả: đường dẫn → (mã, header, nội dung)."""

    def __init__(self, pages: dict, robots: tuple = (404, {}, "")) -> None:
        self.pages, self.calls, self.sleeps = {"/robots.txt": robots, **pages}, [], []

    async def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)

    async def crawl(self, urls, folder, **options):
        def handler(request):
            self.calls.append(request.url.path)
            status, headers, text = self.pages[request.url.path]
            return httpx.Response(status, headers=headers, text=text)

        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await fetch_all(urls, folder, client, self.sleep, **options)


async def test_robots_rules_and_crawl_delay(tmp_path):
    robots = (200, {}, "User-agent: *\nDisallow: /secret\nCrawl-delay: 9")
    site = Site({"/a": (200, HTML, "x")}, robots)
    index = await site.crawl(["https://s.org/secret/1", "https://s.org/a"], tmp_path)
    assert index["https://s.org/secret/1"]["reason"] == "robots.txt không cho phép"
    assert index["https://s.org/a"]["status"] == "ok"
    assert site.calls == ["/robots.txt", "/a"] and site.sleeps == [9]


@pytest.mark.parametrize("status", [403, 503])
async def test_unreadable_robots_means_no(tmp_path, status):
    site = Site({"/a": (200, HTML, "x"), "/b": (200, HTML, "x")}, (status, {}, ""))
    index = await site.crawl(["https://s.org/a", "https://s.org/b"], tmp_path)
    assert {row["status"] for row in index.values()} == {"skipped"} and site.calls == ["/robots.txt"]


async def test_header_with_non_ascii_text_does_not_stop_the_run(tmp_path):
    odd = [(b"content-type", b"text/html"), (b"x-note", "“chào”".encode())]
    index = await Site({"/a": (200, odd, "x")}).crawl(["https://s.org/a"], tmp_path)
    assert index["https://s.org/a"]["status"] == "ok"


async def test_block_stops_the_host(tmp_path):
    site = Site({"/a": (403, HTML, ""), "/b": (200, HTML, "x")})
    index = await site.crawl(["https://s.org/a", "https://s.org/b"], tmp_path)
    assert index["https://s.org/b"]["reason"] == "ngừng host: bị chặn (HTTP 403)"
    assert "/b" not in site.calls


async def test_resume_and_refresh_with_hash(tmp_path):
    url = "https://s.org/a"
    site = Site({"/a": (200, HTML, "một")})
    await site.crawl([url], tmp_path)
    site.calls.clear()
    await site.crawl([url], tmp_path)
    assert site.calls == []
    assert (tmp_path / f"{cache_name(url)}.html").read_text(encoding="utf-8") == "một"
    site.pages["/a"] = (200, HTML, "hai")
    assert (await site.crawl([url], tmp_path, refresh=True))[url]["changed"] is True
    assert (await site.crawl([url], tmp_path, refresh=True))[url]["changed"] is False
    assert read_index(tmp_path)[url]["status"] == "ok"


async def test_redirects_and_other_content(tmp_path):
    pages = {
        "/old": (301, {"location": "/new"}, ""),
        "/new": (200, HTML, "x"),
        "/away": (302, {"location": "https://evil.example/x"}, ""),
        "/pdf": (200, {"content-type": "application/pdf"}, ""),
        "/gone": (404, HTML, ""),
    }
    site = Site(pages)
    index = await site.crawl([f"https://s.org/{name}" for name in ("old", "away", "pdf", "gone")], tmp_path)
    assert index["https://s.org/old"]["finalUrl"] == "https://s.org/new"
    reasons = [index[f"https://s.org/{name}"]["reason"] for name in ("away", "pdf", "gone")]
    assert reasons == ["chuyển hướng sang trang khác", "không phải trang HTML", "HTTP 404"]


async def test_pdf_is_kept_only_when_asked(tmp_path):
    url = "https://s.org/guide"
    site = Site({"/guide": (200, {"content-type": "application/pdf"}, "%PDF-1.4 x")})
    assert (await site.crawl([url], tmp_path))[url]["status"] == "skipped"
    assert (await site.crawl([url], tmp_path, pdf=True))[url]["status"] == "ok"
    assert (tmp_path / f"{cache_name(url)}.pdf").exists()


def test_user_agent_is_generic():
    assert "@" not in USER_AGENT and "scholarsgo" not in USER_AGENT.lower()


def test_official_candidates_are_ranked_and_filtered():
    html = """
    <nav><a href="https://menu.edu/x">Official</a></nav>
    <a href="/inside">Apply now</a> <a href="https://www.facebook.com/x">Official page</a>
    <a href="https://blog.example/x">đọc thêm</a> <a href="javascript:alert(1)">Apply</a>
    <a href="https://www.uni.ac.uk/fees">fees</a>
    <a href="https://grants.gov.au/a?b=1&amp;c=2">Official <b>website</b></a>
    <a href="https://www.scholarshipregion.com/x">apply</a> <a href="http://[bad">Official</a>
    """
    links = official_candidates(html, "https://scholarshiproar.com/post/")
    assert [link["url"] for link in links] == [
        "https://grants.gov.au/a?b=1&c=2",
        "https://www.uni.ac.uk/fees",
        "https://blog.example/x",
    ]
    assert links[0]["reasons"] == ["chữ official", "tên miền trường / cơ quan"]


def test_decisions_survive_a_rerun(tmp_path):
    path = tmp_path / "officialLinks.csv"
    path.write_text("scholarshipId,candidateUrl,decision\ns1,https://a.edu,đúng\n", encoding="utf-8")
    assert read_decisions(path) == {("s1", "https://a.edu"): "đúng"}
