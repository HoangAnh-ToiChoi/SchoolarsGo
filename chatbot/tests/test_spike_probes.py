import math

import pytest

from chatbot.spike import probes
from chatbot.spike.stats import percentile, summarize


def test_percentile_interpolates_like_numpy():
    assert percentile([1, 2, 3, 4], 50) == 2.5
    assert percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95) == pytest.approx(9.55)
    assert math.isnan(percentile([], 50))
    assert summarize([None, 2.0, 4.0])["n"] == 2


def test_probe_parsers():
    assert probes.parse_swap_used_mb("total = 5120.00M  used = 3617.69M  free = 1502.31M") == 3617.69
    stats = probes.parse_docker_stats(
        "chatbot-qdrant-1|141MiB / 768MiB\nchatbot-postgres-1|1.2GiB / 2GiB\nx|lỗi"
    )
    assert stats == {"qdrant": 141.0, "postgres": pytest.approx(1228.8)}


def test_is_ollama_process_counts_llama_server_runner():
    server = "/opt/homebrew/Cellar/ollama/0.40.13/libexec/lib/ollama/llama-server"
    assert probes.is_ollama_process("ollama", ["/opt/homebrew/bin/ollama", "serve"])
    assert probes.is_ollama_process("llama-server", [server, "--model", "x"])
    assert not probes.is_ollama_process("ollama", ["ollama", "pull", "qwen3"])
    assert not probes.is_ollama_process("llama-server", ["/usr/local/bin/llama-server"])
